import { Router } from 'express';
import { pool } from '../db.js';

export const notesRouter = Router();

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
  return out.slice(0, 10);
}

notesRouter.get('/summary', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE archived = FALSE)::int AS total_notes,
        COUNT(*) FILTER (WHERE archived = FALSE AND pinned = TRUE)::int AS pinned_notes
      FROM notes
    `);
    res.json({ summary: result.rows[0] });
  } catch (err) {
    console.error('Failed to fetch notes summary:', err);
    res.status(500).json({ error: 'Failed to load notes summary' });
  }
});

notesRouter.get('/', async (req, res) => {
  const archived = req.query.archived === 'true';
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

  const conditions: string[] = ['archived = $1'];
  const params: unknown[] = [archived];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(title ILIKE $${params.length} OR content ILIKE $${params.length})`);
  }
  if (category && category !== 'all') {
    params.push(category);
    conditions.push(`LOWER(category) = LOWER($${params.length})`);
  }

  try {
    const result = await pool.query(
      `
      SELECT id, title, content, category, tags, pinned, archived, created_at, updated_at
      FROM notes
      WHERE ${conditions.join(' AND ')}
      ORDER BY pinned DESC, updated_at DESC, id DESC
      `,
      params
    );
    res.json({
      notes: result.rows.map((n) => ({
        ...n,
        tags: Array.isArray(n.tags) ? n.tags : [],
      })),
    });
  } catch (err) {
    console.error('Failed to load notes:', err);
    res.status(500).json({ error: 'Failed to load notes' });
  }
});

notesRouter.post('/', async (req, res) => {
  const {
    title,
    content = '',
    category = 'General',
    tags = [],
    pinned = false,
  } = req.body ?? {};

  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Note title is required' });
    return;
  }

  const safeTags = normalizeTags(tags);

  try {
    const result = await pool.query(
      `
      INSERT INTO notes (title, content, category, tags, pinned)
      VALUES ($1, $2, $3, $4::jsonb, $5)
      RETURNING id, title, content, category, tags, pinned, archived, created_at, updated_at
      `,
      [
        title.trim(),
        typeof content === 'string' ? content : '',
        typeof category === 'string' && category.trim() ? category.trim() : 'General',
        JSON.stringify(safeTags),
        Boolean(pinned),
      ]
    );
    res.status(201).json({
      note: {
        ...result.rows[0],
        tags: safeTags,
      },
    });
  } catch (err) {
    console.error('Failed to create note:', err);
    res.status(500).json({ error: 'Failed to create note' });
  }
});

notesRouter.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid note id' });
    return;
  }

  const { title, content, category, tags, pinned, archived } = req.body ?? {};

  try {
    const existingRes = await pool.query('SELECT * FROM notes WHERE id = $1', [id]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }
    const cur = existingRes.rows[0];
    const nextTags = tags === undefined ? cur.tags : normalizeTags(tags);

    const result = await pool.query(
      `
      UPDATE notes
      SET
        title = $1,
        content = $2,
        category = $3,
        tags = $4::jsonb,
        pinned = $5,
        archived = $6,
        updated_at = NOW()
      WHERE id = $7
      RETURNING id, title, content, category, tags, pinned, archived, created_at, updated_at
      `,
      [
        typeof title === 'string' && title.trim() ? title.trim() : cur.title,
        typeof content === 'string' ? content : cur.content,
        typeof category === 'string' && category.trim() ? category.trim() : cur.category,
        JSON.stringify(nextTags),
        typeof pinned === 'boolean' ? pinned : cur.pinned,
        typeof archived === 'boolean' ? archived : cur.archived,
        id,
      ]
    );

    res.json({
      note: {
        ...result.rows[0],
        tags: Array.isArray(result.rows[0].tags) ? result.rows[0].tags : [],
      },
    });
  } catch (err) {
    console.error('Failed to update note:', err);
    res.status(500).json({ error: 'Failed to update note' });
  }
});

notesRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid note id' });
    return;
  }

  try {
    await pool.query('DELETE FROM notes WHERE id = $1', [id]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete note:', err);
    res.status(500).json({ error: 'Failed to delete note' });
  }
});
