import { pool } from './db.js';
import { PUZZLE_SEEDS } from './data/puzzles.js';

export async function seedPuzzles(): Promise<void> {
  for (const puzzle of PUZZLE_SEEDS) {
    await pool.query(
      `
      INSERT INTO solitaire_puzzles (
        slug, title, pack, difficulty, foundation_slots, tableau_columns, move_limit, categories
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        pack = EXCLUDED.pack,
        difficulty = EXCLUDED.difficulty,
        foundation_slots = EXCLUDED.foundation_slots,
        tableau_columns = EXCLUDED.tableau_columns,
        move_limit = EXCLUDED.move_limit,
        categories = EXCLUDED.categories
      `,
      [
        puzzle.slug,
        puzzle.title,
        puzzle.pack,
        puzzle.difficulty,
        puzzle.foundation_slots,
        puzzle.tableau_columns,
        puzzle.move_limit,
        JSON.stringify(puzzle.categories),
      ]
    );
  }
}
