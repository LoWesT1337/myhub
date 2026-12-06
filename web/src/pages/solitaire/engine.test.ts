import { describe, expect, it } from 'vitest';
import type { PuzzleSummary } from '../../api/client';
import {
  computeHint,
  createGameState,
  drawFromStock,
  moveCards,
  switchGameMode,
  undoMove,
} from './engine';

const SAMPLE_PUZZLE: PuzzleSummary = {
  id: 1,
  slug: 'test-puzzle',
  title: 'Test Puzzle',
  pack: 'Test',
  difficulty: 'easy',
  foundation_slots: 2,
  tableau_columns: 4,
  move_limit: 20,
  wins_count: 0,
  plays_count: 0,
  best_moves: null,
  categories: [
    { id: 'citrus', title: 'Citrus', words: ['LEMON', 'LIME', 'ORANGE', 'POMELO'] },
    { id: 'planets', title: 'Planets', words: ['MARS', 'VENUS', 'SATURN', 'NEPTUNE'] },
    { id: 'trees', title: 'Trees', words: ['OAK', 'MAPLE', 'BIRCH', 'PINE'] },
  ],
};

describe('Association Solitaire engine', () => {
  it('deals cards into tableau and stock with at least one visible crown card', () => {
    const state = createGameState(SAMPLE_PUZZLE, 'classic', 42);
    const tableauCount = state.tableau.reduce((acc, col) => acc + col.length, 0);
    expect(tableauCount).toBe(10);
    expect(state.stock.length).toBe(5);
    expect(tableauCount + state.stock.length).toBe(15);

    const visibleCrown = state.tableau.some(
      (col) => col.length > 0 && col[col.length - 1].kind === 'crown' && col[col.length - 1].faceUp
    );
    expect(visibleCrown).toBe(true);
  });

  it('opens a foundation slot with a crown card, collects all words, and frees the slot', () => {
    let state = createGameState(SAMPLE_PUZZLE, 'classic', 7);
    // Construct deterministic simple board for verification
    state = {
      ...state,
      tableau: [
        [
          { id: 'crown-citrus', kind: 'crown', categoryId: 'citrus', label: 'Citrus', faceUp: true },
        ],
        [
          { id: 'w1', kind: 'word', categoryId: 'citrus', label: 'LEMON', faceUp: true },
          { id: 'w2', kind: 'word', categoryId: 'citrus', label: 'LIME', faceUp: true },
        ],
        [
          { id: 'w3', kind: 'word', categoryId: 'citrus', label: 'ORANGE', faceUp: true },
        ],
        [
          { id: 'w4', kind: 'word', categoryId: 'citrus', label: 'POMELO', faceUp: true },
        ],
      ],
      stock: [],
      waste: [],
    };

    // Word cannot go to empty foundation slot
    const invalidRes = moveCards(
      state,
      { type: 'tableau', colIndex: 2, cardIndex: 0 },
      { type: 'foundation', slotIndex: 0 }
    );
    expect(invalidRes.moved).toBe(false);

    // Crown opens foundation slot 0
    const openRes = moveCards(
      state,
      { type: 'tableau', colIndex: 0, cardIndex: 0 },
      { type: 'foundation', slotIndex: 0 }
    );
    expect(openRes.moved).toBe(true);
    state = openRes.nextState;
    expect(state.foundations[0].categoryId).toBe('citrus');

    // Move same-category stack [LEMON, LIME] together
    const stackRes = moveCards(
      state,
      { type: 'tableau', colIndex: 1, cardIndex: 0 },
      { type: 'foundation', slotIndex: 0 }
    );
    expect(stackRes.moved).toBe(true);
    state = stackRes.nextState;
    expect(state.foundations[0].placedWords).toHaveLength(2);

    // Move remaining two words -> slot completes and clears
    state = moveCards(
      state,
      { type: 'tableau', colIndex: 2, cardIndex: 0 },
      { type: 'foundation', slotIndex: 0 }
    ).nextState;
    state = moveCards(
      state,
      { type: 'tableau', colIndex: 3, cardIndex: 0 },
      { type: 'foundation', slotIndex: 0 }
    ).nextState;

    expect(state.completedCategories).toHaveLength(1);
    expect(state.foundations[0].categoryId).toBeNull();
  });

  it('supports stock draw, recycling, and undo', () => {
    let state = createGameState(SAMPLE_PUZZLE, 'classic', 12);
    const initialStock = state.stock.length;
    expect(initialStock).toBeGreaterThan(0);

    state = drawFromStock(state);
    expect(state.stock.length).toBe(initialStock - 1);
    expect(state.waste.length).toBe(1);
    expect(state.movesUsed).toBe(1);

    // Exhaust stock then recycle waste
    while (state.stock.length > 0) {
      state = drawFromStock(state);
    }
    expect(state.stock.length).toBe(0);
    expect(state.waste.length).toBe(initialStock);

    state = drawFromStock(state);
    expect(state.stock.length).toBe(initialStock);
    expect(state.waste.length).toBe(0);

    // Undo restores previous step
    state = undoMove(state);
    expect(state.stock.length).toBe(0);
    expect(state.waste.length).toBe(initialStock);
    expect(state.undosUsed).toBe(1);
  });

  it('triggers loss in classic mode at move limit and recovers when switching to relaxed', () => {
    let state = createGameState({ ...SAMPLE_PUZZLE, move_limit: 1 }, 'classic', 3);
    state = drawFromStock(state);
    expect(state.status).toBe('lost');

    state = switchGameMode(state, 'relaxed');
    expect(state.status).toBe('playing');
  });

  it('provides actionable hints', () => {
    const state = createGameState(SAMPLE_PUZZLE, 'classic', 42);
    const hint = computeHint(state);
    expect(hint.message).toContain('Crown');
    expect(hint.target).toEqual({ type: 'foundation', slotIndex: 0 });
  });

  it('supports mega boards with 7 columns, 10 categories, and 6 words per category', () => {
    const megaPuzzle: PuzzleSummary = {
      id: 99,
      slug: 'mega-test',
      title: 'Mega Test',
      pack: 'Mega Boards',
      difficulty: 'mega',
      foundation_slots: 5,
      tableau_columns: 7,
      move_limit: 128,
      wins_count: 0,
      plays_count: 0,
      best_moves: null,
      categories: Array.from({ length: 10 }, (_, idx) => ({
        id: `cat-${idx}`,
        title: `Category ${idx}`,
        words: Array.from({ length: 6 }, (_, wIdx) => `WORD_${idx}_${wIdx}`),
      })),
    };

    const state = createGameState(megaPuzzle, 'classic', 101);
    const tableauCount = state.tableau.reduce((acc, col) => acc + col.length, 0);
    expect(state.tableau).toHaveLength(7);
    expect(state.foundations).toHaveLength(5);
    expect(tableauCount + state.stock.length).toBe(70);
    expect(state.categoryTargetMap['cat-0']).toBe(6);

    const visibleCrowns = state.tableau.filter(
      (col) => col.length > 0 && col[col.length - 1].kind === 'crown' && col[col.length - 1].faceUp
    );
    expect(visibleCrowns.length).toBeGreaterThanOrEqual(2);
  });
});
