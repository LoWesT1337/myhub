import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { pool } from '../db.js';
import {
  decryptBuffer,
  encryptBuffer,
  getDropEncryptionKey,
  sanitizeDownloadFilename,
} from '../dropCrypto.js';

export const dropRouter = Router();

const DROPS_DIR = process.env.DROPS_DIR || '/data/drops';
const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB per file (safely below Cloudflare Free 100 MB cap)
const MAX_TEXT_BYTES = 256 * 1024; // 256 KB per text snippet
const TOTAL_QUOTA_BYTES = 500 * 1024 * 1024; // 500 MB total stored across all active drops
const ALLOWED_TTL_HOURS = new Set([1, 24, 168]); // 1h, 24h, 7d

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: 1,
  },
});

async function ensureDropsDir(): Promise<void> {
  await fs.mkdir(DROPS_DIR, { recursive: true });
}

function resolveSafeStoragePath(storageKey: string): string {
  // Storage keys are strictly UUID + .enc; double check no traversal is possible
  const safeName = path.basename(storageKey);
  return path.join(DROPS_DIR, safeName);
}

async function unlinkDropFile(storageKey: string | null | undefined): Promise<void> {
  if (!storageKey) return;
  try {
    await fs.unlink(resolveSafeStoragePath(storageKey));
  } catch {
    // File may already be deleted; ignore ENOENT
  }
}

export async function cleanupExpiredDrops(): Promise<number> {
  try {
    const expiredRes = await pool.query<{ id: number; storage_key: string | null }>(
      `
      DELETE FROM drop_items
      WHERE expires_at <= NOW()
      RETURNING id, storage_key
      `
    );
    for (const row of expiredRes.rows) {
      await unlinkDropFile(row.storage_key);
    }
    return expiredRes.rowCount ?? 0;
  } catch (err) {
    console.error('Failed to clean expired drops:', err);
    return 0;
  }
}

export async function startDropCleanupScheduler(): Promise<void> {
  await ensureDropsDir();
  await cleanupExpiredDrops();
  setInterval(() => {
    cleanupExpiredDrops().catch(() => {});
  }, 15 * 60 * 1000);
}

function resolveTtlHours(raw: unknown): number {
  const num = Number(raw);
  return ALLOWED_TTL_HOURS.has(num) ? num : 24;
}

// Summary for Home page & quota bar
dropRouter.get('/summary', async (_req, res) => {
  try {
    await cleanupExpiredDrops();
    const result = await pool.query<{ active_count: number; total_bytes: number }>(`
      SELECT
        COUNT(*)::int AS active_count,
        COALESCE(SUM(size_bytes), 0)::bigint AS total_bytes
      FROM drop_items
      WHERE expires_at > NOW()
    `);
    res.json({
      summary: {
        active_count: result.rows[0].active_count,
        total_bytes: Number(result.rows[0].total_bytes),
        quota_bytes: TOTAL_QUOTA_BYTES,
        max_file_bytes: MAX_FILE_BYTES,
      },
    });
  } catch (err) {
    console.error('Failed to fetch drop summary:', err);
    res.status(500).json({ error: 'Failed to load Quick Drop summary' });
  }
});

// List active drops
dropRouter.get('/', async (_req, res) => {
  try {
    await cleanupExpiredDrops();
    const key = await getDropEncryptionKey();
    const result = await pool.query(`
      SELECT
        id, kind, title, encrypted_text, original_filename, mime_type,
        size_bytes::int, iv_hex, auth_tag_hex, is_sensitive, burn_after_read,
        expires_at, created_at
      FROM drop_items
      WHERE expires_at > NOW()
      ORDER BY created_at DESC, id DESC
    `);

    const items = result.rows.map((row) => {
      let textContent: string | null = null;
      const requiresReveal = row.kind === 'text' && (row.is_sensitive || row.burn_after_read);

      if (row.kind === 'text' && !requiresReveal && row.encrypted_text) {
        try {
          const decrypted = decryptBuffer(
            Buffer.from(row.encrypted_text, 'base64'),
            key,
            row.iv_hex,
            row.auth_tag_hex
          );
          textContent = decrypted.toString('utf8');
        } catch {
          textContent = '[Unable to decrypt — server secret may have changed]';
        }
      }

      return {
        id: row.id,
        kind: row.kind,
        title: row.title,
        text_content: textContent,
        requires_reveal: requiresReveal,
        original_filename: row.original_filename,
        mime_type: row.mime_type,
        size_bytes: row.size_bytes,
        is_sensitive: row.is_sensitive,
        burn_after_read: row.burn_after_read,
        expires_at: row.expires_at,
        created_at: row.created_at,
      };
    });

    const totalBytes = items.reduce((acc, item) => acc + item.size_bytes, 0);

    res.json({
      items,
      quota: {
        used_bytes: totalBytes,
        quota_bytes: TOTAL_QUOTA_BYTES,
        max_file_bytes: MAX_FILE_BYTES,
      },
    });
  } catch (err) {
    console.error('Failed to list drops:', err);
    res.status(500).json({ error: 'Failed to load Quick Drop items' });
  }
});

