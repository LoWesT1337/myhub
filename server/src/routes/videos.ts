import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { pool } from '../db.js';
import {
  encryptBuffer,
  getDropEncryptionKey,
  sanitizeDownloadFilename,
} from '../dropCrypto.js';
import {
  MAX_VIDEO_BYTES,
  MEDIA_TMP_DIR,
  extractThumbnailAndDuration,
  parseAndValidateVideoUrl,
  resolveSafeMediaPath,
  runVideoDownloadJob,
  unlinkMediaFile,
} from '../videoDownloader.js';

export const videosRouter = Router();

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(MEDIA_TMP_DIR, { recursive: true });
    cb(null, MEDIA_TMP_DIR);
  },
  filename: (_req, _file, cb) => {
    cb(null, `upload-${crypto.randomUUID()}.tmp`);
  },
});

const uploadVideo = multer({
  storage: uploadStorage,
  limits: {
    fileSize: MAX_VIDEO_BYTES,
    files: 1,
  },
});

function normalizeTags(raw: unknown): string[] {
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => s.trim().slice(0, 30))
      .filter(Boolean)
      .slice(0, 10);
  }
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, 30);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
    }
  }
  return out.slice(0, 10);
}

// Summary for HomePage
videosRouter.get('/summary', async (_req, res) => {
  try {
    const [statsRes, settingsRes] = await Promise.all([
      pool.query<{
        total_videos: number;
        ready_videos: number;
        downloading_videos: number;
        total_bytes: string;
      }>(`
        SELECT
          COUNT(*)::int AS total_videos,
          COUNT(*) FILTER (WHERE status = 'ready')::int AS ready_videos,
          COUNT(*) FILTER (WHERE status = 'downloading')::int AS downloading_videos,
          COALESCE(SUM(size_bytes) FILTER (WHERE status = 'ready'), 0)::bigint AS total_bytes
        FROM saved_videos
      `),
      pool.query<{ quota_mb: number }>('SELECT quota_mb::int FROM video_settings WHERE id = 1'),
    ]);

    res.json({
      summary: {
        total_videos: statsRes.rows[0].total_videos,
        ready_videos: statsRes.rows[0].ready_videos,
        downloading_videos: statsRes.rows[0].downloading_videos,
        total_bytes: Number(statsRes.rows[0].total_bytes),
        quota_mb: settingsRes.rows[0]?.quota_mb ?? 5120,
      },
    });
  } catch (err) {
    console.error('Failed to fetch videos summary:', err);
    res.status(500).json({ error: 'Failed to load Video Vault summary' });
  }
});

