import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { pool } from './db.js';
import { decryptBuffer, getDropEncryptionKey } from './dropCrypto.js';

const execFileAsync = promisify(execFile);

export const MEDIA_DIR = process.env.MEDIA_DIR || '/data/media';
export const MEDIA_TMP_DIR = path.join(MEDIA_DIR, 'tmp');
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB per video

export type VideoPlatform = 'instagram' | 'youtube' | 'tiktok' | 'upload';

const PLATFORM_HOSTS: Array<{ platform: Exclude<VideoPlatform, 'upload'>; hosts: string[] }> = [
  {
    platform: 'instagram',
    hosts: ['instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am'],
  },
  {
    platform: 'youtube',
    hosts: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
  },
  {
    platform: 'tiktok',
    hosts: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'],
  },
];

export function parseAndValidateVideoUrl(
  rawUrl: string
): { normalizedUrl: string; platform: Exclude<VideoPlatform, 'upload'> } | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  for (const entry of PLATFORM_HOSTS) {
    if (entry.hosts.includes(host)) {
      parsed.protocol = 'https:';
      return { normalizedUrl: parsed.toString(), platform: entry.platform };
    }
  }
  return null;
}

export function resolveSafeMediaPath(storageKey: string): string {
  return path.join(MEDIA_DIR, path.basename(storageKey));
}

export async function unlinkMediaFile(storageKey: string | null | undefined): Promise<void> {
  if (!storageKey) return;
  try {
    await fs.unlink(resolveSafeMediaPath(storageKey));
  } catch {
    // Ignore missing files
  }
}

export async function initVideoVault(): Promise<void> {
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.mkdir(MEDIA_TMP_DIR, { recursive: true });

  // Clean up any stale temp directories from interrupted jobs
  try {
    const entries = await fs.readdir(MEDIA_TMP_DIR);
    await Promise.all(
      entries.map((entry) => fs.rm(path.join(MEDIA_TMP_DIR, entry), { recursive: true, force: true }))
    );
  } catch {
    // Ignore
  }

  // Mark any interrupted 'downloading' rows as failed so user can click Retry
  await pool.query(`
    UPDATE saved_videos
    SET
      status = 'failed',
      error_message = 'Download was interrupted by a server restart. Click Retry to download again.',
      updated_at = NOW()
    WHERE status = 'downloading'
  `);
}

export async function extractThumbnailAndDuration(
  mp4Path: string,
  thumbOutPath: string
): Promise<{ hasThumb: boolean; durationSeconds: number }> {
  let durationSeconds = 0;
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        mp4Path,
      ],
      { timeout: 15_000 }
    );
    const parsed = parseFloat(stdout.trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      durationSeconds = Math.round(parsed);
    }
  } catch {
    // Best-effort duration probe
  }

  let hasThumb = false;
  try {
    await execFileAsync(
      'ffmpeg',
      ['-y', '-i', mp4Path, '-ss', '00:00:01', '-vframes', '1', '-q:v', '4', thumbOutPath],
      { timeout: 20_000 }
    );
    const st = await fs.stat(thumbOutPath);
    hasThumb = st.size > 0;
  } catch {
    // Try frame 0 for ultra-short clips (< 1s)
    try {
      await execFileAsync(
        'ffmpeg',
        ['-y', '-i', mp4Path, '-vframes', '1', '-q:v', '4', thumbOutPath],
        { timeout: 20_000 }
      );
      const st = await fs.stat(thumbOutPath);
      hasThumb = st.size > 0;
    } catch {
      hasThumb = false;
    }
  }

  return { hasThumb, durationSeconds };
}

function summarizeYtDlpError(err: unknown): string {
  const stderr =
    typeof err === 'object' && err !== null && 'stderr' in err && typeof err.stderr === 'string'
      ? err.stderr
      : err instanceof Error
        ? err.message
        : 'Video download failed';

  const cleaned = stderr
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('WARNING:'))
    .slice(-3)
    .join(' ');

  if (/login required|rate-limit|cookies|sign in|429/i.test(cleaned)) {
    return 'Platform requested login or rate-limited anonymous download. Try adding optional cookies.txt in Video Vault Settings, or upload the MP4 manually.';
  }

  return (cleaned || 'Failed to download video from source URL.').slice(0, 320);
}

async function getDecryptedCookiesText(): Promise<string | null> {
  const res = await pool.query<{
    encrypted_cookies: string | null;
    cookies_iv_hex: string | null;
    cookies_auth_tag_hex: string | null;
  }>(
    'SELECT encrypted_cookies, cookies_iv_hex, cookies_auth_tag_hex FROM video_settings WHERE id = 1'
  );
  const row = res.rows[0];
  if (!row?.encrypted_cookies || !row.cookies_iv_hex || !row.cookies_auth_tag_hex) {
    return null;
  }
  const key = await getDropEncryptionKey();
  return decryptBuffer(
    Buffer.from(row.encrypted_cookies, 'base64'),
    key,
    row.cookies_iv_hex,
    row.cookies_auth_tag_hex
  ).toString('utf8');
}

