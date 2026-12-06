export interface PuzzleCategory {
  id: string;
  title: string;
  words: string[];
}

export interface PuzzleSummary {
  id: number;
  slug: string;
  title: string;
  pack: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'mega';
  foundation_slots: number;
  tableau_columns: number;
  move_limit: number;
  categories: PuzzleCategory[];
  wins_count: number;
  plays_count: number;
  best_moves: number | null;
}

export interface SolitaireStatsResponse {
  summary: {
    total_runs: number;
    total_wins: number;
    puzzles_solved: number;
    total_puzzles: number;
    best_moves: number;
    avg_winning_moves: number;
    current_streak: number;
  };
  recent_runs: Array<{
    id: number;
    puzzle_id: number;
    puzzle_title: string;
    difficulty: 'easy' | 'medium' | 'hard' | 'mega';
    mode: 'classic' | 'relaxed';
    won: boolean;
    moves_used: number;
    hints_used: number;
    undos_used: number;
    duration_seconds: number;
    completed_at: string;
  }>;
}

export interface HealthResponse {
  status: string;
  database: string;
  timestamp?: string;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('API unavailable');
  return res.json();
}

export async function fetchPuzzles(): Promise<PuzzleSummary[]> {
  const res = await fetch('/api/solitaire/puzzles');
  if (!res.ok) throw new Error('Failed to load puzzles');
  const data = await res.json();
  return data.puzzles;
}

export async function fetchSolitaireStats(): Promise<SolitaireStatsResponse> {
  const res = await fetch('/api/solitaire/stats');
  if (!res.ok) throw new Error('Failed to load stats');
  return res.json();
}

export async function recordSolitaireRun(payload: {
  puzzle_id: number;
  mode: 'classic' | 'relaxed';
  won: boolean;
  moves_used: number;
  hints_used: number;
  undos_used: number;
  duration_seconds: number;
}): Promise<void> {
  const res = await fetch('/api/solitaire/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to record run');
}
