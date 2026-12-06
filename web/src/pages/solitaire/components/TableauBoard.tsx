import type { DragEvent } from 'react';
import type { CardSource, GameState, HintSuggestion, SolitaireCard } from '../types';
import { getMovableStack } from '../engine';
import { CardView } from './CardView';

interface TableauBoardProps {
  state: GameState;
  selectedSource: CardSource | null;
  hint: HintSuggestion | null;
  shakingCardId: string | null;
  onSelectTableauCard: (colIndex: number, cardIndex: number) => void;
  onDoubleClickCard: (colIndex: number, cardIndex: number) => void;
  onDropOnColumn: (colIndex: number) => void;
  onClickEmptyColumn: (colIndex: number) => void;
  onDragStartTableau: (e: DragEvent<HTMLDivElement>, colIndex: number, cardIndex: number) => void;
}

export function TableauBoard({
  state,
  selectedSource,
  hint,
  shakingCardId,
  onSelectTableauCard,
  onDoubleClickCard,
  onDropOnColumn,
  onClickEmptyColumn,
  onDragStartTableau,
}: TableauBoardProps) {
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  return (
    <div className="overflow-x-auto pb-1">
      <div
        className="grid gap-3.5 sm:gap-4 items-start min-w-[720px]"
        style={{
          gridTemplateColumns: `repeat(${state.tableau.length}, minmax(0, 1fr))`,
        }}
      >
      {state.tableau.map((column, colIndex) => {
        const isHintTarget =
          hint?.target?.type === 'tableau' && hint.target.colIndex === colIndex;

        return (
          <div
            key={colIndex}
            onDragOver={handleDragOver}
            onDrop={(e) => {
              e.preventDefault();
              onDropOnColumn(colIndex);
            }}
            className={`min-h-[300px] sm:min-h-[340px] rounded-2xl border p-2.5 sm:p-3 transition-all ${
              column.length === 0
                ? 'border-dashed border-slate-700/80 bg-slate-900/30 hover:border-slate-500/80 cursor-pointer flex items-center justify-center'
                : 'border-white/5 bg-slate-900/40'
            } ${isHintTarget ? 'ring-2 ring-emerald-400' : ''}`}
            onClick={() => {
              if (column.length === 0) {
                onClickEmptyColumn(colIndex);
              }
            }}
          >
            {column.length === 0 ? (
              <span className="text-xs sm:text-sm font-medium text-slate-500 select-none">
                Empty Col {colIndex + 1}
              </span>
            ) : (
              <div className="flex flex-col">
                {column.map((card: SolitaireCard, cardIndex: number) => {
                  const source: CardSource = { type: 'tableau', colIndex, cardIndex };
                  const movableStack = getMovableStack(state, source);
                  const isMovable = state.status === 'playing' && movableStack !== null;
                  const isSelected =
                    selectedSource?.type === 'tableau' &&
                    selectedSource.colIndex === colIndex &&
                    cardIndex >= selectedSource.cardIndex;
                  const isHintSource =
                    hint?.source?.type === 'tableau' &&
                    hint.source.colIndex === colIndex &&
                    cardIndex >= hint.source.cardIndex;

                  // Keep upper card header + label completely uncovered (~68-76px exposed)
                  const overlapClass =
                    cardIndex === 0
                      ? ''
                      : column[cardIndex - 1].faceUp
                        ? '-mt-11 sm:-mt-12'
                        : '-mt-6 sm:-mt-7';

                  return (
                    <div
                      key={card.id}
                      className={`relative ${overlapClass}`}
                      style={{ zIndex: cardIndex + 1 }}
                    >
                      <CardView
                        card={card}
                        isMovable={isMovable}
                        isSelected={isSelected}
                        isHintSource={isHintSource}
                        isShaking={shakingCardId === card.id}
                        onClick={() => onSelectTableauCard(colIndex, cardIndex)}
                        onDoubleClick={() => onDoubleClickCard(colIndex, cardIndex)}
                        onDragStart={(e) => onDragStartTableau(e, colIndex, cardIndex)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}
