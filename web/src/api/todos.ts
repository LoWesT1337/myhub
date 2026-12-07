export type TodoPriority = 'low' | 'medium' | 'high';

export interface TodoItem {
  id: number;
  title: string;
  completed: boolean;
  priority: TodoPriority;
  due_date: string | null;
  category: string;
  notes: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TodosSummary {
  total_todos: number;
  open_todos: number;
  due_today: number;
  overdue: number;
}

export async function fetchTodosSummary(date: string): Promise<TodosSummary> {
  const res = await fetch(`/api/todos/summary?date=${encodeURIComponent(date)}`);
  if (!res.ok) throw new Error('Failed to load todos summary');
  const data = await res.json();
  return data.summary;
}

export async function fetchTodos(): Promise<TodoItem[]> {
  const res = await fetch('/api/todos');
  if (!res.ok) throw new Error('Failed to load todos');
  const data = await res.json();
  return data.todos;
}

export async function createTodo(payload: {
  title: string;
  priority: TodoPriority;
  due_date?: string | null;
  category?: string;
  notes?: string | null;
}): Promise<TodoItem> {
  const res = await fetch('/api/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create todo');
  const data = await res.json();
  return data.todo;
}

export async function updateTodo(
  id: number,
  payload: Partial<{
    title: string;
    completed: boolean;
    priority: TodoPriority;
    due_date: string | null;
    category: string;
    notes: string | null;
  }>
): Promise<TodoItem> {
  const res = await fetch(`/api/todos/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update todo');
  const data = await res.json();
  return data.todo;
}

export async function deleteTodo(id: number): Promise<void> {
  const res = await fetch(`/api/todos/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete todo');
}

export async function clearCompletedTodos(): Promise<number> {
  const res = await fetch('/api/todos/completed/clear', { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to clear completed todos');
  const data = await res.json();
  return data.deleted_count;
}