export async function runVideoDownloadJob(videoId: number): Promise<void> {
  const jobDir = path.join(MEDIA_TMP_DIR, `job-${videoId}-${crypto.randomUUID()}`);

  try {
    const rowRes = await pool.query<{
      id: number;
      source_url: string | null;
      title: string;
    }>('SELECT id, source_url, title FROM saved_videos WHERE id = $1', [videoId]);

    if (rowRes.rowCount === 0 || !rowRes.rows[0].source_url) {
      return;
    }

    const { source_url: sourceUrl, title: currentTitle } = rowRes.rows[0];

    await fs.mkdir(jobDir, { recursive: true });

    const args: string[] = [
      '--no-playlist',
      '--max-filesize',
      '150M',
      '-f',
      'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b',
      '--merge-output-format',
      'mp4',
      '--write-thumbnail',
      '--convert-thumbnails',
      'jpg',
      '--write-info-json',
      '--no-warnings',
      '--no-progress',
      '-o',
      path.join(jobDir, 'video.%(ext)s'),
    ];

    const cookiesText = await getDecryptedCookiesText();
    if (cookiesText) {
      const cookiesPath = path.join(jobDir, 'cookies.txt');
      await fs.writeFile(cookiesPath, cookiesText, { mode: 0o600 });
      args.push('--cookies', cookiesPath);
    }

    args.push(sourceUrl);

    await execFileAsync('yt-dlp', args, {
      timeout: 120_000,
      maxBuffer: 10 * 1024 * 1024,
    });

    const files = await fs.readdir(jobDir);
    const mp4File = files.find((f) => f.endsWith('.mp4'));
    if (!mp4File) {
      throw new Error('Download completed without producing an MP4 file (possibly exceeds 150 MB limit).');
    }

    const mp4SrcPath = path.join(jobDir, mp4File);
    const mp4Stat = await fs.stat(mp4SrcPath);

    // Check configured storage quota before committing
    const [settingsRes, usedRes] = await Promise.all([
      pool.query<{ quota_mb: number }>('SELECT quota_mb::int FROM video_settings WHERE id = 1'),
      pool.query<{ used_bytes: string }>(
        "SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used_bytes FROM saved_videos WHERE status = 'ready'"
      ),
    ]);
    const quotaBytes = (settingsRes.rows[0]?.quota_mb ?? 5120) * 1024 * 1024;
    if (Number(usedRes.rows[0].used_bytes) + mp4Stat.size > quotaBytes) {
      throw new Error(
        `Storage quota (${settingsRes.rows[0]?.quota_mb ?? 5120} MB) reached. Increase quota in Settings or remove old videos.`
      );
    }

    // Read extracted yt-dlp metadata if available
    let extractedTitle: string | null = null;
    let creator: string | null = null;
    let caption: string | null = null;
    let durationSeconds = 0;

    const infoFile = files.find((f) => f.endsWith('.info.json'));
    if (infoFile) {
      try {
        const rawJson = await fs.readFile(path.join(jobDir, infoFile), 'utf8');
        const info = JSON.parse(rawJson) as Record<string, unknown>;
        if (typeof info.title === 'string' && info.title.trim()) {
          extractedTitle = info.title.trim().slice(0, 160);
        }
        const rawCreator =
          (typeof info.uploader_id === 'string' && info.uploader_id.trim()) ||
          (typeof info.uploader === 'string' && info.uploader.trim()) ||
          (typeof info.channel === 'string' && info.channel.trim()) ||
          null;
        if (rawCreator) {
          creator = rawCreator.startsWith('@') ? rawCreator : `@${rawCreator}`;
        }
        if (typeof info.description === 'string' && info.description.trim()) {
          caption = info.description.trim().slice(0, 2000);
        }
        if (typeof info.duration === 'number' && Number.isFinite(info.duration)) {
          durationSeconds = Math.round(info.duration);
        }
      } catch {
        // Metadata parsing is optional
      }
    }

    const baseUuid = crypto.randomUUID();
    const videoStorageKey = `${baseUuid}.mp4`;
    const videoDestPath = resolveSafeMediaPath(videoStorageKey);
    await fs.rename(mp4SrcPath, videoDestPath);

    let thumbStorageKey: string | null = null;
    const jpgFile = files.find((f) => f.endsWith('.jpg') || f.endsWith('.jpeg'));
    if (jpgFile) {
      thumbStorageKey = `${baseUuid}.jpg`;
      await fs.rename(path.join(jobDir, jpgFile), resolveSafeMediaPath(thumbStorageKey));
    } else {
      const generatedKey = `${baseUuid}.jpg`;
      const probe = await extractThumbnailAndDuration(
        videoDestPath,
        resolveSafeMediaPath(generatedKey)
      );
      if (probe.hasThumb) thumbStorageKey = generatedKey;
      if (durationSeconds === 0 && probe.durationSeconds > 0) {
        durationSeconds = probe.durationSeconds;
      }
    }

    // Keep user's custom title if they provided one instead of default placeholder
    const isPlaceholderTitle =
      currentTitle === 'Downloading video...' || currentTitle.startsWith('Saved ');
    const finalTitle =
      isPlaceholderTitle && extractedTitle ? extractedTitle : currentTitle || extractedTitle || 'Saved Video';

    await pool.query(
      `
      UPDATE saved_videos
      SET
        title = $1,
        creator = COALESCE($2, creator),
        caption = COALESCE($3, caption),
        status = 'ready',
        error_message = NULL,
        video_storage_key = $4,
        thumb_storage_key = $5,
        duration_seconds = $6,
        size_bytes = $7,
        updated_at = NOW()
      WHERE id = $8
      `,
      [
        finalTitle,
        creator,
        caption,
        videoStorageKey,
        thumbStorageKey,
        durationSeconds,
        mp4Stat.size,
        videoId,
      ]
    );
  } catch (err) {
    const message = summarizeYtDlpError(err);
    console.error(`Video download job ${videoId} failed:`, message);
    await pool.query(
      `
      UPDATE saved_videos
      SET status = 'failed', error_message = $1, updated_at = NOW()
      WHERE id = $2
      `,
      [message, videoId]
    );
  } finally {
    await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}
