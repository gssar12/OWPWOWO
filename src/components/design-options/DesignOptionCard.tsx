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
          ? 'border-[#E08A3C] bg-[#FDF7EA] text-[#1E2B33] ring-1 ring-[#E08A3C]/35 shadow-2xs dark:border-[#F0A85E] dark:bg-[#E08A3C]/16 dark:text-[#F5E0B5] dark:ring-[#F0A85E]/35'
          : 'border-[#DECDA6] bg-[#FFFFFF] text-[#353D3B] hover:border-[#E08A3C]/65 hover:bg-[#FBF3E2] shadow-2xs dark:border-[#2C424B] dark:bg-[#16262C] dark:text-stone-200 dark:hover:border-[#F0A85E]/55 dark:hover:bg-[#1D3138]'
      } ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
    >
      {/* Selected Indicator Checkmark */}
      {selected && (
        <span className="atelier-check-pop absolute top-1 right-1 z-10 flex h-3.5 w-3.5 items-center justify-center rounded bg-[#B6873B] text-white">
          <Check className="h-2.5 w-2.5 stroke-[3]" />
        </span>
      )}

      {/* Visual Drawing Area */}
      <div className={`relative flex h-10 sm:h-11 w-full items-center justify-center rounded-lg p-1 transition-colors overflow-hidden ${
        selected
          ? 'bg-[#F6E9CE]/75 dark:bg-[#F0A85E]/12'
          : 'bg-[#F8F3E8] dark:bg-[#0F1B21] group-hover:bg-[#F5ECD9] dark:group-hover:bg-[#1B2E36]'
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
        <span className={`block truncate text-[11px] font-bold leading-tight ${selected ? 'text-[#8C611C] dark:text-[#F0D395]' : 'text-[#1A2421] dark:text-stone-100'}`}>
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