// Create encrypted text snippet
dropRouter.post('/text', async (req, res) => {
  const {
    title = null,
    text,
    ttl_hours = 24,
    is_sensitive = false,
    burn_after_read = false,
  } = req.body ?? {};

  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Text content is required' });
    return;
  }

  const plainBuf = Buffer.from(text, 'utf8');
  if (plainBuf.length > MAX_TEXT_BYTES) {
    res.status(413).json({ error: 'Text snippet exceeds the 256 KB limit' });
    return;
  }

  const safeTtl = resolveTtlHours(ttl_hours);

  try {
    await cleanupExpiredDrops();
    const quotaRes = await pool.query<{ total_bytes: string }>(
      'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_bytes FROM drop_items WHERE expires_at > NOW()'
    );
    if (Number(quotaRes.rows[0].total_bytes) + plainBuf.length > TOTAL_QUOTA_BYTES) {
      res.status(507).json({ error: 'Quick Drop storage quota (500 MB) reached. Delete old drops first.' });
      return;
    }

    const key = await getDropEncryptionKey();
    const { ciphertext, ivHex, authTagHex } = encryptBuffer(plainBuf, key);

    const inserted = await pool.query(
      `
      INSERT INTO drop_items (
        kind, title, encrypted_text, size_bytes, iv_hex, auth_tag_hex,
        is_sensitive, burn_after_read, expires_at
      )
      VALUES (
        'text', $1, $2, $3, $4, $5, $6, $7,
        NOW() + ($8::int * INTERVAL '1 hour')
      )
      RETURNING
        id, kind, title, size_bytes::int, is_sensitive, burn_after_read, expires_at, created_at
      `,
      [
        typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : null,
        ciphertext.toString('base64'),
        plainBuf.length,
        ivHex,
        authTagHex,
        Boolean(is_sensitive),
        Boolean(burn_after_read),
        safeTtl,
      ]
    );

    const row = inserted.rows[0];
    const requiresReveal = row.is_sensitive || row.burn_after_read;

    res.status(201).json({
      item: {
        ...row,
        text_content: requiresReveal ? null : text,
        requires_reveal: requiresReveal,
        original_filename: null,
        mime_type: null,
      },
    });
  } catch (err) {
    console.error('Failed to save text drop:', err);
    res.status(500).json({ error: 'Failed to save text drop' });
  }
});

// Reveal (and optionally burn) an encrypted text snippet
dropRouter.post('/text/:id/reveal', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid drop id' });
    return;
  }

  try {
    const result = await pool.query(
      `
      SELECT id, encrypted_text, iv_hex, auth_tag_hex, burn_after_read
      FROM drop_items
      WHERE id = $1 AND kind = 'text' AND expires_at > NOW()
      `,
      [id]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Drop not found or expired' });
      return;
    }

    const row = result.rows[0];
    const key = await getDropEncryptionKey();
    const decrypted = decryptBuffer(
      Buffer.from(row.encrypted_text, 'base64'),
      key,
      row.iv_hex,
      row.auth_tag_hex
    ).toString('utf8');

    let burned = false;
    if (row.burn_after_read) {
      await pool.query('DELETE FROM drop_items WHERE id = $1', [id]);
      burned = true;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({ text_content: decrypted, burned });
  } catch (err) {
    console.error('Failed to reveal text drop:', err);
    res.status(500).json({ error: 'Failed to decrypt text drop' });
  }
});

