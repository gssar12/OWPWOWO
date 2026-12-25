import React from 'react';
import { AlertTriangle, Check, Palette } from 'lucide-react';
import { FabricColorVariant, InventoryFabric } from '../types';
import {
  findFabricColorMatch,
  getSelectableFabricColors,
  roundQty,
} from '../utils/fabricColors';

interface InventoryFabricColorPickerProps {
  fabric?: InventoryFabric | null;
  selectedColorId?: string;
  selectedColorName?: string;
  requestedMeters?: number;
  onSelectColor: (color: FabricColorVariant) => void;
  title?: string;
  compact?: boolean;
}

const UNIT_SHORT: Record<string, string> = {
  meter: 'م',
  yard: 'ي',
  roll: 'لفة',
  piece: 'قطعة',
};

export const InventoryFabricColorPicker: React.FC<InventoryFabricColorPickerProps> = ({
  fabric,
  selectedColorId,
  selectedColorName,
  requestedMeters,
  onSelectColor,
  title = 'لون القماش من المخزون',
  compact = false,
}) => {
  if (!fabric) return null;

  const { mode, colors, hasAnyRegisteredColors } = getSelectableFabricColors(
    fabric,
    selectedColorId,
    selectedColorName
  );

  if (!hasAnyRegisteredColors || mode === 'none') {
    return null;
  }

  const activeMatch = findFabricColorMatch(fabric, selectedColorId, selectedColorName);
  const unitLabel = UNIT_SHORT[fabric.unit] || 'م';
  const reqQty = Number(requestedMeters) || 0;
  const isPerColor = mode === 'per_color';

  return (
    <div
      className={`rounded-xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/40 dark:bg-[#132028] ${
        compact ? 'p-3 space-y-2.5' : 'p-3.5 sm:p-4 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-stone-900 dark:text-white">
          <Palette className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
          <span>{title}</span>
          <span className="text-rose-600 dark:text-rose-400">*</span>
        </div>
        <span className="text-[11px] font-bold text-stone-500 dark:text-[#93A1AA]">
          {isPerColor
            ? 'يُخصم من رصيد اللون والإجمالي معاً'
            : 'تظهر الألوان للاختيار ويُخصم من إجمالي القماش'}
        </span>
      </div>

      {colors.length === 0 ? (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/35 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>جميع ألوان هذا القماش مخفية حالياً؛ يمكنك إظهار لون من مخزون الأقمشة.</span>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {colors.map((col) => {
            const isSelected = activeMatch?.id === col.id;
            const colQty = roundQty(col.quantity ?? 0);
            const isOutOfStock = isPerColor && colQty <= 0;
            const isInsufficient = isPerColor && reqQty > 0 && colQty + 0.0001 < reqQty;

            return (
              <button
                key={col.id}
                type="button"
                onClick={() => onSelectColor(col)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                  isSelected
                    ? isInsufficient
                      ? 'bg-rose-50 dark:bg-rose-950/35 border-rose-500 text-rose-900 dark:text-rose-200 ring-1 ring-rose-400/50'
                      : 'bg-amber-100 dark:bg-amber-500/20 border-amber-500 text-amber-950 dark:text-amber-100 ring-1 ring-amber-400/60 shadow-2xs'
                    : isOutOfStock
                    ? 'bg-stone-100/70 dark:bg-[#0F1B23]/70 border-stone-200 dark:border-[#2B3E46] text-stone-400 dark:text-stone-500'
                    : 'bg-white dark:bg-[#192830] border-stone-200 dark:border-[#334448] text-stone-800 dark:text-stone-200 hover:border-amber-400'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-stone-300 dark:border-stone-500 shrink-0 shadow-inner"
                  style={{ backgroundColor: col.colorHex || '#FFFFFF' }}
                />
                <span>{col.name}</span>
                {col.isHidden && (
                  <span className="text-[11px] text-amber-700 dark:text-amber-400">(مخفي)</span>
                )}
                {isPerColor && (
                  <span
                    className={`text-[11px] tabular-nums font-black px-2 py-0.5 rounded-md ${
                      isOutOfStock || isInsufficient
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        : 'bg-stone-100 dark:bg-[#22353E] text-stone-700 dark:text-stone-200'
                    }`}
                  >
                    {colQty} {unitLabel}
                  </span>
                )}
                {isSelected && <Check className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {isPerColor && activeMatch && reqQty > 0 && roundQty(activeMatch.quantity ?? 0) + 0.0001 < reqQty && (
        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/40 text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            الكمية المطلوبة ({reqQty} {unitLabel}) تتجاوز المتاح للون «{activeMatch.name}» ({roundQty(activeMatch.quantity ?? 0)} {unitLabel}).
          </span>
        </div>
      )}
    </div>
  );
};
