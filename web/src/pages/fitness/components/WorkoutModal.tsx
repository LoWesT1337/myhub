import { useState } from 'react';
import { Dumbbell, Plus, Trash2, X } from 'lucide-react';
import type { WorkoutCategory, WorkoutExercise, WorkoutLogItem } from '../../../api/fitness';

interface WorkoutModalProps {
  date: string;
  initialWorkout?: WorkoutLogItem | null;
  recentWorkouts: WorkoutLogItem[];
  onClose: () => void;
  onSave: (payload: {
    title: string;
    category: WorkoutCategory;
    duration_minutes: number;
    calories_burned: number;
    completed: boolean;
    notes: string | null;
    exercises: WorkoutExercise[];
  }) => Promise<void>;
}

const CATEGORIES: Array<{ value: WorkoutCategory; label: string }> = [
  { value: 'strength', label: 'Strength' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'hiit', label: 'HIIT' },
  { value: 'mobility', label: 'Mobility' },
  { value: 'sport', label: 'Sport' },
  { value: 'other', label: 'Other' },
];

export function WorkoutModal({
  date,
  initialWorkout,
  recentWorkouts,
  onClose,
  onSave,
}: WorkoutModalProps) {
  const [title, setTitle] = useState(initialWorkout?.title ?? '');
  const [category, setCategory] = useState<WorkoutCategory>(initialWorkout?.category ?? 'strength');
  const [durationMinutes, setDurationMinutes] = useState(initialWorkout?.duration_minutes ?? 45);
  const [caloriesBurned, setCaloriesBurned] = useState(initialWorkout?.calories_burned ?? 280);
  const [completed, setCompleted] = useState(initialWorkout?.completed ?? true);
  const [notes, setNotes] = useState(initialWorkout?.notes ?? '');
  const [exercises, setExercises] = useState<WorkoutExercise[]>(
    initialWorkout?.exercises && initialWorkout.exercises.length > 0
      ? initialWorkout.exercises.map((e) => ({
          exercise_name: e.exercise_name,
          sets: e.sets,
          reps: e.reps,
          weight_kg: e.weight_kg,
          notes: e.notes ?? '',
        }))
      : [{ exercise_name: '', sets: 3, reps: 10, weight_kg: 0, notes: '' }]
  );
  const [saving, setSaving] = useState(false);

  const applyTemplate = (templateId: string) => {
    const found = recentWorkouts.find((w) => String(w.id) === templateId);
    if (!found) return;
    setTitle(found.title);
    setCategory(found.category);
    setDurationMinutes(found.duration_minutes);
    setCaloriesBurned(found.calories_burned);
    setNotes(found.notes ?? '');
    setExercises(
      found.exercises.length > 0
        ? found.exercises.map((e) => ({
            exercise_name: e.exercise_name,
            sets: e.sets,
            reps: e.reps,
            weight_kg: e.weight_kg,
            notes: e.notes ?? '',
          }))
        : [{ exercise_name: '', sets: 3, reps: 10, weight_kg: 0, notes: '' }]
    );
  };

  const addExerciseRow = () => {
    setExercises((prev) => [
      ...prev,
      { exercise_name: '', sets: 3, reps: 10, weight_kg: 0, notes: '' },
    ]);
  };

  const updateExerciseRow = (index: number, patch: Partial<WorkoutExercise>) => {
    setExercises((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const removeExerciseRow = (index: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        category,
        duration_minutes: durationMinutes,
        calories_burned: caloriesBurned,
        completed,
        notes: notes.trim() ? notes.trim() : null,
        exercises: exercises.filter((ex) => ex.exercise_name.trim().length > 0),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="max-w-2xl w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-5 my-8"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Dumbbell className="h-5 w-5 text-emerald-400" />
            {initialWorkout ? 'Edit Workout' : 'Log Workout'} ({date})
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!initialWorkout && recentWorkouts.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">Repeat a recent workout:</span>
            <select
              defaultValue=""
              onChange={(e) => applyTemplate(e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="" disabled>
                Choose recent session...
              </option>
              {recentWorkouts.map((rw) => (
                <option key={rw.id} value={rw.id}>
                  {rw.title} ({rw.exercises.length} exercises • {rw.log_date})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="space-y-1 text-xs sm:col-span-2">
            <span className="text-slate-300 font-semibold">Workout Title</span>
            <input
              type="text"
              required
              placeholder="e.g. Upper Body Push, 5 km Run, Legs & Core"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-slate-300 font-semibold">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="text-slate-300 font-semibold">Duration (min)</span>
              <input
                type="number"
                min={0}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-300 font-semibold">Burned (kcal)</span>
              <input
                type="number"
                min={0}
                value={caloriesBurned}
                onChange={(e) => setCaloriesBurned(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Exercises List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Exercises (Sets, Reps & kg)
            </span>
            <button
              type="button"
              onClick={addExerciseRow}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Exercise
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {exercises.map((ex, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-center rounded-xl border border-white/10 bg-slate-950/60 p-2.5"
              >
                <input
                  type="text"
                  placeholder="Exercise name (e.g. Bench Press)"
                  value={ex.exercise_name}
                  onChange={(e) => updateExerciseRow(idx, { exercise_name: e.target.value })}
                  className="col-span-12 sm:col-span-5 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
                <div className="col-span-4 sm:col-span-2 flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    value={ex.sets}
                    onChange={(e) => updateExerciseRow(idx, { sets: Number(e.target.value) })}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white text-center"
                    aria-label="Sets"
                  />
                  <span className="text-[10px] text-slate-400">sets</span>
                </div>
                <div className="col-span-4 sm:col-span-2 flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    value={ex.reps}
                    onChange={(e) => updateExerciseRow(idx, { reps: Number(e.target.value) })}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white text-center"
                    aria-label="Reps"
                  />
                  <span className="text-[10px] text-slate-400">reps</span>
                </div>
                <div className="col-span-3 sm:col-span-2 flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={ex.weight_kg}
                    onChange={(e) => updateExerciseRow(idx, { weight_kg: Number(e.target.value) })}
                    className="w-full rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white text-center"
                    aria-label="Weight in kg"
                  />
                  <span className="text-[10px] text-slate-400">kg</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeExerciseRow(idx)}
                  className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400"
                  aria-label="Remove exercise"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => setCompleted(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-600"
            />
            Completed (uncheck to schedule as planned workout)
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-slate-300 font-semibold">Notes (optional)</span>
          <input
            type="text"
            placeholder="How did the session feel?"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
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
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {saving ? 'Saving...' : initialWorkout ? 'Save Changes' : 'Save Workout'}
          </button>
        </div>
      </form>
    </div>
  );
}
