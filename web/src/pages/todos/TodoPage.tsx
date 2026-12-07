import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearCompletedTodos,
  createTodo,
  deleteTodo,
  fetchTodos,
  updateTodo,
  type TodoItem,
  type TodoPriority,
} from '../../api/todos';

interface TodoPageProps {
  onSummaryUpdated?: () => void;
}

const PRIORITY_BADGE: Record<TodoPriority, string> = {
  low: 'bg-slate-700/60 text-slate-300 border-slate-600/50',
  medium: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  high: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

const DEFAULT_CATEGORIES = ['Personal', 'Errands', 'Home', 'Work', 'Shopping'];

function getIsoOffset(daysFromToday: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromToday);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function TodoPage({ onSummaryUpdated }: TodoPageProps) {
  const todayIso = useMemo(() => getIsoOffset(0), []);
  const tomorrowIso = useMemo(() => getIsoOffset(1), []);

  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [filter, setFilter] = useState<'active' | 'today' | 'overdue' | 'completed' | 'all'>(
    'active'
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Quick add form
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<TodoPriority>('medium');
  const [newDueDate, setNewDueDate] = useState('');
  const [newCategory, setNewCategory] = useState('Personal');
  const [adding, setAdding] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPriority, setEditPriority] = useState<TodoPriority>('medium');
  const [editDueDate, setEditDueDate] = useState('');
  const [editCategory, setEditCategory] = useState('Personal');
  const [editNotes, setEditNotes] = useState('');

  const [loading, setLoading] = useState(true);

  const loadTodos = useCallback(async () => {
    const loaded = await fetchTodos();
    setTodos(loaded);
  }, []);

  useEffect(() => {
    loadTodos().finally(() => setLoading(false));
  }, [loadTodos]);

  const refreshAll = async () => {
    await loadTodos();
    onSummaryUpdated?.();
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAdding(true);
    try {
      await createTodo({
        title: newTitle.trim(),
        priority: newPriority,
        due_date: newDueDate.trim() ? newDueDate.trim() : null,
        category: newCategory.trim() || 'Personal',
      });
      setNewTitle('');
      await refreshAll();
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (todo: TodoItem) => {
    setEditingId(todo.id);
    setEditTitle(todo.title);
    setEditPriority(todo.priority);
    setEditDueDate(todo.due_date ?? '');
    setEditCategory(todo.category);
    setEditNotes(todo.notes ?? '');
  };

  const saveEdit = async (id: number) => {
    if (!editTitle.trim()) return;
    await updateTodo(id, {
      title: editTitle.trim(),
      priority: editPriority,
      due_date: editDueDate.trim() ? editDueDate.trim() : null,
      category: editCategory.trim() || 'Personal',
      notes: editNotes.trim() ? editNotes.trim() : null,
    });
    setEditingId(null);
    await refreshAll();
  };

  const counts = useMemo(() => {
    const active = todos.filter((t) => !t.completed).length;
    const completed = todos.filter((t) => t.completed).length;
    const today = todos.filter((t) => !t.completed && t.due_date === todayIso).length;
    const overdue = todos.filter((t) => !t.completed && t.due_date && t.due_date < todayIso).length;
    return { all: todos.length, active, completed, today, overdue };
  }, [todos, todayIso]);

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const t of todos) {
      if (t.category) set.add(t.category);
    }
    return Array.from(set);
  }, [todos]);

  const visibleTodos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todos.filter((t) => {
      if (filter === 'active' && t.completed) return false;
      if (filter === 'completed' && !t.completed) return false;
      if (filter === 'today' && (t.completed || t.due_date !== todayIso)) return false;
      if (filter === 'overdue' && (t.completed || !t.due_date || t.due_date >= todayIso)) {
        return false;
      }
      if (categoryFilter !== 'all' && t.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        const inTitle = t.title.toLowerCase().includes(q);
        const inNotes = Boolean(t.notes && t.notes.toLowerCase().includes(q));
        if (!inTitle && !inNotes) return false;
      }
      return true;
    });
  }, [todos, filter, categoryFilter, search, todayIso]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <CheckSquare className="h-6 w-6 text-rose-400" />
            Todo List
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Fast everyday personal checklist with due dates, priorities, and PostgreSQL sync.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-slate-200">
            <strong className="text-white">{counts.active}</strong> open
          </span>
          {counts.overdue > 0 && (
            <span className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3 py-1.5 text-rose-200">
              <strong>{counts.overdue}</strong> overdue
            </span>
          )}
        </div>
      </div>

      {/* Quick Add Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a todo item and press Enter..."
            className="flex-1 rounded-xl border border-white/10 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={adding || !newTitle.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Todo
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as TodoPriority)}
            className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="low">Low Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="high">High Priority</option>
          </select>

          <input
            type="text"
            list="todo-categories-list"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Category"
            className="w-32 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
          />
          <datalist id="todo-categories-list">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNewDueDate(todayIso)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                newDueDate === todayIso
                  ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200'
                  : 'border-white/10 bg-slate-950 text-slate-400 hover:text-white'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setNewDueDate(tomorrowIso)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                newDueDate === tomorrowIso
                  ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-200'
                  : 'border-white/10 bg-slate-950 text-slate-400 hover:text-white'
              }`}
            >
              Tomorrow
            </button>
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
            />
            {newDueDate && (
              <button
                type="button"
                onClick={() => setNewDueDate('')}
                className="text-slate-400 hover:text-white p-1"
                title="Clear date"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'active', label: `Active (${counts.active})` },
              { key: 'today', label: `Today (${counts.today})` },
              { key: 'overdue', label: `Overdue (${counts.overdue})` },
              { key: 'completed', label: `Completed (${counts.completed})` },
              { key: 'all', label: `All (${counts.all})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === tab.key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900/70 border border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search todos..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-44 rounded-xl border border-white/10 bg-slate-900/80 pl-8 pr-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {counts.completed > 0 && (
            <button
              type="button"
              onClick={async () => {
                await clearCompletedTodos();
                await refreshAll();
              }}
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              Clear Completed
            </button>
          )}
        </div>
      </div>

      {/* Todos List */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 divide-y divide-white/5 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading todos...</div>
        ) : visibleTodos.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            {filter === 'active'
              ? 'All caught up! Add a new item above whenever something comes to mind.'
              : 'No todos match this filter.'}
          </div>
        ) : (
          visibleTodos.map((todo) => {
            const isOverdue = Boolean(!todo.completed && todo.due_date && todo.due_date < todayIso);
            const isEditing = editingId === todo.id;

            if (isEditing) {
              return (
                <div key={todo.id} className="p-4 bg-slate-950/70 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="sm:col-span-2 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
                    />
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value as TodoPriority)}
                      className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                    >
                      <option value="low">Low Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="high">High Priority</option>
                    </select>
                    <input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      placeholder="Category"
                      className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Optional note..."
                      className="rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-white/10 bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(todo.id)}
                      className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      Save
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={todo.id}
                className="flex items-start justify-between gap-3 px-4 py-3.5 hover:bg-slate-800/35 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateTodo(todo.id, { completed: !todo.completed });
                      await refreshAll();
                    }}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      todo.completed
                        ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                        : 'border-slate-600 bg-slate-950 hover:border-indigo-400'
                    }`}
                    aria-label={todo.completed ? 'Mark incomplete' : 'Mark complete'}
                  >
                    {todo.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-sm font-semibold break-words ${
                        todo.completed ? 'line-through text-slate-500' : 'text-white'
                      }`}
                    >
                      {todo.title}
                    </div>
                    {todo.notes && (
                      <div className="mt-0.5 text-xs text-slate-400">{todo.notes}</div>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300 font-medium">
                        {todo.category}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          PRIORITY_BADGE[todo.priority]
                        }`}
                      >
                        {todo.priority}
                      </span>
                      {todo.due_date && (
                        <span
                          className={`inline-flex items-center gap-1 font-mono ${
                            isOverdue
                              ? 'text-rose-400 font-semibold'
                              : todo.due_date === todayIso
                                ? 'text-amber-300 font-semibold'
                                : 'text-slate-400'
                          }`}
                        >
                          <Calendar className="h-3 w-3" />
                          {todo.due_date === todayIso ? 'Today' : todo.due_date}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(todo)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    aria-label="Edit todo"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteTodo(todo.id);
                      await refreshAll();
                    }}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                    aria-label="Delete todo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