// Settings (quota + encrypted cookies status)
videosRouter.get('/settings', async (_req, res) => {
  try {
    const resRow = await pool.query<{
      quota_mb: number;
      has_cookies: boolean;
      cookies_updated_at: string | null;
    }>(`
      SELECT
        quota_mb::int,
        (encrypted_cookies IS NOT NULL) AS has_cookies,
        cookies_updated_at
      FROM video_settings
      WHERE id = 1
    `);
    res.json({ settings: resRow.rows[0] });
  } catch (err) {
    console.error('Failed to load video settings:', err);
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

videosRouter.put('/settings', async (req, res) => {
  const { quota_mb, cookies_txt } = req.body ?? {};

  try {
    if (typeof quota_mb === 'number' && Number.isFinite(quota_mb)) {
      const clamped = Math.max(256, Math.min(102400, Math.round(quota_mb)));
      await pool.query('UPDATE video_settings SET quota_mb = $1 WHERE id = 1', [clamped]);
    }

    if (typeof cookies_txt === 'string' && cookies_txt.trim().length > 0) {
      const key = await getDropEncryptionKey();
      const { ciphertext, ivHex, authTagHex } = encryptBuffer(
        Buffer.from(cookies_txt.trim(), 'utf8'),
        key
      );
      await pool.query(
        `
        UPDATE video_settings
        SET
          encrypted_cookies = $1,
          cookies_iv_hex = $2,
          cookies_auth_tag_hex = $3,
          cookies_updated_at = NOW()
        WHERE id = 1
        `,
        [ciphertext.toString('base64'), ivHex, authTagHex]
      );
    }

    const updated = await pool.query(`
      SELECT
        quota_mb::int,
        (encrypted_cookies IS NOT NULL) AS has_cookies,
        cookies_updated_at
      FROM video_settings
      WHERE id = 1
    `);
    res.json({ settings: updated.rows[0] });
  } catch (err) {
    console.error('Failed to update video settings:', err);
    res.status(500).json({ error: 'Failed to save video settings' });
  }
});

videosRouter.delete('/settings/cookies', async (_req, res) => {
  try {
    await pool.query(`
      UPDATE video_settings
      SET
        encrypted_cookies = NULL,
        cookies_iv_hex = NULL,
        cookies_auth_tag_hex = NULL,
        cookies_updated_at = NULL
      WHERE id = 1
    `);
    res.json({ cleared: true });
  } catch (err) {
    console.error('Failed to clear cookies:', err);
    res.status(500).json({ error: 'Failed to clear cookies' });
  }
});

// List saved videos
videosRouter.get('/', async (_req, res) => {
  try {
    const [videosRes, settingsRes] = await Promise.all([
      pool.query(`
        SELECT
          id, source_url, source_platform, title, creator, caption,
          category, tags, notes, is_favorite, status, error_message,
          (thumb_storage_key IS NOT NULL) AS has_thumbnail,
          duration_seconds::int,
          size_bytes::bigint,
          created_at, updated_at
        FROM saved_videos
        ORDER BY created_at DESC, id DESC
      `),
      pool.query<{ quota_mb: number; has_cookies: boolean; cookies_updated_at: string | null }>(`
        SELECT
          quota_mb::int,
          (encrypted_cookies IS NOT NULL) AS has_cookies,
          cookies_updated_at
        FROM video_settings
        WHERE id = 1
      `),
    ]);

    const videos = videosRes.rows.map((v) => ({
      ...v,
      size_bytes: Number(v.size_bytes),
      tags: Array.isArray(v.tags) ? v.tags : [],
    }));

    const usedBytes = videos.reduce(
      (acc, v) => acc + (v.status === 'ready' ? v.size_bytes : 0),
      0
    );

    res.json({
      videos,
      storage: {
        used_bytes: usedBytes,
        quota_bytes: (settingsRes.rows[0]?.quota_mb ?? 5120) * 1024 * 1024,
        quota_mb: settingsRes.rows[0]?.quota_mb ?? 5120,
      },
      settings: settingsRes.rows[0],
    });
  } catch (err) {
    console.error('Failed to list videos:', err);
    res.status(500).json({ error: 'Failed to load saved videos' });
  }
});

// Import video via URL (Instagram, YouTube Shorts, TikTok)
videosRouter.post('/import', async (req, res) => {
  const {
    url,
    title = '',
    category = 'Workouts',
    tags = [],
    notes = null,
  } = req.body ?? {};

  if (typeof url !== 'string' || !url.trim()) {
    res.status(400).json({ error: 'Video URL is required.' });
    return;
  }

  const parsed = parseAndValidateVideoUrl(url);
  if (!parsed) {
    res.status(400).json({
      error:
        'Unsupported URL. Please paste a valid Instagram, YouTube / YouTube Shorts, or TikTok link.',
    });
    return;
  }

  const safeTitle =
    typeof title === 'string' && title.trim()
      ? title.trim().slice(0, 160)
      : 'Downloading video...';
  const safeCategory =
    typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : 'Workouts';
  const safeTags = normalizeTags(tags);

  try {
    const inserted = await pool.query(
      `
      INSERT INTO saved_videos (
        source_url, source_platform, title, category, tags, notes, status
      )
      VALUES ($1, $2, $3, $4, $5::jsonb, $6, 'downloading')
      RETURNING
        id, source_url, source_platform, title, creator, caption,
        category, tags, notes, is_favorite, status, error_message,
        FALSE AS has_thumbnail, duration_seconds::int, size_bytes::bigint,
        created_at, updated_at
      `,
      [
        parsed.normalizedUrl,
        parsed.platform,
        safeTitle,
        safeCategory,
        JSON.stringify(safeTags),
        typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      ]
    );

    const video = {
      ...inserted.rows[0],
      size_bytes: Number(inserted.rows[0].size_bytes),
      tags: safeTags,
    };

    // Launch background yt-dlp job without blocking HTTP response
    void runVideoDownloadJob(video.id);

    res.status(202).json({ video });
  } catch (err) {
    console.error('Failed to queue video import:', err);
    res.status(500).json({ error: 'Failed to start video import' });
  }
});

// Manual MP4/MOV/WebM upload fallback
videosRouter.post('/upload', (req: Request, res: Response) => {
  uploadVideo.single('file')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Video exceeds the 150 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: 'Invalid video upload.' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No video file provided.' });
      return;
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!['.mp4', '.mov', '.webm', '.m4v'].includes(ext)) {
      await fsp.unlink(file.path).catch(() => {});
      res.status(400).json({ error: 'Only .mp4, .mov, .m4v, and .webm video files are allowed.' });
      return;
    }

    try {
      const [settingsRes, usedRes] = await Promise.all([
        pool.query<{ quota_mb: number }>('SELECT quota_mb::int FROM video_settings WHERE id = 1'),
        pool.query<{ used_bytes: string }>(
          "SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes FROM saved_videos WHERE status = 'ready'"
        ),
      ]);
      const quotaBytes = (settingsRes.rows[0]?.quota_mb ?? 5120) * 1024 * 1024;
      if (Number(usedRes.rows[0].used_bytes) + file.size > quotaBytes) {
        await fsp.unlink(file.path).catch(() => {});
        res.status(507).json({
          error: `Storage quota (${settingsRes.rows[0]?.quota_mb ?? 5120} MB) reached.`,
        });
        return;
      }

      const baseUuid = crypto.randomUUID();
      const videoStorageKey = `${baseUuid}${ext}`;
      const videoDestPath = resolveSafeMediaPath(videoStorageKey);
      await fsp.rename(file.path, videoDestPath);

      const thumbCandidateKey = `${baseUuid}.jpg`;
      const probe = await extractThumbnailAndDuration(
        videoDestPath,
        resolveSafeMediaPath(thumbCandidateKey)
      );

      const rawTitle =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 160)
          : path.basename(file.originalname, ext).slice(0, 160) || 'Uploaded Video';
      const safeCategory =
        typeof req.body?.category === 'string' && req.body.category.trim()
          ? req.body.category.trim().slice(0, 40)
          : 'Workouts';
      const safeTags = normalizeTags(req.body?.tags);

      const inserted = await pool.query(
        `
        INSERT INTO saved_videos (
          source_url, source_platform, title, category, tags, notes,
          status, video_storage_key, thumb_storage_key, duration_seconds, size_bytes
        )
        VALUES (NULL, 'upload', $1, $2, $3::jsonb, $4, 'ready', $5, $6, $7, $8)
        RETURNING
          id, source_url, source_platform, title, creator, caption,
          category, tags, notes, is_favorite, status, error_message,
          (thumb_storage_key IS NOT NULL) AS has_thumbnail,
          duration_seconds::int, size_bytes::bigint, created_at, updated_at
        `,
        [
          rawTitle,
          safeCategory,
          JSON.stringify(safeTags),
          typeof req.body?.notes === 'string' && req.body.notes.trim()
            ? req.body.notes.trim()
            : null,
          videoStorageKey,
          probe.hasThumb ? thumbCandidateKey : null,
          probe.durationSeconds,
          file.size,
        ]
      );

      res.status(201).json({
        video: {
          ...inserted.rows[0],
          size_bytes: Number(inserted.rows[0].size_bytes),
          tags: safeTags,
        },
      });
    } catch (err) {
      await fsp.unlink(file.path).catch(() => {});
      console.error('Failed to store uploaded video:', err);
      res.status(500).json({ error: 'Failed to save uploaded video' });
    }
  });
});

