import { Router } from 'express';
import { pool } from '../db.js';

export const projectsRouter = Router();

const VALID_PROJECT_STATUSES = new Set(['planned', 'active', 'on_hold', 'completed']);
const VALID_TASK_STATUSES = new Set(['backlog', 'todo', 'in_progress', 'review', 'done']);
const VALID_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const VALID_COLORS = new Set(['indigo', 'emerald', 'amber', 'rose', 'cyan', 'violet']);

function isValidDateOrNull(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const trimmed = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, 30);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      out.push(cleaned);
    }
  }
  return out.slice(0, 8);
}

// Summary for Home page
projectsRouter.get('/summary', async (_req, res) => {
  try {
    const [projRes, taskRes] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_projects,
          COUNT(*) FILTER (WHERE status = 'active')::int AS active_projects
        FROM projects
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total_tasks,
          COUNT(*) FILTER (WHERE status <> 'done')::int AS open_tasks,
          COUNT(*) FILTER (WHERE status = 'in_progress' OR status = 'review')::int AS in_flight_tasks
        FROM project_tasks
      `),
    ]);

    res.json({
      summary: {
        ...projRes.rows[0],
        ...taskRes.rows[0],
      },
    });
  } catch (err) {
    console.error('Failed to fetch projects summary:', err);
    res.status(500).json({ error: 'Failed to load projects summary' });
  }
});

// List all projects with task progress counts
projectsRouter.get('/', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id,
        p.name,
        p.description,
        p.status,
        p.color,
        to_char(p.target_date, 'YYYY-MM-DD') AS target_date,
        p.created_at,
        p.updated_at,
        COUNT(t.id)::int AS total_tasks,
        COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS done_tasks
      FROM projects p
      LEFT JOIN project_tasks t ON t.project_id = p.id
      GROUP BY p.id
      ORDER BY
        CASE p.status
          WHEN 'active' THEN 1
          WHEN 'planned' THEN 2
          WHEN 'on_hold' THEN 3
          ELSE 4
        END,
        p.updated_at DESC,
        p.id DESC
    `);
    res.json({ projects: result.rows });
  } catch (err) {
    console.error('Failed to fetch projects:', err);
    res.status(500).json({ error: 'Failed to load projects' });
  }
});

