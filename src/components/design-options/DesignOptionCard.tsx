import React from 'react';
import { Check } from 'lucide-react';
import { DesignOptionVisual, DesignCategory } from './DesignOptionVisual';
import { playAtelierSound } from '../../utils/atelierAudio';
import { dispatchAtelierBurst } from '../../utils/transitionLogic';

export interface DesignOptionCardProps {
  id: string;
  name: string;
  shortName?: string;
  description?: string;
  tag?: string;
  badge?: string;
  category: DesignCategory;
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
  colorHex?: string;
  className?: string;
}

export const DesignOptionCard: React.FC<DesignOptionCardProps> = React.memo(({
  id,
  name,
  shortName,
  category,
  selected,
  onClick,
  disabled = false,
  colorHex,
  className = ''
}) => {
  const displayName = shortName || name;

  const handleCardClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    playAtelierSound(category === 'fabric' ? 'fabricSilk' : 'threadSnap');
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
    const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
    dispatchAtelierBurst({ x, y, tone: 'gold', intensity: 'subtle' });
    onClick();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleCardClick}
      title={displayName}
      className={`group relative flex flex-col items-center justify-between rounded-xl border p-1.5 text-center transition-[transform,border-color,background-color,box-shadow] duration-150 active:scale-[0.97] cursor-pointer select-none outline-hidden ${
        selected
          ? 'border-[#CC7233] bg-amber-50/75 text-amber-950 ring-1 ring-[#CC7233]/35 shadow-2xs dark:border-[#E5944D] dark:bg-[#E5944D]/15 dark:text-amber-200 dark:ring-[#E5944D]/35'
          : 'border-[#CFDCE4] bg-white text-stone-700 hover:border-[#CC7233]/70 hover:bg-[#FAFAF8] shadow-2xs dark:border-[#304750] dark:bg-[#1B2B34] dark:text-stone-200 dark:hover:border-[#E5944D]/60 dark:hover:bg-[#22353E]'
      } ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
    >
      {/* Selected Indicator Checkmark */}
      {selected && (
        <span className="atelier-check-pop absolute top-1 right-1 z-10 flex h-3.5 w-3.5 items-center justify-center rounded bg-[#B87542] text-white">
          <Check className="h-2.5 w-2.5 stroke-[3]" />
        </span>
      )}

      {/* Visual Drawing Area */}
      <div className={`relative flex h-10 sm:h-11 w-full items-center justify-center rounded-lg p-1 transition-colors overflow-hidden ${
        selected
          ? 'bg-amber-100/55 dark:bg-[#E5944D]/12'
          : 'bg-[#F8FAFB] dark:bg-[#0F1B23] group-hover:bg-amber-50/40 dark:group-hover:bg-[#22353E]'
      }`}>
        <DesignOptionVisual
          category={category}
          optionId={id}
          selected={selected}
          colorHex={colorHex}
        />
      </div>

      {/* Short Name Label */}
      <div className="w-full pt-1 px-0.5">
        <span className={`block truncate text-[11px] font-bold leading-tight ${selected ? 'text-amber-950 dark:text-amber-200' : 'text-stone-800 dark:text-stone-100'}`}>
          {displayName}
        </span>
      </div>
    </button>
  );
});

interface DesignOptionDetailBannerProps {
  item?: {
    name: string;
    shortName?: string;
    description?: string;
    [key: string]: any;
  } | null;
  className?: string;
}

export const DesignOptionDetailBanner: React.FC<DesignOptionDetailBannerProps> = React.memo(() => {
  return null;
});
