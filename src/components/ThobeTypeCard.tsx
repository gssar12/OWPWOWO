import React from 'react';
import { Check } from 'lucide-react';
import { ThobeOptionItem } from '../data/thobeDesignOptions';
import { DesignOptionVisual } from './design-options/DesignOptionVisual';

interface ThobeTypeCardProps {
  item: ThobeOptionItem;
  selected: boolean;
  onSelect: () => void;
  className?: string;
}

export const ThobeTypeCard: React.FC<ThobeTypeCardProps> = ({
  item,
  selected,
  onSelect,
  className = ''
}) => {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`group relative flex flex-col items-center justify-between rounded-xl border text-center transition-colors duration-150 cursor-pointer select-none p-2 outline-none w-full min-h-[96px] sm:min-h-[108px] ${
        selected
          ? 'border-amber-600 bg-amber-50/70 dark:bg-amber-500/12 dark:border-amber-400 text-amber-950 dark:text-white ring-1 ring-amber-500/25 shadow-xs'
          : 'border-stone-200/90 dark:border-[#334448] bg-[#F8FAFB] dark:bg-[#1D2B33] text-stone-800 dark:text-stone-100 hover:border-amber-300 dark:hover:border-amber-500/50 hover:bg-stone-50/80 dark:hover:bg-[#22353E] shadow-2xs'
      } ${className}`}
    >
      {selected && (
        <span
          className="absolute top-1.5 right-1.5 z-10 w-4 h-4 rounded bg-amber-600 text-white flex items-center justify-center"
          aria-hidden="true"
        >
          <Check className="w-2.5 h-2.5 stroke-[3]" />
        </span>
      )}

      {/* SVG Drawing Illustration Viewport */}
      <div
        className={`relative w-full h-12 sm:h-14 rounded-lg flex items-center justify-center p-1 transition-colors overflow-hidden ${
          selected
            ? 'bg-amber-100/50 dark:bg-amber-500/10'
            : 'bg-stone-50/90 dark:bg-[#0F1B23] group-hover:bg-stone-100/70 dark:group-hover:bg-[#22353E]'
        }`}
      >
        <div className="w-full h-full max-w-[90px] max-h-[48px] flex items-center justify-center">
          <DesignOptionVisual
            category="thobe_cut"
            optionId={item.id}
            selected={selected}
          />
        </div>
      </div>

      {/* Concise Title */}
      <div className="w-full pt-1.5 px-0.5">
        <h4
          className={`text-xs font-bold leading-tight truncate transition-colors ${
            selected
              ? 'text-amber-950 dark:text-amber-200'
              : 'text-stone-800 dark:text-stone-100 group-hover:text-amber-950 dark:group-hover:text-amber-300'
          }`}
        >
          {item.shortName || item.name}
        </h4>
      </div>
    </button>
  );
};
