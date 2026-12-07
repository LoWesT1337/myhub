import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Check,
  Clipboard,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  File as FileIcon,
  Flame,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  createTextDrop,
  deleteDrop,
  fetchDrops,
  getDropDownloadUrl,
  revealTextDrop,
  uploadFileDrop,
  type DropItem,
  type DropQuota,
} from '../../api/drop';
import { formatBytes, formatTimeRemaining, getQuotaPercent } from './dropUtils';

interface QuickDropPageProps {
  onSummaryUpdated?: () => void;
}

const TTL_OPTIONS: Array<{ value: 1 | 24 | 168; label: string }> = [
  { value: 1, label: '1 Hour' },
  { value: 24, label: '24 Hours' },
  { value: 168, label: '7 Days' },
];

async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}

export function QuickDropPage({ onSummaryUpdated }: QuickDropPageProps) {
  const [items, setItems] = useState<DropItem[]>([]);
  const [quota, setQuota] = useState<DropQuota>({
    used_bytes: 0,
    quota_bytes: 500 * 1024 * 1024,
    max_file_bytes: 50 * 1024 * 1024,
  });
  const [filter, setFilter] = useState<'all' | 'text' | 'file'>('all');
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Text Drop form
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [textTtl, setTextTtl] = useState<1 | 24 | 168>(24);
  const [isSensitive, setIsSensitive] = useState(false);
  const [textBurn, setTextBurn] = useState(false);
  const [savingText, setSavingText] = useState(false);

  // File Drop form
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileTitle, setFileTitle] = useState('');
  const [fileTtl, setFileTtl] = useState<1 | 24 | 168>(24);
  const [fileBurn, setFileBurn] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Revealed sensitive text cache + copied indicator
  const [revealedTexts, setRevealedTexts] = useState<Record<number, string>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  const loadDrops = useCallback(async () => {
    const res = await fetchDrops();
    setItems(res.items);
    setQuota(res.quota);
  }, []);

  useEffect(() => {
    loadDrops().finally(() => setLoading(false));
  }, [loadDrops]);

  const refreshAll = async () => {
    await loadDrops();
    onSummaryUpdated?.();
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textBody.trim()) return;
    setSavingText(true);
    try {
      await createTextDrop({
        title: textTitle.trim() || null,
        text: textBody,
        ttl_hours: textTtl,
        is_sensitive: isSensitive,
        burn_after_read: textBurn,
      });
      setTextTitle('');
      setTextBody('');
      setIsSensitive(false);
      setTextBurn(false);
      await refreshAll();
      showToast('success', 'Encrypted text snippet dropped!');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save text drop');
    } finally {
      setSavingText(false);
    }
  };

  const handleFilePicked = (file: File | null) => {
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > quota.max_file_bytes) {
      showToast(
        'error',
        `File is ${formatBytes(file.size)} — max allowed is ${formatBytes(quota.max_file_bytes)}.`
      );
      return;
    }
    setSelectedFile(file);
  };

  const handleFileDropEvent = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleFilePicked(file);
  };

  const handleFileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploadingFile(true);
    try {
      await uploadFileDrop({
        file: selectedFile,
        title: fileTitle.trim() || null,
        ttl_hours: fileTtl,
        burn_after_read: fileBurn,
      });
      setSelectedFile(null);
      setFileTitle('');
      setFileBurn(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await refreshAll();
      showToast('success', 'File encrypted with AES-256-GCM and stored safely!');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to upload file');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleRevealText = async (item: DropItem) => {
    if (revealedTexts[item.id] !== undefined) {
      setRevealedTexts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      return;
    }
    try {
      const res = await revealTextDrop(item.id);
      if (res.burned) {
        await copyToClipboard(res.text_content);
        await refreshAll();
        showToast('success', 'Burn-after-read text copied to clipboard and deleted from server!');
      } else {
        setRevealedTexts((prev) => ({ ...prev, [item.id]: res.text_content }));
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to decrypt text');
    }
  };

  const handleCopyText = async (item: DropItem) => {
    try {
      let textToCopy = item.text_content ?? revealedTexts[item.id];
      let burned = false;
      if (textToCopy === undefined || textToCopy === null) {
        const res = await revealTextDrop(item.id);
        textToCopy = res.text_content;
        burned = res.burned;
      }
      await copyToClipboard(textToCopy);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 2000);
      if (burned) {
        await refreshAll();
        showToast('success', 'Copied to clipboard and burned from server!');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to copy text');
    }
  };

  const handleDownloadFile = (item: DropItem) => {
    const url = getDropDownloadUrl(item.id);
    const link = document.createElement('a');
    link.href = url;
    link.download = item.original_filename ?? 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (item.burn_after_read) {
      window.setTimeout(() => {
        refreshAll();
        showToast('success', 'File downloaded and burned from server!');
      }, 1000);
    }
  };

  const filteredItems = useMemo(
    () => (filter === 'all' ? items : items.filter((i) => i.kind === filter)),
    [items, filter]
  );

  const quotaPct = getQuotaPercent(quota.used_bytes, quota.quota_bytes);

  return (
    <div className="space-y-6">
      {/* Header + Security Bar */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <UploadCloud className="h-6 w-6 text-cyan-400" />
              Quick Drop
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Private PC ↔ Phone clipboard &amp; file transfer — encrypted at rest with AES-256-GCM
              and auto-expiring.
            </p>
          </div>

          {/* Storage Quota Meter */}
          <div className="min-w-[230px] rounded-xl border border-white/10 bg-slate-950/70 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-semibold">Encrypted Vault Quota</span>
              <span className="font-mono text-slate-200 font-bold">
                {formatBytes(quota.used_bytes)} / {formatBytes(quota.quota_bytes)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  quotaPct > 85 ? 'bg-rose-500' : 'bg-cyan-500'
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-200 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            AES-256-GCM Encrypted at Rest
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-0.5">
            <Lock className="h-3 w-3 text-indigo-400" />
            UUID Storage Outside Webroot
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-0.5">
            Sandboxed Attachment Downloads (No Inline XSS)
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-0.5">
            Max {formatBytes(quota.max_file_bytes)} / File
          </span>
        </div>
      </div>

      {/* Toast Notification */}
      {statusMessage && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-medium ${
            statusMessage.type === 'error'
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Dual Input Forms: Clipboard Text + File Upload */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Clipboard Text Drop */}
        <form
          onSubmit={handleTextSubmit}
          className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <Clipboard className="h-4 w-4 text-indigo-400" />
                Drop Text / Link / Secret
              </h2>
              <span className="text-[11px] text-slate-500">Ctrl+Enter to drop</span>
            </div>

            <input
              type="text"
              value={textTitle}
              onChange={(e) => setTextTitle(e.target.value)}
              placeholder="Optional label (e.g. Wi-Fi password, article link...)"
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white focus:border-indigo-500 focus:outline-none"
            />

            <textarea
              rows={4}
              required
              value={textBody}
              onChange={(e) => setTextBody(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  if (textBody.trim()) {
                    handleTextSubmit(e as unknown as React.FormEvent);
                  }
                }
              }}
              placeholder="Paste text, URL, code snippet, or secret..."
              className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 font-mono text-xs sm:text-sm text-white focus:border-indigo-500 focus:outline-none resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 font-semibold">Expires:</span>
                <select
                  value={textTtl}
                  onChange={(e) => setTextTtl(Number(e.target.value) as 1 | 24 | 168)}
                  className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
                >
                  {TTL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSensitive}
                    onChange={(e) => setIsSensitive(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-950 text-indigo-600"
                  />
                  Mask text
                </label>

                <label className="inline-flex items-center gap-1.5 text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={textBurn}
                    onChange={(e) => setTextBurn(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-950 text-amber-500"
                  />
                  Burn after 1 copy
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingText || !textBody.trim()}
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            {savingText ? 'Encrypting...' : 'Encrypt & Drop Text'}
          </button>
        </form>

        {/* File Drop */}
        <form
          onSubmit={handleFileSubmit}
          className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-cyan-400" />
              Drop File (up to {formatBytes(quota.max_file_bytes)})
            </h2>

            <input
              type="text"
              value={fileTitle}
              onChange={(e) => setFileTitle(e.target.value)}
              placeholder="Optional label for this file..."
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white focus:border-cyan-500 focus:outline-none"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleFileDropEvent}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`min-h-[118px] rounded-xl border-2 border-dashed p-4 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition-all ${
                isDraggingFile
                  ? 'border-cyan-400 bg-cyan-500/15'
                  : selectedFile
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-slate-700 bg-slate-950/60 hover:border-slate-500'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
              />
              {selectedFile ? (
                <>
                  <FileIcon className="h-6 w-6 text-emerald-400" />
                  <div className="text-sm font-bold text-white break-all">{selectedFile.name}</div>
                  <div className="font-mono text-xs text-emerald-300">
                    {formatBytes(selectedFile.size)} • Ready to encrypt
                  </div>
                </>
              ) : (
                <>
                  <UploadCloud className="h-7 w-7 text-slate-400" />
                  <div className="text-xs sm:text-sm font-semibold text-slate-200">
                    Drag &amp; drop a file here, or click to browse
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Encrypted with AES-256-GCM before touching disk
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 font-semibold">Expires:</span>
                <select
                  value={fileTtl}
                  onChange={(e) => setFileTtl(Number(e.target.value) as 1 | 24 | 168)}
                  className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
                >
                  {TTL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-1.5 text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fileBurn}
                  onChange={(e) => setFileBurn(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-950 text-amber-500"
                />
                Burn after 1 download
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={uploadingFile || !selectedFile}
            className="w-full rounded-xl bg-cyan-600 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 transition-colors"
          >
            {uploadingFile ? 'Encrypting & Uploading...' : 'Encrypt & Upload File'}
          </button>
        </form>
      </div>

      {/* Active Drops Feed */}
      <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Active Drops ({filteredItems.length})
            </h2>
            <button
              type="button"
              onClick={refreshAll}
              className="rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-300 hover:text-white"
              title="Refresh drops"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'text', 'file'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  filter === tab
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-400">Loading active drops...</div>
        ) : filteredItems.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            No active drops right now. Paste text or upload a file above to grab it from your phone
            or PC.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredItems.map((item) => {
              const displayedText = item.text_content ?? revealedTexts[item.id] ?? null;
              const isRevealed = displayedText !== null;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.kind === 'file'
                              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                              : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
                          }`}
                        >
                          {item.kind}
                        </span>

                        {item.is_sensitive && (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-800 border border-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                            <Lock className="h-3 w-3 text-indigo-300" />
                            Masked
                          </span>
                        )}

                        {item.burn_after_read && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                            <Flame className="h-3 w-3 text-amber-400" />
                            Burn After 1 {item.kind === 'file' ? 'Download' : 'Copy'}
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatTimeRemaining(item.expires_at)}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-white break-all">
                        {item.title ??
                          (item.kind === 'file' ? item.original_filename : 'Clipboard Snippet')}
                      </div>

                      {item.kind === 'file' && (
                        <div className="font-mono text-xs text-slate-400">
                          {item.original_filename} • {formatBytes(item.size_bytes)} •{' '}
                          {item.mime_type}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.kind === 'text' ? (
                        <>
                          {item.requires_reveal && !item.burn_after_read && (
                            <button
                              type="button"
                              onClick={() => handleRevealText(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                            >
                              {isRevealed ? (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  Hide
                                </>
                              ) : (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  Reveal
                                </>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyText(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Copied!
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                {item.burn_after_read ? 'Copy & Burn' : 'Copy'}
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {item.burn_after_read ? 'Download & Burn' : 'Download'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDrop(item.id);
                          await refreshAll();
                        }}
                        className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-400 hover:text-rose-400"
                        title="Delete drop permanently"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {item.kind === 'text' && (
                    <div className="rounded-lg border border-white/5 bg-slate-900/90 p-3 font-mono text-xs text-slate-200 overflow-x-auto">
                      {isRevealed ? (
                        <pre className="whitespace-pre-wrap break-words font-mono">
                          {displayedText}
                        </pre>
                      ) : (
                        <div className="text-slate-500 select-none tracking-widest">
                          •••••••••••••••••••••••••••• (encrypted until revealed or copied)
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
