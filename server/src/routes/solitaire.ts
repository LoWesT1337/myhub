import { Router } from 'express';
import { pool } from '../db.js';

export const solitaireRouter = Router();

solitaireRouter.get('/puzzles', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id,
        p.slug,
        p.title,
        p.pack,
        p.difficulty,
        p.foundation_slots,
        p.tableau_columns,
        p.move_limit,
        p.categories,
        COALESCE(COUNT(r.id) FILTER (WHERE r.won = TRUE), 0)::int AS wins_count,
        COALESCE(COUNT(r.id), 0)::int AS plays_count,
        MIN(r.moves_used) FILTER (WHERE r.won = TRUE)::int AS best_moves
      FROM solitaire_puzzles p
      LEFT JOIN solitaire_runs r ON r.puzzle_id = p.id
      GROUP BY p.id
      ORDER BY
        CASE p.difficulty
          WHEN 'easy' THEN 1
          WHEN 'medium' THEN 2
          WHEN 'hard' THEN 3
          ELSE 4
        END,
        p.id ASC
    `);
    res.json({ puzzles: result.rows });
  } catch (err) {
    console.error('Failed to fetch puzzles:', err);
    res.status(500).json({ error: 'Failed to load puzzles' });
  }
});

solitaireRouter.get('/stats', async (_req, res) => {
  try {
    const summaryResult = await pool.query(`
      SELECT
        COUNT(*)::int AS total_runs,
        COUNT(*) FILTER (WHERE won = TRUE)::int AS total_wins,
        COUNT(DISTINCT puzzle_id) FILTER (WHERE won = TRUE)::int AS puzzles_solved,
        COALESCE(MIN(moves_used) FILTER (WHERE won = TRUE), 0)::int AS best_moves,
        COALESCE(ROUND(AVG(moves_used) FILTER (WHERE won = TRUE)), 0)::int AS avg_winning_moves
      FROM solitaire_runs
    `);

    const totalPuzzlesResult = await pool.query(`SELECT COUNT(*)::int AS total_puzzles FROM solitaire_puzzles`);

    const recentRunsResult = await pool.query(`
      SELECT
        r.id,
        r.puzzle_id,
        p.title AS puzzle_title,
        p.difficulty,
        r.mode,
        r.won,
        r.moves_used,
        r.hints_used,
        r.undos_used,
        r.duration_seconds,
        r.completed_at
      FROM solitaire_runs r
      JOIN solitaire_puzzles p ON p.id = r.puzzle_id
      ORDER BY r.completed_at DESC
      LIMIT 10
    `);

    // Compute current win streak from most recent runs
    const streakRows = await pool.query(`
      SELECT won FROM solitaire_runs ORDER BY completed_at DESC LIMIT 100
    `);
    let currentStreak = 0;
    for (const row of streakRows.rows) {
      if (row.won) currentStreak++;
      else break;
    }

    res.json({
      summary: {
        ...summaryResult.rows[0],
        total_puzzles: totalPuzzlesResult.rows[0].total_puzzles,
        current_streak: currentStreak,
      },
      recent_runs: recentRunsResult.rows,
    });
  } catch (err) {
    console.error('Failed to fetch stats:', err);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

solitaireRouter.post('/runs', async (req, res) => {
  const { puzzle_id, mode, won, moves_used, hints_used = 0, undos_used = 0, duration_seconds = 0 } = req.body ?? {};

  if (
    typeof puzzle_id !== 'number' ||
    (mode !== 'classic' && mode !== 'relaxed') ||
    typeof won !== 'boolean' ||
    typeof moves_used !== 'number'
  ) {
    res.status(400).json({ error: 'Invalid run payload' });
    return;
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO solitaire_runs (
        puzzle_id, mode, won, moves_used, hints_used, undos_used, duration_seconds
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
      `,
      [
        puzzle_id,
        mode,
        won,
        Math.max(0, Math.floor(moves_used)),
        Math.max(0, Math.floor(hints_used)),
        Math.max(0, Math.floor(undos_used)),
        Math.max(0, Math.floor(duration_seconds)),
      ]
    );
    res.status(201).json({ run: result.rows[0] });
  } catch (err) {
    console.error('Failed to record run:', err);
    res.status(500).json({ error: 'Failed to save run' });
  }
});
