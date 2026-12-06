import type { DragEvent } from 'react';
import { Crown, Lock } from 'lucide-react';
import type { SolitaireCard } from '../types';

interface CardViewProps {
  card: SolitaireCard;
  isMovable: boolean;
  isSelected: boolean;
  isHintSource: boolean;
  isShaking?: boolean;
  stackedOffsetIndex?: number;
  onClick?: () => void;
  onDoubleClick?: () => void;
  onDragStart?: (e: DragEvent<HTMLDivElement>) => void;
}

export function CardView({
  card,
  isMovable,
  isSelected,
  isHintSource,
  isShaking = false,
  onClick,
  onDoubleClick,
  onDragStart,
}: CardViewProps) {
  if (!card.faceUp) {
    return (
      <div
        className="h-14 sm:h-16 w-full rounded-xl border border-indigo-500/25 bg-gradient-to-br from-[#131b2e] to-[#0c1220] shadow-md flex items-center justify-between px-3 select-none"
        aria-label="Face-down card"
      >
        <div className="flex items-center gap-2 opacity-40">
          <div className="h-2.5 w-2.5 rounded-full bg-indigo-400/60" />
          <div className="h-1.5 w-12 rounded-full bg-slate-600" />
        </div>
        <Lock className="h-3.5 w-3.5 text-indigo-400/40" />
      </div>
    );
  }

  const isCrown = card.kind === 'crown';

  return (
    <div
      draggable={isMovable}
      onDragStart={isMovable ? onDragStart : undefined}
      onClick={isMovable ? onClick : undefined}
      onDoubleClick={isMovable ? onDoubleClick : undefined}
      role={isMovable ? 'button' : undefined}
      tabIndex={isMovable ? 0 : undefined}
      onKeyDown={(e) => {
        if (isMovable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.();
        }
      }}
      className={`group relative h-20 sm:h-24 w-full rounded-xl border p-2.5 sm:p-3 flex flex-col justify-between transition-all select-none ${
        isMovable ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
      } ${
        isCrown
          ? 'bg-gradient-to-br from-amber-500/20 via-[#1b1710] to-[#13110c] border-amber-400/50 shadow-lg shadow-amber-950/30'
          : 'bg-gradient-to-br from-slate-800/95 to-slate-900/95 border-slate-600/50 shadow-lg shadow-black/40'
      } ${
        isSelected
          ? 'ring-2 ring-indigo-400 border-indigo-400 -translate-y-0.5 shadow-indigo-500/25'
          : isMovable
            ? 'hover:-translate-y-0.5 hover:border-slate-400/70'
            : ''
      } ${isHintSource ? 'ring-2 ring-emerald-400 animate-pulse' : ''} ${
        isShaking ? 'animate-shake border-rose-500/80' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        {isCrown ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/30">
            <Crown className="h-3 w-3 text-amber-400" />
            Category
          </span>
        ) : (
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Word
          </span>
        )}

        {isMovable && (
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400/70 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </div>

      <div
        className={`text-center font-bold tracking-wide leading-tight break-words ${
          isCrown
            ? 'text-xs sm:text-sm text-amber-100'
            : 'text-xs sm:text-sm text-slate-100'
        }`}
      >
        {card.label}
      </div>

      <div className="h-1" />
    </div>
  );
}
