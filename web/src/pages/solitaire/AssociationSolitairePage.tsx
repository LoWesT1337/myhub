import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import {
  CheckCircle2,
  Crown,
  HelpCircle,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {
  fetchPuzzles,
  fetchSolitaireStats,
  recordSolitaireRun,
  type PuzzleSummary,
  type SolitaireStatsResponse,
} from '../../api/client';
import {
  computeHint,
  createGameState,
  drawFromStock,
  getMovableStack,
  moveCards,
  switchGameMode,
  undoMove,
} from './engine';
import type { CardSource, GameMode, GameState, HintSuggestion, MoveTarget } from './types';
import { FoundationRow } from './components/FoundationRow';
import { StockWaste } from './components/StockWaste';
import { TableauBoard } from './components/TableauBoard';

interface AssociationSolitairePageProps {
  onStatsUpdated?: () => void;
}

const DIFFICULTY_STYLES: Record<PuzzleSummary['difficulty'], string> = {
  easy: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  hard: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  mega: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
};

export function AssociationSolitairePage({ onStatsUpdated }: AssociationSolitairePageProps) {
  const [puzzles, setPuzzles] = useState<PuzzleSummary[]>([]);
  const [stats, setStats] = useState<SolitaireStatsResponse | null>(null);
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'easy' | 'medium' | 'hard' | 'mega'>('all');
  const [selectedPuzzleId, setSelectedPuzzleId] = useState<number | null>(null);
  const [mode, setMode] = useState<GameMode>('classic');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [selectedSource, setSelectedSource] = useState<CardSource | null>(null);
  const [dragSource, setDragSource] = useState<CardSource | null>(null);
  const [hint, setHint] = useState<HintSuggestion | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [shakingCardId, setShakingCardId] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const recordedRunKeyRef = useRef<string | null>(null);
  const sessionIdRef = useRef(0);

  const loadData = useCallback(async () => {
    try {
      setLoadError(null);
      const [loadedPuzzles, loadedStats] = await Promise.all([
        fetchPuzzles(),
        fetchSolitaireStats(),
      ]);
      setPuzzles(loadedPuzzles);
      setStats(loadedStats);
      if (loadedPuzzles.length > 0 && selectedPuzzleId === null) {
        setSelectedPuzzleId(loadedPuzzles[0].id);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to My Hub API');
    } finally {
      setLoading(false);
    }
  }, [selectedPuzzleId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activePuzzle = useMemo(
    () => puzzles.find((p) => p.id === selectedPuzzleId) ?? puzzles[0] ?? null,
    [puzzles, selectedPuzzleId]
  );

  const startPuzzle = useCallback(
    (puzzle: PuzzleSummary, nextMode: GameMode) => {
      sessionIdRef.current += 1;
      recordedRunKeyRef.current = null;
      setGameState(createGameState(puzzle, nextMode));
      setSelectedSource(null);
      setDragSource(null);
      setHint(null);
      setErrorToast(null);
      setElapsedSeconds(0);
    },
    []
  );

  useEffect(() => {
    if (activePuzzle && (!gameState || gameState.puzzleId !== activePuzzle.id)) {
      startPuzzle(activePuzzle, mode);
    }
  }, [activePuzzle, gameState, mode, startPuzzle]);

  // Game clock
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gameState?.status, gameState?.puzzleId]);

  // Record finished run to PostgreSQL once per session outcome
  useEffect(() => {
    if (!gameState || gameState.status === 'playing') return;
    const runKey = `${sessionIdRef.current}-${gameState.status}`;
    if (recordedRunKeyRef.current === runKey) return;
    recordedRunKeyRef.current = runKey;

    recordSolitaireRun({
      puzzle_id: gameState.puzzleId,
      mode: gameState.mode,
      won: gameState.status === 'won',
      moves_used: gameState.movesUsed,
      hints_used: gameState.hintsUsed,
      undos_used: gameState.undosUsed,
      duration_seconds: elapsedSeconds,
    })
      .then(() => Promise.all([fetchPuzzles(), fetchSolitaireStats()]))
      .then(([updatedPuzzles, updatedStats]) => {
        setPuzzles(updatedPuzzles);
        setStats(updatedStats);
        onStatsUpdated?.();
      })
      .catch((err) => {
        console.error('Failed to persist run:', err);
      });
  }, [gameState, elapsedSeconds, onStatsUpdated]);

  const triggerRejection = (source: CardSource, reason?: string) => {
    if (reason) {
      setErrorToast(reason);
      window.setTimeout(() => setErrorToast(null), 2600);
    }
    if (gameState) {
      const stack = getMovableStack(gameState, source);
      if (stack && stack.length > 0) {
        setShakingCardId(stack[0].id);
        window.setTimeout(() => setShakingCardId(null), 400);
      }
    }
  };

  const attemptMove = (source: CardSource, target: MoveTarget) => {
    if (!gameState) return;
    const result = moveCards(gameState, source, target);
    if (result.moved) {
      setGameState(result.nextState);
      setSelectedSource(null);
      setDragSource(null);
      setHint(null);
      setErrorToast(null);
    } else {
      triggerRejection(source, result.reason);
      setSelectedSource(null);
      setDragSource(null);
    }
  };

  const handleSmartSend = (source: CardSource) => {
    if (!gameState || gameState.status !== 'playing') return;
    const stack = getMovableStack(gameState, source);
    if (!stack || stack.length === 0) return;

    const lead = stack[0];
    if (lead.kind === 'crown') {
      const emptySlot = gameState.foundations.find((f) => f.categoryId === null);
      if (emptySlot) {
        attemptMove(source, { type: 'foundation', slotIndex: emptySlot.slotIndex });
        return;
      }
    } else {
      const matchingSlot = gameState.foundations.find(
        (f) => f.categoryId === lead.categoryId
      );
      if (matchingSlot) {
        attemptMove(source, { type: 'foundation', slotIndex: matchingSlot.slotIndex });
        return;
      }
    }
    triggerRejection(source, 'No open matching foundation slot available yet.');
  };

  const handleSelectTableauCard = (colIndex: number, cardIndex: number) => {
    if (!gameState || gameState.status !== 'playing') return;
    const clickedSource: CardSource = { type: 'tableau', colIndex, cardIndex };

    if (selectedSource) {
      if (selectedSource.type === 'tableau' && selectedSource.colIndex === colIndex) {
        if (selectedSource.cardIndex === cardIndex) {
          setSelectedSource(null);
          return;
        }
      } else {
        // Attempt moving previously selected card(s) onto this column
        attemptMove(selectedSource, { type: 'tableau', colIndex });
        return;
      }
    }

    if (getMovableStack(gameState, clickedSource)) {
      setSelectedSource(clickedSource);
    }
  };

  const handleSelectWaste = () => {
    if (!gameState || gameState.status !== 'playing' || gameState.waste.length === 0) return;
    if (selectedSource?.type === 'waste') {
      setSelectedSource(null);
    } else {
      setSelectedSource({ type: 'waste' });
    }
  };

  const handleDrawStock = () => {
    if (!gameState || gameState.status !== 'playing') return;
    setGameState(drawFromStock(gameState));
    setSelectedSource(null);
    setHint(null);
  };

  const handleUndo = () => {
    if (!gameState || gameState.history.length === 0) return;
    setGameState(undoMove(gameState));
    setSelectedSource(null);
    setHint(null);
    setErrorToast(null);
  };

  const handleHint = () => {
    if (!gameState || gameState.status !== 'playing') return;
    const suggestion = computeHint(gameState);
    setHint(suggestion);
    setGameState((prev) => (prev ? { ...prev, hintsUsed: prev.hintsUsed + 1 } : prev));
  };

  const handleToggleMode = (nextMode: GameMode) => {
    setMode(nextMode);
    if (gameState) {
      setGameState(switchGameMode(gameState, nextMode));
    }
  };

  const handleDragStartWaste = (e: DragEvent<HTMLDivElement>) => {
    e.dataTransfer.effectAllowed = 'move';
    setDragSource({ type: 'waste' });
    setSelectedSource({ type: 'waste' });
  };

  const handleDragStartTableau = (
    e: DragEvent<HTMLDivElement>,
    colIndex: number,
    cardIndex: number
  ) => {
    e.dataTransfer.effectAllowed = 'move';
    const src: CardSource = { type: 'tableau', colIndex, cardIndex };
    setDragSource(src);
    setSelectedSource(src);
  };

  const filteredPuzzles = useMemo(
    () =>
      difficultyFilter === 'all'
        ? puzzles
        : puzzles.filter((p) => p.difficulty === difficultyFilter),
    [puzzles, difficultyFilter]
  );

  const nextPuzzle = useMemo(() => {
    if (!activePuzzle || puzzles.length === 0) return null;
    const idx = puzzles.findIndex((p) => p.id === activePuzzle.id);
    return puzzles[(idx + 1) % puzzles.length];
  }, [activePuzzle, puzzles]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-12 text-center text-slate-400">
        Loading Association Solitaire puzzles from PostgreSQL...
      </div>
    );
  }

  if (loadError || !activePuzzle || !gameState) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-8 text-center">
        <p className="text-rose-200 font-medium">{loadError ?? 'No puzzles available.'}</p>
        <button
          type="button"
          onClick={loadData}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Retry
        </button>
      </div>
    );
  }

  const movesRemaining = Math.max(0, gameState.moveLimit - gameState.movesUsed);
  const formattedTime = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      {/* Top Workspace Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 backdrop-blur-md">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Crown className="h-6 w-6 text-amber-400" />
              Association Solitaire
            </h1>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                DIFFICULTY_STYLES[activePuzzle.difficulty]
              }`}
            >
              {activePuzzle.difficulty}
            </span>
            <span className="text-xs text-slate-400">• {activePuzzle.pack}</span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Puzzle: <span className="text-slate-200 font-medium">{activePuzzle.title}</span> — Open
            Crown categories, pair matching words, and clear the board.
          </p>
        </div>

        {/* Mode Toggle + Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => handleToggleMode('classic')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                gameState.mode === 'classic'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Classic ({gameState.moveLimit} moves)
            </button>
            <button
              type="button"
              onClick={() => handleToggleMode('relaxed')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                gameState.mode === 'relaxed'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Relaxed
            </button>
          </div>

          <button
            type="button"
            onClick={handleUndo}
            disabled={gameState.history.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Undo
          </button>

          <button
            type="button"
            onClick={handleHint}
            disabled={gameState.status !== 'playing'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Lightbulb className="h-3.5 w-3.5 text-emerald-400" />
            Hint
          </button>

          <button
            type="button"
            onClick={() => startPuzzle(activePuzzle, mode)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700/80 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700/80 transition-colors"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Rules
          </button>
        </div>
      </div>

      {/* Full-Width Game Board */}
      <div className="space-y-6">
        <div className="w-full space-y-5 rounded-2xl border border-white/10 bg-[#0d1322]/90 p-5 sm:p-7 shadow-2xl relative">
          {/* HUD Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
              <div className="rounded-lg bg-slate-900/90 border border-white/10 px-3 py-1.5">
                <span className="text-slate-400">Moves: </span>
                <span className="font-mono font-bold text-white">{gameState.movesUsed}</span>
                {gameState.mode === 'classic' && (
                  <span
                    className={`font-mono font-semibold ml-1.5 ${
                      movesRemaining <= 6 ? 'text-rose-400' : 'text-indigo-300'
                    }`}
                  >
                    ({movesRemaining} left)
                  </span>
                )}
              </div>

              <div className="rounded-lg bg-slate-900/90 border border-white/10 px-3 py-1.5">
                <span className="text-slate-400">Categories: </span>
                <span className="font-mono font-bold text-amber-300">
                  {gameState.completedCategories.length}/{gameState.totalCategories}
                </span>
              </div>

              <div className="rounded-lg bg-slate-900/90 border border-white/10 px-3 py-1.5">
                <span className="text-slate-400">Time: </span>
                <span className="font-mono font-bold text-slate-200">{formattedTime}</span>
              </div>
            </div>

            {/* Completed Category Pills */}
            {gameState.completedCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {gameState.completedCategories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {cat.title}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Feedback / Hint Banner */}
          {(hint || errorToast || gameState.feedback) && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
                errorToast
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  : hint
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                    : gameState.feedback?.type === 'success'
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-100'
                      : 'border-indigo-500/30 bg-indigo-500/15 text-indigo-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {hint ? (
                  <Lightbulb className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <Sparkles className="h-4 w-4 shrink-0" />
                )}
                {errorToast ?? hint?.message ?? gameState.feedback?.message}
              </span>
              {hint && (
                <button
                  type="button"
                  onClick={() => setHint(null)}
                  className="text-emerald-300/80 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* Top Zone: Stock/Waste + Foundation Slots */}
          <div className="flex flex-col xl:flex-row gap-5 xl:items-stretch">
            <StockWaste
              stock={gameState.stock}
              waste={gameState.waste}
              isWasteSelected={selectedSource?.type === 'waste'}
              isWasteHinted={hint?.source?.type === 'waste'}
              isStockHinted={hint?.action === 'draw'}
              disabled={gameState.status !== 'playing'}
              onDrawStock={handleDrawStock}
              onSelectWaste={handleSelectWaste}
              onDoubleClickWaste={() => handleSmartSend({ type: 'waste' })}
              onDragStartWaste={handleDragStartWaste}
            />

            <div className="flex-1">
              <FoundationRow
                foundations={gameState.foundations}
                hintTargetSlot={
                  hint?.target?.type === 'foundation' ? hint.target.slotIndex : null
                }
                hasSelection={selectedSource !== null}
                onDropOnSlot={(slotIndex) => {
                  const source = dragSource ?? selectedSource;
                  if (source) {
                    attemptMove(source, { type: 'foundation', slotIndex });
                  }
                }}
                onClickSlot={(slotIndex) => {
                  if (selectedSource) {
                    attemptMove(selectedSource, { type: 'foundation', slotIndex });
                  }
                }}
              />
            </div>
          </div>

          {/* Tableau Columns */}
          <TableauBoard
            state={gameState}
            selectedSource={selectedSource}
            hint={hint}
            shakingCardId={shakingCardId}
            onSelectTableauCard={handleSelectTableauCard}
            onDoubleClickCard={(colIndex, cardIndex) =>
              handleSmartSend({ type: 'tableau', colIndex, cardIndex })
            }
            onDropOnColumn={(colIndex) => {
              const source = dragSource ?? selectedSource;
              if (source) {
                attemptMove(source, { type: 'tableau', colIndex });
              }
            }}
            onClickEmptyColumn={(colIndex) => {
              if (selectedSource) {
                attemptMove(selectedSource, { type: 'tableau', colIndex });
              }
            }}
            onDragStartTableau={handleDragStartTableau}
          />

          <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1">
            <span>
              Tip: Drag cards, click-to-select then click target, or double-click to send to an open
              category slot.
            </span>
            <span>Same-category words stack together in columns.</span>
          </div>

          {/* Victory / Loss Overlay */}
          {gameState.status !== 'playing' && (
            <div className="absolute inset-0 z-30 rounded-2xl bg-[#070b14]/85 backdrop-blur-md flex items-center justify-center p-6">
              <div className="max-w-md w-full rounded-2xl border border-white/15 bg-slate-900 p-6 text-center shadow-2xl space-y-4">
                {gameState.status === 'won' ? (
                  <>
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 border border-amber-400/40">
                      <Trophy className="h-7 w-7 text-amber-400" />
                    </div>
                    <h2 className="text-2xl font-bold text-white">Board Cleared!</h2>
                    <p className="text-sm text-slate-300">
                      You solved <span className="font-semibold text-white">{activePuzzle.title}</span>{' '}
                      in <span className="font-mono font-bold text-indigo-300">{gameState.movesUsed}</span>{' '}
                      moves ({formattedTime}).
                    </p>
                    <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                      {nextPuzzle && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPuzzleId(nextPuzzle.id);
                            startPuzzle(nextPuzzle, mode);
                          }}
                          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
                        >
                          Next: {nextPuzzle.title}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startPuzzle(activePuzzle, mode)}
                        className="rounded-xl border border-white/15 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                      >
                        Replay
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-400/40">
                      <XCircle className="h-7 w-7 text-rose-400" />
                    </div>
                    <h2 className="text-2xl font-bold text-white">Out of Moves</h2>
                    <p className="text-sm text-slate-300">
                      You reached the {gameState.moveLimit}-move limit on{' '}
                      <span className="font-semibold text-white">{activePuzzle.title}</span>.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                      {gameState.history.length > 0 && (
                        <button
                          type="button"
                          onClick={handleUndo}
                          className="rounded-xl border border-white/15 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700"
                        >
                          Undo Last Move
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleMode('relaxed')}
                        className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
                      >
                        Continue in Relaxed
                      </button>
                      <button
                        type="button"
                        onClick={() => startPuzzle(activePuzzle, mode)}
                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                      >
                        Retry Puzzle
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Section: Personal Progress & Puzzle Packs */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {stats && (
            <div className="lg:col-span-3 rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Your Progress
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950/70 border border-white/5 p-3">
                  <div className="text-[11px] text-slate-400">Solved</div>
                  <div className="font-mono text-xl font-bold text-white">
                    {stats.summary.puzzles_solved}/{stats.summary.total_puzzles}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/70 border border-white/5 p-3">
                  <div className="text-[11px] text-slate-400">Win Streak</div>
                  <div className="font-mono text-xl font-bold text-amber-300">
                    {stats.summary.current_streak}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div
            className={`${
              stats ? 'lg:col-span-9' : 'lg:col-span-12'
            } rounded-2xl border border-white/10 bg-slate-900/70 p-4 sm:p-5 space-y-4`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Puzzle Packs ({filteredPuzzles.length})
              </h2>

              <div className="flex flex-wrap gap-1.5">
                {(['all', 'easy', 'medium', 'hard', 'mega'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setDifficultyFilter(tier)}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                      difficultyFilter === tier
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {filteredPuzzles.map((puzzle) => {
                const isSelected = puzzle.id === activePuzzle.id;
                const totalWords = puzzle.categories.reduce((acc, c) => acc + c.words.length, 0);
                return (
                  <button
                    key={puzzle.id}
                    type="button"
                    onClick={() => {
                      setSelectedPuzzleId(puzzle.id);
                      startPuzzle(puzzle, mode);
                    }}
                    className={`w-full text-left rounded-xl border p-3.5 transition-all ${
                      isSelected
                        ? 'border-indigo-400/60 bg-indigo-500/15 shadow'
                        : 'border-white/5 bg-slate-950/50 hover:border-white/15 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-100 truncate">
                        {puzzle.title}
                      </span>
                      {puzzle.wins_count > 0 && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-semibold capitalize ${
                          DIFFICULTY_STYLES[puzzle.difficulty]
                        }`}
                      >
                        {puzzle.difficulty}
                      </span>
                      <span>
                        {puzzle.categories.length} groups • {totalWords} words •{' '}
                        {puzzle.foundation_slots} slots
                      </span>
                    </div>
                    {puzzle.best_moves !== null && (
                      <div className="mt-1.5 font-mono text-[11px] text-indigo-300">
                        Best: {puzzle.best_moves} moves
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Crown className="h-5 w-5 text-amber-400" />
                How to Play Association Solitaire
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-300 list-disc pl-5">
              <li>
                <strong className="text-amber-300">Open Categories:</strong> Drag or send{' '}
                <strong className="text-white">Crown (Category) cards</strong> into an empty
                Foundation Slot at the top to open that category.
              </li>
              <li>
                <strong className="text-white">Match Words:</strong> Place matching{' '}
                <strong className="text-white">Word cards</strong> into their open Category slot.
                Once all words of a category are placed (4–6 depending on the puzzle), the slot
                clears and frees up for another Crown card!
              </li>
              <li>
                <strong className="text-white">Stack in Tableau:</strong> Uncover hidden face-down
                cards by moving top cards to empty columns or stacking{' '}
                <strong className="text-white">same-category word cards</strong> onto each other.
                Matching stacks move together as a unit.
              </li>
              <li>
                <strong className="text-white">Stock & Waste:</strong> Click the Stock pile to draw
                extra cards or recycle the Waste pile when empty.
              </li>
              <li>
                <strong className="text-white">Modes:</strong> Play{' '}
                <strong className="text-indigo-300">Classic</strong> with a move budget or toggle{' '}
                <strong className="text-emerald-300">Relaxed</strong> anytime for unlimited moves.
              </li>
            </ul>
            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
