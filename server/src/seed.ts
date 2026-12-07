import { pool } from './db.js';
import { PUZZLE_SEEDS } from './data/puzzles.js';
import { AUSTRIAN_STARTER_MEALS } from './data/austrianMeals.js';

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

export async function seedStarterMeals(): Promise<void> {
  const existing = await pool.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM meals');
  if (existing.rows[0].count > 0) {
    return;
  }

  for (const meal of AUSTRIAN_STARTER_MEALS) {
    await pool.query(
      `
      INSERT INTO meals (
        name, default_slot, serving_label, calories, protein_g, carbs_g, fat_g, is_favorite, notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `,
      [
        meal.name,
        meal.default_slot,
        meal.serving_label,
        meal.calories,
        meal.protein_g,
        meal.carbs_g,
        meal.fat_g,
        Boolean(meal.is_favorite),
        meal.notes ?? null,
      ]
    );
  }
}
