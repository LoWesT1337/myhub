import { ChevronLeft, ChevronRight, Dumbbell } from 'lucide-react';
import type { CalendarDaySummary, FitnessGoals } from '../../../api/fitness';

interface CalendarGridProps {
  month: string; // YYYY-MM
  selectedDate: string; // YYYY-MM-DD
  todayDate: string;
  daysMap: Record<string, CalendarDaySummary>;
  goals: FitnessGoals;
  onChangeMonth: (nextMonth: string) => void;
  onSelectDate: (date: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function formatMonthTitle(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function CalendarGrid({
  month,
  selectedDate,
  todayDate,
  daysMap,
  goals,
  onChangeMonth,
  onSelectDate,
}: CalendarGridProps) {
  const [year, mon] = month.split('-').map(Number);
  const firstDayUtc = new Date(Date.UTC(year, mon - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDayUtc.getUTCDay() + 6) % 7;

  const cells: Array<string | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${month}-${String(day).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-bold text-white">{formatMonthTitle(month)}</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, -1))}
            className="rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeMonth(todayDate.slice(0, 7));
              onSelectDate(todayDate);
            }}
            className="rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, 1))}
            className="rounded-lg border border-white/10 bg-slate-800/80 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 py-1">
            {wd}
          </div>
        ))}

        {cells.map((dateStr, idx) => {
          if (!dateStr) {
            return <div key={`empty-${idx}`} className="h-20 sm:h-24 rounded-xl bg-slate-950/25" />;
          }

          const dayNumber = Number(dateStr.slice(-2));
          const data = daysMap[dateStr];
          const isSelected = dateStr === selectedDate;
          const isToday = dateStr === todayDate;

          const effectiveBudget =
            goals.daily_calories +
            (goals.add_burned_to_budget && data ? data.calories_burned : 0);

          const hasMeals = Boolean(data && data.meal_entries > 0);
          const hasWorkouts = Boolean(data && data.workouts.length > 0);
          const completedWorkouts = data?.workouts.filter((w) => w.completed).length ?? 0;

          let kcalColor = 'text-slate-400 bg-slate-800/80';
          if (hasMeals && data) {
            if (data.calories_in <= effectiveBudget) {
              kcalColor = 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/30';
            } else if (data.calories_in <= effectiveBudget + 200) {
              kcalColor = 'text-amber-300 bg-amber-500/15 border border-amber-500/30';
            } else {
              kcalColor = 'text-rose-300 bg-rose-500/15 border border-rose-500/30';
            }
          }

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              className={`h-20 sm:h-24 rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition-all ${
                isSelected
                  ? 'border-indigo-400 bg-indigo-500/20 ring-1 ring-indigo-400/60 shadow-lg'
                  : isToday
                    ? 'border-emerald-500/40 bg-slate-900/90 hover:border-slate-500'
                    : 'border-white/5 bg-slate-950/60 hover:border-white/20 hover:bg-slate-900/80'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`font-mono text-xs font-bold ${
                    isToday
                      ? 'text-emerald-300'
                      : isSelected
                        ? 'text-white'
                        : 'text-slate-300'
                  }`}
                >
                  {dayNumber}
                </span>

                {hasWorkouts && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-bold ${
                      completedWorkouts > 0
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                    title={data?.workouts.map((w) => w.title).join(', ')}
                  >
                    <Dumbbell className="h-2.5 w-2.5" />
                    {data?.workouts.length}
                  </span>
                )}
              </div>

              <div className="space-y-1 w-full">
                {hasMeals && data && (
                  <div
                    className={`rounded px-1 py-0.5 font-mono text-[10px] font-semibold text-center truncate ${kcalColor}`}
                  >
                    {data.calories_in}
                  </div>
                )}
                {hasWorkouts && data && (
                  <div className="truncate text-[10px] text-slate-300 font-medium hidden sm:block">
                    {data.workouts[0].title}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Within calorie target / Workout done
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Slightly over / Planned workout
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          Over budget
        </span>
      </div>
    </div>
  );
}
