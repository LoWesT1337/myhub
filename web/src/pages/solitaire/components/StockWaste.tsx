import type { DragEvent } from 'react';
import { RotateCw, Layers } from 'lucide-react';
import type { SolitaireCard } from '../types';
import { CardView } from './CardView';

interface StockWasteProps {
  stock: SolitaireCard[];
  waste: SolitaireCard[];
  isWasteSelected: boolean;
  isWasteHinted: boolean;
  isStockHinted: boolean;
  disabled: boolean;
  onDrawStock: () => void;
  onSelectWaste: () => void;
  onDoubleClickWaste: () => void;
  onDragStartWaste: (e: DragEvent<HTMLDivElement>) => void;
}

export function StockWaste({
  stock,
  waste,
  isWasteSelected,
  isWasteHinted,
  isStockHinted,
  disabled,
  onDrawStock,
  onSelectWaste,
  onDoubleClickWaste,
  onDragStartWaste,
}: StockWasteProps) {
  const topWaste = waste.length > 0 ? waste[waste.length - 1] : null;
  const canDrawOrRecycle = !disabled && (stock.length > 0 || waste.length > 0);

  return (
    <div className="flex items-stretch gap-3">
      {/* Stock Pile */}
      <button
        type="button"
        onClick={onDrawStock}
        disabled={!canDrawOrRecycle}
        className={`w-28 sm:w-36 h-24 sm:h-[112px] rounded-2xl border p-3 flex flex-col items-center justify-center gap-1.5 transition-all select-none ${
          stock.length > 0
            ? 'border-indigo-500/40 bg-gradient-to-br from-[#162038] to-[#0d1424] hover:border-indigo-400/70 hover:-translate-y-0.5 shadow-lg cursor-pointer'
            : waste.length > 0
              ? 'border-slate-600/60 bg-slate-900/70 hover:border-indigo-400/50 cursor-pointer'
              : 'border-dashed border-slate-800 bg-slate-950/40 opacity-50 cursor-not-allowed'
        } ${isStockHinted ? 'ring-2 ring-emerald-400 animate-pulse' : ''}`}
      >
        {stock.length > 0 ? (
          <>
            <Layers className="h-5 w-5 text-indigo-300" />
            <span className="text-xs font-semibold text-slate-200">Draw Card</span>
            <span className="font-mono text-[11px] text-indigo-300/90">
              {stock.length} left
            </span>
          </>
        ) : waste.length > 0 ? (
          <>
            <RotateCw className="h-5 w-5 text-slate-300" />
            <span className="text-xs font-semibold text-slate-200">Recycle</span>
            <span className="font-mono text-[11px] text-slate-400">
              {waste.length} cards
            </span>
          </>
        ) : (
          <span className="text-xs font-medium text-slate-500">Deck Empty</span>
        )}
      </button>

      {/* Waste Pile */}
      <div className="w-32 sm:w-40 flex flex-col justify-center">
        {topWaste ? (
          <div className="relative">
            <CardView
              card={topWaste}
              isMovable={!disabled}
              isSelected={isWasteSelected}
              isHintSource={isWasteHinted}
              onClick={onSelectWaste}
              onDoubleClick={onDoubleClickWaste}
              onDragStart={onDragStartWaste}
            />
            {waste.length > 1 && (
              <div className="mt-1 text-center font-mono text-[10px] text-slate-500">
                +{waste.length - 1} underneath
              </div>
            )}
          </div>
        ) : (
          <div className="h-24 sm:h-[112px] rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 flex items-center justify-center text-xs text-slate-500">
            Waste Pile
          </div>
        )}
      </div>
    </div>
  );
}
