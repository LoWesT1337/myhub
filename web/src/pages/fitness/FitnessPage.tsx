import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Dumbbell,
  Edit3,
  History,
  Plus,
  Settings,
  Trash2,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  copyMealsFromDate,
  createMeal,
  createMealLog,
  createWorkout,
  deleteMeal,
  deleteMealLog,
  deleteWorkout,
  fetchFitnessCalendar,
  fetchFitnessDay,
  fetchFitnessGoals,
  fetchMeals,
  fetchRecentWorkouts,
  updateFitnessGoals,
  updateMeal,
  updateMealLog,
  updateWorkout,
  type CalendarDaySummary,
  type DayDetailResponse,
  type FitnessGoals,
  type MealItem,
  type MealSlot,
  type WorkoutLogItem,
} from '../../api/fitness';
import { AddMealLogModal } from './components/AddMealLogModal';
import { CalendarGrid } from './components/CalendarGrid';
import { DailySummaryBar } from './components/DailySummaryBar';
import { GoalsModal } from './components/GoalsModal';
import { MealsLibraryView } from './components/MealsLibraryView';
import { WorkoutModal } from './components/WorkoutModal';
import { estimateExerciseCalories, sumExerciseCalories } from './exerciseCalories';

interface FitnessPageProps {
  onSummaryUpdated?: () => void;
}

