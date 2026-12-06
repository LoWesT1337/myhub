import type { LucideIcon } from 'lucide-react';
import { Crown, StickyNote, Timer, Wrench } from 'lucide-react';

export type HubTabId = 'home' | 'association-solitaire';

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
      'Open category crown slots, uncover hidden tableau cards, stack matching words, and clear every group before your moves run out.',
    status: 'active',
    category: 'Games & Puzzles',
    icon: Crown,
    accentColor: 'from-amber-500/20 to-indigo-500/20 border-amber-500/30',
  },
  {
    id: 'quick-notes',
    name: 'Scratchpad & Snippets',
    tagline: 'Instant personal notes & code snippets',
    description: 'Markdown scratchpad synced to PostgreSQL for quick capture across devices.',
    status: 'planned',
    category: 'Productivity',
    icon: StickyNote,
    accentColor: 'from-slate-800/60 to-slate-900/60 border-white/10',
  },
  {
    id: 'focus-timer',
    name: 'Focus & Habit Tracker',
    tagline: 'Daily routines & Pomodoro sessions',
    description: 'Track deep work blocks, streaks, and daily personal checklists.',
    status: 'planned',
    category: 'Routines',
    icon: Timer,
    accentColor: 'from-slate-800/60 to-slate-900/60 border-white/10',
  },
  {
    id: 'dev-toolbox',
    name: 'Personal Utilities',
    tagline: 'JSON, regex & converters',
    description: 'Offline-first developer utilities hosted cleanly inside your own container.',
    status: 'planned',
    category: 'Tools',
    icon: Wrench,
    accentColor: 'from-slate-800/60 to-slate-900/60 border-white/10',
  },
];

export const ACTIVE_NAV_APPS = HUB_APPS.filter(
  (app): app is HubAppDefinition & { tabId: HubTabId } =>
    app.status === 'active' && Boolean(app.tabId)
);