// Upload encrypted file (stored under UUID outside Nginx)
dropRouter.post('/file', (req: Request, res: Response) => {
  upload.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File exceeds the 50 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: 'Invalid file upload.' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file attached.' });
      return;
    }

    const safeTtl = resolveTtlHours(req.body?.ttl_hours);
    const burnAfterRead = req.body?.burn_after_read === 'true' || req.body?.burn_after_read === true;
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 120)
        : null;

    try {
      await ensureDropsDir();
      await cleanupExpiredDrops();

      const quotaRes = await pool.query<{ total_bytes: string }>(
        'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_bytes FROM drop_items WHERE expires_at > NOW()'
      );
      if (Number(quotaRes.rows[0].total_bytes) + file.size > TOTAL_QUOTA_BYTES) {
        res.status(507).json({
          error: 'Quick Drop storage quota (500 MB) reached. Delete old files before uploading.',
        });
        return;
      }

      const key = await getDropEncryptionKey();
      const { ciphertext, ivHex, authTagHex } = encryptBuffer(file.buffer, key);
      const storageKey = `${crypto.randomUUID()}.enc`;
      await fs.writeFile(resolveSafeStoragePath(storageKey), ciphertext);

      const safeDisplayName = sanitizeDownloadFilename(file.originalname || 'file.bin');
      const mimeType =
        typeof file.mimetype === 'string' && file.mimetype.trim()
          ? file.mimetype.trim().slice(0, 120)
          : 'application/octet-stream';

      const inserted = await pool.query(
        `
        INSERT INTO drop_items (
          kind, title, original_filename, storage_key, mime_type, size_bytes,
          iv_hex, auth_tag_hex, is_sensitive, burn_after_read, expires_at
        )
        VALUES (
          'file', $1, $2, $3, $4, $5, $6, $7, FALSE, $8,
          NOW() + ($9::int * INTERVAL '1 hour')
        )
        RETURNING
          id, kind, title, original_filename, mime_type, size_bytes::int,
          is_sensitive, burn_after_read, expires_at, created_at
        `,
        [
          title,
          safeDisplayName,
          storageKey,
          mimeType,
          file.size,
          ivHex,
          authTagHex,
          burnAfterRead,
          safeTtl,
        ]
      );

      res.status(201).json({
        item: {
          ...inserted.rows[0],
          text_content: null,
          requires_reveal: false,
        },
      });
    } catch (err) {
      console.error('Failed to store file drop:', err);
      res.status(500).json({ error: 'Failed to encrypt and save file' });
    }
  });
});

// Download decrypted file with strict XSS-prevention headers
dropRouter.get('/file/:id/download', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid drop id' });
    return;
  }

  try {
    const result = await pool.query(
      `
      SELECT
        id, original_filename, storage_key, mime_type, iv_hex, auth_tag_hex, burn_after_read
      FROM drop_items
      WHERE id = $1 AND kind = 'file' AND expires_at > NOW()
      `,
      [id]
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'File not found or expired' });
      return;
    }

    const row = result.rows[0];
    const encryptedBytes = await fs.readFile(resolveSafeStoragePath(row.storage_key));
    const key = await getDropEncryptionKey();
    const decrypted = decryptBuffer(encryptedBytes, key, row.iv_hex, row.auth_tag_hex);

    if (row.burn_after_read) {
      await pool.query('DELETE FROM drop_items WHERE id = $1', [id]);
      await unlinkDropFile(row.storage_key);
    }

    const safeFilename = sanitizeDownloadFilename(row.original_filename || 'download.bin');
    const encodedFilename = encodeURIComponent(safeFilename);

    // Strict browser security headers: never render uploaded files inline as HTML/SVG/JS
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(decrypted.length));

    res.send(decrypted);
  } catch (err) {
    console.error('Failed to download file drop:', err);
    res.status(500).json({ error: 'Failed to decrypt and download file' });
  }
});

// Delete a drop (DB row + encrypted disk file)
dropRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid drop id' });
    return;
  }

  try {
    const deleted = await pool.query<{ storage_key: string | null }>(
      'DELETE FROM drop_items WHERE id = $1 RETURNING storage_key',
      [id]
    );
    if (deleted.rowCount && deleted.rows[0]?.storage_key) {
      await unlinkDropFile(deleted.rows[0].storage_key);
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete drop:', err);
    res.status(500).json({ error: 'Failed to delete drop' });
  }
});
