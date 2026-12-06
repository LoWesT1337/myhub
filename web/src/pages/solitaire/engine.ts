import type { PuzzleSummary } from '../../api/client';
import type {
  CardSource,
  FoundationSlot,
  GameMode,
  GameSnapshot,
  GameState,
  HintSuggestion,
  MoveTarget,
  SolitaireCard,
} from './types';

function cloneCards(cards: SolitaireCard[]): SolitaireCard[] {
  return cards.map((c) => ({ ...c }));
}

function cloneSnapshot(state: GameSnapshot): GameSnapshot {
  return {
    tableau: state.tableau.map(cloneCards),
    stock: cloneCards(state.stock),
    waste: cloneCards(state.waste),
    foundations: state.foundations.map((f) => ({
      ...f,
      placedWords: cloneCards(f.placedWords),
    })),
    completedCategories: state.completedCategories.map((c) => ({ ...c })),
    movesUsed: state.movesUsed,
    status: state.status,
  };
}

function createRng(seed?: number): () => number {
  if (seed === undefined) {
    return () => Math.random();
  }
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getColumnHeights(tableauColumns: number, totalCards: number): number[] {
  let heights: number[];
  if (tableauColumns === 4) {
    heights = [1, 2, 3, 4];
  } else if (tableauColumns === 5 && totalCards >= 28) {
    heights = [2, 3, 3, 4, 4];
  } else if (tableauColumns === 5) {
    heights = [2, 2, 3, 3, 4];
  } else if (tableauColumns === 6) {
    heights = totalCards >= 40 ? [2, 3, 4, 4, 5, 5] : [2, 3, 3, 4, 4, 4];
  } else if (tableauColumns === 7) {
    heights = totalCards >= 60 ? [3, 4, 4, 5, 5, 6, 6] : [2, 3, 4, 4, 5, 5, 5];
  } else {
    heights = Array.from({ length: tableauColumns }, (_, i) => Math.min(5, i + 1));
  }

  // Ensure at least 1 card remains for stock when possible on small custom decks
  const sum = heights.reduce((acc, h) => acc + h, 0);
  if (sum > totalCards) {
    return Array.from({ length: tableauColumns }, (_, i) =>
      i < totalCards ? 1 : 0
    );
  }
  return heights;
}

export function createGameState(
  puzzle: PuzzleSummary,
  mode: GameMode = 'classic',
  seed?: number
): GameState {
  const rng = createRng(seed);
  const deck: SolitaireCard[] = [];
  const categoryTargetMap: Record<string, number> = {};

  for (const cat of puzzle.categories) {
    categoryTargetMap[cat.id] = cat.words.length;
    deck.push({
      id: `crown-${cat.id}`,
      kind: 'crown',
      categoryId: cat.id,
      label: cat.title,
      faceUp: false,
    });
    for (const word of cat.words) {
      deck.push({
        id: `word-${cat.id}-${word}`,
        kind: 'word',
        categoryId: cat.id,
        label: word,
        faceUp: false,
      });
    }
  }

  const shuffled = shuffle(deck, rng);
  const heights = getColumnHeights(puzzle.tableau_columns, shuffled.length);

  const tableau: SolitaireCard[][] = [];
  let cursor = 0;

  for (const h of heights) {
    const col: SolitaireCard[] = [];
    for (let i = 0; i < h; i++) {
      const card = { ...shuffled[cursor++], faceUp: i === h - 1 };
      col.push(card);
    }
    tableau.push(col);
  }

  const stock: SolitaireCard[] = shuffled.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  // Guarantee at least 1 (or 2 on mega boards) crown cards are immediately visible on the opening tableau
  const desiredVisibleCrowns = puzzle.categories.length >= 8 ? 2 : 1;
  const countVisibleCrowns = () =>
    tableau.filter((col) => col.length > 0 && col[col.length - 1].kind === 'crown').length;

  for (let colIdx = 0; colIdx < tableau.length && countVisibleCrowns() < desiredVisibleCrowns; colIdx++) {
    const col = tableau[colIdx];
    if (col.length === 0 || col[col.length - 1].kind === 'crown') continue;

    const stockCrownIdx = stock.findIndex((c) => c.kind === 'crown');
    if (stockCrownIdx !== -1) {
      const topCard = col[col.length - 1];
      const crownCard = stock[stockCrownIdx];
      col[col.length - 1] = { ...crownCard, faceUp: true };
      stock[stockCrownIdx] = { ...topCard, faceUp: false };
      continue;
    }

    outer: for (let c = 0; c < tableau.length; c++) {
      for (let r = 0; r < tableau[c].length - 1; r++) {
        if (tableau[c][r].kind === 'crown') {
          const topCard = col[col.length - 1];
          const crownCard = tableau[c][r];
          col[col.length - 1] = { ...crownCard, faceUp: true };
          tableau[c][r] = { ...topCard, faceUp: false };
          break outer;
        }
      }
    }
  }

  const foundations: FoundationSlot[] = Array.from(
    { length: puzzle.foundation_slots },
    (_, slotIndex) => ({
      slotIndex,
      categoryId: null,
      categoryTitle: null,
      placedWords: [],
      targetCount: 4,
    })
  );

  return {
    puzzleId: puzzle.id,
    puzzleTitle: puzzle.title,
    difficulty: puzzle.difficulty,
    mode,
    moveLimit: puzzle.move_limit,
    totalCategories: puzzle.categories.length,
    categoryTargetMap,
    tableau,
    stock,
    waste: [],
    foundations,
    completedCategories: [],
    movesUsed: 0,
    status: 'playing',
    history: [],
    undosUsed: 0,
    hintsUsed: 0,
    feedback: null,
  };
}

export function getMovableStack(state: GameState, source: CardSource): SolitaireCard[] | null {
  if (source.type === 'waste') {
    if (state.waste.length === 0) return null;
    return [state.waste[state.waste.length - 1]];
  }

  const col = state.tableau[source.colIndex];
  if (!col || source.cardIndex < 0 || source.cardIndex >= col.length) return null;

  const slice = col.slice(source.cardIndex);
  if (slice.some((c) => !c.faceUp)) return null;

  if (slice.length === 1) return slice;

  // Multi-card moves are allowed only when all cards are word cards of the same category
  const firstCat = slice[0].categoryId;
  if (slice.every((c) => c.kind === 'word' && c.categoryId === firstCat)) {
    return slice;
  }
  return null;
}

function removeFromSource(snapshot: GameSnapshot, source: CardSource, count: number): void {
  if (source.type === 'waste') {
    snapshot.waste.pop();
    return;
  }
  const col = snapshot.tableau[source.colIndex];
  col.splice(source.cardIndex, count);
  if (col.length > 0 && !col[col.length - 1].faceUp) {
    col[col.length - 1] = { ...col[col.length - 1], faceUp: true };
  }
}

function evaluateStatus(state: GameState, nextSnapshot: GameSnapshot): GameSnapshot['status'] {
  if (nextSnapshot.completedCategories.length >= state.totalCategories) {
    return 'won';
  }
  if (state.mode === 'classic' && nextSnapshot.movesUsed >= state.moveLimit) {
    return 'lost';
  }
  return 'playing';
}

export function moveCards(
  state: GameState,
  source: CardSource,
  target: MoveTarget
): { nextState: GameState; moved: boolean; reason?: string } {
  if (state.status !== 'playing') {
    return { nextState: state, moved: false, reason: 'Game has already ended.' };
  }

  const stack = getMovableStack(state, source);
  if (!stack || stack.length === 0) {
    return { nextState: state, moved: false, reason: 'Card cannot be moved right now.' };
  }

  if (target.type === 'tableau') {
    if (source.type === 'tableau' && source.colIndex === target.colIndex) {
      return { nextState: state, moved: false };
    }

    const targetCol = state.tableau[target.colIndex];
    if (!targetCol) {
      return { nextState: state, moved: false, reason: 'Invalid target column.' };
    }

    if (targetCol.length > 0) {
      const targetTop = targetCol[targetCol.length - 1];
      if (!targetTop.faceUp || targetTop.kind !== 'word') {
        return {
          nextState: state,
          moved: false,
          reason: 'Cards can only stack on matching word cards or empty columns.',
        };
      }
      if (stack[0].kind !== 'word' || stack[0].categoryId !== targetTop.categoryId) {
        return {
          nextState: state,
          moved: false,
          reason: `"${stack[0].label}" does not share a category with "${targetTop.label}".`,
        };
      }
    }

    const prevSnapshot = cloneSnapshot(state);
    const next = cloneSnapshot(state);
    removeFromSource(next, source, stack.length);
    next.tableau[target.colIndex].push(...cloneCards(stack));
    next.movesUsed += 1;
    next.status = evaluateStatus(state, next);

    return {
      nextState: {
        ...state,
        ...next,
        history: [...state.history, prevSnapshot],
        feedback: null,
      },
      moved: true,
    };
  }

  // Target is foundation slot
  const slot = state.foundations[target.slotIndex];
  if (!slot) {
    return { nextState: state, moved: false, reason: 'Invalid foundation slot.' };
  }

  if (slot.categoryId === null) {
    if (stack.length !== 1 || stack[0].kind !== 'crown') {
      return {
        nextState: state,
        moved: false,
        reason: 'Empty foundation slots require a Crown category card first.',
      };
    }

    const crown = stack[0];
    const prevSnapshot = cloneSnapshot(state);
    const next = cloneSnapshot(state);
    removeFromSource(next, source, 1);
    next.foundations[target.slotIndex] = {
      slotIndex: target.slotIndex,
      categoryId: crown.categoryId,
      categoryTitle: crown.label,
      placedWords: [],
      targetCount: state.categoryTargetMap[crown.categoryId] ?? 4,
    };
    next.movesUsed += 1;
    next.status = evaluateStatus(state, next);

    return {
      nextState: {
        ...state,
        ...next,
        history: [...state.history, prevSnapshot],
        feedback: { type: 'info', message: `Opened category "${crown.label}".` },
      },
      moved: true,
    };
  }

  // Open foundation slot: requires matching word card(s)
  if (!stack.every((c) => c.kind === 'word' && c.categoryId === slot.categoryId)) {
    return {
      nextState: state,
      moved: false,
      reason: `Does not belong to "${slot.categoryTitle}".`,
    };
  }

  const prevSnapshot = cloneSnapshot(state);
  const next = cloneSnapshot(state);
  removeFromSource(next, source, stack.length);
  const targetSlot = next.foundations[target.slotIndex];
  targetSlot.placedWords.push(...cloneCards(stack));

  let feedback: GameState['feedback'] = null;
  if (targetSlot.placedWords.length >= targetSlot.targetCount) {
    const completedTitle = targetSlot.categoryTitle ?? 'Category';
    next.completedCategories.push({
      id: targetSlot.categoryId!,
      title: completedTitle,
    });
    next.foundations[target.slotIndex] = {
      slotIndex: target.slotIndex,
      categoryId: null,
      categoryTitle: null,
      placedWords: [],
      targetCount: 4,
    };
    feedback = {
      type: 'success',
      message: `Completed "${completedTitle}"! Foundation slot freed.`,
    };
  }

  next.movesUsed += 1;
  next.status = evaluateStatus(state, next);

  return {
    nextState: {
      ...state,
      ...next,
      history: [...state.history, prevSnapshot],
      feedback,
    },
    moved: true,
  };
}

export function drawFromStock(state: GameState): GameState {
  if (state.status !== 'playing') return state;
  if (state.stock.length === 0 && state.waste.length === 0) return state;

  const prevSnapshot = cloneSnapshot(state);
  const next = cloneSnapshot(state);

  if (next.stock.length > 0) {
    const drawn = next.stock.pop()!;
    next.waste.push({ ...drawn, faceUp: true });
  } else {
    next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
    next.waste = [];
  }

  next.movesUsed += 1;
  next.status = evaluateStatus(state, next);

  return {
    ...state,
    ...next,
    history: [...state.history, prevSnapshot],
    feedback: null,
  };
}

export function undoMove(state: GameState): GameState {
  if (state.history.length === 0) return state;
  const previous = state.history[state.history.length - 1];
  const nextHistory = state.history.slice(0, -1);

  return {
    ...state,
    ...cloneSnapshot(previous),
    history: nextHistory,
    undosUsed: state.undosUsed + 1,
    feedback: { type: 'info', message: 'Move undone.' },
  };
}

export function switchGameMode(state: GameState, mode: GameMode): GameState {
  const nextStatus =
    state.completedCategories.length >= state.totalCategories
      ? 'won'
      : mode === 'classic' && state.movesUsed >= state.moveLimit
        ? 'lost'
        : 'playing';

  return {
    ...state,
    mode,
    status: nextStatus,
    feedback: {
      type: 'info',
      message:
        mode === 'relaxed'
          ? 'Switched to Relaxed mode (unlimited moves).'
          : 'Switched to Classic mode (move limit active).',
    },
  };
}

export function computeHint(state: GameState): HintSuggestion {
  if (state.status !== 'playing') {
    return { message: 'Start or restart a puzzle to get hints.' };
  }

  const accessibleSources: Array<{ source: CardSource; stack: SolitaireCard[]; uncoversHidden: boolean }> = [];

  if (state.waste.length > 0) {
    const topWaste = state.waste[state.waste.length - 1];
    accessibleSources.push({
      source: { type: 'waste' },
      stack: [topWaste],
      uncoversHidden: false,
    });
  }

  for (let colIndex = 0; colIndex < state.tableau.length; colIndex++) {
    const col = state.tableau[colIndex];
    if (col.length === 0) continue;

    // Find highest face-up contiguous movable run start
    let runStart = col.length - 1;
    while (
      runStart > 0 &&
      col[runStart - 1].faceUp &&
      col[runStart - 1].kind === 'word' &&
      col[runStart].kind === 'word' &&
      col[runStart - 1].categoryId === col[runStart].categoryId
    ) {
      runStart--;
    }

    const stack = col.slice(runStart);
    const uncoversHidden = runStart > 0 && !col[runStart - 1].faceUp;
    accessibleSources.push({
      source: { type: 'tableau', colIndex, cardIndex: runStart },
      stack,
      uncoversHidden,
    });
  }

  // 1. Place an accessible Crown card into an empty foundation slot
  const emptyFoundation = state.foundations.find((f) => f.categoryId === null);
  if (emptyFoundation) {
    const crownCandidate = accessibleSources.find((c) => c.stack[0].kind === 'crown');
    if (crownCandidate) {
      return {
        message: `Place Crown card "${crownCandidate.stack[0].label}" into Foundation Slot ${emptyFoundation.slotIndex + 1}.`,
        source: crownCandidate.source,
        target: { type: 'foundation', slotIndex: emptyFoundation.slotIndex },
      };
    }
  }

  // 2. Move accessible word(s) onto a matching open foundation slot
  for (const slot of state.foundations) {
    if (!slot.categoryId) continue;
    const match = accessibleSources.find(
      (c) => c.stack[0].kind === 'word' && c.stack[0].categoryId === slot.categoryId
    );
    if (match) {
      return {
        message: `Move "${match.stack[0].label}" to open category "${slot.categoryTitle}".`,
        source: match.source,
        target: { type: 'foundation', slotIndex: slot.slotIndex },
      };
    }
  }

  // 3. Pair matching words in tableau that uncover hidden cards or clear waste
  for (const cand of accessibleSources) {
    if (cand.stack[0].kind !== 'word') continue;
    for (let targetColIdx = 0; targetColIdx < state.tableau.length; targetColIdx++) {
      if (cand.source.type === 'tableau' && cand.source.colIndex === targetColIdx) continue;
      const targetCol = state.tableau[targetColIdx];
      if (targetCol.length === 0) continue;
      const top = targetCol[targetCol.length - 1];
      if (top.faceUp && top.kind === 'word' && top.categoryId === cand.stack[0].categoryId) {
        if (cand.uncoversHidden || cand.source.type === 'waste' || (cand.source.type === 'tableau' && cand.source.cardIndex === 0)) {
          return {
            message: `Stack "${cand.stack[0].label}" onto matching "${top.label}" in Column ${targetColIdx + 1}.`,
            source: cand.source,
            target: { type: 'tableau', colIndex: targetColIdx },
          };
        }
      }
    }
  }

  // 4. Move card blocking a face-down card to an empty tableau column
  const emptyColIdx = state.tableau.findIndex((col) => col.length === 0);
  if (emptyColIdx !== -1) {
    const blocker = accessibleSources.find((c) => c.uncoversHidden);
    if (blocker) {
      return {
        message: `Move "${blocker.stack[0].label}" to empty Column ${emptyColIdx + 1} to reveal a hidden card.`,
        source: blocker.source,
        target: { type: 'tableau', colIndex: emptyColIdx },
      };
    }
  }

  // 5. Draw or recycle from stock
  if (state.stock.length > 0 || state.waste.length > 0) {
    return {
      message:
        state.stock.length > 0
          ? 'Draw a new card from the Stock pile.'
          : 'Recycle the Waste pile back into the Stock.',
      action: 'draw',
    };
  }

  return {
    message: 'No obvious moves found. Try Undo or rearrange cards into empty columns.',
    action: 'undo',
  };
}
