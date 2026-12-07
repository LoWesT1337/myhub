import { useState } from 'react';
import { Settings, X } from 'lucide-react';
import type { FitnessGoals } from '../../../api/fitness';

interface GoalsModalProps {
  goals: FitnessGoals;
  onClose: () => void;
  onSave: (next: Omit<FitnessGoals, 'id'>) => Promise<void>;
}

export function GoalsModal({ goals, onClose, onSave }: GoalsModalProps) {
  const [dailyCalories, setDailyCalories] = useState(goals.daily_calories);
  const [proteinG, setProteinG] = useState(goals.protein_g);
  const [carbsG, setCarbsG] = useState(goals.carbs_g);
  const [fatG, setFatG] = useState(goals.fat_g);
  const [weeklyWorkouts, setWeeklyWorkouts] = useState(goals.weekly_workouts);
  const [bodyWeightKg, setBodyWeightKg] = useState(goals.body_weight_kg ?? 80);
  const [addBurned, setAddBurned] = useState(goals.add_burned_to_budget);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        daily_calories: dailyCalories,
        protein_g: proteinG,
        carbs_g: carbsG,
        fat_g: fatG,
        weekly_workouts: weeklyWorkouts,
        add_burned_to_budget: addBurned,
        body_weight_kg: bodyWeightKg,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="max-w-lg w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Settings className="h-5 w-5 text-indigo-400" />
            Fitness & Nutrition Settings
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Daily Calories (kcal)</span>
            <input
              type="number"
              min={800}
              max={6000}
              value={dailyCalories}
              onChange={(e) => setDailyCalories(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Weekly Workouts Goal</span>
            <input
              type="number"
              min={1}
              max={14}
              value={weeklyWorkouts}
              onChange={(e) => setWeeklyWorkouts(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Protein Target (g)</span>
            <input
              type="number"
              min={0}
              value={proteinG}
              onChange={(e) => setProteinG(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Carbs Target (g)</span>
            <input
              type="number"
              min={0}
              value={carbsG}
              onChange={(e) => setCarbsG(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Fat Target (g)</span>
            <input
              type="number"
              min={0}
              value={fatG}
              onChange={(e) => setFatG(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Body Weight (kg)</span>
            <input
              type="number"
              min={30}
              max={250}
              step="0.5"
              value={bodyWeightKg}
              onChange={(e) => setBodyWeightKg(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
            <span className="block text-[10px] text-slate-500">
              Used for exercise calorie estimates
            </span>
          </label>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3.5 cursor-pointer">
          <input
            type="checkbox"
            checked={addBurned}
            onChange={(e) => setAddBurned(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
          />
          <div className="text-xs space-y-0.5">
            <div className="font-semibold text-white">
              Add burned workout calories to daily calorie budget
            </div>
            <div className="text-slate-400">
              When disabled (default), your daily intake target stays fixed regardless of workouts.
              When enabled, completed workout kcal expand your remaining food budget.
            </div>
          </div>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
