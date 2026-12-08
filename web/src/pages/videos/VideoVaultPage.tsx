import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clapperboard,
  Download,
  Link as LinkIcon,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  clearVideoCookies,
  deleteSavedVideo,
  fetchVideos,
  getVideoThumbUrl,
  importVideoUrl,
  retryVideoDownload,
  updateSavedVideo,
  updateVideoSettings,
  uploadVideoFile,
  type SavedVideoItem,
  type VideoSettings,
  type VideoStorageStats,
} from '../../api/videos';
import { getQuotaPercent } from '../drop/dropUtils';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { VideoSettingsModal } from './components/VideoSettingsModal';
import {
  DEFAULT_VIDEO_CATEGORIES,
  PLATFORM_LABELS,
  detectPlatformFromUrl,
  formatDuration,
  formatStorageSize,
} from './videoUtils';

interface VideoVaultPageProps {
  onSummaryUpdated?: () => void;
}

export function VideoVaultPage({ onSummaryUpdated }: VideoVaultPageProps) {
  const [videos, setVideos] = useState<SavedVideoItem[]>([]);
  const [storage, setStorage] = useState<VideoStorageStats>({
    used_bytes: 0,
    quota_bytes: 5120 * 1024 * 1024,
    quota_mb: 5120,
  });
  const [settings, setSettings] = useState<VideoSettings>({
    quota_mb: 5120,
    has_cookies: false,
    cookies_updated_at: null,
  });

  const [inputMode, setInputMode] = useState<'url' | 'upload'>('url');
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('Workouts');
  const [tagsInput, setTagsInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [activeVideoId, setActiveVideoId] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadVideos = useCallback(async () => {
    const res = await fetchVideos();
    setVideos(res.videos);
    setStorage(res.storage);
    setSettings(res.settings);
  }, []);

  useEffect(() => {
    loadVideos().finally(() => setLoading(false));
  }, [loadVideos]);

  // Auto-poll every 2.5s while any video is actively downloading
  const hasDownloading = useMemo(
    () => videos.some((v) => v.status === 'downloading'),
    [videos]
  );

  useEffect(() => {
    if (!hasDownloading) return;
    const timer = window.setInterval(() => {
      loadVideos().then(() => onSummaryUpdated?.());
    }, 2500);
    return () => window.clearInterval(timer);
  }, [hasDownloading, loadVideos, onSummaryUpdated]);

  const refreshAll = async () => {
    await loadVideos();
    onSummaryUpdated?.();
  };

  const detectedPlatform = useMemo(() => detectPlatformFromUrl(urlInput), [urlInput]);

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      if (inputMode === 'url') {
        if (!urlInput.trim()) return;
        await importVideoUrl({
          url: urlInput.trim(),
          title: titleInput.trim() || undefined,
          category: categoryInput.trim() || 'Workouts',
          tags: parsedTags,
        });
        setUrlInput('');
        setTitleInput('');
        setTagsInput('');
        await refreshAll();
        showToast('success', 'Video queued for local download via yt-dlp!');
      } else {
        if (!selectedFile) return;
        await uploadVideoFile({
          file: selectedFile,
          title: titleInput.trim() || undefined,
          category: categoryInput.trim() || 'Workouts',
          tags: parsedTags,
        });
        setSelectedFile(null);
        setTitleInput('');
        setTagsInput('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        await refreshAll();
        showToast('success', 'Video uploaded and archived locally!');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save video');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_VIDEO_CATEGORIES);
    for (const v of videos) {
      if (v.category) set.add(v.category);
    }
    return Array.from(set);
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (favoritesOnly && !v.is_favorite) return false;
      if (categoryFilter !== 'all' && v.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        const inTitle = v.title.toLowerCase().includes(q);
        const inCreator = Boolean(v.creator && v.creator.toLowerCase().includes(q));
        const inNotes = Boolean(v.notes && v.notes.toLowerCase().includes(q));
        const inCaption = Boolean(v.caption && v.caption.toLowerCase().includes(q));
        const inTags = v.tags.some((t) => t.toLowerCase().includes(q));
        if (!inTitle && !inCreator && !inNotes && !inCaption && !inTags) return false;
      }
      return true;
    });
  }, [videos, categoryFilter, search, favoritesOnly]);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeVideoId) ?? null,
    [videos, activeVideoId]
  );

  const quotaPct = getQuotaPercent(storage.used_bytes, storage.quota_bytes);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Clapperboard className="h-6 w-6 text-fuchsia-400" />
            Video Vault
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Archive Instagram Reels, YouTube Shorts, and TikToks locally as permanent MP4 copies
            organized by category.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[210px] rounded-xl border border-white/10 bg-slate-950/70 p-2.5 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 font-semibold">Archive Storage</span>
              <span className="font-mono text-slate-200 font-bold">
                {formatStorageSize(storage.used_bytes)} / {formatStorageSize(storage.quota_bytes)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  quotaPct > 85 ? 'bg-rose-500' : 'bg-fuchsia-500'
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Settings className="h-4 w-4 text-fuchsia-300" />
            Settings
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-medium ${
            toast.type === 'error'
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Quick Save Form (URL Import or Manual MP4 Upload) */}
      <form
        onSubmit={handleImportSubmit}
        className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setInputMode('url')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                inputMode === 'url' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5" />
              Import from URL
            </button>
            <button
              type="button"
              onClick={() => setInputMode('upload')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                inputMode === 'upload'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload MP4
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>Supports:</span>
            <span className="rounded bg-fuchsia-500/15 px-1.5 py-0.5 text-fuchsia-200 font-semibold">
              Instagram
            </span>
            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-200 font-semibold">
              YouTube Shorts
            </span>
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-200 font-semibold">
              TikTok
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {inputMode === 'url' ? (
            <div className="lg:col-span-5 relative">
              <input
                type="url"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste Instagram Reel, YouTube Shorts, or TikTok URL..."
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-fuchsia-500 focus:outline-none pr-24"
              />
              {detectedPlatform && (
                <span
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    PLATFORM_LABELS[detectedPlatform].style
                  }`}
                >
                  {PLATFORM_LABELS[detectedPlatform].label}
                </span>
              )}
            </div>
          ) : (
            <div className="lg:col-span-5 flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".mp4,.mov,.m4v,.webm,video/mp4,video/quicktime,video/webm"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-slate-200 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500"
              />
            </div>
          )}

          <input
            type="text"
            list="video-categories-list"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
            placeholder="Category (e.g. Workouts)"
            className="lg:col-span-2 rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
          <datalist id="video-categories-list">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>

          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="Custom title (optional)"
            className="lg:col-span-2 rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />

          <input
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="Tags (comma-sep)"
            className="lg:col-span-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
          />

          <button
            type="submit"
            disabled={
              submitting ||
              (inputMode === 'url' ? !urlInput.trim() : !selectedFile)
            }
            className="lg:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-fuchsia-500 disabled:opacity-50 transition-colors"
          >
            {inputMode === 'url' ? (
              <Download className="h-4 w-4" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {submitting
              ? 'Working...'
              : inputMode === 'url'
                ? 'Archive Video'
                : 'Upload Video'}
          </button>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              categoryFilter === 'all'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900/70 border border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            All ({videos.length})
          </button>
          {categories.map((cat) => {
            const count = videos.filter((v) => v.category.toLowerCase() === cat.toLowerCase()).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  categoryFilter === cat
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900/70 border border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {cat} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search titles, creators, notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56 rounded-xl border border-white/10 bg-slate-900/80 pl-8 pr-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              favoritesOnly
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-slate-900/80 text-slate-400 hover:text-white'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            Favorites
          </button>
        </div>
      </div>

      {/* Video Cards Grid */}
      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-12 text-center text-slate-400">
          Loading Video Vault...
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-slate-900/50 p-12 text-center space-y-3">
          <Clapperboard className="h-10 w-10 mx-auto text-slate-600" />
          <h2 className="text-lg font-bold text-white">No archived videos yet</h2>
          <p className="max-w-md mx-auto text-sm text-slate-400">
            Paste an Instagram Reel, YouTube Short, or TikTok link above—or upload an MP4—to save a
            permanent copy in your personal vault.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredVideos.map((video) => {
            const plat = PLATFORM_LABELS[video.source_platform];

            return (
              <div
                key={video.id}
                className="group rounded-2xl border border-white/10 bg-slate-900/75 overflow-hidden flex flex-col justify-between shadow-lg hover:border-white/20 transition-all"
              >
                {/* Thumbnail / Status Header */}
                <div
                  onClick={() => {
                    if (video.status === 'ready') setActiveVideoId(video.id);
                  }}
                  className={`relative aspect-[4/3] bg-slate-950 flex items-center justify-center overflow-hidden ${
                    video.status === 'ready' ? 'cursor-pointer' : ''
                  }`}
                >
                  {video.status === 'ready' ? (
                    <>
                      {video.has_thumbnail ? (
                        <img
                          src={getVideoThumbUrl(video.id)}
                          alt={video.title}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <Clapperboard className="h-10 w-10 text-slate-700" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 flex items-center justify-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/30 text-white group-hover:scale-110 group-hover:bg-fuchsia-600/80 transition-all">
                          <Play className="h-5 w-5 fill-white ml-0.5" />
                        </div>
                      </div>
                      {video.duration_seconds > 0 && (
                        <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                          {formatDuration(video.duration_seconds)}
                        </span>
                      )}
                    </>
                  ) : video.status === 'downloading' ? (
                    <div className="flex flex-col items-center gap-2 text-center p-4">
                      <Loader2 className="h-8 w-8 text-fuchsia-400 animate-spin" />
                      <span className="text-xs font-semibold text-fuchsia-200">
                        Downloading &amp; archiving MP4...
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-center p-4">
                      <AlertTriangle className="h-7 w-7 text-rose-400" />
                      <span className="text-xs font-bold text-rose-200">Download Failed</span>
                      {video.error_message && (
                        <p className="text-[11px] text-slate-400 line-clamp-3">
                          {video.error_message}
                        </p>
                      )}
                    </div>
                  )}

                  <span
                    className={`absolute top-2 left-2 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase backdrop-blur-md ${plat.style}`}
                  >
                    {plat.label}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateSavedVideo(video.id, { is_favorite: !video.is_favorite }).then(
                        refreshAll
                      );
                    }}
                    className="absolute top-2 right-2 rounded-lg bg-black/55 p-1.5 text-slate-200 hover:text-amber-300 backdrop-blur-md"
                    aria-label="Toggle favorite"
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        video.is_favorite ? 'text-amber-400 fill-amber-400' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Card Body */}
                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-semibold text-slate-200">
                        {video.category}
                      </span>
                      {video.size_bytes > 0 && (
                        <span className="font-mono text-slate-400">
                          {formatStorageSize(video.size_bytes)}
                        </span>
                      )}
                    </div>

                    <h3
                      onClick={() => {
                        if (video.status === 'ready') setActiveVideoId(video.id);
                      }}
                      className={`mt-2 text-sm font-bold text-white line-clamp-2 ${
                        video.status === 'ready' ? 'cursor-pointer hover:text-indigo-200' : ''
                      }`}
                    >
                      {video.title}
                    </h3>

                    {video.creator && (
                      <div className="mt-0.5 text-xs text-fuchsia-300/90 truncate">
                        {video.creator}
                      </div>
                    )}

                    {video.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {video.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                    {video.status === 'failed' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await retryVideoDownload(video.id);
                          await refreshAll();
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500/20 border border-amber-500/35 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry
                      </button>
                    ) : video.status === 'ready' ? (
                      <button
                        type="button"
                        onClick={() => setActiveVideoId(video.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600/20 border border-indigo-500/35 px-2.5 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-600/35"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Watch &amp; Notes
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Processing...</span>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        await deleteSavedVideo(video.id);
                        await refreshAll();
                      }}
                      className="rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-400 hover:text-rose-400"
                      title="Delete video"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Player Modal */}
      {activeVideo && (
        <VideoPlayerModal
          video={activeVideo}
          categories={categories}
          onClose={() => setActiveVideoId(null)}
          onUpdate={async (id, payload) => {
            await updateSavedVideo(id, payload);
            await refreshAll();
          }}
          onDelete={async (id) => {
            await deleteSavedVideo(id);
            await refreshAll();
          }}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <VideoSettingsModal
          settings={settings}
          onClose={() => setShowSettings(false)}
          onSave={async (payload) => {
            await updateVideoSettings(payload);
            await refreshAll();
            showToast('success', 'Video Vault settings updated.');
          }}
          onClearCookies={async () => {
            await clearVideoCookies();
            await refreshAll();
            showToast('success', 'Encrypted cookies cleared.');
          }}
        />
      )}
    </div>
  );
}
