import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Edit3,
  FolderKanban,
  Kanban,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createProject,
  createProjectTask,
  createSubtask,
  deleteProject,
  deleteProjectTask,
  deleteSubtask,
  fetchProjects,
  fetchProjectTasks,
  updateProject,
  updateProjectTask,
  updateSubtask,
  type ProjectItem,
  type ProjectTask,
  type TaskPriority,
  type TaskStatus,
} from '../../api/projects';
import { KanbanBoard } from './components/KanbanBoard';
import { ProjectModal } from './components/ProjectModal';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TaskListView } from './components/TaskListView';
import {
  PROJECT_COLOR_DOTS,
  PROJECT_STATUS_STYLES,
  filterTasks,
  getCompletionPercent,
} from './projectUtils';

interface ProjectsPageProps {
  onSummaryUpdated?: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ProjectsPage({ onSummaryUpdated }: ProjectsPageProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | 'all'>('all');
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');

  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTask | null>(null);
  const [newTaskDefaultStatus, setNewTaskDefaultStatus] = useState<TaskStatus>('todo');

  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async (projectId: number | 'all') => {
    const [loadedProjects, loadedTasks] = await Promise.all([
      fetchProjects(),
      fetchProjectTasks(projectId === 'all' ? null : projectId),
    ]);
    setProjects(loadedProjects);
    setTasks(loadedTasks);
  }, []);

  useEffect(() => {
    loadData(selectedProjectId).finally(() => setLoading(false));
  }, [loadData, selectedProjectId]);

  const refreshAll = async (targetProjectId: number | 'all' = selectedProjectId) => {
    await loadData(targetProjectId);
    onSummaryUpdated?.();
  };

  const selectedProject = useMemo(
    () =>
      selectedProjectId === 'all'
        ? null
        : projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const visibleTasks = useMemo(
    () => filterTasks(tasks, { search, priority: priorityFilter }),
    [tasks, search, priorityFilter]
  );

  const handleMoveTask = async (taskId: number, nextStatus: TaskStatus) => {
    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );
    await updateProjectTask(taskId, { status: nextStatus });
    await refreshAll();
  };

