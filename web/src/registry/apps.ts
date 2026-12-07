import type { LucideIcon } from 'lucide-react';
import { CheckSquare, Crown, Dumbbell, FolderKanban, StickyNote } from 'lucide-react';

export type HubTabId = 'home' | 'association-solitaire' | 'fitness' | 'projects';

export interface HubAppDefinition {
  id: string;
  tabId?: HubTabId;
  name: string;
  tagline: string;
  description: string;
  status: 'active' | 'planned';
  category: string;
  icon: LucideIcon;
  accentColor: string;
}

/**
 * Central registry for My Hub use cases.
 * Active apps render as navigation tabs (in order) and launch cards on Home.
 * Planned apps appear on the Home landing page as upcoming workspace slots.
 */
export const HUB_APPS: HubAppDefinition[] = [
  {
    id: 'association-solitaire',
    tabId: 'association-solitaire',
    name: 'Association Solitaire',
    tagline: 'Word-category solitaire puzzles',
    description:
      'Open category crown slots, uncover hidden tableau cards, stack matching words, and clear every group up to 70-card Mega boards.',
    status: 'active',
    category: 'Games & Puzzles',
    icon: Crown,
    accentColor: 'from-amber-500/20 to-indigo-500/20 border-amber-500/30',
  },
  {
    id: 'fitness',
    tabId: 'fitness',
    name: 'Fitness & Meals',
    tagline: 'Workouts, macros & Austrian meals DB',
    description:
      'Interactive monthly calendar for tracking daily calories, full macros (P/C/F), Austrian starter meals, and detailed workout exercises in metric units.',
    status: 'active',
    category: 'Health & Training',
    icon: Dumbbell,
    accentColor: 'from-emerald-500/20 to-cyan-500/20 border-emerald-500/30',
  },
  {
    id: 'projects',
    tabId: 'projects',
    name: 'Projects',
    tagline: 'Projects, tasks, subtasks & Kanban board',
    description:
      'Plan personal projects with drag-and-drop Kanban columns (Backlog, To Do, In Progress, Review, Done), list view, and nested subtask checklists.',
    status: 'active',
    category: 'Planning',
    icon: FolderKanban,
    accentColor: 'from-violet-500/20 to-fuchsia-500/20 border-violet-500/30',
  },
  {
    id: 'general-notes',
    name: 'General Notes',
    tagline: 'Personal notes synced to PostgreSQL',
    description: 'Clean searchable workspace for general notes, ideas, and quick reference.',
    status: 'planned',
    category: 'Knowledge (M8)',
    icon: StickyNote,
    accentColor: 'from-slate-800/60 to-slate-900/60 border-white/10',
  },
  {
    id: 'todo-list',
    name: 'Simple Todo List',
    tagline: 'Lightweight daily checklist',
    description: 'Fast personal todo list for everyday errands and quick action items.',
    status: 'planned',
    category: 'Productivity (M9)',
    icon: CheckSquare,
    accentColor: 'from-slate-800/60 to-slate-900/60 border-white/10',
  },
];

export const ACTIVE_NAV_APPS = HUB_APPS.filter(
  (app): app is HubAppDefinition & { tabId: HubTabId } =>
    app.status === 'active' && Boolean(app.tabId)
);
