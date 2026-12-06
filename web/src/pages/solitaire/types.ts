export type GameMode = 'classic' | 'relaxed';
export type GameStatus = 'playing' | 'won' | 'lost';
export type CardKind = 'crown' | 'word';

export interface SolitaireCard {
  id: string;
  kind: CardKind;
  categoryId: string;
  label: string;
  faceUp: boolean;
}

export interface FoundationSlot {
  slotIndex: number;
  categoryId: string | null;
  categoryTitle: string | null;
  placedWords: SolitaireCard[];
  targetCount: number;
}

export type CardSource =
  | { type: 'waste' }
  | { type: 'tableau'; colIndex: number; cardIndex: number };

export type MoveTarget =
  | { type: 'foundation'; slotIndex: number }
  | { type: 'tableau'; colIndex: number };

export interface GameSnapshot {
  tableau: SolitaireCard[][];
  stock: SolitaireCard[];
  waste: SolitaireCard[];
  foundations: FoundationSlot[];
  completedCategories: Array<{ id: string; title: string }>;
  movesUsed: number;
  status: GameStatus;
}

export interface GameState extends GameSnapshot {
  puzzleId: number;
  puzzleTitle: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'mega';
  mode: GameMode;
  moveLimit: number;
  totalCategories: number;
  categoryTargetMap: Record<string, number>;
  history: GameSnapshot[];
  undosUsed: number;
  hintsUsed: number;
  feedback: { type: 'info' | 'success' | 'error'; message: string } | null;
}

export interface HintSuggestion {
  message: string;
  source?: CardSource;
  target?: MoveTarget;
  action?: 'draw' | 'undo';
}
