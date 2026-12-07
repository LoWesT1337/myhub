export type ProjectStatus = 'planned' | 'active' | 'on_hold' | 'completed';
export type ProjectColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'violet';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ProjectItem {
  id: number;
  name: string;
  description: string | null;
  status: ProjectStatus;
  color: ProjectColor;
  target_date: string | null;
  total_tasks: number;
  done_tasks: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectSubtask {
  id: number;
  task_id: number;
  title: string;
  completed: boolean;
  sort_order: number;
}

export interface ProjectTask {
  id: number;
  project_id: number;
  project_name: string;
  project_color: ProjectColor;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  tags: string[];
  sort_order: number;
  subtasks: ProjectSubtask[];
  created_at: string;
  updated_at: string;
}

export interface ProjectsSummary {
  total_projects: number;
  active_projects: number;
  total_tasks: number;
  open_tasks: number;
  in_flight_tasks: number;
}

export async function fetchProjectsSummary(): Promise<ProjectsSummary> {
  const res = await fetch('/api/projects/summary');
  if (!res.ok) throw new Error('Failed to load projects summary');
  const data = await res.json();
  return data.summary;
}

export async function fetchProjects(): Promise<ProjectItem[]> {
  const res = await fetch('/api/projects');
  if (!res.ok) throw new Error('Failed to load projects');
  const data = await res.json();
  return data.projects;
}

export async function createProject(payload: {
  name: string;
  description?: string | null;
  status: ProjectStatus;
  color: ProjectColor;
  target_date?: string | null;
}): Promise<ProjectItem> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create project');
  const data = await res.json();
  return data.project;
}

export async function updateProject(
  id: number,
  payload: Partial<{
    name: string;
    description: string | null;
    status: ProjectStatus;
    color: ProjectColor;
    target_date: string | null;
  }>
): Promise<ProjectItem> {
  const res = await fetch(`/api/projects/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update project');
  const data = await res.json();
  return data.project;
}

export async function deleteProject(id: number): Promise<void> {
  const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete project');
}

export async function fetchProjectTasks(projectId?: number | null): Promise<ProjectTask[]> {
  const qs = projectId ? `?projectId=${projectId}` : '';
  const res = await fetch(`/api/projects/tasks${qs}`);
  if (!res.ok) throw new Error('Failed to load tasks');
  const data = await res.json();
  return data.tasks;
}

export async function createProjectTask(
  projectId: number,
  payload: {
    title: string;
    description?: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    due_date?: string | null;
    tags?: string[];
    subtasks?: Array<{ title: string; completed?: boolean }>;
  }
): Promise<ProjectTask> {
  const res = await fetch(`/api/projects/${projectId}/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create task');
  const data = await res.json();
  return data.task;
}

export async function updateProjectTask(
  taskId: number,
  payload: Partial<{
    project_id: number;
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    due_date: string | null;
    tags: string[];
    sort_order: number;
  }>
): Promise<ProjectTask> {
  const res = await fetch(`/api/projects/tasks/${taskId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update task');
  const data = await res.json();
  return data.task;
}

export async function deleteProjectTask(taskId: number): Promise<void> {
  const res = await fetch(`/api/projects/tasks/${taskId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete task');
}

export async function createSubtask(taskId: number, title: string): Promise<ProjectSubtask> {
  const res = await fetch(`/api/projects/tasks/${taskId}/subtasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  if (!res.ok) throw new Error('Failed to add subtask');
  const data = await res.json();
  return data.subtask;
}

export async function updateSubtask(
  subtaskId: number,
  payload: Partial<{ title: string; completed: boolean }>
): Promise<ProjectSubtask> {
  const res = await fetch(`/api/projects/subtasks/${subtaskId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update subtask');
  const data = await res.json();
  return data.subtask;
}

export async function deleteSubtask(subtaskId: number): Promise<void> {
  const res = await fetch(`/api/projects/subtasks/${subtaskId}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete subtask');
}