// Retry a failed download
videosRouter.post('/:id/retry', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid video id' });
    return;
  }

  try {
    const existing = await pool.query<{ id: number; source_url: string | null }>(
      'SELECT id, source_url FROM saved_videos WHERE id = $1',
      [id]
    );
    if (existing.rowCount === 0 || !existing.rows[0].source_url) {
      res.status(404).json({ error: 'Retryable video not found' });
      return;
    }

    await pool.query(
      `
      UPDATE saved_videos
      SET status = 'downloading', error_message = NULL, updated_at = NOW()
      WHERE id = $1
      `,
      [id]
    );
    void runVideoDownloadJob(id);
    res.status(202).json({ retrying: true });
  } catch (err) {
    console.error('Failed to retry video download:', err);
    res.status(500).json({ error: 'Failed to retry download' });
  }
});

// Update video metadata (title, category, tags, notes, favorite)
videosRouter.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid video id' });
    return;
  }

  const { title, category, tags, notes, is_favorite } = req.body ?? {};

  try {
    const existingRes = await pool.query('SELECT * FROM saved_videos WHERE id = $1', [id]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    const cur = existingRes.rows[0];
    const nextTags = tags === undefined ? cur.tags : normalizeTags(tags);

    const updated = await pool.query(
      `
      UPDATE saved_videos
      SET
        title = $1,
        category = $2,
        tags = $3::jsonb,
        notes = $4,
        is_favorite = $5,
        updated_at = NOW()
      WHERE id = $6
      RETURNING
        id, source_url, source_platform, title, creator, caption,
        category, tags, notes, is_favorite, status, error_message,
        (thumb_storage_key IS NOT NULL) AS has_thumbnail,
        duration_seconds::int, size_bytes::bigint, created_at, updated_at
      `,
      [
        typeof title === 'string' && title.trim() ? title.trim().slice(0, 160) : cur.title,
        typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : cur.category,
        JSON.stringify(nextTags),
        notes === undefined
          ? cur.notes
          : typeof notes === 'string' && notes.trim()
            ? notes.trim()
            : null,
        typeof is_favorite === 'boolean' ? is_favorite : cur.is_favorite,
        id,
      ]
    );

    res.json({
      video: {
        ...updated.rows[0],
        size_bytes: Number(updated.rows[0].size_bytes),
        tags: Array.isArray(updated.rows[0].tags) ? updated.rows[0].tags : [],
      },
    });
  } catch (err) {
    console.error('Failed to update video:', err);
    res.status(500).json({ error: 'Failed to update video' });
  }
});

