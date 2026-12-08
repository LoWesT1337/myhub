import {
  ArrowRight,
  CheckSquare,
  Clock,
  Dumbbell,
  Flame,
  FolderKanban,
  Sparkles,
  StickyNote,
  Trophy,
} from 'lucide-react';
import { HUB_APPS, type HubTabId } from '../registry/apps';
import type { HealthResponse, SolitaireStatsResponse } from '../api/client';
import type { TodayFitnessSummary } from '../api/fitness';
import type { NotesSummary } from '../api/notes';
import type { ProjectsSummary } from '../api/projects';
import type { TodosSummary } from '../api/todos';
import type { DropSummary } from '../api/drop';
import type { VideosSummary } from '../api/videos';

interface HomePageProps {
  onNavigate: (tab: HubTabId) => void;
  stats: SolitaireStatsResponse | null;
  fitnessSummary: TodayFitnessSummary | null;
  projectsSummary: ProjectsSummary | null;
  notesSummary: NotesSummary | null;
  todosSummary: TodosSummary | null;
  dropSummary: DropSummary | null;
  videosSummary: VideosSummary | null;
  health: HealthResponse | null;
}

export function HomePage({
  onNavigate,
  stats,
  fitnessSummary,
  projectsSummary,
  notesSummary,
  todosSummary,
  dropSummary,
  videosSummary,
  health,
}: HomePageProps) {
  const activeApps = HUB_APPS.filter((a) => a.status === 'active');

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 via-[#10172a] to-slate-950 p-6 sm:p-10 shadow-2xl">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Personal Docker-Hosted Hub
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Welcome back to <span className="text-indigo-400">My Hub</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Your modular self-hosted workspace for puzzles, fitness, projects, notes, and daily
            todos — running cleanly in Docker with PostgreSQL persistence.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('association-solitaire')}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 transition-all"
            >
              Association Solitaire
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('fitness')}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-all"
            >
              Fitness & Meals
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/15 px-4 py-2.5 text-sm font-semibold text-violet-200 hover:bg-violet-500/25 transition-all"
            >
              Projects
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('drop')}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-all"
            >
              Quick Drop{dropSummary && dropSummary.active_count > 0 ? ` (${dropSummary.active_count})` : ''}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('videos')}
              className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-500/35 bg-fuchsia-500/15 px-4 py-2.5 text-sm font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition-all"
            >
              Video Vault{videosSummary && videosSummary.ready_videos > 0 ? ` (${videosSummary.ready_videos})` : ''}
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/80 px-3.5 py-2.5 text-xs font-medium text-slate-300">
              <span
                className={`h-2 w-2 rounded-full ${
                  health?.database === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              PostgreSQL {health?.database === 'connected' ? 'Connected' : 'Checking...'}
            </div>
          </div>
        </div>
      </section>

      {/* Personal Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Puzzles Solved</span>
            <Trophy className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-white">
            {stats ? `${stats.summary.puzzles_solved}/${stats.summary.total_puzzles}` : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today&apos;s kcal</span>
            <Flame className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-white">
            {fitnessSummary
              ? `${fitnessSummary.today.calories_in}/${fitnessSummary.goals.daily_calories}`
              : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Weekly Workouts</span>
            <Dumbbell className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-white">
            {fitnessSummary
              ? `${fitnessSummary.weekly_completed_workouts}/${fitnessSummary.goals.weekly_workouts}`
              : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Project Tasks</span>
            <FolderKanban className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-white">
            {projectsSummary ? `${projectsSummary.open_tasks} open` : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Notes</span>
            <StickyNote className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-white">
            {notesSummary ? `${notesSummary.total_notes} saved` : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Open Todos</span>
            <CheckSquare className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-white">
            {todosSummary ? `${todosSummary.open_todos} left` : '—'}
          </div>
        </div>
      </section>

      {/* Active Apps + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Your Hub Modules ({activeApps.length})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeApps.map((app) => {
              const Icon = app.icon;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => app.tabId && onNavigate(app.tabId)}
                  className={`group text-left rounded-2xl border bg-gradient-to-br p-5 transition-all hover:-translate-y-0.5 shadow-lg ${app.accentColor}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950/70 border border-white/10">
                      <Icon className="h-5 w-5 text-amber-400" />
                    </div>
                    <span className="rounded-full bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      Live
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white group-hover:text-indigo-200 transition-colors">
                    {app.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">{app.description}</p>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                    Open Module
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Solitaire Activity */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
            Recent Solitaire Activity
          </h2>
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
            {!stats || stats.recent_runs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                <Clock className="h-6 w-6 mx-auto text-slate-500" />
                <p>No completed games yet. Play Association Solitaire to start tracking runs!</p>
              </div>
            ) : (
              stats.recent_runs.slice(0, 6).map((run) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-slate-950/50 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-200 truncate">
                      {run.puzzle_title}
                    </div>
                    <div className="text-[11px] text-slate-400 capitalize">
                      {run.difficulty} • {run.mode} • {run.moves_used} moves
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      run.won
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {run.won ? 'Won' : 'Lost'}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
