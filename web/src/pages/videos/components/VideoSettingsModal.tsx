import { useState } from 'react';
import { Cookie, Settings, ShieldCheck, Trash2, X } from 'lucide-react';
import type { VideoSettings } from '../../../api/videos';

interface VideoSettingsModalProps {
  settings: VideoSettings;
  onClose: () => void;
  onSave: (payload: { quota_mb?: number; cookies_txt?: string }) => Promise<void>;
  onClearCookies: () => Promise<void>;
}

export function VideoSettingsModal({
  settings,
  onClose,
  onSave,
  onClearCookies,
}: VideoSettingsModalProps) {
  const [quotaGb, setQuotaGb] = useState(Math.max(1, Math.round((settings.quota_mb / 1024) * 10) / 10));
  const [cookiesText, setCookiesText] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        quota_mb: Math.round(quotaGb * 1024),
        cookies_txt: cookiesText.trim() ? cookiesText.trim() : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="max-w-lg w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Settings className="h-5 w-5 text-fuchsia-400" />
            Video Vault Settings
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="block space-y-1.5 text-xs">
          <span className="font-semibold text-slate-300">Total Storage Quota (GB)</span>
          <input
            type="number"
            min={0.5}
            max={100}
            step={0.5}
            value={quotaGb}
            onChange={(e) => setQuotaGb(Math.max(0.5, Number(e.target.value) || 5))}
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
          />
          <span className="block text-[11px] text-slate-400">
            Typical 30–60s Reels/Shorts are ~3–15 MB each (5 GB holds roughly 400–1,000 clips).
          </span>
        </label>

        {/* Optional Encrypted Cookies */}
        <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Cookie className="h-4 w-4 text-amber-400" />
              Optional cookies.txt (for Instagram rate-limits)
            </div>
            {settings.has_cookies && (
              <button
                type="button"
                onClick={async () => {
                  await onClearCookies();
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          {settings.has_cookies ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Encrypted cookies stored (paste below to replace)
            </div>
          ) : (
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Public reels often download without cookies. If Instagram asks for login or rate-limits
              your host, you can paste Netscape-format <code className="text-slate-200">cookies.txt</code>{' '}
              here—stored encrypted with AES-256-GCM.
            </p>
          )}

          <textarea
            rows={4}
            value={cookiesText}
            onChange={(e) => setCookiesText(e.target.value)}
            placeholder="# Netscape HTTP Cookie File..."
            className="w-full rounded-xl border border-white/10 bg-slate-900 p-2.5 font-mono text-[11px] text-slate-200 focus:border-indigo-500 focus:outline-none resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
