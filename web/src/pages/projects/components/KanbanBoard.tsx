import { useState, type DragEvent } from 'react';
import { Calendar, CheckSquare, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { ProjectTask, TaskStatus } from '../../../api/projects';
import {
  KANBAN_COLUMNS,
  PRIORITY_STYLES,
  PROJECT_COLOR_DOTS,
  getAdjacentStatus,
  getSubtaskProgress,
  isTaskOverdue,
} from '../projectUtils';

interface KanbanBoardProps {
  tasks: ProjectTask[];
  showProjectBadge: boolean;
  todayIso: string;
  onSelectTask: (task: ProjectTask) => void;
  onAddTaskInColumn: (status: TaskStatus) => void;
  onMoveTask: (taskId: number, nextStatus: TaskStatus) => Promise<void>;
}

export function KanbanBoard({
  tasks,
  showProjectBadge,
  todayIso,
  onSelectTask,
  onAddTaskInColumn,
  onMoveTask,
}: KanbanBoardProps) {
  const [draggingTaskId, setDraggingTaskId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const handleDragStart = (e: DragEvent<HTMLDivElement>, taskId: number) => {
    setDraggingTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(taskId));
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>, targetStatus: TaskStatus) => {
    e.preventDefault();
    const rawId = e.dataTransfer.getData('text/plain');
    const taskId = draggingTaskId ?? (rawId ? Number(rawId) : null);
    setDraggingTaskId(null);
    setDragOverColumn(null);
    if (!taskId) return;

    const existing = tasks.find((t) => t.id === taskId);
    if (!existing || existing.status === targetStatus) return;
    await onMoveTask(taskId, targetStatus);
  };

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid grid-cols-5 gap-3.5 min-w-[1080px]">
        {KANBAN_COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.id);
          const isDropActive = dragOverColumn === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={() => {
                if (dragOverColumn === col.id) setDragOverColumn(null);
              }}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`rounded-2xl border bg-slate-900/60 p-3 flex flex-col min-h-[460px] transition-all ${
                col.accentClass
              } ${isDropActive ? 'ring-2 ring-indigo-400 bg-indigo-500/10' : ''}`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${col.dotClass}`} />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    {col.title}
                  </h3>
                </div>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-300">
                  {colTasks.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex-1 space-y-2.5">
                {colTasks.map((task) => {
                  const sub = getSubtaskProgress(task.subtasks);
                  const overdue = isTaskOverdue(task.due_date, task.status, todayIso);
                  const prevStatus = getAdjacentStatus(task.status, 'prev');
                  const nextStatus = getAdjacentStatus(task.status, 'next');

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={() => {
                        setDraggingTaskId(null);
                        setDragOverColumn(null);
                      }}
                      onClick={() => onSelectTask(task)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectTask(task);
                        }
                      }}
                      className={`group rounded-xl border border-white/10 bg-slate-950/85 p-3 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-indigo-400/50 hover:bg-slate-900 transition-all shadow-md ${
                        draggingTaskId === task.id ? 'opacity-50 scale-[0.98]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            PRIORITY_STYLES[task.priority]
                          }`}
                        >
                          {task.priority}
                        </span>

                        {showProjectBadge && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 truncate max-w-[110px]">
                            <span
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                PROJECT_COLOR_DOTS[task.project_color]
                              }`}
                            />
                            <span className="truncate">{task.project_name}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-semibold text-white leading-snug break-words">
                        {task.title}
                      </div>

                      {task.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {task.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded bg-slate-800/90 border border-white/5 px-1.5 py-0.5 text-[10px] text-slate-300"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {sub.total > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <CheckSquare className="h-3 w-3 text-indigo-400" />
                              Subtasks
                            </span>
                            <span className="font-mono font-semibold text-slate-300">
                              {sub.done}/{sub.total}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-indigo-500 transition-all"
                              style={{ width: `${sub.percent}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                        {task.due_date ? (
                          <span
                            className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold ${
                              overdue ? 'text-rose-400' : 'text-slate-400'
                            }`}
                          >
                            <Calendar className="h-3 w-3" />
                            {task.due_date}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-600">No due date</span>
                        )}

                        <div
                          className="flex items-center gap-1 opacity-70 group-hover:opacity-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {prevStatus && (
                            <button
                              type="button"
                              onClick={() => onMoveTask(task.id, prevStatus)}
                              className="rounded bg-slate-800 p-1 text-slate-300 hover:bg-slate-700 hover:text-white"
                              title={`Move back to ${prevStatus.replace('_', ' ')}`}
                            >
                              <ChevronLeft className="h-3 w-3" />
                            </button>
                          )}
                          {nextStatus && (
                            <button
                              type="button"
                              onClick={() => onMoveTask(task.id, nextStatus)}
                              className="rounded bg-slate-800 p-1 text-slate-300 hover:bg-slate-700 hover:text-white"
                              title={`Move forward to ${nextStatus.replace('_', ' ')}`}
                            >
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Column Footer Add Button */}
              <button
                type="button"
                onClick={() => onAddTaskInColumn(col.id)}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 bg-slate-950/40 py-2 text-xs font-semibold text-slate-400 hover:border-indigo-400/50 hover:text-indigo-200 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Task
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
