import type {
  ProjectColor,
  ProjectStatus,
  ProjectSubtask,
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from '../../api/projects';

export interface KanbanColumnDef {
  id: TaskStatus;
  title: string;
  accentClass: string;
  dotClass: string;
}

export const KANBAN_COLUMNS: KanbanColumnDef[] = [
  {
    id: 'backlog',
    title: 'Backlog',
    accentClass: 'border-slate-700/80',
    dotClass: 'bg-slate-400',
  },
  {
    id: 'todo',
    title: 'To Do',
    accentClass: 'border-indigo-500/35',
    dotClass: 'bg-indigo-400',
  },
  {
    id: 'in_progress',
    title: 'In Progress',
    accentClass: 'border-amber-500/35',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'review',
    title: 'Review',
    accentClass: 'border-violet-500/40',
    dotClass: 'bg-violet-400',
  },
  {
    id: 'done',
    title: 'Done',
    accentClass: 'border-emerald-500/35',
    dotClass: 'bg-emerald-400',
  },
];

export const PROJECT_COLOR_DOTS: Record<ProjectColor, string> = {
  indigo: 'bg-indigo-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  cyan: 'bg-cyan-400',
  violet: 'bg-violet-400',
};

export const PROJECT_STATUS_STYLES: Record<ProjectStatus, string> = {
  planned: 'bg-slate-700/50 text-slate-300 border-slate-600/60',
  active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  on_hold: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  completed: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
};

export const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: 'bg-slate-700/60 text-slate-300 border-slate-600/50',
  medium: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  high: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  urgent: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

export function getCompletionPercent(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

export function getSubtaskProgress(subtasks: ProjectSubtask[]): {
  done: number;
  total: number;
  percent: number;
} {
  const total = subtasks.length;
  const done = subtasks.filter((s) => s.completed).length;
  return { done, total, percent: getCompletionPercent(done, total) };
}

export function isTaskOverdue(
  dueDate: string | null,
  status: TaskStatus,
  todayIso: string
): boolean {
  if (!dueDate || status === 'done') return false;
  return dueDate < todayIso;
}

export function filterTasks(
  tasks: ProjectTask[],
  filters: { search: string; priority: 'all' | TaskPriority }
): ProjectTask[] {
  const q = filters.search.trim().toLowerCase();
  return tasks.filter((t) => {
    if (filters.priority !== 'all' && t.priority !== filters.priority) return false;
    if (q) {
      const inTitle = t.title.toLowerCase().includes(q);
      const inDesc = Boolean(t.description && t.description.toLowerCase().includes(q));
      const inTags = t.tags.some((tag) => tag.toLowerCase().includes(q));
      const inProject = t.project_name.toLowerCase().includes(q);
      if (!inTitle && !inDesc && !inTags && !inProject) return false;
    }
    return true;
  });
}

export function getAdjacentStatus(
  current: TaskStatus,
  direction: 'prev' | 'next'
): TaskStatus | null {
  const idx = KANBAN_COLUMNS.findIndex((c) => c.id === current);
  if (idx === -1) return null;
  const nextIdx = direction === 'prev' ? idx - 1 : idx + 1;
  if (nextIdx < 0 || nextIdx >= KANBAN_COLUMNS.length) return null;
  return KANBAN_COLUMNS[nextIdx].id;
}
