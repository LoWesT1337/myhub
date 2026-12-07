import { Calendar, CheckSquare, Plus } from 'lucide-react';
import type { ProjectTask, TaskStatus } from '../../../api/projects';
import {
  KANBAN_COLUMNS,
  PRIORITY_STYLES,
  PROJECT_COLOR_DOTS,
  getSubtaskProgress,
  isTaskOverdue,
} from '../projectUtils';

interface TaskListViewProps {
  tasks: ProjectTask[];
  showProjectBadge: boolean;
  todayIso: string;
  onSelectTask: (task: ProjectTask) => void;
  onAddTaskInColumn: (status: TaskStatus) => void;
  onMoveTask: (taskId: number, nextStatus: TaskStatus) => Promise<void>;
}

export function TaskListView({
  tasks,
  showProjectBadge,
  todayIso,
  onSelectTask,
  onAddTaskInColumn,
  onMoveTask,
}: TaskListViewProps) {
  return (
    <div className="space-y-4">
      {KANBAN_COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.id);
        return (
          <div
            key={col.id}
            className="rounded-2xl border border-white/10 bg-slate-900/60 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 bg-slate-950/60 px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${col.dotClass}`} />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  {col.title}
                </h3>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-300">
                  {colTasks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onAddTaskInColumn(col.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {colTasks.length === 0 ? (
              <div className="px-4 py-4 text-xs text-slate-500">No tasks in {col.title}.</div>
            ) : (
              <div className="divide-y divide-white/5">
                {colTasks.map((task) => {
                  const sub = getSubtaskProgress(task.subtasks);
                  const overdue = isTaskOverdue(task.due_date, task.status, todayIso);

                  return (
                    <div
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">{task.title}</span>
                          {showProjectBadge && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  PROJECT_COLOR_DOTS[task.project_color]
                                }`}
                              />
                              {task.project_name}
                            </span>
                          )}
                          {task.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-400"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-3 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {sub.total > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-300">
                            <CheckSquare className="h-3.5 w-3.5 text-indigo-400" />
                            {sub.done}/{sub.total}
                          </span>
                        )}

                        {task.due_date && (
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-xs ${
                              overdue ? 'text-rose-400 font-semibold' : 'text-slate-400'
                            }`}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            {task.due_date}
                          </span>
                        )}

                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            PRIORITY_STYLES[task.priority]
                          }`}
                        >
                          {task.priority}
                        </span>

                        <select
                          value={task.status}
                          onChange={(e) => onMoveTask(task.id, e.target.value as TaskStatus)}
                          className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                          aria-label="Change task status"
                        >
                          {KANBAN_COLUMNS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