const SLOTS: Array<{ key: MealSlot; title: string }> = [
  { key: 'breakfast', title: 'Breakfast' },
  { key: 'lunch', title: 'Lunch' },
  { key: 'dinner', title: 'Dinner' },
  { key: 'snack', title: 'Snacks' },
];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function FitnessPage({ onSummaryUpdated }: FitnessPageProps) {
  const todayDate = useMemo(() => getTodayIso(), []);
  const [view, setView] = useState<'calendar' | 'meals'>('calendar');
  const [selectedDate, setSelectedDate] = useState(todayDate);
  const [month, setMonth] = useState(todayDate.slice(0, 7));

  const [goals, setGoals] = useState<FitnessGoals | null>(null);
  const [calendarDays, setCalendarDays] = useState<Record<string, CalendarDaySummary>>({});
  const [dayDetail, setDayDetail] = useState<DayDetailResponse>({
    date: todayDate,
    meal_logs: [],
    workouts: [],
  });
  const [mealsLibrary, setMealsLibrary] = useState<MealItem[]>([]);
  const [recentWorkouts, setRecentWorkouts] = useState<WorkoutLogItem[]>([]);
  const [inspectedWorkoutId, setInspectedWorkoutId] = useState<number | null>(null);

  const [showGoalsModal, setShowGoalsModal] = useState(false);
  const [addMealSlot, setAddMealSlot] = useState<MealSlot | null>(null);
  const [showWorkoutModal, setShowWorkoutModal] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutLogItem | null>(null);
  const [templateWorkout, setTemplateWorkout] = useState<WorkoutLogItem | null>(null);
  const [quickLoggingId, setQuickLoggingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStaticData = useCallback(async () => {
    const [loadedGoals, loadedMeals, loadedRecent] = await Promise.all([
      fetchFitnessGoals(),
      fetchMeals(),
      fetchRecentWorkouts(),
    ]);
    setGoals(loadedGoals);
    setMealsLibrary(loadedMeals);
    setRecentWorkouts(loadedRecent);
  }, []);

  const loadMonthAndDay = useCallback(
    async (targetMonth: string, targetDate: string) => {
      const [cal, day] = await Promise.all([
        fetchFitnessCalendar(targetMonth),
        fetchFitnessDay(targetDate),
      ]);
      setCalendarDays(cal);
      setDayDetail(day);
    },
    []
  );

  useEffect(() => {
    Promise.all([loadStaticData(), loadMonthAndDay(month, selectedDate)]).finally(() =>
      setLoading(false)
    );
  }, [loadStaticData, loadMonthAndDay, month, selectedDate]);

  const handleSelectDate = (nextDate: string) => {
    setSelectedDate(nextDate);
    setInspectedWorkoutId(null);
    const nextMonth = nextDate.slice(0, 7);
    if (nextMonth !== month) {
      setMonth(nextMonth);
    }
  };

  const refreshAll = async () => {
    await Promise.all([
      loadStaticData(),
      loadMonthAndDay(month, selectedDate),
    ]);
    onSummaryUpdated?.();
  };

  const inspectedWorkout = useMemo(
    () => dayDetail.workouts.find((w) => w.id === inspectedWorkoutId) ?? null,
    [dayDetail.workouts, inspectedWorkoutId]
  );

  if (loading || !goals) {
    return (
      <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-12 text-center text-slate-400">
        Loading Fitness & Meals workspace...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Dumbbell className="h-6 w-6 text-emerald-400" />
            Fitness & Meals
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track daily calories, full macros (P/C/F), Austrian meals, and detailed workout exercises
            in metric units.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => setView('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                view === 'calendar'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Calendar & Day Log
            </button>
            <button
              type="button"
              onClick={() => setView('meals')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                view === 'meals'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              Meals Database ({mealsLibrary.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGoalsModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Settings className="h-3.5 w-3.5 text-indigo-300" />
            Settings & Targets
          </button>
        </div>
      </div>

      {/* Daily Summary Strip */}
      <DailySummaryBar
        goals={goals}
        mealLogs={dayDetail.meal_logs}
        workouts={dayDetail.workouts}
      />

      {view === 'meals' ? (
        <MealsLibraryView
          meals={mealsLibrary}
          selectedDate={selectedDate}
          onCreateMeal={async (payload) => {
            await createMeal(payload);
            await refreshAll();
          }}
          onUpdateMeal={async (id, payload) => {
            await updateMeal(id, payload);
            await refreshAll();
          }}
          onDeleteMeal={async (id) => {
            await deleteMeal(id);
            await refreshAll();
          }}
          onQuickLogToDate={async (meal) => {
            await createMealLog({
              log_date: selectedDate,
              slot: meal.default_slot,
              meal_id: meal.id,
              servings: 1,
            });
            await refreshAll();
            setView('calendar');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Calendar Column */}
          <div className="xl:col-span-5">
            <CalendarGrid
              month={month}
              selectedDate={selectedDate}
              todayDate={todayDate}
              daysMap={calendarDays}
              goals={goals}
              onChangeMonth={setMonth}
              onSelectDate={handleSelectDate}
            />
          </div>

          {/* Selected Day Log (Workouts with Exercise Drill-Down + Meals) */}
          <div className="xl:col-span-7 space-y-6">
            {/* Date Header */}
            <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectDate(shiftDate(selectedDate, -1))}
                  className="rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-300 hover:text-white"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div>
                  <div className="text-base sm:text-lg font-bold text-white">
                    {formatReadableDate(selectedDate)}
                  </div>
                  <div className="font-mono text-xs text-slate-400">
                    {selectedDate === todayDate ? 'Today' : selectedDate}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectDate(shiftDate(selectedDate, 1))}
                  className="rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-300 hover:text-white"
                  aria-label="Next day"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await copyMealsFromDate(selectedDate, shiftDate(selectedDate, -1));
                    await refreshAll();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  <Copy className="h-3.5 w-3.5 text-amber-300" />
                  Copy Yesterday&apos;s Meals
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingWorkout(null);
                    setTemplateWorkout(null);
                    setShowWorkoutModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log Workout
                </button>
              </div>
            </div>

            {/* Workouts Card / Exercise Drill-Down */}
            <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Dumbbell className="h-4 w-4 text-emerald-400" />
                  Workouts ({dayDetail.workouts.length})
                </h2>
                {inspectedWorkout && (
                  <button
                    type="button"
                    onClick={() => setInspectedWorkoutId(null)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-300 hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    All Workouts on {selectedDate}
                  </button>
                )}
              </div>

              {inspectedWorkout ? (
                /* Detailed Exercise View for Clicked Workout */
                <div className="rounded-2xl border border-emerald-500/30 bg-slate-950/70 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                          {inspectedWorkout.category}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            inspectedWorkout.completed
                              ? 'bg-indigo-500/20 text-indigo-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {inspectedWorkout.completed ? 'Completed' : 'Planned'}
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-white">
                        {inspectedWorkout.title}
                      </h3>
                      <p className="text-xs text-slate-400 font-mono mt-0.5">
                        {inspectedWorkout.duration_minutes} min • {inspectedWorkout.calories_burned}{' '}
                        kcal burned
                      </p>
                      {inspectedWorkout.notes && (
                        <p className="mt-2 text-xs text-slate-300 italic">
                          {inspectedWorkout.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateWorkout(inspectedWorkout.id, {
                            completed: !inspectedWorkout.completed,
                          });
                          await refreshAll();
                        }}
                        className="rounded-lg border border-white/10 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        {inspectedWorkout.completed ? 'Mark Planned' : 'Mark Done'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTemplateWorkout(null);
                          setEditingWorkout(inspectedWorkout);
                          setShowWorkoutModal(true);
                        }}
                        className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-300 hover:text-white"
                        aria-label="Edit workout"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteWorkout(inspectedWorkout.id);
                          setInspectedWorkoutId(null);
                          await refreshAll();
                        }}
                        className="rounded-lg border border-white/10 bg-slate-800 p-1.5 text-slate-400 hover:text-rose-400"
                        aria-label="Delete workout"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Full Exercises Table */}
                  {inspectedWorkout.exercises.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
                      No individual exercises logged for this session. Click Edit to add exercises
                      with sets, reps, and weight (kg).
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                            <th className="py-2 pr-3">#</th>
                            <th className="py-2 pr-3">Exercise</th>
                            <th className="py-2 px-3 text-center">Sets</th>
                            <th className="py-2 px-3 text-center">Reps</th>
                            <th className="py-2 px-3 text-right">Weight</th>
                            <th className="py-2 px-3 text-right">Volume</th>
                            <th className="py-2 pl-3 text-right">Est. Burn</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {inspectedWorkout.exercises.map((ex, idx) => {
                            const volume = ex.sets * ex.reps * ex.weight_kg;
                            const exKcal =
                              typeof ex.calories_burned === 'number' && ex.calories_burned > 0
                                ? ex.calories_burned
                                : estimateExerciseCalories({
                                    exerciseName: ex.exercise_name,
                                    sets: ex.sets,
                                    reps: ex.reps,
                                    weightKg: ex.weight_kg,
                                    bodyWeightKg: goals.body_weight_kg,
                                  }).totalKcal;
                            return (
                              <tr key={ex.id ?? idx} className="text-slate-200">
                                <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-2.5 pr-3 font-semibold text-white">
                                  {ex.exercise_name}
                                </td>
                                <td className="py-2.5 px-3 text-center font-mono">{ex.sets}</td>
                                <td className="py-2.5 px-3 text-center font-mono">{ex.reps}</td>
                                <td className="py-2.5 px-3 text-right font-mono text-emerald-300">
                                  {ex.weight_kg > 0 ? `${ex.weight_kg} kg` : 'Bodyweight'}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-400">
                                  {volume > 0 ? `${Math.round(volume)} kg` : '—'}
                                </td>
                                <td className="py-2.5 pl-3 text-right font-mono text-amber-300 font-semibold">
                                  {exKcal} kcal
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-white/15 text-xs font-bold text-slate-200">
                            <td colSpan={2} className="pt-2.5 pr-3 text-slate-400 uppercase">
                              Total
                            </td>
                            <td className="pt-2.5 px-3 text-center font-mono">
                              {inspectedWorkout.exercises.reduce((acc, e) => acc + e.sets, 0)}
                            </td>
                            <td className="pt-2.5 px-3" />
                            <td className="pt-2.5 px-3" />
                            <td className="pt-2.5 px-3 text-right font-mono text-slate-300">
                              {Math.round(
                                inspectedWorkout.exercises.reduce(
                                  (acc, e) => acc + e.sets * e.reps * e.weight_kg,
                                  0
                                )
                              )}{' '}
                              kg
                            </td>
                            <td className="pt-2.5 pl-3 text-right font-mono text-amber-300">
                              {inspectedWorkout.calories_burned} kcal
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {dayDetail.workouts.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-5 text-center text-xs text-slate-400">
                      No workouts logged on {selectedDate}. Click <strong>Log Workout</strong> or
                      reuse one of your past workouts below.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {dayDetail.workouts.map((w) => (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setInspectedWorkoutId(w.id)}
                          className="text-left rounded-xl border border-white/10 bg-slate-950/60 p-3.5 hover:border-emerald-400/50 hover:bg-slate-900 transition-all space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                              {w.category}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                w.completed ? 'text-emerald-300' : 'text-amber-300'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {w.completed ? 'Done' : 'Planned'}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-white">{w.title}</div>
                          <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                            <span>
                              {w.exercises.length}{' '}
                              {w.exercises.length === 1 ? 'exercise' : 'exercises'}
                            </span>
                            <span>
                              {w.duration_minutes} min • {w.calories_burned} kcal
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-indigo-300">
                            Click to view sets, reps & kcal →
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Deduplicated Past Workouts Quick-Reuse Strip */}
                  {recentWorkouts.length > 0 && (
                    <div className="border-t border-white/10 pt-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <History className="h-3.5 w-3.5 text-indigo-400" />
                          Reuse Past Workouts ({recentWorkouts.length})
                        </h3>
                        <span className="text-[11px] text-slate-500">
                          Latest sets & weights saved
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                        {recentWorkouts.map((rw) => {
                          const normalizedExercises = rw.exercises.map((ex) => {
                            const kcal =
                              typeof ex.calories_burned === 'number' && ex.calories_burned > 0
                                ? ex.calories_burned
                                : estimateExerciseCalories({
                                    exerciseName: ex.exercise_name,
                                    sets: ex.sets,
                                    reps: ex.reps,
                                    weightKg: ex.weight_kg,
                                    bodyWeightKg: goals.body_weight_kg,
                                  }).totalKcal;
                            return { ...ex, calories_burned: kcal };
                          });
                          const effectiveBurn =
                            rw.calories_burned > 0
                              ? rw.calories_burned
                              : sumExerciseCalories(normalizedExercises);

                          return (
                            <div
                              key={rw.id}
                              className="rounded-xl border border-white/10 bg-slate-950/50 p-3 flex flex-col justify-between gap-2.5"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs sm:text-sm font-bold text-white truncate">
                                    {rw.title}
                                  </span>
                                  {rw.times_done && rw.times_done > 1 && (
                                    <span className="shrink-0 rounded bg-indigo-500/15 border border-indigo-500/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-200">
                                      {rw.times_done}×
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono">
                                  <span className="capitalize">{rw.category}</span>
                                  <span>• {rw.exercises.length} ex</span>
                                  <span className="text-amber-300">• {effectiveBurn} kcal</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={quickLoggingId === rw.id}
                                  onClick={async () => {
                                    setQuickLoggingId(rw.id);
                                    try {
                                      const created = await createWorkout({
                                        log_date: selectedDate,
                                        title: rw.title,
                                        category: rw.category,
                                        duration_minutes: rw.duration_minutes,
                                        calories_burned: effectiveBurn,
                                        completed: true,
                                        notes: rw.notes,
                                        exercises: normalizedExercises.map((e) => ({
                                          exercise_name: e.exercise_name,
                                          sets: e.sets,
                                          reps: e.reps,
                                          weight_kg: e.weight_kg,
                                          calories_burned: e.calories_burned,
                                          notes: e.notes ?? null,
                                        })),
                                      });
                                      setInspectedWorkoutId(created.id);
                                      await refreshAll();
                                    } finally {
                                      setQuickLoggingId(null);
                                    }
                                  }}
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600/20 border border-emerald-500/35 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-600/35 disabled:opacity-50"
                                >
                                  <Zap className="h-3 w-3" />
                                  {quickLoggingId === rw.id ? 'Logging...' : 'Quick Log'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingWorkout(null);
                                    setTemplateWorkout(rw);
                                    setShowWorkoutModal(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Load & Edit
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Meals Logged on Selected Day */}
            <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-amber-400" />
                  Meals Logged ({dayDetail.meal_logs.length})
                </h2>
              </div>

              <div className="space-y-3">
                {SLOTS.map((slotInfo) => {
                  const items = dayDetail.meal_logs.filter((m) => m.slot === slotInfo.key);
                  const slotKcal = items.reduce((acc, m) => acc + m.calories, 0);
                  const slotProtein = items.reduce((acc, m) => acc + m.protein_g, 0);

                  return (
                    <div
                      key={slotInfo.key}
                      className="rounded-xl border border-white/10 bg-slate-950/50 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-sm font-bold text-white">{slotInfo.title}</h3>
                          {items.length > 0 && (
                            <span className="font-mono text-xs text-slate-400">
                              {slotKcal} kcal • P {Math.round(slotProtein)}g
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setAddMealSlot(slotInfo.key)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>

                      {items.length > 0 && (
                        <div className="space-y-1.5">
                          {items.map((item) => (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-slate-900/80 px-3 py-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-semibold text-slate-100">
                                  {item.name}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400 mt-0.5">
                                  <span className="text-amber-300 font-bold">
                                    {item.calories} kcal
                                  </span>
                                  <span className="text-indigo-300">P {item.protein_g}g</span>
                                  <span className="text-amber-200">C {item.carbs_g}g</span>
                                  <span className="text-cyan-300">F {item.fat_g}g</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextServ = Math.max(0.5, item.servings - 0.5);
                                    await updateMealLog(item.id, { servings: nextServ });
                                    await refreshAll();
                                  }}
                                  className="rounded border border-white/10 bg-slate-800 px-2 py-0.5 text-xs text-slate-300 hover:text-white"
                                >
                                  -
                                </button>
                                <span className="font-mono text-xs text-slate-200 w-10 text-center">
                                  {item.servings}x
                                </span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await updateMealLog(item.id, { servings: item.servings + 0.5 });
                                    await refreshAll();
                                  }}
                                  className="rounded border border-white/10 bg-slate-800 px-2 py-0.5 text-xs text-slate-300 hover:text-white"
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteMealLog(item.id);
                                    await refreshAll();
                                  }}
                                  className="ml-1 p-1 text-slate-500 hover:text-rose-400"
                                  aria-label="Remove logged meal"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Modals */}
      {showGoalsModal && (
        <GoalsModal
          goals={goals}
          onClose={() => setShowGoalsModal(false)}
          onSave={async (next) => {
            await updateFitnessGoals(next);
            await refreshAll();
          }}
        />
      )}

      {addMealSlot && (
        <AddMealLogModal
          date={selectedDate}
          initialSlot={addMealSlot}
          mealsLibrary={mealsLibrary}
          onClose={() => setAddMealSlot(null)}
          onLogFromLibrary={async (payload) => {
            await createMealLog({ log_date: selectedDate, ...payload });
            await refreshAll();
          }}
          onLogCustom={async (payload) => {
            await createMealLog({ log_date: selectedDate, ...payload });
            await refreshAll();
          }}
        />
      )}

      {showWorkoutModal && (
        <WorkoutModal
          date={selectedDate}
          bodyWeightKg={goals.body_weight_kg}
          initialWorkout={editingWorkout}
          templateWorkout={templateWorkout}
          recentWorkouts={recentWorkouts}
          onClose={() => {
            setShowWorkoutModal(false);
            setEditingWorkout(null);
            setTemplateWorkout(null);
          }}
          onSave={async (payload) => {
            if (editingWorkout) {
              await updateWorkout(editingWorkout.id, payload);
            } else {
              const created = await createWorkout({ log_date: selectedDate, ...payload });
              setInspectedWorkoutId(created.id);
            }
            await refreshAll();
          }}
        />
      )}
    </div>
  );
}
