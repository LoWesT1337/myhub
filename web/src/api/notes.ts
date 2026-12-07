export interface NoteItem {
  id: number;
  title: string;
  content: string;
  category: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotesSummary {
  total_notes: number;
  pinned_notes: number;
}

export async function fetchNotesSummary(): Promise<NotesSummary> {
  const res = await fetch('/api/notes/summary');
  if (!res.ok) throw new Error('Failed to load notes summary');
  const data = await res.json();
  return data.summary;
}

export async function fetchNotes(params?: {
  archived?: boolean;
  q?: string;
  category?: string;
}): Promise<NoteItem[]> {
  const sp = new URLSearchParams();
  if (params?.archived) sp.set('archived', 'true');
  if (params?.q) sp.set('q', params.q);
  if (params?.category && params.category !== 'all') sp.set('category', params.category);
  const qs = sp.toString();
  const res = await fetch(`/api/notes${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Failed to load notes');
  const data = await res.json();
  return data.notes;
}

export async function createNote(payload: {
  title: string;
  content?: string;
  category?: string;
  tags?: string[];
  pinned?: boolean;
}): Promise<NoteItem> {
  const res = await fetch('/api/notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create note');
  const data = await res.json();
  return data.note;
}

export async function updateNote(
  id: number,
  payload: Partial<{
    title: string;
    content: string;
    category: string;
    tags: string[];
    pinned: boolean;
    archived: boolean;
  }>
): Promise<NoteItem> {
  const res = await fetch(`/api/notes/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update note');
  const data = await res.json();
  return data.note;
}

export async function deleteNote(id: number): Promise<void> {
  const res = await fetch(`/api/notes/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete note');
}
