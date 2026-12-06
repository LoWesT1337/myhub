import { pool } from './db.js';

export async function runMigrations(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS solitaire_puzzles (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      pack TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard', 'mega')),
      foundation_slots INTEGER NOT NULL,
      tableau_columns INTEGER NOT NULL,
      move_limit INTEGER NOT NULL,
      categories JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE solitaire_puzzles DROP CONSTRAINT IF EXISTS solitaire_puzzles_difficulty_check;
    ALTER TABLE solitaire_puzzles
      ADD CONSTRAINT solitaire_puzzles_difficulty_check
      CHECK (difficulty IN ('easy', 'medium', 'hard', 'mega'));

    CREATE TABLE IF NOT EXISTS solitaire_runs (
      id SERIAL PRIMARY KEY,
      puzzle_id INTEGER NOT NULL REFERENCES solitaire_puzzles(id) ON DELETE CASCADE,
      mode TEXT NOT NULL CHECK (mode IN ('classic', 'relaxed')),
      won BOOLEAN NOT NULL,
      moves_used INTEGER NOT NULL,
      hints_used INTEGER NOT NULL DEFAULT 0,
      undos_used INTEGER NOT NULL DEFAULT 0,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_solitaire_runs_puzzle_id ON solitaire_runs(puzzle_id);
    CREATE INDEX IF NOT EXISTS idx_solitaire_runs_completed_at ON solitaire_runs(completed_at DESC);
  `);
}
