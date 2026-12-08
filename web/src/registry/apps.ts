import type { LucideIcon } from 'lucide-react';
import {
  CheckSquare,
  Clapperboard,
  Crown,
  Dumbbell,
  FolderKanban,
  StickyNote,
  UploadCloud,
} from 'lucide-react';

export type HubTabId =
  | 'home'
  | 'association-solitaire'
  | 'fitness'
  | 'projects'
  | 'notes'
  | 'todo'
  | 'drop'
  | 'videos';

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
      'Interactive monthly calendar for tracking daily calories, full macros (P/C/F), Austrian starter meals, exercise burn estimates, and reusable workouts.',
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
      'Plan personal projects with a 5-column drag-and-drop Kanban board (Backlog, To Do, In Progress, Review, Done), list view, and nested subtasks.',
    status: 'active',
    category: 'Planning',
    icon: FolderKanban,
    accentColor: 'from-violet-500/20 to-fuchsia-500/20 border-violet-500/30',
  },
  {
    id: 'notes',
    tabId: 'notes',
    name: 'Notes',
    tagline: 'General markdown notes & snippets',
    description:
      'Split-pane personal notes studio with categories, tags, pinning, archiving, live markdown preview, and PostgreSQL persistence.',
    status: 'active',
    category: 'Knowledge',
    icon: StickyNote,
    accentColor: 'from-sky-500/20 to-indigo-500/20 border-sky-500/30',
  },
  {
    id: 'todo',
    tabId: 'todo',
    name: 'Todo',
    tagline: 'Fast personal daily checklist',
    description:
      'Lightweight todo checklist with quick add, due dates, priority badges, overdue alerts, and 1-click completion.',
    status: 'active',
    category: 'Productivity',
    icon: CheckSquare,
    accentColor: 'from-rose-500/20 to-amber-500/20 border-rose-500/30',
  },
  {
    id: 'drop',
    tabId: 'drop',
    name: 'Quick Drop',
    tagline: 'Encrypted PC ↔ Phone clipboard & files',
    description:
      'AES-256-GCM encrypted text clipboard and file drop with auto-expiry TTL, burn-after-read, masked secrets, and sandboxed downloads.',
    status: 'active',
    category: 'Utilities',
    icon: UploadCloud,
    accentColor: 'from-cyan-500/20 to-indigo-500/20 border-cyan-500/30',
  },
  {
    id: 'videos',
    tabId: 'videos',
    name: 'Video Vault',
    tagline: 'Offline Instagram, Shorts & TikTok archive',
    description:
      'Download Instagram Reels, YouTube Shorts, and TikToks locally via yt-dlp into categories like Workouts & Meals with loop & speed controls.',
    status: 'active',
    category: 'Media Archive',
    icon: Clapperboard,
    accentColor: 'from-fuchsia-500/20 to-rose-500/20 border-fuchsia-500/30',
  },
];

export const ACTIVE_NAV_APPS = HUB_APPS.filter(
  (app): app is HubAppDefinition & { tabId: HubTabId } =>
    app.status === 'active' && Boolean(app.tabId)
);
