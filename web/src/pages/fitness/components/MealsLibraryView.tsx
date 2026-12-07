import { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Star, Trash2, X } from 'lucide-react';
import type { MealItem, MealSlot } from '../../../api/fitness';

interface MealsLibraryViewProps {
  meals: MealItem[];
  selectedDate: string;
  onCreateMeal: (payload: Omit<MealItem, 'id'>) => Promise<void>;
  onUpdateMeal: (id: number, payload: Partial<Omit<MealItem, 'id'>>) => Promise<void>;
  onDeleteMeal: (id: number) => Promise<void>;
  onQuickLogToDate: (meal: MealItem) => Promise<void>;
}

const SLOTS: Array<{ value: MealSlot; label: string }> = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
];

export function MealsLibraryView({
  meals,
  selectedDate,
  onCreateMeal,
  onUpdateMeal,
  onDeleteMeal,
  onQuickLogToDate,
}: MealsLibraryViewProps) {
  const [search, setSearch] = useState('');
  const [slotFilter, setSlotFilter] = useState<'all' | MealSlot>('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [editingMeal, setEditingMeal] = useState<MealItem | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [defaultSlot, setDefaultSlot] = useState<MealSlot>('lunch');
  const [servingLabel, setServingLabel] = useState('1 Portion (350 g)');
  const [calories, setCalories] = useState(450);
  const [proteinG, setProteinG] = useState(30);
  const [carbsG, setCarbsG] = useState(45);
  const [fatG, setFatG] = useState(15);
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingMeal(null);
    setName('');
    setDefaultSlot('lunch');
    setServingLabel('1 Portion (350 g)');
    setCalories(450);
    setProteinG(30);
    setCarbsG(45);
    setFatG(15);
    setIsFavorite(false);
    setShowForm(true);
  };

  const openEdit = (meal: MealItem) => {
    setEditingMeal(meal);
    setName(meal.name);
    setDefaultSlot(meal.default_slot);
    setServingLabel(meal.serving_label);
    setCalories(meal.calories);
    setProteinG(meal.protein_g);
    setCarbsG(meal.carbs_g);
    setFatG(meal.fat_g);
    setIsFavorite(meal.is_favorite);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        default_slot: defaultSlot,
        serving_label: servingLabel.trim() || '1 Portion',
        calories,
        protein_g: proteinG,
        carbs_g: carbsG,
        fat_g: fatG,
        is_favorite: isFavorite,
        notes: null,
      };
      if (editingMeal) {
        await onUpdateMeal(editingMeal.id, payload);
      } else {
        await onCreateMeal(payload);
      }
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meals.filter((m) => {
      if (favoritesOnly && !m.is_favorite) return false;
      if (slotFilter !== 'all' && m.default_slot !== slotFilter) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [meals, search, slotFilter, favoritesOnly]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search meals database..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950 pl-9 pr-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(['all', 'breakfast', 'lunch', 'dinner', 'snack'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSlotFilter(s)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  slotFilter === s
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              favoritesOnly
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-slate-950 text-slate-400 hover:text-white'
            }`}
          >
            <Star className="h-3.5 w-3.5" />
            Favorites
          </button>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-500 shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Meal
        </button>
      </div>

      {/* Meals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((meal) => (
          <div
            key={meal.id}
            className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 flex flex-col justify-between gap-3 hover:border-white/20 transition-colors"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-md bg-slate-800 border border-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                    {meal.default_slot}
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                    {meal.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{meal.serving_label}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onUpdateMeal(meal.id, { is_favorite: !meal.is_favorite })}
                  className="text-slate-400 hover:text-amber-300 shrink-0 p-1"
                  aria-label="Toggle favorite"
                >
                  <Star
                    className={`h-4 w-4 ${
                      meal.is_favorite ? 'text-amber-400 fill-amber-400' : ''
                    }`}
                  />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl bg-slate-950/70 border border-white/5 p-2.5 text-center">
                <div>
                  <div className="text-[10px] text-slate-400">kcal</div>
                  <div className="font-mono text-xs font-bold text-amber-300">{meal.calories}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Protein</div>
                  <div className="font-mono text-xs font-bold text-indigo-300">
                    {meal.protein_g}g
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Carbs</div>
                  <div className="font-mono text-xs font-bold text-amber-200">{meal.carbs_g}g</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Fat</div>
                  <div className="font-mono text-xs font-bold text-cyan-300">{meal.fat_g}g</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => onQuickLogToDate(meal)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/30 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Log to {selectedDate}
              </button>

              <button
                type="button"
                onClick={() => openEdit(meal)}
                className="rounded-xl border border-white/10 bg-slate-800/80 p-2 text-slate-300 hover:text-white"
                aria-label="Edit meal"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onDeleteMeal(meal.id)}
                className="rounded-xl border border-white/10 bg-slate-800/80 p-2 text-slate-400 hover:text-rose-400"
                aria-label="Delete meal"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="max-w-lg w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {editingMeal ? 'Edit Meal' : 'Add Meal to Database'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-semibold">Meal Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Default Slot</span>
                <select
                  value={defaultSlot}
                  onChange={(e) => setDefaultSlot(e.target.value as MealSlot)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  {SLOTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Serving Size (metric)</span>
                <input
                  type="text"
                  value={servingLabel}
                  onChange={(e) => setServingLabel(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Calories (kcal)</span>
                <input
                  type="number"
                  min={0}
                  value={calories}
                  onChange={(e) => setCalories(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Protein (g)</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={proteinG}
                  onChange={(e) => setProteinG(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Carbs (g)</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={carbsG}
                  onChange={(e) => setCarbsG(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-300 font-semibold">Fat (g)</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={fatG}
                  onChange={(e) => setFatG(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm text-white font-mono"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isFavorite}
                onChange={(e) => setIsFavorite(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-amber-500"
              />
              Mark as favorite
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-white/10 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Meal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
