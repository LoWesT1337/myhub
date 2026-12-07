export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type WorkoutCategory = 'strength' | 'cardio' | 'hiit' | 'mobility' | 'sport' | 'other';

export interface FitnessGoals {
  id: number;
  daily_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  weekly_workouts: number;
  add_burned_to_budget: boolean;
  body_weight_kg: number;
}

export interface MealItem {
  id: number;
  name: string;
  default_slot: MealSlot;
  serving_label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  is_favorite: boolean;
  notes: string | null;
}

export interface MealLogItem {
  id: number;
  log_date: string;
  slot: MealSlot;
  meal_id: number | null;
  name: string;
  servings: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface WorkoutExercise {
  id?: number;
  workout_id?: number;
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg: number;
  calories_burned?: number;
  notes?: string | null;
}

export interface WorkoutLogItem {
  id: number;
  log_date: string;
  title: string;
  category: WorkoutCategory;
  duration_minutes: number;
  calories_burned: number;
  completed: boolean;
  notes: string | null;
  times_done?: number;
  exercises: WorkoutExercise[];
}

export interface CalendarWorkoutSummary {
  id: number;
  title: string;
  category: WorkoutCategory;
  duration_minutes: number;
  calories_burned: number;
  completed: boolean;
}

export interface CalendarDaySummary {
  date: string;
  calories_in: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  meal_entries: number;
  calories_burned: number;
  workouts: CalendarWorkoutSummary[];
}

export interface DayDetailResponse {
  date: string;
  meal_logs: MealLogItem[];
  workouts: WorkoutLogItem[];
}

export interface TodayFitnessSummary {
  date: string;
  goals: FitnessGoals;
  today: {
    calories_in: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    completed_workouts: number;
    calories_burned: number;
  };
  weekly_completed_workouts: number;
  meals_library_count: number;
}

export async function fetchFitnessGoals(): Promise<FitnessGoals> {
  const res = await fetch('/api/fitness/goals');
  if (!res.ok) throw new Error('Failed to load goals');
  const data = await res.json();
  return data.goals;
}

export async function updateFitnessGoals(
  payload: Omit<FitnessGoals, 'id'>
): Promise<FitnessGoals> {
  const res = await fetch('/api/fitness/goals', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to save goals');
  const data = await res.json();
  return data.goals;
}

export async function fetchTodayFitnessSummary(date: string): Promise<TodayFitnessSummary> {
  const res = await fetch(`/api/fitness/summary/today?date=${encodeURIComponent(date)}`);
  if (!res.ok) throw new Error('Failed to load today summary');
  return res.json();
}

export async function fetchFitnessCalendar(
  month: string
): Promise<Record<string, CalendarDaySummary>> {
  const res = await fetch(`/api/fitness/calendar?month=${encodeURIComponent(month)}`);
  if (!res.ok) throw new Error('Failed to load calendar');
  const data = await res.json();
  return data.days;
}

export async function fetchFitnessDay(date: string): Promise<DayDetailResponse> {
  const res = await fetch(`/api/fitness/day/${encodeURIComponent(date)}`);
  if (!res.ok) throw new Error('Failed to load day details');
  return res.json();
}

export async function copyMealsFromDate(
  targetDate: string,
  sourceDate: string
): Promise<number> {
  const res = await fetch(`/api/fitness/day/${encodeURIComponent(targetDate)}/copy-meals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source_date: sourceDate }),
  });
  if (!res.ok) throw new Error('Failed to copy meals');
  const data = await res.json();
  return data.copied_count;
}

export async function fetchMeals(params?: {
  q?: string;
  slot?: string;
  favorites?: boolean;
}): Promise<MealItem[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.slot && params.slot !== 'all') sp.set('slot', params.slot);
  if (params?.favorites) sp.set('favorites', 'true');
  const qs = sp.toString();
  const res = await fetch(`/api/fitness/meals${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Failed to load meals library');
  const data = await res.json();
  return data.meals;
}

export async function createMeal(payload: Omit<MealItem, 'id'>): Promise<MealItem> {
  const res = await fetch('/api/fitness/meals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create meal');
  const data = await res.json();
  return data.meal;
}

export async function updateMeal(
  id: number,
  payload: Partial<Omit<MealItem, 'id'>>
): Promise<MealItem> {
  const res = await fetch(`/api/fitness/meals/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update meal');
  const data = await res.json();
  return data.meal;
}

export async function deleteMeal(id: number): Promise<void> {
  const res = await fetch(`/api/fitness/meals/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete meal');
}

export async function createMealLog(payload: {
  log_date: string;
  slot: MealSlot;
  meal_id?: number;
  servings?: number;
  name?: string;
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  save_to_library?: boolean;
  serving_label?: string;
}): Promise<MealLogItem> {
  const res = await fetch('/api/fitness/meal-logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to log meal');
  const data = await res.json();
  return data.meal_log;
}

export async function updateMealLog(
  id: number,
  payload: { servings?: number; slot?: MealSlot }
): Promise<MealLogItem> {
  const res = await fetch(`/api/fitness/meal-logs/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update meal log');
  const data = await res.json();
  return data.meal_log;
}

export async function deleteMealLog(id: number): Promise<void> {
  const res = await fetch(`/api/fitness/meal-logs/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete meal log');
}

export async function fetchRecentWorkouts(): Promise<WorkoutLogItem[]> {
  const res = await fetch('/api/fitness/workouts/recent');
  if (!res.ok) throw new Error('Failed to load recent workouts');
  const data = await res.json();
  return data.workouts;
}

export async function createWorkout(payload: {
  log_date: string;
  title: string;
  category: WorkoutCategory;
  duration_minutes: number;
  calories_burned: number;
  completed: boolean;
  notes?: string | null;
  exercises: WorkoutExercise[];
}): Promise<WorkoutLogItem> {
  const res = await fetch('/api/fitness/workouts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to log workout');
  const data = await res.json();
  return data.workout;
}

export async function updateWorkout(
  id: number,
  payload: Partial<{
    title: string;
    category: WorkoutCategory;
    duration_minutes: number;
    calories_burned: number;
    completed: boolean;
    notes: string | null;
    exercises: WorkoutExercise[];
  }>
): Promise<WorkoutLogItem> {
  const res = await fetch(`/api/fitness/workouts/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to update workout');
  const data = await res.json();
  return data.workout;
}

export async function deleteWorkout(id: number): Promise<void> {
  const res = await fetch(`/api/fitness/workouts/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete workout');
}
