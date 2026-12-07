import { useMemo, useState } from 'react';
import { Dumbbell, Flame, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { WorkoutCategory, WorkoutExercise, WorkoutLogItem } from '../../../api/fitness';
import {
  EXERCISE_CATALOG,
  estimateExerciseCalories,
  sumExerciseCalories,
} from '../exerciseCalories';

interface WorkoutModalProps {
  date: string;
  bodyWeightKg: number;
  initialWorkout?: WorkoutLogItem | null;
  templateWorkout?: WorkoutLogItem | null;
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

interface EditableExerciseRow {
  exercise_name: string;
  sets: number;
  reps: number;
  weight_kg: number;
  calories_burned: number;
  manualKcal: boolean;
  notes: string;
}

const CATEGORIES: Array<{ value: WorkoutCategory; label: string }> = [
  { value: 'strength', label: 'Strength' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'hiit', label: 'HIIT' },
  { value: 'mobility', label: 'Mobility' },
  { value: 'sport', label: 'Sport' },
  { value: 'other', label: 'Other' },
];

function buildEditableRows(
  source: WorkoutLogItem | null | undefined,
  bodyWeightKg: number
): EditableExerciseRow[] {
  if (!source || !source.exercises || source.exercises.length === 0) {
    return [
      {
        exercise_name: '',
        sets: 3,
        reps: 10,
        weight_kg: 0,
        calories_burned: 0,
        manualKcal: false,
        notes: '',
      },
    ];
  }

  return source.exercises.map((e) => {
    const estimated = estimateExerciseCalories({
      exerciseName: e.exercise_name,
      sets: e.sets,
      reps: e.reps,
      weightKg: e.weight_kg,
      bodyWeightKg,
    }).totalKcal;

    const stored = typeof e.calories_burned === 'number' && e.calories_burned > 0 ? e.calories_burned : estimated;
    const isManual = typeof e.calories_burned === 'number' && e.calories_burned > 0 && e.calories_burned !== estimated;

    return {
      exercise_name: e.exercise_name,
      sets: e.sets,
      reps: e.reps,
      weight_kg: e.weight_kg,
      calories_burned: stored,
      manualKcal: isManual,
      notes: e.notes ?? '',
    };
  });
}

export function WorkoutModal({
  date,
  bodyWeightKg,
  initialWorkout,
  templateWorkout,
  recentWorkouts,
  onClose,
  onSave,
}: WorkoutModalProps) {
  const seedSource = initialWorkout ?? templateWorkout ?? null;
  const initialRows = useMemo(
    () => buildEditableRows(seedSource, bodyWeightKg),
    [seedSource, bodyWeightKg]
  );

  const [title, setTitle] = useState(seedSource?.title ?? '');
  const [category, setCategory] = useState<WorkoutCategory>(seedSource?.category ?? 'strength');
  const [durationMinutes, setDurationMinutes] = useState(seedSource?.duration_minutes ?? 45);
  const [exercises, setExercises] = useState<EditableExerciseRow[]>(initialRows);

  const initialExerciseSum = sumExerciseCalories(initialRows);
  const initialHasNamedExercises = initialRows.some((r) => r.exercise_name.trim().length > 0);
  const defaultAutoSum =
    !seedSource ||
    !initialHasNamedExercises ||
    seedSource.calories_burned === initialExerciseSum ||
    seedSource.calories_burned === 0;

  const [autoSumCalories, setAutoSumCalories] = useState<boolean>(defaultAutoSum);
  const [manualTotalCalories, setManualTotalCalories] = useState<number>(
    seedSource?.calories_burned ?? 0
  );
  const [completed, setCompleted] = useState(initialWorkout ? initialWorkout.completed : true);
  const [notes, setNotes] = useState(seedSource?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const namedExercises = exercises.filter((ex) => ex.exercise_name.trim().length > 0);
  const summedExerciseCalories = sumExerciseCalories(namedExercises);
  const effectiveTotalCalories = autoSumCalories ? summedExerciseCalories : manualTotalCalories;

  const applyTemplate = (templateId: string) => {
    const found = recentWorkouts.find((w) => String(w.id) === templateId);
    if (!found) return;
    const nextRows = buildEditableRows(found, bodyWeightKg);
    setTitle(found.title);
    setCategory(found.category);
    setDurationMinutes(found.duration_minutes);
    setNotes(found.notes ?? '');
    setExercises(nextRows);

    const nextSum = sumExerciseCalories(nextRows.filter((r) => r.exercise_name.trim().length > 0));
    const matchesSum = nextSum > 0 && (found.calories_burned === nextSum || found.calories_burned === 0);
    setAutoSumCalories(nextSum > 0 ? matchesSum || found.exercises.length > 0 : false);
    setManualTotalCalories(found.calories_burned);
  };

  const addExerciseRow = () => {
    setExercises((prev) => [
      ...prev,
      {
        exercise_name: '',
        sets: 3,
        reps: 10,
        weight_kg: 0,
        calories_burned: 0,
        manualKcal: false,
        notes: '',
      },
    ]);
  };

  const updateExerciseRow = (index: number, patch: Partial<EditableExerciseRow>) => {
    setExercises((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const next: EditableExerciseRow = { ...row, ...patch };
        if (patch.calories_burned !== undefined && patch.manualKcal === undefined) {
          next.manualKcal = true;
        }
        if (!next.manualKcal) {
          if (next.exercise_name.trim().length === 0) {
            next.calories_burned = 0;
          } else {
            next.calories_burned = estimateExerciseCalories({
              exerciseName: next.exercise_name,
              sets: next.sets,
              reps: next.reps,
              weightKg: next.weight_kg,
              bodyWeightKg,
            }).totalKcal;
          }
        }
        return next;
      })
    );
  };

  const resetRowAutoKcal = (index: number) => {
    setExercises((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const est =
          row.exercise_name.trim().length === 0
            ? 0
            : estimateExerciseCalories({
                exerciseName: row.exercise_name,
                sets: row.sets,
                reps: row.reps,
                weightKg: row.weight_kg,
                bodyWeightKg,
              }).totalKcal;
        return { ...row, manualKcal: false, calories_burned: est };
      })
    );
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
        calories_burned: effectiveTotalCalories,
        completed,
        notes: notes.trim() ? notes.trim() : null,
        exercises: namedExercises.map((ex) => ({
          exercise_name: ex.exercise_name.trim(),
          sets: ex.sets,
          reps: ex.reps,
          weight_kg: ex.weight_kg,
          calories_burned: ex.calories_burned,
          notes: ex.notes.trim() ? ex.notes.trim() : null,
        })),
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
        className="max-w-3xl w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-5 my-8"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Dumbbell className="h-5 w-5 text-emerald-400" />
            {initialWorkout
              ? 'Edit Workout'
              : templateWorkout
                ? `Log from "${templateWorkout.title}"`
                : 'Log Workout'}{' '}
            ({date})
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!initialWorkout && recentWorkouts.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Load a past workout to edit & log:
            </span>
            <select
              defaultValue={templateWorkout ? String(templateWorkout.id) : ''}
              onChange={(e) => applyTemplate(e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="" disabled>
                Choose past workout...
              </option>
              {recentWorkouts.map((rw) => (
                <option key={rw.id} value={rw.id}>
                  {rw.title} ({rw.exercises.length} exercises • {rw.calories_burned} kcal)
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
              <span className="text-slate-300 font-semibold flex items-center justify-between">
                <span>Total Burn (kcal)</span>
                {autoSumCalories && (
                  <span className="text-[10px] font-bold text-emerald-400 uppercase">Auto</span>
                )}
              </span>
              <input
                type="number"
                min={0}
                disabled={autoSumCalories}
                value={effectiveTotalCalories}
                onChange={(e) => setManualTotalCalories(Math.max(0, Number(e.target.value)))}
                className={`w-full rounded-xl border px-3 py-2 text-sm font-mono focus:outline-none ${
                  autoSumCalories
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 cursor-not-allowed'
                    : 'border-white/10 bg-slate-950 text-white focus:border-indigo-500'
                }`}
              />
            </label>
          </div>
        </div>

        {/* Auto-Sum Toggle Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSumCalories}
              onChange={(e) => {
                const next = e.target.checked;
                setAutoSumCalories(next);
                if (!next) {
                  setManualTotalCalories(summedExerciseCalories);
                }
              }}
              className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-600"
            />
            <span>Auto-sum workout calories from exercises</span>
          </label>
          <span className="font-mono text-amber-300 flex items-center gap-1">
            <Flame className="h-3.5 w-3.5" />
            Sum: <strong>{summedExerciseCalories} kcal</strong> ({bodyWeightKg} kg BW)
          </span>
        </div>

        {/* Built-in exercise autocomplete datalist */}
        <datalist id="exercise-catalog-list">
          {EXERCISE_CATALOG.map((spec) => (
            <option key={spec.name} value={spec.name}>
              {spec.muscleGroup}
            </option>
          ))}
        </datalist>

        {/* Exercises List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Exercises (Sets, Reps, kg & Est. kcal)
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

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {exercises.map((ex, idx) => {
              const est = estimateExerciseCalories({
                exerciseName: ex.exercise_name,
                sets: ex.sets,
                reps: ex.reps,
                weightKg: ex.weight_kg,
                bodyWeightKg,
              });

              return (
                <div
                  key={idx}
                  className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 space-y-1.5"
                >
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      list="exercise-catalog-list"
                      placeholder="Exercise (e.g. Bench Press, Squat...)"
                      value={ex.exercise_name}
                      onChange={(e) => updateExerciseRow(idx, { exercise_name: e.target.value })}
                      className="col-span-12 sm:col-span-4 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                    <div className="col-span-4 sm:col-span-2 flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        value={ex.sets}
                        onChange={(e) => updateExerciseRow(idx, { sets: Number(e.target.value) })}
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-1.5 py-1.5 text-xs text-white text-center font-mono"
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
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-1.5 py-1.5 text-xs text-white text-center font-mono"
                        aria-label="Reps"
                      />
                      <span className="text-[10px] text-slate-400">reps</span>
                    </div>
                    <div className="col-span-4 sm:col-span-2 flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={ex.weight_kg}
                        onChange={(e) =>
                          updateExerciseRow(idx, { weight_kg: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-white/10 bg-slate-900 px-1.5 py-1.5 text-xs text-white text-center font-mono"
                        aria-label="Weight in kg"
                      />
                      <span className="text-[10px] text-slate-400">kg</span>
                    </div>
                    <div className="col-span-10 sm:col-span-1 flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        value={ex.calories_burned}
                        onChange={(e) =>
                          updateExerciseRow(idx, {
                            calories_burned: Math.max(0, Number(e.target.value)),
                            manualKcal: true,
                          })
                        }
                        className={`w-full rounded-lg border px-1.5 py-1.5 text-xs text-center font-mono ${
                          ex.manualKcal
                            ? 'border-amber-400/50 bg-amber-500/10 text-amber-200'
                            : 'border-white/10 bg-slate-900 text-amber-300'
                        }`}
                        title="Estimated calories burned for this exercise (editable)"
                        aria-label="Exercise calories burned"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex items-center justify-end gap-1">
                      {ex.manualKcal && (
                        <button
                          type="button"
                          onClick={() => resetRowAutoKcal(idx)}
                          className="text-amber-300 hover:text-white"
                          title="Reset to automatic calorie estimate"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeExerciseRow(idx)}
                        className="text-slate-500 hover:text-rose-400"
                        aria-label="Remove exercise"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {ex.exercise_name.trim().length > 0 && (
                    <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
                      <span>
                        {est.matchedName
                          ? `Matched: ${est.matchedName}`
                          : 'Custom exercise formula'}{' '}
                        • ~{est.kcalPerRep.toFixed(2)} kcal/rep
                      </span>
                      <span className="font-mono text-amber-300/90">
                        {ex.calories_burned} kcal {ex.manualKcal ? '(manual)' : '(auto)'}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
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
