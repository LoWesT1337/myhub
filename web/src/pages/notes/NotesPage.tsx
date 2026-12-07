import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Edit3,
  Eye,
  Pin,
  Plus,
  Save,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  createNote,
  deleteNote,
  fetchNotes,
  updateNote,
  type NoteItem,
} from '../../api/notes';
import { MarkdownPreview } from './markdown';

interface NotesPageProps {
  onSummaryUpdated?: () => void;
}

const DEFAULT_CATEGORIES = ['General', 'Personal', 'Ideas', 'Reference', 'Work'];

function formatUpdatedAt(iso: string): string {
  const dt = new Date(iso);
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotesPage({ onSummaryUpdated }: NotesPageProps) {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');

  // Local editor draft state
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState('General');
  const [draftTags, setDraftTags] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [loading, setLoading] = useState(true);

  const autosaveTimerRef = useRef<number | null>(null);
  const loadedNoteIdRef = useRef<number | null>(null);

  const loadNotes = useCallback(async (archivedFlag: boolean) => {
    const loaded = await fetchNotes({ archived: archivedFlag });
    setNotes(loaded);
    return loaded;
  }, []);

  useEffect(() => {
    setLoading(true);
    loadNotes(showArchived)
      .then((loaded) => {
        if (loaded.length > 0 && !loaded.some((n) => n.id === selectedNoteId)) {
          setSelectedNoteId(loaded[0].id);
        } else if (loaded.length === 0) {
          setSelectedNoteId(null);
        }
      })
      .finally(() => setLoading(false));
  }, [showArchived, loadNotes]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  // Sync draft fields when switching selected note
  useEffect(() => {
    if (!selectedNote) {
      loadedNoteIdRef.current = null;
      return;
    }
    if (loadedNoteIdRef.current !== selectedNote.id) {
      loadedNoteIdRef.current = selectedNote.id;
      setDraftTitle(selectedNote.title);
      setDraftContent(selectedNote.content);
      setDraftCategory(selectedNote.category);
      setDraftTags(selectedNote.tags.join(', '));
      setSaveState('idle');
    }
  }, [selectedNote]);

  const persistCurrentDraft = useCallback(
    async (noteId: number, title: string, content: string, category: string, tagsStr: string) => {
      if (!title.trim()) return;
      setSaveState('saving');
      const parsedTags = tagsStr
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const updated = await updateNote(noteId, {
        title: title.trim(),
        content,
        category: category.trim() || 'General',
        tags: parsedTags,
      });
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      setSaveState('saved');
      onSummaryUpdated?.();
    },
    [onSummaryUpdated]
  );

  // Debounced auto-save when editing
  useEffect(() => {
    if (!selectedNote || loadedNoteIdRef.current !== selectedNote.id) return;
    const isDirty =
      draftTitle !== selectedNote.title ||
      draftContent !== selectedNote.content ||
      draftCategory !== selectedNote.category ||
      draftTags !== selectedNote.tags.join(', ');

    if (!isDirty) return;

    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = window.setTimeout(() => {
      persistCurrentDraft(selectedNote.id, draftTitle, draftContent, draftCategory, draftTags);
    }, 700);

    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [selectedNote, draftTitle, draftContent, draftCategory, draftTags, persistCurrentDraft]);

  const handleCreateNote = async () => {
    if (showArchived) setShowArchived(false);
    const created = await createNote({
      title: 'Untitled Note',
      content: '',
      category: categoryFilter === 'all' ? 'General' : categoryFilter,
      tags: [],
    });
    const refreshed = await loadNotes(false);
    setSelectedNoteId(created.id);
    if (!refreshed.some((n) => n.id === created.id)) {
      setNotes([created, ...refreshed]);
    }
    setEditorTab('write');
    onSummaryUpdated?.();
  };

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const n of notes) {
      if (n.category) set.add(n.category);
    }
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (categoryFilter !== 'all' && n.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        const inTitle = n.title.toLowerCase().includes(q);
        const inContent = n.content.toLowerCase().includes(q);
        const inTags = n.tags.some((t) => t.toLowerCase().includes(q));
        if (!inTitle && !inContent && !inTags) return false;
      }
      return true;
    });
  }, [notes, search, categoryFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <StickyNote className="h-6 w-6 text-sky-400" />
            Notes
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Personal markdown notes with categories, tags, pinning, and auto-save to PostgreSQL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => setShowArchived(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                !showArchived ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Active Notes
            </button>
            <button
              type="button"
              onClick={() => setShowArchived(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                showArchived ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Archived
            </button>
          </div>

          <button
            type="button"
            onClick={handleCreateNote}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            New Note
          </button>
        </div>
      </div>

      {/* Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <aside className="lg:col-span-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search notes or #tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 pl-9 pr-3 py-2 text-xs sm:text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                categoryFilter === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800/80 text-slate-400 hover:text-white'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  categoryFilter === cat
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">Loading notes...</div>
            ) : filteredNotes.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                <p>No {showArchived ? 'archived' : ''} notes found.</p>
                {!showArchived && (
                  <button
                    type="button"
                    onClick={handleCreateNote}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Create First Note
                  </button>
                )}
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isSelected = note.id === selectedNoteId;
                const snippet = note.content.replace(/[#*_`>-]/g, '').trim().slice(0, 90);
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => setSelectedNoteId(note.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-all space-y-1.5 ${
                      isSelected
                        ? 'border-indigo-400/70 bg-indigo-500/15 shadow'
                        : 'border-white/5 bg-slate-950/60 hover:border-white/15 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">{note.title}</span>
                      {note.pinned && (
                        <Pin className="h-3.5 w-3.5 text-amber-400 fill-amber-400 shrink-0 mt-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-2">
                      {snippet || 'Empty note...'}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-slate-500">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300 font-semibold">
                        {note.category}
                      </span>
                      <span className="font-mono">{formatUpdatedAt(note.updated_at)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Editor / Preview */}
        <section className="lg:col-span-8 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-6 min-h-[580px] flex flex-col">
          {!selectedNote ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 py-12">
              <StickyNote className="h-10 w-10 text-slate-600" />
              <p className="text-sm text-slate-400">
                Select a note from the list or create a new one to start writing.
              </p>
              <button
                type="button"
                onClick={handleCreateNote}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Create Note
              </button>
            </div>
          ) : (
            <div
              className="flex-1 flex flex-col space-y-4"
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                  e.preventDefault();
                  persistCurrentDraft(
                    selectedNote.id,
                    draftTitle,
                    draftContent,
                    draftCategory,
                    draftTags
                  );
                }
              }}
            >
              {/* Editor Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="inline-flex rounded-xl border border-white/10 bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setEditorTab('write')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      editorTab === 'write'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('preview')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      editorTab === 'preview'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                    {saveState === 'saving' ? (
                      'Saving...'
                    ) : saveState === 'saved' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Saved
                      </>
                    ) : (
                      `Updated ${formatUpdatedAt(selectedNote.updated_at)}`
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      persistCurrentDraft(
                        selectedNote.id,
                        draftTitle,
                        draftContent,
                        draftCategory,
                        draftTags
                      )
                    }
                    className="rounded-lg border border-white/10 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 inline-flex items-center gap-1"
                    title="Save now (Ctrl+S)"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const updated = await updateNote(selectedNote.id, {
                        pinned: !selectedNote.pinned,
                      });
                      setNotes((prev) =>
                        prev
                          .map((n) => (n.id === updated.id ? updated : n))
                          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
                      );
                      onSummaryUpdated?.();
                    }}
                    className={`rounded-lg border p-1.5 transition-colors ${
                      selectedNote.pinned
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                        : 'border-white/10 bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                    title={selectedNote.pinned ? 'Unpin note' : 'Pin note'}
                  >
                    <Pin className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await updateNote(selectedNote.id, { archived: !selectedNote.archived });
                      const next = await loadNotes(showArchived);
                      setSelectedNoteId(next[0]?.id ?? null);
                      onSummaryUpdated?.();
                    }}
                    className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
                    title={selectedNote.archived ? 'Restore note' : 'Archive note'}
                  >
                    {selectedNote.archived ? (
                      <ArchiveRestore className="h-4 w-4" />
                    ) : (
                      <Archive className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await deleteNote(selectedNote.id);
                      const next = await loadNotes(showArchived);
                      setSelectedNoteId(next[0]?.id ?? null);
                      onSummaryUpdated?.();
                    }}
                    className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-400 hover:text-rose-400"
                    title="Delete note"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Title + Metadata */}
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Note title..."
                className="w-full bg-transparent text-xl sm:text-2xl font-bold text-white focus:outline-none placeholder:text-slate-600"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-semibold shrink-0">Category:</span>
                  <input
                    type="text"
                    list="note-categories-list"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                  <datalist id="note-categories-list">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>

                <label className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-semibold shrink-0">Tags:</span>
                  <input
                    type="text"
                    value={draftTags}
                    onChange={(e) => setDraftTags(e.target.value)}
                    placeholder="comma-separated (e.g. recipes, linux)"
                    className="w-full rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </label>
              </div>

              {/* Body */}
              {editorTab === 'write' ? (
                <textarea
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  placeholder="Write your note in plain text or Markdown (# Heading, **bold**, - [ ] checklist, ```code```)..."
                  className="flex-1 min-h-[380px] w-full rounded-xl border border-white/10 bg-slate-950/70 p-4 font-mono text-sm text-slate-100 leading-relaxed focus:border-indigo-500 focus:outline-none resize-y"
                />
              ) : (
                <div className="flex-1 min-h-[380px] rounded-xl border border-white/10 bg-slate-950/50 p-5 overflow-y-auto">
                  <MarkdownPreview content={draftContent} />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
