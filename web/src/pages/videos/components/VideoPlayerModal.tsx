import { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Repeat,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  getVideoDownloadUrl,
  getVideoStreamUrl,
  type SavedVideoItem,
} from '../../../api/videos';
import {
  DEFAULT_VIDEO_CATEGORIES,
  PLATFORM_LABELS,
  formatDuration,
  formatStorageSize,
} from '../videoUtils';

interface VideoPlayerModalProps {
  video: SavedVideoItem;
  categories: string[];
  onClose: () => void;
  onUpdate: (
    id: number,
    payload: Partial<{
      title: string;
      category: string;
      tags: string[];
      notes: string | null;
      is_favorite: boolean;
    }>
  ) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

export function VideoPlayerModal({
  video,
  categories,
  onClose,
  onUpdate,
  onDelete,
}: VideoPlayerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [loop, setLoop] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);

  const [title, setTitle] = useState(video.title);
  const [category, setCategory] = useState(video.category);
  const [tagsInput, setTagsInput] = useState(video.tags.join(', '));
  const [notes, setNotes] = useState(video.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await onUpdate(video.id, {
        title: title.trim(),
        category: category.trim() || 'Workouts',
        tags: parsedTags,
        notes: notes.trim() ? notes.trim() : null,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const platformInfo = PLATFORM_LABELS[video.source_platform];
  const allCats = Array.from(new Set([...DEFAULT_VIDEO_CATEGORIES, ...categories]));

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="max-w-5xl w-full rounded-2xl border border-white/15 bg-slate-900 shadow-2xl overflow-hidden my-auto">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-6 py-3.5 bg-slate-950/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase shrink-0 ${platformInfo.style}`}
            >
              {platformInfo.label}
            </span>
            <h3 className="text-sm sm:text-base font-bold text-white truncate">{video.title}</h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onUpdate(video.id, { is_favorite: !video.is_favorite })}
              className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-300 hover:text-amber-300"
              title="Toggle favorite"
            >
              <Star
                className={`h-4 w-4 ${video.is_favorite ? 'text-amber-400 fill-amber-400' : ''}`}
              />
            </button>

            <a
              href={getVideoDownloadUrl(video.id)}
              download
              className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              title="Download local MP4"
            >
              <Download className="h-4 w-4" />
            </a>

            {video.source_url && (
              <a
                href={video.source_url}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
                title="Open original source link"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}

            <button
              type="button"
              onClick={async () => {
                await onDelete(video.id);
                onClose();
              }}
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
              title="Delete archived video"
            >
              <Trash2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content Grid: Video Player + Notes & Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Player Side */}
          <div className="lg:col-span-7 bg-black flex flex-col justify-between">
            <div className="flex-1 flex items-center justify-center p-2 sm:p-4 max-h-[68vh]">
              <video
                ref={videoRef}
                src={getVideoStreamUrl(video.id)}
                controls
                playsInline
                autoPlay
                loop={loop}
                className="max-h-[64vh] w-full rounded-xl bg-black object-contain"
              />
            </div>

            {/* Playback Controls Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLoop((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                    loop
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  <Repeat className="h-3.5 w-3.5" />
                  Loop {loop ? 'On' : 'Off'}
                </button>

                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900 p-0.5">
                  {SPEEDS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setPlaybackRate(spd)}
                      className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
                        playbackRate === spd
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="font-mono text-[11px] text-slate-400">
                {formatDuration(video.duration_seconds)} • {formatStorageSize(video.size_bytes)}
              </div>
            </div>
          </div>

          {/* Metadata & Personal Notes Side */}
          <form
            onSubmit={handleSaveMetadata}
            className="lg:col-span-5 p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[75vh] border-t lg:border-t-0 lg:border-l border-white/10"
          >
            {video.creator && (
              <div className="text-xs font-semibold text-fuchsia-300">{video.creator}</div>
            )}

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-300">Title</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-300">Category</span>
                <input
                  type="text"
                  list="player-video-categories"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <datalist id="player-video-categories">
                  {allCats.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-300">Tags</span>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="chest, high-protein..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-300">Personal Notes</span>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write exercise cues, sets/reps, ingredients, or macros..."
                className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-xs sm:text-sm text-white focus:border-indigo-500 focus:outline-none resize-y"
              />
            </label>

            <div className="flex items-center justify-between gap-2">
              {savedNotice ? (
                <span className="text-xs font-semibold text-emerald-300">Saved!</span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Details'}
              </button>
            </div>

            {video.caption && (
              <div className="pt-2 border-t border-white/10 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Original Caption
                </div>
                <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto pr-1">
                  {video.caption}
                </p>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
