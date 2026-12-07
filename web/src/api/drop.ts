export interface DropItem {
  id: number;
  kind: 'text' | 'file';
  title: string | null;
  text_content: string | null;
  requires_reveal: boolean;
  original_filename: string | null;
  mime_type: string | null;
  size_bytes: number;
  is_sensitive: boolean;
  burn_after_read: boolean;
  expires_at: string;
  created_at: string;
}

export interface DropQuota {
  used_bytes: number;
  quota_bytes: number;
  max_file_bytes: number;
}

export interface DropSummary {
  active_count: number;
  total_bytes: number;
  quota_bytes: number;
  max_file_bytes: number;
}

export async function fetchDropSummary(): Promise<DropSummary> {
  const res = await fetch('/api/drop/summary');
  if (!res.ok) throw new Error('Failed to load Quick Drop summary');
  const data = await res.json();
  return data.summary;
}

export async function fetchDrops(): Promise<{ items: DropItem[]; quota: DropQuota }> {
  const res = await fetch('/api/drop');
  if (!res.ok) throw new Error('Failed to load drops');
  return res.json();
}

export async function createTextDrop(payload: {
  title?: string | null;
  text: string;
  ttl_hours: 1 | 24 | 168;
  is_sensitive: boolean;
  burn_after_read: boolean;
}): Promise<DropItem> {
  const res = await fetch('/api/drop/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save text drop');
  return data.item;
}

export async function revealTextDrop(
  id: number
): Promise<{ text_content: string; burned: boolean }> {
  const res = await fetch(`/api/drop/text/${id}/reveal`, { method: 'POST' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to decrypt text drop');
  return data;
}

export async function uploadFileDrop(payload: {
  file: File;
  title?: string | null;
  ttl_hours: 1 | 24 | 168;
  burn_after_read: boolean;
}): Promise<DropItem> {
  const form = new FormData();
  form.append('file', payload.file);
  form.append('ttl_hours', String(payload.ttl_hours));
  form.append('burn_after_read', String(payload.burn_after_read));
  if (payload.title && payload.title.trim()) {
    form.append('title', payload.title.trim());
  }

  const res = await fetch('/api/drop/file', {
    method: 'POST',
    body: form,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to upload file');
  return data.item;
}

export async function deleteDrop(id: number): Promise<void> {
  const res = await fetch(`/api/drop/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete drop');
}

export function getDropDownloadUrl(id: number): string {
  return `/api/drop/file/${id}/download`;
}
