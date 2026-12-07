import { Router } from 'express';
import { pool } from '../db.js';

export const todosRouter = Router();

const VALID_PRIORITIES = new Set(['low', 'medium', 'high']);

function isValidDateOrNull(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

todosRouter.get('/summary', async (req, res) => {
  const today =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().slice(0, 10);

  try {
    const result = await pool.query(
      `
      SELECT
        COUNT(*)::int AS total_todos,
        COUNT(*) FILTER (WHERE completed = FALSE)::int AS open_todos,
        COUNT(*) FILTER (WHERE completed = FALSE AND due_date = $1::date)::int AS due_today,
        COUNT(*) FILTER (WHERE completed = FALSE AND due_date < $1::date)::int AS overdue
      FROM todos
      `,
      [today]
    );
    res.json({ summary: result.rows[0] });
  } catch (err) {
    console.error('Failed to fetch todos summary:', err);
    res.status(500).json({ error: 'Failed to load todos summary' });
  }
});

todosRouter.get('/', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        title,
        completed,
        priority,
        to_char(due_date, 'YYYY-MM-DD') AS due_date,
        category,
        notes,
        completed_at,
        created_at,
        updated_at
      FROM todos
      ORDER BY
        completed ASC,
        due_date ASC NULLS LAST,
        CASE priority
          WHEN 'high' THEN 1
          WHEN 'medium' THEN 2
          ELSE 3
        END,
        created_at DESC
    `);
    res.json({ todos: result.rows });
  } catch (err) {
    console.error('Failed to load todos:', err);
    res.status(500).json({ error: 'Failed to load todos' });
  }
});

todosRouter.post('/', async (req, res) => {
  const {
    title,
    priority = 'medium',
    due_date = null,
    category = 'Personal',
    notes = null,
  } = req.body ?? {};

  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Todo title is required' });
    return;
  }

  const safePriority = VALID_PRIORITIES.has(priority) ? priority : 'medium';
  const safeDueDate = isValidDateOrNull(due_date);

  try {
    const result = await pool.query(
      `
      INSERT INTO todos (title, priority, due_date, category, notes)
      VALUES ($1, $2, $3::date, $4, $5)
      RETURNING
        id, title, completed, priority,
        to_char(due_date, 'YYYY-MM-DD') AS due_date,
        category, notes, completed_at, created_at, updated_at
      `,
      [
        title.trim(),
        safePriority,
        safeDueDate,
        typeof category === 'string' && category.trim() ? category.trim() : 'Personal',
        typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      ]
    );
    res.status(201).json({ todo: result.rows[0] });
  } catch (err) {
    console.error('Failed to create todo:', err);
    res.status(500).json({ error: 'Failed to create todo' });
  }
});

// Clear all completed todos
todosRouter.delete('/completed/clear', async (_req, res) => {
  try {
    const result = await pool.query('DELETE FROM todos WHERE completed = TRUE');
    res.json({ deleted_count: result.rowCount ?? 0 });
  } catch (err) {
    console.error('Failed to clear completed todos:', err);
    res.status(500).json({ error: 'Failed to clear completed todos' });
  }
});

todosRouter.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid todo id' });
    return;
  }

  const { title, completed, priority, due_date, category, notes } = req.body ?? {};

  try {
    const existingRes = await pool.query('SELECT * FROM todos WHERE id = $1', [id]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Todo not found' });
      return;
    }
    const cur = existingRes.rows[0];
    const nextCompleted = typeof completed === 'boolean' ? completed : cur.completed;
    const nextDueDate = due_date === undefined ? cur.due_date : isValidDateOrNull(due_date);

    const result = await pool.query(
      `
      UPDATE todos
      SET
        title = $1,
        completed = $2,
        priority = $3,
        due_date = $4::date,
        category = $5,
        notes = $6,
        completed_at = CASE
          WHEN $2 = TRUE AND completed = FALSE THEN NOW()
          WHEN $2 = FALSE THEN NULL
          ELSE completed_at
        END,
        updated_at = NOW()
      WHERE id = $7
      RETURNING
        id, title, completed, priority,
        to_char(due_date, 'YYYY-MM-DD') AS due_date,
        category, notes, completed_at, created_at, updated_at
      `,
      [
        typeof title === 'string' && title.trim() ? title.trim() : cur.title,
        nextCompleted,
        typeof priority === 'string' && VALID_PRIORITIES.has(priority) ? priority : cur.priority,
        nextDueDate,
        typeof category === 'string' && category.trim() ? category.trim() : cur.category,
        notes === undefined
          ? cur.notes
          : typeof notes === 'string' && notes.trim()
            ? notes.trim()
            : null,
        id,
      ]
    );
    res.json({ todo: result.rows[0] });
  } catch (err) {
    console.error('Failed to update todo:', err);
    res.status(500).json({ error: 'Failed to update todo' });
  }
});

todosRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid todo id' });
    return;
  }

  try {
    await pool.query('DELETE FROM todos WHERE id = $1', [id]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete todo:', err);
    res.status(500).json({ error: 'Failed to delete todo' });
  }
});