// Delete video + disk files
videosRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid video id' });
    return;
  }

  try {
    const deleted = await pool.query<{
      video_storage_key: string | null;
      thumb_storage_key: string | null;
    }>(
      'DELETE FROM saved_videos WHERE id = $1 RETURNING video_storage_key, thumb_storage_key',
      [id]
    );
    if (deleted.rowCount) {
      await unlinkMediaFile(deleted.rows[0].video_storage_key);
      await unlinkMediaFile(deleted.rows[0].thumb_storage_key);
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete video:', err);
    res.status(500).json({ error: 'Failed to delete video' });
  }
});

// Authenticated HTTP Range streaming (206 Partial Content) + optional ?download=1
videosRouter.get('/:id/stream', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid video id' });
    return;
  }

  try {
    const rowRes = await pool.query<{
      title: string;
      video_storage_key: string | null;
      status: string;
    }>('SELECT title, video_storage_key, status FROM saved_videos WHERE id = $1', [id]);

    if (rowRes.rowCount === 0 || rowRes.rows[0].status !== 'ready' || !rowRes.rows[0].video_storage_key) {
      res.status(404).json({ error: 'Video not ready or not found' });
      return;
    }

    const filePath = resolveSafeMediaPath(rowRes.rows[0].video_storage_key);
    const stat = await fsp.stat(filePath);
    const fileSize = stat.size;
    const ext = path.extname(filePath).toLowerCase();
    const contentType =
      ext === '.webm' ? 'video/webm' : ext === '.mov' ? 'video/quicktime' : 'video/mp4';

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');

    if (req.query.download === '1') {
      const safeName = sanitizeDownloadFilename(`${rowRes.rows[0].title}${ext || '.mp4'}`);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.setHeader('Content-Length', String(fileSize));
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    const range = req.headers.range;
    if (range) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;
      if (start >= fileSize || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(chunkSize));
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(fileSize));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('Failed to stream video:', err);
    res.status(500).json({ error: 'Failed to stream video' });
  }
});

// Authenticated thumbnail image
videosRouter.get('/:id/thumbnail', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid video id' });
    return;
  }

  try {
    const rowRes = await pool.query<{ thumb_storage_key: string | null }>(
      'SELECT thumb_storage_key FROM saved_videos WHERE id = $1',
      [id]
    );
    if (rowRes.rowCount === 0 || !rowRes.rows[0].thumb_storage_key) {
      res.status(404).end();
      return;
    }

    const filePath = resolveSafeMediaPath(rowRes.rows[0].thumb_storage_key);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    fs.createReadStream(filePath).pipe(res);
  } catch {
    res.status(404).end();
  }
});
