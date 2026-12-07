import { useState } from 'react';
import { FolderKanban, X } from 'lucide-react';
import type { ProjectColor, ProjectItem, ProjectStatus } from '../../../api/projects';
import { PROJECT_COLOR_DOTS } from '../projectUtils';

interface ProjectModalProps {
  initialProject?: ProjectItem | null;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    description: string | null;
    status: ProjectStatus;
    color: ProjectColor;
    target_date: string | null;
  }) => Promise<void>;
}

const COLORS: ProjectColor[] = ['indigo', 'emerald', 'amber', 'rose', 'cyan', 'violet'];
const STATUSES: Array<{ value: ProjectStatus; label: string }> = [
  { value: 'planned', label: 'Planned' },
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
];

export function ProjectModal({ initialProject, onClose, onSave }: ProjectModalProps) {
  const [name, setName] = useState(initialProject?.name ?? '');
  const [description, setDescription] = useState(initialProject?.description ?? '');
  const [status, setStatus] = useState<ProjectStatus>(initialProject?.status ?? 'active');
  const [color, setColor] = useState<ProjectColor>(initialProject?.color ?? 'indigo');
  const [targetDate, setTargetDate] = useState(initialProject?.target_date ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim() ? description.trim() : null,
        status,
        color,
        target_date: targetDate.trim() ? targetDate.trim() : null,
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
        className="max-w-lg w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-violet-400" />
            {initialProject ? 'Edit Project' : 'Create New Project'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-300">Project Name</span>
          <input
            type="text"
            required
            autoFocus
            placeholder="e.g. Home Server Upgrade, Apartment Renovation, Portfolio Site"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-300">Description (optional)</span>
          <textarea
            rows={3}
            placeholder="Goal, scope, or key milestones..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none resize-none"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-300">Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-300">Target Date (optional)</span>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </label>
        </div>

        <div className="space-y-1.5 text-xs">
          <span className="font-semibold text-slate-300 block">Accent Color</span>
          <div className="flex items-center gap-2.5">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full flex items-center justify-center border-2 transition-transform ${
                  color === c ? 'border-white scale-110' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
                aria-label={`Select ${c} color`}
              >
                <span className={`h-4 w-4 rounded-full ${PROJECT_COLOR_DOTS[c]}`} />
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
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
            {saving ? 'Saving...' : initialProject ? 'Save Project' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
