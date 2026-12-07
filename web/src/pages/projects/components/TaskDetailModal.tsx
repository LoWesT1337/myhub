import { useState } from 'react';
import { CheckSquare, Plus, Trash2, X } from 'lucide-react';
import type {
  ProjectItem,
  ProjectSubtask,
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from '../../../api/projects';
import { KANBAN_COLUMNS, getSubtaskProgress } from '../projectUtils';

interface TaskDetailModalProps {
  projects: ProjectItem[];
  defaultProjectId: number;
  defaultStatus?: TaskStatus;
  initialTask?: ProjectTask | null;
  onClose: () => void;
  onCreateTask: (
    projectId: number,
    payload: {
      title: string;
      description: string | null;
      status: TaskStatus;
      priority: TaskPriority;
      due_date: string | null;
      tags: string[];
      subtasks: Array<{ title: string; completed: boolean }>;
    }
  ) => Promise<void>;
  onUpdateTask: (
    taskId: number,
    payload: {
      project_id: number;
      title: string;
      description: string | null;
      status: TaskStatus;
      priority: TaskPriority;
      due_date: string | null;
      tags: string[];
    }
  ) => Promise<void>;
  onDeleteTask: (taskId: number) => Promise<void>;
  onAddSubtask: (taskId: number, title: string) => Promise<ProjectSubtask>;
  onToggleSubtask: (subtaskId: number, completed: boolean) => Promise<ProjectSubtask>;
  onDeleteSubtask: (subtaskId: number) => Promise<void>;
}

const PRIORITIES: Array<{ value: TaskPriority; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export function TaskDetailModal({
  projects,
  defaultProjectId,
  defaultStatus = 'todo',
  initialTask,
  onClose,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: TaskDetailModalProps) {
  const [projectId, setProjectId] = useState<number>(initialTask?.project_id ?? defaultProjectId);
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status ?? defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(initialTask?.due_date ?? '');
  const [tagsInput, setTagsInput] = useState(initialTask?.tags.join(', ') ?? '');

  // Live subtasks list (either persisted for existing task or draft for new task)
  const [subtasks, setSubtasks] = useState<
    Array<{ id?: number; title: string; completed: boolean }>
  >(
    initialTask?.subtasks.map((s) => ({
      id: s.id,
      title: s.title,
      completed: s.completed,
    })) ?? []
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const subProgress = getSubtaskProgress(
    subtasks.map((s, idx) => ({
      id: s.id ?? idx,
      task_id: initialTask?.id ?? 0,
      title: s.title,
      completed: s.completed,
      sort_order: idx,
    }))
  );

  const handleAddSubtask = async () => {
    const cleaned = newSubtaskTitle.trim();
    if (!cleaned) return;
    setNewSubtaskTitle('');

    if (initialTask) {
      const created = await onAddSubtask(initialTask.id, cleaned);
      setSubtasks((prev) => [
        ...prev,
        { id: created.id, title: created.title, completed: created.completed },
      ]);
    } else {
      setSubtasks((prev) => [...prev, { title: cleaned, completed: false }]);
    }
  };

  const handleToggleSubtask = async (idx: number) => {
    const item = subtasks[idx];
    if (!item) return;
    const nextCompleted = !item.completed;

    setSubtasks((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, completed: nextCompleted } : s))
    );

    if (initialTask && item.id) {
      await onToggleSubtask(item.id, nextCompleted);
    }
  };

  const handleDeleteSubtask = async (idx: number) => {
    const item = subtasks[idx];
    if (!item) return;
    setSubtasks((prev) => prev.filter((_, i) => i !== idx));

    if (initialTask && item.id) {
      await onDeleteSubtask(item.id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (initialTask) {
        await onUpdateTask(initialTask.id, {
          project_id: projectId,
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          status,
          priority,
          due_date: dueDate.trim() ? dueDate.trim() : null,
          tags: parsedTags,
        });
      } else {
        await onCreateTask(projectId, {
          title: title.trim(),
          description: description.trim() ? description.trim() : null,
          status,
          priority,
          due_date: dueDate.trim() ? dueDate.trim() : null,
          tags: parsedTags,
          subtasks: subtasks.map((s) => ({ title: s.title, completed: s.completed })),
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="max-w-2xl w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-5 my-8"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-indigo-400" />
            {initialTask ? 'Task Details & Subtasks' : 'Create New Task'}
          </h3>
          <div className="flex items-center gap-2">
            {initialTask && (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteTask(initialTask.id);
                  onClose();
                }}
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                title="Delete task"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-semibold text-slate-300">Task Title</span>
            <input
              type="text"
              required
              autoFocus
              placeholder="What needs to get done?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-300">Project</span>
            <select
              value={projectId}
              onChange={(e) => setProjectId(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-300">Kanban Column</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {KANBAN_COLUMNS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-300">Priority</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-300">Due Date (optional)</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </label>

          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-semibold text-slate-300">Tags (comma-separated, optional)</span>
            <input
              type="text"
              placeholder="e.g. backend, design, research"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </label>

          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="font-semibold text-slate-300">Description / Notes</span>
            <textarea
              rows={3}
              placeholder="Details, links, acceptance criteria..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white resize-none focus:border-indigo-500 focus:outline-none"
            />
          </label>
        </div>

        {/* Subtasks Checklist Section */}
        <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Subtasks ({subProgress.done}/{subProgress.total})
            </span>
            {subProgress.total > 0 && (
              <span className="font-mono text-xs text-indigo-300">{subProgress.percent}% done</span>
            )}
          </div>

          {subProgress.total > 0 && (
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{ width: `${subProgress.percent}%` }}
              />
            </div>
          )}

          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {subtasks.map((st, idx) => (
              <div
                key={st.id ?? `draft-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-slate-900/80 px-3 py-2"
              >
                <label className="flex items-center gap-2.5 flex-1 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={st.completed}
                    onChange={() => handleToggleSubtask(idx)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-indigo-600"
                  />
                  <span
                    className={`text-xs sm:text-sm truncate ${
                      st.completed ? 'line-through text-slate-500' : 'text-slate-100'
                    }`}
                  >
                    {st.title}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => handleDeleteSubtask(idx)}
                  className="text-slate-500 hover:text-rose-400 p-0.5"
                  aria-label="Delete subtask"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Add a subtask and press Enter..."
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              className="flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs sm:text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/35 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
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
            {saving ? 'Saving...' : initialTask ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </div>
  );
}
