import { Dumbbell, Flame } from 'lucide-react';
import type { FitnessGoals, MealLogItem, WorkoutLogItem } from '../../../api/fitness';

interface DailySummaryBarProps {
  goals: FitnessGoals;
  mealLogs: MealLogItem[];
  workouts: WorkoutLogItem[];
}

function MacroProgress({
  label,
  value,
  target,
  barColor,
}: {
  label: string;
  value: number;
  target: number;
  barColor: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-300">{label}</span>
        <span className="font-mono text-slate-200">
          <strong className="text-white">{Math.round(value * 10) / 10}g</strong> / {target}g
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function DailySummaryBar({ goals, mealLogs, workouts }: DailySummaryBarProps) {
  const caloriesIn = mealLogs.reduce((acc, m) => acc + m.calories, 0);
  const protein = mealLogs.reduce((acc, m) => acc + m.protein_g, 0);
  const carbs = mealLogs.reduce((acc, m) => acc + m.carbs_g, 0);
  const fat = mealLogs.reduce((acc, m) => acc + m.fat_g, 0);

  const completedWorkouts = workouts.filter((w) => w.completed);
  const caloriesBurned = completedWorkouts.reduce((acc, w) => acc + w.calories_burned, 0);
  const totalMinutes = completedWorkouts.reduce((acc, w) => acc + w.duration_minutes, 0);

  const effectiveTarget =
    goals.daily_calories + (goals.add_burned_to_budget ? caloriesBurned : 0);
  const remaining = effectiveTarget - caloriesIn;
  const pct = effectiveTarget > 0 ? Math.min(100, Math.round((caloriesIn / effectiveTarget) * 100)) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Calorie Budget Card */}
      <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Flame className="h-4 w-4 text-amber-400" />
            Daily Calories
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
              remaining >= 0
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
            }`}
          >
            {remaining >= 0 ? `${remaining} kcal left` : `${Math.abs(remaining)} kcal over`}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="font-mono text-2xl sm:text-3xl font-extrabold text-white">
              {caloriesIn}
            </span>
            <span className="font-mono text-sm text-slate-400 ml-1.5">
              / {effectiveTarget} kcal
            </span>
          </div>
          {goals.add_burned_to_budget && caloriesBurned > 0 && (
            <span className="text-[11px] font-medium text-emerald-300">
              (+{caloriesBurned} burned)
            </span>
          )}
        </div>

        <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              remaining >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Full Macros Card */}
      <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 grid grid-cols-3 gap-4 items-center">
        <MacroProgress label="Protein" value={protein} target={goals.protein_g} barColor="bg-indigo-500" />
        <MacroProgress label="Carbs" value={carbs} target={goals.carbs_g} barColor="bg-amber-500" />
        <MacroProgress label="Fat" value={fat} target={goals.fat_g} barColor="bg-cyan-500" />
      </div>

      {/* Workouts Today Card */}
      <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 flex flex-col justify-between">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <Dumbbell className="h-4 w-4 text-emerald-400" />
          Training
        </div>
        <div className="mt-2">
          <div className="font-mono text-2xl font-extrabold text-white">
            {completedWorkouts.length}
            <span className="text-sm font-normal text-slate-400 ml-1">
              {completedWorkouts.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5 font-mono">
            {totalMinutes} min • {caloriesBurned} kcal
          </div>
        </div>
      </div>
    </div>
  );
}
