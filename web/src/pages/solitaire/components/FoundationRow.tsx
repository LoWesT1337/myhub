import type { DragEvent } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import type { FoundationSlot } from '../types';

interface FoundationRowProps {
  foundations: FoundationSlot[];
  hintTargetSlot: number | null;
  hasSelection: boolean;
  onDropOnSlot: (slotIndex: number) => void;
  onClickSlot: (slotIndex: number) => void;
}

export function FoundationRow({
  foundations,
  hintTargetSlot,
  hasSelection,
  onDropOnSlot,
  onClickSlot,
}: FoundationRowProps) {
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  return (
    <div
      className="grid gap-3.5"
      style={{
        gridTemplateColumns: `repeat(${foundations.length}, minmax(0, 1fr))`,
      }}
    >
      {foundations.map((slot) => {
        const isOpen = slot.categoryId !== null;
        const isHint = hintTargetSlot === slot.slotIndex;

        return (
          <div
            key={slot.slotIndex}
            onDragOver={handleDragOver}
            onDrop={(e) => {
              e.preventDefault();
              onDropOnSlot(slot.slotIndex);
            }}
            onClick={() => onClickSlot(slot.slotIndex)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClickSlot(slot.slotIndex);
              }
            }}
            className={`min-h-[132px] rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between transition-all cursor-pointer select-none ${
              isOpen
                ? 'border-amber-400/45 bg-gradient-to-br from-amber-500/15 via-slate-900/90 to-slate-950/90 shadow-lg shadow-amber-950/20'
                : 'border-dashed border-slate-700/80 bg-slate-900/40 hover:border-slate-500/80'
            } ${hasSelection ? 'hover:ring-2 hover:ring-indigo-400/60' : ''} ${
              isHint ? 'ring-2 ring-emerald-400 animate-pulse' : ''
            }`}
          >
            {isOpen ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <Crown className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <span className="text-sm sm:text-base font-bold text-amber-100 leading-snug break-words">
                      {slot.categoryTitle}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded-md border border-amber-400/30 shrink-0">
                    {slot.placedWords.length}/{slot.targetCount}
                  </span>
                </div>

                {/* Progress dots + placed word pills */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {slot.placedWords.map((word) => (
                    <span
                      key={word.id}
                      className="rounded-md bg-slate-800/90 border border-slate-600/60 px-2 py-0.5 text-xs font-semibold text-slate-100"
                    >
                      {word.label}
                    </span>
                  ))}
                  {Array.from({
                    length: Math.max(0, slot.targetCount - slot.placedWords.length),
                  }).map((_, idx) => (
                    <span
                      key={`empty-${idx}`}
                      className="rounded-md border border-dashed border-amber-500/30 px-2.5 py-0.5 text-xs text-amber-500/45"
                    >
                      •
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-1.5 py-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800/80 border border-white/5">
                  <Sparkles className="h-4 w-4 text-slate-500" />
                </div>
                <div className="text-xs font-medium text-slate-400">
                  Empty Category Slot
                </div>
                <div className="text-[11px] text-slate-500">Place a Crown card</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
