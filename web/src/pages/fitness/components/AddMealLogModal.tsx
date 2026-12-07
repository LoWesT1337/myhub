import { useMemo, useState } from 'react';
import { Plus, Search, Star, Utensils, X } from 'lucide-react';
import type { MealItem, MealSlot } from '../../../api/fitness';

interface AddMealLogModalProps {
  date: string;
  initialSlot: MealSlot;
  mealsLibrary: MealItem[];
  onClose: () => void;
  onLogFromLibrary: (payload: {
    slot: MealSlot;
    meal_id: number;
    servings: number;
  }) => Promise<void>;
  onLogCustom: (payload: {
    slot: MealSlot;
    name: string;
    servings: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    save_to_library: boolean;
    serving_label: string;
  }) => Promise<void>;
}

const SLOTS: Array<{ value: MealSlot; label: string }> = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
];

export function AddMealLogModal({
  date,
  initialSlot,
  mealsLibrary,
  onClose,
  onLogFromLibrary,
  onLogCustom,
}: AddMealLogModalProps) {
  const [mode, setMode] = useState<'library' | 'custom'>('library');
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [search, setSearch] = useState('');
  const [slotFilter, setSlotFilter] = useState<'all' | MealSlot>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [servings, setServings] = useState(1);
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  // Custom meal state
  const [customName, setCustomName] = useState('');
  const [customServingLabel, setCustomServingLabel] = useState('1 Portion');
  const [customCalories, setCustomCalories] = useState(350);
  const [customProtein, setCustomProtein] = useState(20);
  const [customCarbs, setCustomCarbs] = useState(35);
  const [customFat, setCustomFat] = useState(12);
  const [saveToLibrary, setSaveToLibrary] = useState(true);
  const [savingCustom, setSavingCustom] = useState(false);

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mealsLibrary.filter((m) => {
      if (favoritesOnly && !m.is_favorite) return false;
      if (slotFilter !== 'all' && m.default_slot !== slotFilter) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [mealsLibrary, search, slotFilter, favoritesOnly]);

  const handleQuickLog = async (mealId: number) => {
    setSubmittingId(mealId);
    try {
      await onLogFromLibrary({ slot, meal_id: mealId, servings });
      onClose();
    } finally {
      setSubmittingId(null);
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    setSavingCustom(true);
    try {
      await onLogCustom({
        slot,
        name: customName.trim(),
        servings,
        calories: customCalories,
        protein_g: customProtein,
        carbs_g: customCarbs,
        fat_g: customFat,
        save_to_library: saveToLibrary,
        serving_label: customServingLabel,
      });
      onClose();
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="max-w-2xl w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-4 my-8">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Utensils className="h-5 w-5 text-amber-400" />
            Log Meal ({date})
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Target Slot & Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setMode('library')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === 'library' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              From Meals DB ({mealsLibrary.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === 'custom' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Custom Entry
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 font-semibold">Slot:</span>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as MealSlot)}
              className="rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
            >
              {SLOTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            <span className="text-slate-400 font-semibold ml-1">Portions:</span>
            <input
              type="number"
              min={0.25}
              max={10}
              step={0.25}
              value={servings}
              onChange={(e) => setServings(Math.max(0.25, Number(e.target.value) || 1))}
              className="w-16 rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 text-xs text-white text-center font-mono"
            />
          </div>
        </div>

        {mode === 'library' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search Austrian meals or your saved foods..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 pl-9 pr-3 py-2 text-xs sm:text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <select
                value={slotFilter}
                onChange={(e) => setSlotFilter(e.target.value as 'all' | MealSlot)}
                className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-slate-200"
              >
                <option value="all">All Categories</option>
                {SLOTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setFavoritesOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  favoritesOnly
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-slate-950 text-slate-400 hover:text-white'
                }`}
              >
                <Star className="h-3.5 w-3.5" />
                Favorites
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {filteredMeals.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No matching meals found. Try switching to Custom Entry to create one!
                </div>
              ) : (
                filteredMeals.map((meal) => (
                  <div
                    key={meal.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3 hover:border-white/20"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {meal.is_favorite && (
                          <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400 shrink-0" />
                        )}
                        <span className="text-sm font-semibold text-white truncate">
                          {meal.name}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span>{meal.serving_label}</span>
                        <span className="font-mono font-bold text-amber-300">
                          {Math.round(meal.calories * servings)} kcal
                        </span>
                        <span className="font-mono text-indigo-300">
                          P {Math.round(meal.protein_g * servings * 10) / 10}g
                        </span>
                        <span className="font-mono text-amber-200">
                          C {Math.round(meal.carbs_g * servings * 10) / 10}g
                        </span>
                        <span className="font-mono text-cyan-300">
                          F {Math.round(meal.fat_g * servings * 10) / 10}g
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={submittingId === meal.id}
                      onClick={() => handleQuickLog(meal.id)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {submittingId === meal.id ? 'Adding...' : 'Log'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleCustomSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Meal Name</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Protein Shake with Oat Milk"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Serving Label (metric)</span>
                <input
                  type="text"
                  value={customServingLabel}
                  onChange={(e) => setCustomServingLabel(e.target.value)}
                  placeholder="e.g. 250 g or 350 ml"
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Calories (kcal)</span>
                <input
                  type="number"
                  min={0}
                  value={customCalories}
                  onChange={(e) => setCustomCalories(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Protein (g)</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={customProtein}
                  onChange={(e) => setCustomProtein(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Carbs (g)</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={customCarbs}
                  onChange={(e) => setCustomCarbs(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Fat (g)</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={customFat}
                  onChange={(e) => setCustomFat(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToLibrary}
                onChange={(e) => setSaveToLibrary(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-indigo-600"
              />
              Also save to Meals Database for future 1-click logging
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
                disabled={savingCustom}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {savingCustom ? 'Logging...' : 'Log Meal'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
