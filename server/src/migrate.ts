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

    -- M6: Fitness & Meals Tracking
    CREATE TABLE IF NOT EXISTS fitness_goals (
      id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      daily_calories INTEGER NOT NULL DEFAULT 2200,
      protein_g INTEGER NOT NULL DEFAULT 160,
      carbs_g INTEGER NOT NULL DEFAULT 220,
      fat_g INTEGER NOT NULL DEFAULT 70,
      weekly_workouts INTEGER NOT NULL DEFAULT 4,
      add_burned_to_budget BOOLEAN NOT NULL DEFAULT FALSE,
      body_weight_kg NUMERIC(5,1) NOT NULL DEFAULT 80.0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE fitness_goals
      ADD COLUMN IF NOT EXISTS body_weight_kg NUMERIC(5,1) NOT NULL DEFAULT 80.0;

    INSERT INTO fitness_goals (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

    CREATE TABLE IF NOT EXISTS meals (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      default_slot TEXT NOT NULL CHECK (default_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
      serving_label TEXT NOT NULL DEFAULT '1 Portion',
      calories INTEGER NOT NULL CHECK (calories >= 0),
      protein_g NUMERIC(6,1) NOT NULL DEFAULT 0,
      carbs_g NUMERIC(6,1) NOT NULL DEFAULT 0,
      fat_g NUMERIC(6,1) NOT NULL DEFAULT 0,
      is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS meal_logs (
      id SERIAL PRIMARY KEY,
      log_date DATE NOT NULL,
      slot TEXT NOT NULL CHECK (slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
      meal_id INTEGER REFERENCES meals(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      servings NUMERIC(5,2) NOT NULL DEFAULT 1,
      calories INTEGER NOT NULL CHECK (calories >= 0),
      protein_g NUMERIC(6,1) NOT NULL DEFAULT 0,
      carbs_g NUMERIC(6,1) NOT NULL DEFAULT 0,
      fat_g NUMERIC(6,1) NOT NULL DEFAULT 0,
      logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS workout_logs (
      id SERIAL PRIMARY KEY,
      log_date DATE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('strength', 'cardio', 'hiit', 'mobility', 'sport', 'other')),
      duration_minutes INTEGER NOT NULL DEFAULT 0,
      calories_burned INTEGER NOT NULL DEFAULT 0,
      completed BOOLEAN NOT NULL DEFAULT TRUE,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS workout_exercises (
      id SERIAL PRIMARY KEY,
      workout_id INTEGER NOT NULL REFERENCES workout_logs(id) ON DELETE CASCADE,
      exercise_name TEXT NOT NULL,
      sets INTEGER NOT NULL DEFAULT 3,
      reps INTEGER NOT NULL DEFAULT 10,
      weight_kg NUMERIC(6,2) NOT NULL DEFAULT 0,
      calories_burned INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    ALTER TABLE workout_exercises
      ADD COLUMN IF NOT EXISTS calories_burned INTEGER NOT NULL DEFAULT 0;

    CREATE INDEX IF NOT EXISTS idx_meal_logs_date ON meal_logs(log_date);
    CREATE INDEX IF NOT EXISTS idx_workout_logs_date ON workout_logs(log_date);
    CREATE INDEX IF NOT EXISTS idx_workout_exercises_workout_id ON workout_exercises(workout_id);

    -- M10: Built-in Authentication & Persistent Session Secret
    CREATE TABLE IF NOT EXISTS hub_auth (
      id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      password_hash TEXT,
      session_secret TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- M7: Planned Projects, Tasks, Subtasks & Kanban Board
    CREATE TABLE IF NOT EXISTS projects (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('planned', 'active', 'on_hold', 'completed')),
      color TEXT NOT NULL DEFAULT 'indigo',
      target_date DATE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS project_tasks (
      id SERIAL PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'todo'
        CHECK (status IN ('backlog', 'todo', 'in_progress', 'review', 'done')),
      priority TEXT NOT NULL DEFAULT 'medium'
        CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
      due_date DATE,
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS project_subtasks (
      id SERIAL PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES project_tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_project_tasks_project_status ON project_tasks(project_id, status);
    CREATE INDEX IF NOT EXISTS idx_project_subtasks_task_id ON project_subtasks(task_id);

    -- M8: General Notes
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      pinned BOOLEAN NOT NULL DEFAULT FALSE,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_notes_archived_pinned ON notes(archived, pinned DESC, updated_at DESC);

    -- M9: Simple Todo List
    CREATE TABLE IF NOT EXISTS todos (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      priority TEXT NOT NULL DEFAULT 'medium'
        CHECK (priority IN ('low', 'medium', 'high')),
      due_date DATE,
      category TEXT NOT NULL DEFAULT 'Personal',
      notes TEXT,
      completed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_todos_completed_due ON todos(completed, due_date ASC NULLS LAST, created_at DESC);

    -- M11: Quick Drop (Encrypted Clipboard & File Share)
    CREATE TABLE IF NOT EXISTS drop_items (
      id SERIAL PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('text', 'file')),
      title TEXT,
      encrypted_text TEXT,
      original_filename TEXT,
      storage_key TEXT,
      mime_type TEXT,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      iv_hex TEXT NOT NULL,
      auth_tag_hex TEXT NOT NULL,
      is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
      burn_after_read BOOLEAN NOT NULL DEFAULT FALSE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_drop_items_expires_at ON drop_items(expires_at);

    -- M12: Video Vault (Instagram / YouTube Shorts / TikTok Archive)
    CREATE TABLE IF NOT EXISTS saved_videos (
      id SERIAL PRIMARY KEY,
      source_url TEXT,
      source_platform TEXT NOT NULL DEFAULT 'instagram',
      title TEXT NOT NULL,
      creator TEXT,
      caption TEXT,
      category TEXT NOT NULL DEFAULT 'Workouts',
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      notes TEXT,
      is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
      status TEXT NOT NULL DEFAULT 'downloading'
        CHECK (status IN ('downloading', 'ready', 'failed')),
      error_message TEXT,
      video_storage_key TEXT,
      thumb_storage_key TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      size_bytes BIGINT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_saved_videos_category ON saved_videos(category, created_at DESC);

    CREATE TABLE IF NOT EXISTS video_settings (
      id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      encrypted_cookies TEXT,
      cookies_iv_hex TEXT,
      cookies_auth_tag_hex TEXT,
      cookies_updated_at TIMESTAMPTZ,
      quota_mb INTEGER NOT NULL DEFAULT 5120
    );

    INSERT INTO video_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
  `);
}
