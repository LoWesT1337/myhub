export type VideoPlatform = 'instagram' | 'youtube' | 'tiktok' | 'upload';
export type VideoStatus = 'downloading' | 'ready' | 'failed';

export interface SavedVideoItem {
  id: number;
  source_url: string | null;
  source_platform: VideoPlatform;
  title: string;
  creator: string | null;
  caption: string | null;
  category: string;
  tags: string[];
  notes: string | null;
  is_favorite: boolean;
  status: VideoStatus;
  error_message: string | null;
  has_thumbnail: boolean;
  duration_seconds: number;
  size_bytes: number;
  created_at: string;
  updated_at: string;
}

export interface VideoStorageStats {
  used_bytes: number;
  quota_bytes: number;
  quota_mb: number;
}

export interface VideoSettings {
  quota_mb: number;
  has_cookies: boolean;
  cookies_updated_at: string | null;
}

export interface VideosSummary {
  total_videos: number;
  ready_videos: number;
  downloading_videos: number;
  total_bytes: number;
  quota_mb: number;
}

export async function fetchVideosSummary(): Promise<VideosSummary> {
  const res = await fetch('/api/videos/summary');
  if (!res.ok) throw new Error('Failed to load Video Vault summary');
  const data = await res.json();
  return data.summary;
}

export async function fetchVideos(): Promise<{
  videos: SavedVideoItem[];
  storage: VideoStorageStats;
  settings: VideoSettings;
}> {
  const res = await fetch('/api/videos');
  if (!res.ok) throw new Error('Failed to load saved videos');
  return res.json();
}

export async function importVideoUrl(payload: {
  url: string;
  title?: string;
  category: string;
  tags?: string[];
  notes?: string | null;
}): Promise<SavedVideoItem> {
  const res = await fetch('/api/videos/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to import video');
  return data.video;
}

export async function uploadVideoFile(payload: {
  file: File;
  title?: string;
  category: string;
  tags?: string[];
  notes?: string | null;
}): Promise<SavedVideoItem> {
  const form = new FormData();
  form.append('file', payload.file);
  form.append('category', payload.category);
  if (payload.title && payload.title.trim()) form.append('title', payload.title.trim());
  if (payload.tags && payload.tags.length > 0) form.append('tags', payload.tags.join(','));
  if (payload.notes && payload.notes.trim()) form.append('notes', payload.notes.trim());

  const res = await fetch('/api/videos/upload', { method: 'POST', body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to upload video');
  return data.video;
}

export async function retryVideoDownload(id: number): Promise<void> {
  const res = await fetch(`/api/videos/${id}/retry`, { method: 'POST' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to retry download');
}

export async function updateSavedVideo(
  id: number,
  payload: Partial<{
    title: string;
    category: string;
    tags: string[];
    notes: string | null;
    is_favorite: boolean;
  }>
): Promise<SavedVideoItem> {
  const res = await fetch(`/api/videos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update video');
  return data.video;
}

export async function deleteSavedVideo(id: number): Promise<void> {
  const res = await fetch(`/api/videos/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete video');
}

export async function updateVideoSettings(payload: {
  quota_mb?: number;
  cookies_txt?: string;
}): Promise<VideoSettings> {
  const res = await fetch('/api/videos/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save settings');
  return data.settings;
}

export async function clearVideoCookies(): Promise<void> {
  const res = await fetch('/api/videos/settings/cookies', { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to clear cookies');
}

export function getVideoStreamUrl(id: number): string {
  return `/api/videos/${id}/stream`;
}

export function getVideoDownloadUrl(id: number): string {
  return `/api/videos/${id}/stream?download=1`;
}

export function getVideoThumbUrl(id: number): string {
  return `/api/videos/${id}/thumbnail`;
}
