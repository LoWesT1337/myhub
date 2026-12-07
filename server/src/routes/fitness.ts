import { Router } from 'express';
import { pool } from '../db.js';

export const fitnessRouter = Router();

const VALID_SLOTS = new Set(['breakfast', 'lunch', 'dinner', 'snack']);
const VALID_CATEGORIES = new Set(['strength', 'cardio', 'hiit', 'mobility', 'sport', 'other']);

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidMonthString(value: string): boolean {
  return /^\d{4}-\d{2}$/.test(value);
}

// Goals
fitnessRouter.get('/goals', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        daily_calories::int,
        protein_g::int,
        carbs_g::int,
        fat_g::int,
        weekly_workouts::int,
        add_burned_to_budget,
        body_weight_kg::float8,
        updated_at
      FROM fitness_goals
      WHERE id = 1
    `);
    res.json({ goals: result.rows[0] });
  } catch (err) {
    console.error('Failed to fetch fitness goals:', err);
    res.status(500).json({ error: 'Failed to load fitness goals' });
  }
});

fitnessRouter.put('/goals', async (req, res) => {
  const {
    daily_calories,
    protein_g,
    carbs_g,
    fat_g,
    weekly_workouts,
    add_burned_to_budget,
    body_weight_kg = 80,
  } = req.body ?? {};

  if (
    typeof daily_calories !== 'number' ||
    typeof protein_g !== 'number' ||
    typeof carbs_g !== 'number' ||
    typeof fat_g !== 'number' ||
    typeof weekly_workouts !== 'number' ||
    typeof add_burned_to_budget !== 'boolean'
  ) {
    res.status(400).json({ error: 'Invalid goals payload' });
    return;
  }

  try {
    const result = await pool.query(
      `
      UPDATE fitness_goals
      SET
        daily_calories = $1,
        protein_g = $2,
        carbs_g = $3,
        fat_g = $4,
        weekly_workouts = $5,
        add_burned_to_budget = $6,
        body_weight_kg = $7,
        updated_at = NOW()
      WHERE id = 1
      RETURNING
        id,
        daily_calories::int,
        protein_g::int,
        carbs_g::int,
        fat_g::int,
        weekly_workouts::int,
        add_burned_to_budget,
        body_weight_kg::float8,
        updated_at
      `,
      [
        Math.max(500, Math.round(daily_calories)),
        Math.max(0, Math.round(protein_g)),
        Math.max(0, Math.round(carbs_g)),
        Math.max(0, Math.round(fat_g)),
        Math.max(1, Math.min(14, Math.round(weekly_workouts))),
        add_burned_to_budget,
        Math.max(30, Math.min(250, Math.round((Number(body_weight_kg) || 80) * 10) / 10)),
      ]
    );
    res.json({ goals: result.rows[0] });
  } catch (err) {
    console.error('Failed to update fitness goals:', err);
    res.status(500).json({ error: 'Failed to update fitness goals' });
  }
});

// Home page today summary
fitnessRouter.get('/summary/today', async (req, res) => {
  const dateParam = typeof req.query.date === 'string' && isValidDateString(req.query.date)
    ? req.query.date
    : new Date().toISOString().slice(0, 10);

  try {
    const [goalsRes, mealsRes, workoutsTodayRes, weeklyWorkoutsRes, mealsCountRes] =
      await Promise.all([
        pool.query(`
          SELECT daily_calories::int, protein_g::int, carbs_g::int, fat_g::int, weekly_workouts::int, add_burned_to_budget, body_weight_kg::float8
          FROM fitness_goals WHERE id = 1
        `),
        pool.query(
          `
          SELECT
            COALESCE(SUM(calories), 0)::int AS calories_in,
            COALESCE(SUM(protein_g), 0)::float8 AS protein_g,
            COALESCE(SUM(carbs_g), 0)::float8 AS carbs_g,
            COALESCE(SUM(fat_g), 0)::float8 AS fat_g
          FROM meal_logs
          WHERE log_date = $1::date
          `,
          [dateParam]
        ),
        pool.query(
          `
          SELECT
            COUNT(*) FILTER (WHERE completed = TRUE)::int AS completed_count,
            COALESCE(SUM(calories_burned) FILTER (WHERE completed = TRUE), 0)::int AS calories_burned
          FROM workout_logs
          WHERE log_date = $1::date
          `,
          [dateParam]
        ),
        pool.query(
          `
          SELECT COUNT(*)::int AS weekly_completed
          FROM workout_logs
          WHERE completed = TRUE
            AND log_date >= date_trunc('week', $1::date)::date
            AND log_date <= (date_trunc('week', $1::date)::date + INTERVAL '6 days')::date
          `,
          [dateParam]
        ),
        pool.query(`SELECT COUNT(*)::int AS meals_count FROM meals`),
      ]);

    res.json({
      date: dateParam,
      goals: goalsRes.rows[0],
      today: {
        ...mealsRes.rows[0],
        completed_workouts: workoutsTodayRes.rows[0].completed_count,
        calories_burned: workoutsTodayRes.rows[0].calories_burned,
      },
      weekly_completed_workouts: weeklyWorkoutsRes.rows[0].weekly_completed,
      meals_library_count: mealsCountRes.rows[0].meals_count,
    });
  } catch (err) {
    console.error('Failed to fetch today fitness summary:', err);
    res.status(500).json({ error: 'Failed to load summary' });
  }
});

// Calendar monthly overview
fitnessRouter.get('/calendar', async (req, res) => {
  const month =
    typeof req.query.month === 'string' && isValidMonthString(req.query.month)
      ? req.query.month
      : new Date().toISOString().slice(0, 7);

  const startDate = `${month}-01`;

  try {
    const [mealAggRes, workoutsRes] = await Promise.all([
      pool.query(
        `
        SELECT
          to_char(log_date, 'YYYY-MM-DD') AS date,
          COALESCE(SUM(calories), 0)::int AS calories_in,
          COALESCE(SUM(protein_g), 0)::float8 AS protein_g,
          COALESCE(SUM(carbs_g), 0)::float8 AS carbs_g,
          COALESCE(SUM(fat_g), 0)::float8 AS fat_g,
          COUNT(*)::int AS meal_entries
        FROM meal_logs
        WHERE log_date >= $1::date
          AND log_date < ($1::date + INTERVAL '1 month')
        GROUP BY log_date
        `,
        [startDate]
      ),
      pool.query(
        `
        SELECT
          id,
          to_char(log_date, 'YYYY-MM-DD') AS date,
          title,
          category,
          duration_minutes::int,
          calories_burned::int,
          completed
        FROM workout_logs
        WHERE log_date >= $1::date
          AND log_date < ($1::date + INTERVAL '1 month')
        ORDER BY log_date ASC, id ASC
        `,
        [startDate]
      ),
    ]);

    const dayMap: Record<
      string,
      {
        date: string;
        calories_in: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        meal_entries: number;
        calories_burned: number;
        workouts: Array<{
          id: number;
          title: string;
          category: string;
          duration_minutes: number;
          calories_burned: number;
          completed: boolean;
        }>;
      }
    > = {};

    const ensureDay = (date: string) => {
      if (!dayMap[date]) {
        dayMap[date] = {
          date,
          calories_in: 0,
          protein_g: 0,
          carbs_g: 0,
          fat_g: 0,
          meal_entries: 0,
          calories_burned: 0,
          workouts: [],
        };
      }
      return dayMap[date];
    };

    for (const row of mealAggRes.rows) {
      const entry = ensureDay(row.date);
      entry.calories_in = row.calories_in;
      entry.protein_g = row.protein_g;
      entry.carbs_g = row.carbs_g;
      entry.fat_g = row.fat_g;
      entry.meal_entries = row.meal_entries;
    }

    for (const w of workoutsRes.rows) {
      const entry = ensureDay(w.date);
      entry.workouts.push({
        id: w.id,
        title: w.title,
        category: w.category,
        duration_minutes: w.duration_minutes,
        calories_burned: w.calories_burned,
        completed: w.completed,
      });
      if (w.completed) {
        entry.calories_burned += w.calories_burned;
      }
    }

    res.json({ month, days: dayMap });
  } catch (err) {
    console.error('Failed to load calendar:', err);
    res.status(500).json({ error: 'Failed to load calendar data' });
  }
});

// Single Day Detail (Meals + Workouts with full exercises)
fitnessRouter.get('/day/:date', async (req, res) => {
  const { date } = req.params;
  if (!isValidDateString(date)) {
    res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD)' });
    return;
  }

  try {
    const [mealLogsRes, workoutsRes] = await Promise.all([
      pool.query(
        `
        SELECT
          id,
          to_char(log_date, 'YYYY-MM-DD') AS log_date,
          slot,
          meal_id,
          name,
          servings::float8,
          calories::int,
          protein_g::float8,
          carbs_g::float8,
          fat_g::float8,
          logged_at
        FROM meal_logs
        WHERE log_date = $1::date
        ORDER BY logged_at ASC, id ASC
        `,
        [date]
      ),
      pool.query(
        `
        SELECT
          id,
          to_char(log_date, 'YYYY-MM-DD') AS log_date,
          title,
          category,
          duration_minutes::int,
          calories_burned::int,
          completed,
          notes,
          created_at
        FROM workout_logs
        WHERE log_date = $1::date
        ORDER BY created_at ASC, id ASC
        `,
        [date]
      ),
    ]);

    const workoutIds = workoutsRes.rows.map((w) => w.id);
    const exercisesByWorkout: Record<number, unknown[]> = {};

    if (workoutIds.length > 0) {
      const exRes = await pool.query(
        `
        SELECT
          id,
          workout_id,
          exercise_name,
          sets::int,
          reps::int,
          weight_kg::float8,
          calories_burned::int,
          notes,
          sort_order::int
        FROM workout_exercises
        WHERE workout_id = ANY($1::int[])
        ORDER BY sort_order ASC, id ASC
        `,
        [workoutIds]
      );

      for (const ex of exRes.rows) {
        if (!exercisesByWorkout[ex.workout_id]) {
          exercisesByWorkout[ex.workout_id] = [];
        }
        exercisesByWorkout[ex.workout_id].push(ex);
      }
    }

    const workouts = workoutsRes.rows.map((w) => ({
      ...w,
      exercises: exercisesByWorkout[w.id] ?? [],
    }));

    res.json({
      date,
      meal_logs: mealLogsRes.rows,
      workouts,
    });
  } catch (err) {
    console.error('Failed to fetch day detail:', err);
    res.status(500).json({ error: 'Failed to load day details' });
  }
});

// Copy meals from source_date into :date
fitnessRouter.post('/day/:date/copy-meals', async (req, res) => {
  const { date } = req.params;
  const { source_date } = req.body ?? {};
  if (!isValidDateString(date) || typeof source_date !== 'string' || !isValidDateString(source_date)) {
    res.status(400).json({ error: 'Invalid date parameters' });
    return;
  }

  try {
    const copied = await pool.query(
      `
      INSERT INTO meal_logs (log_date, slot, meal_id, name, servings, calories, protein_g, carbs_g, fat_g)
      SELECT $1::date, slot, meal_id, name, servings, calories, protein_g, carbs_g, fat_g
      FROM meal_logs
      WHERE log_date = $2::date
      RETURNING id
      `,
      [date, source_date]
    );
    res.status(201).json({ copied_count: copied.rowCount ?? 0 });
  } catch (err) {
    console.error('Failed to copy meals:', err);
    res.status(500).json({ error: 'Failed to copy meals' });
  }
});

// Meals Library CRUD
fitnessRouter.get('/meals', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const slot = typeof req.query.slot === 'string' ? req.query.slot : '';
  const favoritesOnly = req.query.favorites === 'true';

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    conditions.push(`name ILIKE $${params.length}`);
  }
  if (slot && VALID_SLOTS.has(slot)) {
    params.push(slot);
    conditions.push(`default_slot = $${params.length}`);
  }
  if (favoritesOnly) {
    conditions.push(`is_favorite = TRUE`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `
      SELECT
        id,
        name,
        default_slot,
        serving_label,
        calories::int,
        protein_g::float8,
        carbs_g::float8,
        fat_g::float8,
        is_favorite,
        notes,
        created_at
      FROM meals
      ${whereClause}
      ORDER BY is_favorite DESC, name ASC
      `,
      params
    );
    res.json({ meals: result.rows });
  } catch (err) {
    console.error('Failed to load meals library:', err);
    res.status(500).json({ error: 'Failed to load meals' });
  }
});

fitnessRouter.post('/meals', async (req, res) => {
  const {
    name,
    default_slot = 'lunch',
    serving_label = '1 Portion',
    calories,
    protein_g = 0,
    carbs_g = 0,
    fat_g = 0,
    is_favorite = false,
    notes = null,
  } = req.body ?? {};

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    !VALID_SLOTS.has(default_slot) ||
    typeof calories !== 'number'
  ) {
    res.status(400).json({ error: 'Invalid meal payload' });
    return;
  }

  try {
    const result = await pool.query(
      `
      INSERT INTO meals (
        name, default_slot, serving_label, calories, protein_g, carbs_g, fat_g, is_favorite, notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING
        id, name, default_slot, serving_label, calories::int,
        protein_g::float8, carbs_g::float8, fat_g::float8, is_favorite, notes, created_at
      `,
      [
        name.trim(),
        default_slot,
        typeof serving_label === 'string' && serving_label.trim() ? serving_label.trim() : '1 Portion',
        Math.max(0, Math.round(calories)),
        Math.max(0, Number(protein_g) || 0),
        Math.max(0, Number(carbs_g) || 0),
        Math.max(0, Number(fat_g) || 0),
        Boolean(is_favorite),
        typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      ]
    );
    res.status(201).json({ meal: result.rows[0] });
  } catch (err) {
    console.error('Failed to create meal:', err);
    res.status(500).json({ error: 'Failed to create meal' });
  }
});

fitnessRouter.patch('/meals/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid meal id' });
    return;
  }

  const {
    name,
    default_slot,
    serving_label,
    calories,
    protein_g,
    carbs_g,
    fat_g,
    is_favorite,
    notes,
  } = req.body ?? {};

  try {
    const existingRes = await pool.query('SELECT * FROM meals WHERE id = $1', [id]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Meal not found' });
      return;
    }
    const cur = existingRes.rows[0];

    const result = await pool.query(
      `
      UPDATE meals
      SET
        name = $1,
        default_slot = $2,
        serving_label = $3,
        calories = $4,
        protein_g = $5,
        carbs_g = $6,
        fat_g = $7,
        is_favorite = $8,
        notes = $9
      WHERE id = $10
      RETURNING
        id, name, default_slot, serving_label, calories::int,
        protein_g::float8, carbs_g::float8, fat_g::float8, is_favorite, notes, created_at
      `,
      [
        typeof name === 'string' && name.trim() ? name.trim() : cur.name,
        typeof default_slot === 'string' && VALID_SLOTS.has(default_slot) ? default_slot : cur.default_slot,
        typeof serving_label === 'string' && serving_label.trim() ? serving_label.trim() : cur.serving_label,
        typeof calories === 'number' ? Math.max(0, Math.round(calories)) : cur.calories,
        typeof protein_g === 'number' ? Math.max(0, protein_g) : cur.protein_g,
        typeof carbs_g === 'number' ? Math.max(0, carbs_g) : cur.carbs_g,
        typeof fat_g === 'number' ? Math.max(0, fat_g) : cur.fat_g,
        typeof is_favorite === 'boolean' ? is_favorite : cur.is_favorite,
        notes === undefined ? cur.notes : notes,
        id,
      ]
    );
    res.json({ meal: result.rows[0] });
  } catch (err) {
    console.error('Failed to update meal:', err);
    res.status(500).json({ error: 'Failed to update meal' });
  }
});

fitnessRouter.delete('/meals/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid meal id' });
    return;
  }

  try {
    await pool.query('DELETE FROM meals WHERE id = $1', [id]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete meal:', err);
    res.status(500).json({ error: 'Failed to delete meal' });
  }
});

// Meal Logs CRUD
fitnessRouter.post('/meal-logs', async (req, res) => {
  const {
    log_date,
    slot,
    meal_id,
    servings = 1,
    name,
    calories,
    protein_g = 0,
    carbs_g = 0,
    fat_g = 0,
    save_to_library = false,
    serving_label = '1 Portion',
  } = req.body ?? {};

  if (typeof log_date !== 'string' || !isValidDateString(log_date) || !VALID_SLOTS.has(slot)) {
    res.status(400).json({ error: 'Invalid meal log date or slot' });
    return;
  }

  const mult = Math.max(0.1, Number(servings) || 1);

  try {
    let resolvedMealId: number | null = null;
    let resolvedName = typeof name === 'string' ? name.trim() : '';
    let resolvedCalories = typeof calories === 'number' ? Math.max(0, Math.round(calories * mult)) : 0;
    let resolvedProtein = Math.max(0, Math.round((Number(protein_g) || 0) * mult * 10) / 10);
    let resolvedCarbs = Math.max(0, Math.round((Number(carbs_g) || 0) * mult * 10) / 10);
    let resolvedFat = Math.max(0, Math.round((Number(fat_g) || 0) * mult * 10) / 10);

    if (typeof meal_id === 'number' && meal_id > 0) {
      const mealRes = await pool.query('SELECT * FROM meals WHERE id = $1', [meal_id]);
      if (mealRes.rowCount === 0) {
        res.status(404).json({ error: 'Referenced meal not found' });
        return;
      }
      const m = mealRes.rows[0];
      resolvedMealId = m.id;
      resolvedName = m.name;
      resolvedCalories = Math.round(Number(m.calories) * mult);
      resolvedProtein = Math.round(Number(m.protein_g) * mult * 10) / 10;
      resolvedCarbs = Math.round(Number(m.carbs_g) * mult * 10) / 10;
      resolvedFat = Math.round(Number(m.fat_g) * mult * 10) / 10;
    } else {
      if (!resolvedName || typeof calories !== 'number') {
        res.status(400).json({ error: 'Custom meal requires name and calories' });
        return;
      }
      if (save_to_library) {
        const savedMeal = await pool.query(
          `
          INSERT INTO meals (name, default_slot, serving_label, calories, protein_g, carbs_g, fat_g)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id
          `,
          [
            resolvedName,
            slot,
            typeof serving_label === 'string' && serving_label.trim() ? serving_label.trim() : '1 Portion',
            Math.max(0, Math.round(calories)),
            Math.max(0, Number(protein_g) || 0),
            Math.max(0, Number(carbs_g) || 0),
            Math.max(0, Number(fat_g) || 0),
          ]
        );
        resolvedMealId = savedMeal.rows[0].id;
      }
    }

    const result = await pool.query(
      `
      INSERT INTO meal_logs (
        log_date, slot, meal_id, name, servings, calories, protein_g, carbs_g, fat_g
      )
      VALUES ($1::date, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING
        id, to_char(log_date, 'YYYY-MM-DD') AS log_date, slot, meal_id, name,
        servings::float8, calories::int, protein_g::float8, carbs_g::float8, fat_g::float8, logged_at
      `,
      [
        log_date,
        slot,
        resolvedMealId,
        resolvedName,
        mult,
        resolvedCalories,
        resolvedProtein,
        resolvedCarbs,
        resolvedFat,
      ]
    );

    res.status(201).json({ meal_log: result.rows[0] });
  } catch (err) {
    console.error('Failed to log meal:', err);
    res.status(500).json({ error: 'Failed to log meal' });
  }
});

fitnessRouter.patch('/meal-logs/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid meal log id' });
    return;
  }

  const { servings, slot } = req.body ?? {};
  try {
    const existingRes = await pool.query('SELECT * FROM meal_logs WHERE id = $1', [id]);
    if (existingRes.rowCount === 0) {
      res.status(404).json({ error: 'Meal log not found' });
      return;
    }
    const cur = existingRes.rows[0];
    const nextSlot = typeof slot === 'string' && VALID_SLOTS.has(slot) ? slot : cur.slot;
    const nextServings = typeof servings === 'number' && servings > 0 ? servings : Number(cur.servings);
    const ratio = nextServings / Math.max(0.1, Number(cur.servings));

    const result = await pool.query(
      `
      UPDATE meal_logs
      SET
        slot = $1,
        servings = $2,
        calories = $3,
        protein_g = $4,
        carbs_g = $5,
        fat_g = $6
      WHERE id = $7
      RETURNING
        id, to_char(log_date, 'YYYY-MM-DD') AS log_date, slot, meal_id, name,
        servings::float8, calories::int, protein_g::float8, carbs_g::float8, fat_g::float8, logged_at
      `,
      [
        nextSlot,
        nextServings,
        Math.round(Number(cur.calories) * ratio),
        Math.round(Number(cur.protein_g) * ratio * 10) / 10,
        Math.round(Number(cur.carbs_g) * ratio * 10) / 10,
        Math.round(Number(cur.fat_g) * ratio * 10) / 10,
        id,
      ]
    );
    res.json({ meal_log: result.rows[0] });
  } catch (err) {
    console.error('Failed to update meal log:', err);
    res.status(500).json({ error: 'Failed to update meal log' });
  }
});

fitnessRouter.delete('/meal-logs/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid meal log id' });
    return;
  }

  try {
    await pool.query('DELETE FROM meal_logs WHERE id = $1', [id]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete meal log:', err);
    res.status(500).json({ error: 'Failed to delete meal log' });
  }
});

// Deduplicated past workouts (latest version of each unique workout title)
fitnessRouter.get('/workouts/recent', async (_req, res) => {
  try {
    const workoutsRes = await pool.query(`
      WITH ranked AS (
        SELECT
          id,
          to_char(log_date, 'YYYY-MM-DD') AS log_date,
          title,
          category,
          duration_minutes::int,
          calories_burned::int,
          completed,
          notes,
          ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(title)) ORDER BY log_date DESC, id DESC) AS rn,
          COUNT(*) OVER (PARTITION BY LOWER(TRIM(title)))::int AS times_done
        FROM workout_logs
      )
      SELECT
        id, log_date, title, category, duration_minutes, calories_burned, completed, notes, times_done
      FROM ranked
      WHERE rn = 1
      ORDER BY log_date DESC, id DESC
      LIMIT 30
    `);

    const ids = workoutsRes.rows.map((w) => w.id);
    const exByWorkout: Record<number, unknown[]> = {};

    if (ids.length > 0) {
      const exRes = await pool.query(
        `
        SELECT
          id, workout_id, exercise_name, sets::int, reps::int,
          weight_kg::float8, calories_burned::int, notes, sort_order::int
        FROM workout_exercises
        WHERE workout_id = ANY($1::int[])
        ORDER BY sort_order ASC, id ASC
        `,
        [ids]
      );
      for (const ex of exRes.rows) {
        if (!exByWorkout[ex.workout_id]) exByWorkout[ex.workout_id] = [];
        exByWorkout[ex.workout_id].push(ex);
      }
    }

    res.json({
      workouts: workoutsRes.rows.map((w) => ({
        ...w,
        exercises: exByWorkout[w.id] ?? [],
      })),
    });
  } catch (err) {
    console.error('Failed to load recent workouts:', err);
    res.status(500).json({ error: 'Failed to load recent workouts' });
  }
});

interface ExerciseInput {
  exercise_name: string;
  sets?: number;
  reps?: number;
  weight_kg?: number;
  calories_burned?: number;
  notes?: string | null;
}

// Create workout with exercises
fitnessRouter.post('/workouts', async (req, res) => {
  const {
    log_date,
    title,
    category = 'strength',
    duration_minutes = 45,
    calories_burned = 250,
    completed = true,
    notes = null,
    exercises = [],
  } = req.body ?? {};

  if (
    typeof log_date !== 'string' ||
    !isValidDateString(log_date) ||
    typeof title !== 'string' ||
    !title.trim() ||
    !VALID_CATEGORIES.has(category)
  ) {
    res.status(400).json({ error: 'Invalid workout payload' });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const workoutRes = await client.query(
      `
      INSERT INTO workout_logs (
        log_date, title, category, duration_minutes, calories_burned, completed, notes
      )
      VALUES ($1::date, $2, $3, $4, $5, $6, $7)
      RETURNING
        id, to_char(log_date, 'YYYY-MM-DD') AS log_date, title, category,
        duration_minutes::int, calories_burned::int, completed, notes, created_at
      `,
      [
        log_date,
        title.trim(),
        category,
        Math.max(0, Math.round(Number(duration_minutes) || 0)),
        Math.max(0, Math.round(Number(calories_burned) || 0)),
        Boolean(completed),
        typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      ]
    );

    const workout = workoutRes.rows[0];
    const insertedExercises = [];

    if (Array.isArray(exercises)) {
      let sortOrder = 0;
      for (const raw of exercises as ExerciseInput[]) {
        if (!raw || typeof raw.exercise_name !== 'string' || !raw.exercise_name.trim()) continue;
        const exRes = await client.query(
          `
          INSERT INTO workout_exercises (
            workout_id, exercise_name, sets, reps, weight_kg, calories_burned, notes, sort_order
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING
            id, workout_id, exercise_name, sets::int, reps::int,
            weight_kg::float8, calories_burned::int, notes, sort_order::int
          `,
          [
            workout.id,
            raw.exercise_name.trim(),
            Math.max(1, Math.round(Number(raw.sets) || 1)),
            Math.max(1, Math.round(Number(raw.reps) || 1)),
            Math.max(0, Number(raw.weight_kg) || 0),
            Math.max(0, Math.round(Number(raw.calories_burned) || 0)),
            typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : null,
            sortOrder++,
          ]
        );
        insertedExercises.push(exRes.rows[0]);
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ workout: { ...workout, exercises: insertedExercises } });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Failed to create workout:', err);
    res.status(500).json({ error: 'Failed to create workout' });
  } finally {
    client.release();
  }
});

// Update workout (and optionally replace exercises)
fitnessRouter.patch('/workouts/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid workout id' });
    return;
  }

  const {
    title,
    category,
    duration_minutes,
    calories_burned,
    completed,
    notes,
    exercises,
  } = req.body ?? {};

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query('SELECT * FROM workout_logs WHERE id = $1', [id]);
    if (existingRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Workout not found' });
      return;
    }
    const cur = existingRes.rows[0];

    const updatedRes = await client.query(
      `
      UPDATE workout_logs
      SET
        title = $1,
        category = $2,
        duration_minutes = $3,
        calories_burned = $4,
        completed = $5,
        notes = $6
      WHERE id = $7
      RETURNING
        id, to_char(log_date, 'YYYY-MM-DD') AS log_date, title, category,
        duration_minutes::int, calories_burned::int, completed, notes, created_at
      `,
      [
        typeof title === 'string' && title.trim() ? title.trim() : cur.title,
        typeof category === 'string' && VALID_CATEGORIES.has(category) ? category : cur.category,
        typeof duration_minutes === 'number' ? Math.max(0, Math.round(duration_minutes)) : cur.duration_minutes,
        typeof calories_burned === 'number' ? Math.max(0, Math.round(calories_burned)) : cur.calories_burned,
        typeof completed === 'boolean' ? completed : cur.completed,
        notes === undefined ? cur.notes : notes,
        id,
      ]
    );

    if (Array.isArray(exercises)) {
      await client.query('DELETE FROM workout_exercises WHERE workout_id = $1', [id]);
      let sortOrder = 0;
      for (const raw of exercises as ExerciseInput[]) {
        if (!raw || typeof raw.exercise_name !== 'string' || !raw.exercise_name.trim()) continue;
        await client.query(
          `
          INSERT INTO workout_exercises (
            workout_id, exercise_name, sets, reps, weight_kg, calories_burned, notes, sort_order
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          `,
          [
            id,
            raw.exercise_name.trim(),
            Math.max(1, Math.round(Number(raw.sets) || 1)),
            Math.max(1, Math.round(Number(raw.reps) || 1)),
            Math.max(0, Number(raw.weight_kg) || 0),
            Math.max(0, Math.round(Number(raw.calories_burned) || 0)),
            typeof raw.notes === 'string' && raw.notes.trim() ? raw.notes.trim() : null,
            sortOrder++,
          ]
        );
      }
    }

    const exRes = await client.query(
      `
      SELECT
        id, workout_id, exercise_name, sets::int, reps::int,
        weight_kg::float8, calories_burned::int, notes, sort_order::int
      FROM workout_exercises
      WHERE workout_id = $1
      ORDER BY sort_order ASC, id ASC
      `,
      [id]
    );

    await client.query('COMMIT');
    res.json({ workout: { ...updatedRes.rows[0], exercises: exRes.rows } });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Failed to update workout:', err);
    res.status(500).json({ error: 'Failed to update workout' });
  } finally {
    client.release();
  }
});

fitnessRouter.delete('/workouts/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid workout id' });
    return;
  }

  try {
    await pool.query('DELETE FROM workout_logs WHERE id = $1', [id]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('Failed to delete workout:', err);
    res.status(500).json({ error: 'Failed to delete workout' });
  }
});
