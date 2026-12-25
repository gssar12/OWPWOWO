import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { playAtelierSound } from '../../utils/atelierAudio';
import { dispatchAtelierBurst } from '../../utils/transitionLogic';

export interface CollapsibleOptionGroupProps {
  title: string;
  icon?: React.ReactNode;
  selectedSummary?: string;
  colorSwatchHex?: string;
  defaultOpen?: boolean;
  isOpen?: boolean;
  onToggle?: (nextOpen: boolean) => void;
  children: React.ReactNode;
  className?: string;
  headerRightSlot?: React.ReactNode;
}

export const CollapsibleOptionGroup: React.FC<CollapsibleOptionGroupProps> = ({
  title,
  icon,
  selectedSummary,
  colorSwatchHex,
  defaultOpen = true,
  isOpen: controlledOpen,
  onToggle,
  children,
  className = '',
  headerRightSlot,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    playAtelierSound('modeSwitch');
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
    const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
    dispatchAtelierBurst({ x, y, tone: 'gold', intensity: 'micro' });
    const next = !open;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <section
      className={`rounded-2xl border border-[#CFDCE4] dark:border-[#304750] bg-white dark:bg-[#1B2B34] shadow-2xs overflow-hidden transition-colors ${className}`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="w-full min-h-[52px] px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2.5 text-right bg-[#F9FBFD] dark:bg-[#14222A] hover:bg-[#EDF2F6] dark:hover:bg-[#1E313B] active:scale-[0.995] transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {icon && (
            <span className="w-8 h-8 rounded-xl bg-white dark:bg-[#1B2B34] border border-[#CFDCE4] dark:border-[#304750] text-[#B87542] dark:text-[#E5944D] flex items-center justify-center shrink-0 shadow-2xs">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-black text-[#111820] dark:text-white leading-snug truncate">
              {title}
            </div>
            {selectedSummary && (
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                {colorSwatchHex && (
                  <span
                    className="w-3 h-3 rounded-full border border-stone-400/60 dark:border-stone-500/70 shrink-0"
                    style={{ backgroundColor: colorSwatchHex }}
                  />
                )}
                <span className="text-[11px] font-bold text-[#525E68] dark:text-[#A6B6C0] truncate">
                  {selectedSummary}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerRightSlot}
          <span
            className={`w-7 h-7 rounded-lg border border-[#CFDCE4] dark:border-[#304750] bg-white dark:bg-[#1B2B34] text-[#525E68] dark:text-[#D0DBE2] flex items-center justify-center transition-transform duration-200 ${
              open ? 'rotate-180 text-[#B87542] dark:text-[#E5944D] border-[#CC7233]/40' : ''
            }`}
          >
            <ChevronDown className="w-4 h-4" />
          </span>
        </div>
      </button>

      {open && (
        <div className="p-3.5 sm:p-4 border-t border-[#CFDCE4]/80 dark:border-[#304750]/80 space-y-3 bg-white dark:bg-[#1B2B34]">
          {children}
        </div>
      )}
    </section>
  );
};