  const openCreateTask = (status: TaskStatus = 'todo') => {
    if (projects.length === 0) {
      setEditingProject(null);
      setShowProjectModal(true);
      return;
    }
    setEditingTask(null);
    setNewTaskDefaultStatus(status);
    setShowTaskModal(true);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-12 text-center text-slate-400">
        Loading Projects workspace...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <FolderKanban className="h-6 w-6 text-violet-400" />
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Organize planned projects, tasks, subtasks, and drag-and-drop Kanban progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingProject(null);
              setShowProjectModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5 text-violet-300" />
            New Project
          </button>

          {projects.length > 0 && (
            <button
              type="button"
              onClick={() => openCreateTask('todo')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              New Task
            </button>
          )}
        </div>
      </div>

      {projects.length === 0 ? (
        /* Clean Empty State */
        <div className="rounded-3xl border border-dashed border-white/15 bg-slate-900/50 p-10 sm:p-14 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 border border-violet-500/30">
            <FolderKanban className="h-7 w-7 text-violet-300" />
          </div>
          <h2 className="text-xl font-bold text-white">No projects yet</h2>
          <p className="max-w-md mx-auto text-sm text-slate-400 leading-relaxed">
            Create your first project to organize tasks and subtasks across{' '}
            <strong className="text-slate-200">
              Backlog, To Do, In Progress, Review, and Done
            </strong>
            .
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setEditingProject(null);
                setShowProjectModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              Create First Project
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Project Switcher Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {/* All Projects Card */}
            <button
              type="button"
              onClick={() => setSelectedProjectId('all')}
              className={`text-left rounded-2xl border p-4 transition-all flex flex-col justify-between ${
                selectedProjectId === 'all'
                  ? 'border-indigo-400/70 bg-indigo-500/15 ring-1 ring-indigo-400/40 shadow-lg'
                  : 'border-white/10 bg-slate-900/60 hover:border-white/20 hover:bg-slate-900'
              }`}
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Overview
                </div>
                <div className="mt-1 text-base font-bold text-white">All Projects</div>
              </div>
              <div className="mt-3 font-mono text-xs text-slate-400">
                {projects.length} {projects.length === 1 ? 'project' : 'projects'} •{' '}
                {projects.reduce((acc, p) => acc + p.total_tasks, 0)} tasks
              </div>
            </button>

            {projects.map((project) => {
              const isSelected = selectedProjectId === project.id;
              const pct = getCompletionPercent(project.done_tasks, project.total_tasks);

              return (
                <div
                  key={project.id}
                  onClick={() => setSelectedProjectId(project.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedProjectId(project.id);
                    }
                  }}
                  className={`group text-left rounded-2xl border p-4 transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'border-indigo-400/70 bg-indigo-500/15 ring-1 ring-indigo-400/40 shadow-lg'
                      : 'border-white/10 bg-slate-900/60 hover:border-white/20 hover:bg-slate-900'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            PROJECT_COLOR_DOTS[project.color]
                          }`}
                        />
                        <span className="text-sm font-bold text-white truncate">
                          {project.name}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProject(project);
                            setShowProjectModal(true);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          title="Edit project"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProject(project.id);
                            const nextSel =
                              selectedProjectId === project.id ? 'all' : selectedProjectId;
                            setSelectedProjectId(nextSel);
                            await refreshAll(nextSel);
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Delete project"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                          PROJECT_STATUS_STYLES[project.status]
                        }`}
                      >
                        {project.status.replace('_', ' ')}
                      </span>
                      {project.target_date && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                          <Calendar className="h-3 w-3" />
                          {project.target_date}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span>
                        {project.done_tasks}/{project.total_tasks} done
                      </span>
                      <span className="text-slate-200 font-semibold">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          {/* Selected Project Details + Filters + View Switcher */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {selectedProject && (
                  <span
                    className={`h-3 w-3 rounded-full shrink-0 ${
                      PROJECT_COLOR_DOTS[selectedProject.color]
                    }`}
                  />
                )}
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  {selectedProject ? selectedProject.name : 'All Projects Board'}
                </h2>
              </div>
              {selectedProject?.description && (
                <p className="mt-0.5 text-xs text-slate-400">{selectedProject.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search tasks or #tags..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 pl-9 pr-3 py-1.5 text-xs sm:text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
                className="rounded-xl border border-white/10 bg-slate-950 px-3 py-1.5 text-xs text-slate-200"
              >
                <option value="all">All Priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <div className="inline-flex rounded-xl border border-white/10 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('kanban')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    viewMode === 'kanban'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Kanban className="h-3.5 w-3.5" />
                  Kanban
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    viewMode === 'list'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  List
                </button>
              </div>
            </div>
          </div>

          {/* Kanban Board or List View */}
          {viewMode === 'kanban' ? (
            <KanbanBoard
              tasks={visibleTasks}
              showProjectBadge={selectedProjectId === 'all'}
              todayIso={todayIso}
              onSelectTask={(task) => {
                setEditingTask(task);
                setShowTaskModal(true);
              }}
              onAddTaskInColumn={(status) => openCreateTask(status)}
              onMoveTask={handleMoveTask}
            />
          ) : (
            <TaskListView
              tasks={visibleTasks}
              showProjectBadge={selectedProjectId === 'all'}
              todayIso={todayIso}
              onSelectTask={(task) => {
                setEditingTask(task);
                setShowTaskModal(true);
              }}
              onAddTaskInColumn={(status) => openCreateTask(status)}
              onMoveTask={handleMoveTask}
            />
          )}
        </>
      )}

      {/* Modals */}
      {showProjectModal && (
        <ProjectModal
          initialProject={editingProject}
          onClose={() => {
            setShowProjectModal(false);
            setEditingProject(null);
          }}
          onSave={async (payload) => {
            if (editingProject) {
              await updateProject(editingProject.id, payload);
              await refreshAll();
            } else {
              const created = await createProject(payload);
              setSelectedProjectId(created.id);
              await refreshAll(created.id);
            }
          }}
        />
      )}

      {showTaskModal && projects.length > 0 && (
        <TaskDetailModal
          projects={projects}
          defaultProjectId={
            selectedProjectId === 'all' ? projects[0].id : selectedProjectId
          }
          defaultStatus={newTaskDefaultStatus}
          initialTask={editingTask}
          onClose={() => {
            setShowTaskModal(false);
            setEditingTask(null);
          }}
          onCreateTask={async (projectId, payload) => {
            await createProjectTask(projectId, payload);
            await refreshAll();
          }}
          onUpdateTask={async (taskId, payload) => {
            await updateProjectTask(taskId, payload);
            await refreshAll();
          }}
          onDeleteTask={async (taskId) => {
            await deleteProjectTask(taskId);
            await refreshAll();
          }}
          onAddSubtask={async (taskId, title) => {
            const st = await createSubtask(taskId, title);
            await refreshAll();
            return st;
          }}
          onToggleSubtask={async (subtaskId, completed) => {
            const st = await updateSubtask(subtaskId, { completed });
            await refreshAll();
            return st;
          }}
          onDeleteSubtask={async (subtaskId) => {
            await deleteSubtask(subtaskId);
            await refreshAll();
          }}
        />
      )}
    </div>
  );
}