// Create project
projectsRouter.post('/', async (req, res) => {
  const {
    name,
    description = null,
    status = 'active',
    color = 'indigo',
    target_date = null,
  } = req.body ?? {};

  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Project name is required' });
    return;
  }

  const safeStatus = VALID_PROJECT_STATUSES.has(status) ? status : 'active';
  const safeColor = VALID_COLORS.has(color) ? color : 'indigo';
  const safeDate = isValidDateOrNull(target_date);

  try {
    const result = await pool.query(
      `
      INSERT INTO projects (name, description, status, color, target_date)
      VALUES ($1, $2, $3, $4, $5::date)
      RETURNING
        id, name, description, status, color,
        to_char(target_date, 'YYYY-MM-DD') AS target_date,
        created_at, updated_at,
        0::int AS total_tasks,
        0::int AS done_tasks
      `,
      [
        name.trim(),
        typeof description === 'string' && description.trim() ? description.trim() : null,
        safeStatus,
        safeColor,
        safeDate,
      ]
    );
    res.status(201).json({ project: result.rows[0] });
  } catch (err) {
    console.error('Failed to create project:', err);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// List tasks (all projects or filtered by ?projectId=) with nested subtasks
projectsRouter.get('/tasks', async (req, res) => {
  const projectIdRaw = req.query.projectId;
  const projectId =
    typeof projectIdRaw === 'string' && /^\d+$/.test(projectIdRaw) ? Number(projectIdRaw) : null;

  try {
    const tasksRes = await pool.query(
      `
      SELECT
        t.id,
        t.project_id,
        p.name AS project_name,
        p.color AS project_color,
        t.title,
        t.description,
        t.status,
        t.priority,
        to_char(t.due_date, 'YYYY-MM-DD') AS due_date,
        t.tags,
        t.sort_order::int,
        t.created_at,
        t.updated_at
      FROM project_tasks t
      JOIN projects p ON p.id = t.project_id
      ${projectId !== null ? 'WHERE t.project_id = $1' : ''}
      ORDER BY t.sort_order ASC, t.created_at ASC, t.id ASC
      `,
      projectId !== null ? [projectId] : []
    );

    const taskIds = tasksRes.rows.map((t) => t.id);
    const subtasksByTask: Record<number, unknown[]> = {};

    if (taskIds.length > 0) {
      const subRes = await pool.query(
        `
        SELECT id, task_id, title, completed, sort_order::int, created_at
        FROM project_subtasks
        WHERE task_id = ANY($1::int[])
        ORDER BY sort_order ASC, id ASC
        `,
        [taskIds]
      );
      for (const s of subRes.rows) {
        if (!subtasksByTask[s.task_id]) subtasksByTask[s.task_id] = [];
        subtasksByTask[s.task_id].push(s);
      }
    }

    const tasks = tasksRes.rows.map((t) => ({
      ...t,
      tags: Array.isArray(t.tags) ? t.tags : [],
      subtasks: subtasksByTask[t.id] ?? [],
    }));

    res.json({ tasks });
  } catch (err) {
    console.error('Failed to load project tasks:', err);
    res.status(500).json({ error: 'Failed to load tasks' });
  }
});

// Update task
projectsRouter.patch('/tasks/:taskId', async (req, res) => {
  const taskId = Number(req.params.taskId);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  const { title, description, status, priority, due_date, tags, sort_order, project_id } =
    req.body ?? {};

  try {
    const existingRes = await pool.query('SELECT * FROM project_tasks WHERE id = $1', [taskId]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    const cur = existingRes.rows[0];

    const nextDueDate =
      due_date === undefined ? cur.due_date : isValidDateOrNull(due_date);

    const updatedRes = await pool.query(
      `
      UPDATE project_tasks
      SET
        project_id = $1,
        title = $2,
        description = $3,
        status = $4,
        priority = $5,
        due_date = $6::date,
        tags = $7::jsonb,
        sort_order = $8,
        updated_at = NOW()
      WHERE id = $9
      RETURNING
        id, project_id, title, description, status, priority,
        to_char(due_date, 'YYYY-MM-DD') AS due_date,
        tags, sort_order::int, created_at, updated_at
      `,
      [
        typeof project_id === 'number' && project_id > 0 ? project_id : cur.project_id,
        typeof title === 'string' && title.trim() ? title.trim() : cur.title,
        description === undefined
          ? cur.description
          : typeof description === 'string' && description.trim()
            ? description.trim()
            : null,
        typeof status === 'string' && VALID_TASK_STATUSES.has(status) ? status : cur.status,
        typeof priority === 'string' && VALID_PRIORITIES.has(priority) ? priority : cur.priority,
        nextDueDate,
        JSON.stringify(tags === undefined ? cur.tags : normalizeTags(tags)),
        typeof sort_order === 'number' ? Math.round(sort_order) : cur.sort_order,
        taskId,
      ]
    );

    const [projRes, subRes] = await Promise.all([
      pool.query('SELECT name, color FROM projects WHERE id = $1', [updatedRes.rows[0].project_id]),
      pool.query(
        `
        SELECT id, task_id, title, completed, sort_order::int, created_at
        FROM project_subtasks
        WHERE task_id = $1
        ORDER BY sort_order ASC, id ASC
        `,
        [taskId]
      ),
    ]);

    await pool.query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [
      updatedRes.rows[0].project_id,
    ]);

    res.json({
      task: {
        ...updatedRes.rows[0],
        project_name: projRes.rows[0]?.name ?? '',
        project_color: projRes.rows[0]?.color ?? 'indigo',
        tags: Array.isArray(updatedRes.rows[0].tags) ? updatedRes.rows[0].tags : [],
        subtasks: subRes.rows,
      },
    });
  } catch (err) {
    console.error('Failed to update task:', err);
    res.status(500).json({ error: 'Failed to update task' });
  }
});

// Delete task
projectsRouter.delete('/tasks/:taskId', async (req, res) => {
  const taskId = Number(req.params.taskId);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    res.status(400).json({ error: 'Invalid task id' });
    return;
  }

  try {
    await pool.query('DELETE FROM project_tasks WHERE id = $1', [taskId]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete task:', err);
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

// Add subtask
projectsRouter.post('/tasks/:taskId/subtasks', async (req, res) => {
  const taskId = Number(req.params.taskId);
  const { title } = req.body ?? {};
  if (!Number.isInteger(taskId) || taskId <= 0 || typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Valid task id and subtask title are required' });
    return;
  }

  try {
    const maxOrderRes = await pool.query<{ max_order: number }>(
      'SELECT COALESCE(MAX(sort_order), -1)::int AS max_order FROM project_subtasks WHERE task_id = $1',
      [taskId]
    );
    const result = await pool.query(
      `
      INSERT INTO project_subtasks (task_id, title, sort_order)
      VALUES ($1, $2, $3)
      RETURNING id, task_id, title, completed, sort_order::int, created_at
      `,
      [taskId, title.trim(), maxOrderRes.rows[0].max_order + 1]
    );
    res.status(201).json({ subtask: result.rows[0] });
  } catch (err) {
    console.error('Failed to create subtask:', err);
    res.status(500).json({ error: 'Failed to create subtask' });
  }
});

// Update subtask (toggle completed or rename)
projectsRouter.patch('/subtasks/:subtaskId', async (req, res) => {
  const subtaskId = Number(req.params.subtaskId);
  if (!Number.isInteger(subtaskId) || subtaskId <= 0) {
    res.status(400).json({ error: 'Invalid subtask id' });
    return;
  }

  const { title, completed } = req.body ?? {};

  try {
    const existingRes = await pool.query('SELECT * FROM project_subtasks WHERE id = $1', [
      subtaskId,
    ]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Subtask not found' });
      return;
    }
    const cur = existingRes.rows[0];

    const result = await pool.query(
      `
      UPDATE project_subtasks
      SET title = $1, completed = $2
      WHERE id = $3
      RETURNING id, task_id, title, completed, sort_order::int, created_at
      `,
      [
        typeof title === 'string' && title.trim() ? title.trim() : cur.title,
        typeof completed === 'boolean' ? completed : cur.completed,
        subtaskId,
      ]
    );
    res.json({ subtask: result.rows[0] });
  } catch (err) {
    console.error('Failed to update subtask:', err);
    res.status(500).json({ error: 'Failed to update subtask' });
  }
});

// Delete subtask
projectsRouter.delete('/subtasks/:subtaskId', async (req, res) => {
  const subtaskId = Number(req.params.subtaskId);
  if (!Number.isInteger(subtaskId) || subtaskId <= 0) {
    res.status(400).json({ error: 'Invalid subtask id' });
    return;
  }

  try {
    await pool.query('DELETE FROM project_subtasks WHERE id = $1', [subtaskId]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete subtask:', err);
    res.status(500).json({ error: 'Failed to delete subtask' });
  }
});

// Create task inside a project
projectsRouter.post('/:projectId/tasks', async (req, res) => {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    res.status(400).json({ error: 'Invalid project id' });
    return;
  }

  const {
    title,
    description = null,
    status = 'todo',
    priority = 'medium',
    due_date = null,
    tags = [],
    subtasks = [],
  } = req.body ?? {};

  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Task title is required' });
    return;
  }

  const safeStatus = VALID_TASK_STATUSES.has(status) ? status : 'todo';
  const safePriority = VALID_PRIORITIES.has(priority) ? priority : 'medium';
  const safeDueDate = isValidDateOrNull(due_date);
  const safeTags = normalizeTags(tags);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const projRes = await client.query('SELECT id, name, color FROM projects WHERE id = $1', [
      projectId,
    ]);
    if (projRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const orderRes = await client.query<{ max_order: number }>(
      'SELECT COALESCE(MAX(sort_order), -1)::int AS max_order FROM project_tasks WHERE project_id = $1 AND status = $2',
      [projectId, safeStatus]
    );

    const taskRes = await client.query(
      `
      INSERT INTO project_tasks (
        project_id, title, description, status, priority, due_date, tags, sort_order
      )
      VALUES ($1, $2, $3, $4, $5, $6::date, $7::jsonb, $8)
      RETURNING
        id, project_id, title, description, status, priority,
        to_char(due_date, 'YYYY-MM-DD') AS due_date,
        tags, sort_order::int, created_at, updated_at
      `,
      [
        projectId,
        title.trim(),
        typeof description === 'string' && description.trim() ? description.trim() : null,
        safeStatus,
        safePriority,
        safeDueDate,
        JSON.stringify(safeTags),
        orderRes.rows[0].max_order + 1,
      ]
    );

    const insertedSubtasks = [];
    if (Array.isArray(subtasks)) {
      let sIdx = 0;
      for (const st of subtasks) {
        const stTitle = typeof st === 'string' ? st.trim() : typeof st?.title === 'string' ? st.title.trim() : '';
        if (!stTitle) continue;
        const stRes = await client.query(
          `
          INSERT INTO project_subtasks (task_id, title, completed, sort_order)
          VALUES ($1, $2, $3, $4)
          RETURNING id, task_id, title, completed, sort_order::int, created_at
          `,
          [taskRes.rows[0].id, stTitle, Boolean(typeof st === 'object' && st?.completed), sIdx++]
        );
        insertedSubtasks.push(stRes.rows[0]);
      }
    }

    await client.query('UPDATE projects SET updated_at = NOW() WHERE id = $1', [projectId]);
    await client.query('COMMIT');

    res.status(201).json({
      task: {
        ...taskRes.rows[0],
        project_name: projRes.rows[0].name,
        project_color: projRes.rows[0].color,
        tags: safeTags,
        subtasks: insertedSubtasks,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Failed to create task:', err);
    res.status(500).json({ error: 'Failed to create task' });
  } finally {
    client.release();
  }
});

// Update project
projectsRouter.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid project id' });
    return;
  }

  const { name, description, status, color, target_date } = req.body ?? {};

  try {
    const existingRes = await pool.query('SELECT * FROM projects WHERE id = $1', [id]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const cur = existingRes.rows[0];
    const nextTargetDate =
      target_date === undefined ? cur.target_date : isValidDateOrNull(target_date);

    const updatedRes = await pool.query(
      `
      UPDATE projects
      SET
        name = $1,
        description = $2,
        status = $3,
        color = $4,
        target_date = $5::date,
        updated_at = NOW()
      WHERE id = $6
      RETURNING
        id, name, description, status, color,
        to_char(target_date, 'YYYY-MM-DD') AS target_date,
        created_at, updated_at
      `,
      [
        typeof name === 'string' && name.trim() ? name.trim() : cur.name,
        description === undefined
          ? cur.description
          : typeof description === 'string' && description.trim()
            ? description.trim()
            : null,
        typeof status === 'string' && VALID_PROJECT_STATUSES.has(status) ? status : cur.status,
        typeof color === 'string' && VALID_COLORS.has(color) ? color : cur.color,
        nextTargetDate,
        id,
      ]
    );

    const countsRes = await pool.query(
      `
      SELECT
        COUNT(*)::int AS total_tasks,
        COUNT(*) FILTER (WHERE status = 'done')::int AS done_tasks
      FROM project_tasks
      WHERE project_id = $1
      `,
      [id]
    );

    res.json({
      project: {
        ...updatedRes.rows[0],
        ...countsRes.rows[0],
      },
    });
  } catch (err) {
    console.error('Failed to update project:', err);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// Delete project
projectsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid project id' });
    return;
  }

  try {
    await pool.query('DELETE FROM projects WHERE id = $1', [id]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete project:', err);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});
