import type { VideoPlatform } from '../../api/videos';

export const DEFAULT_VIDEO_CATEGORIES = [
  'Workouts',
  'Meals',
  'Mobility',
  'Recipes',
  'Projects',
  'Inspiration',
];

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatStorageSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function detectPlatformFromUrl(rawUrl: string): Exclude<VideoPlatform, 'upload'> | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (['instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am'].includes(host)) {
      return 'instagram';
    }
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
      return 'youtube';
    }
    if (
      ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'].includes(
        host
      )
    ) {
      return 'tiktok';
    }
    return null;
  } catch {
    return null;
  }
}

export const PLATFORM_LABELS: Record<VideoPlatform, { label: string; style: string }> = {
  instagram: {
    label: 'Instagram',
    style: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/35',
  },
  youtube: {
    label: 'YouTube',
    style: 'bg-rose-500/20 text-rose-200 border-rose-500/35',
  },
  tiktok: {
    label: 'TikTok',
    style: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/35',
  },
  upload: {
    label: 'Uploaded',
    style: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/35',
  },
};
