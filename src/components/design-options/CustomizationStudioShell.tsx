import React from 'react';
import {
  Check,
  LayoutGrid,
  Layers,
  RefreshCw,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
} from 'lucide-react';
import { Button, OptionTile } from '../ui/DesignSystem';
import { AtelierColorPicker } from '../ui/AtelierColorPicker';
import { playAtelierSound } from '../../utils/atelierAudio';

export interface CustomizerTabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

/* --------------------------------------------------------------------------
 * 1. StudioHistoryToolbar — Unified Undo / Redo / Reset + optional actions
 * ------------------------------------------------------------------------ */
export interface StudioHistoryToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  readOnly?: boolean;
  startSlot?: React.ReactNode;
  endSlot?: React.ReactNode;
}

export const StudioHistoryToolbar: React.FC<StudioHistoryToolbarProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onReset,
  readOnly = false,
  startSlot,
  endSlot,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#1B2B34] px-3 py-2 rounded-2xl border border-[#CFDCE4] dark:border-[#345E67] shadow-xs text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            playAtelierSound('modeSwitch');
            onUndo();
          }}
          disabled={readOnly || !canUndo}
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
          title="تراجع"
        >
          تراجع
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            playAtelierSound('modeSwitch');
            onRedo();
          }}
          disabled={readOnly || !canRedo}
          leftIcon={<RotateCw className="w-3.5 h-3.5" />}
          title="إعادة"
        >
          إعادة
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            playAtelierSound('modeSwitch');
            onReset();
          }}
          disabled={readOnly}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          className="hover:text-rose-700 dark:hover:text-rose-400"
          title="الافتراضي"
        >
          الافتراضي
        </Button>
        {startSlot}
      </div>

      {endSlot && <div className="flex flex-wrap items-center gap-1.5">{endSlot}</div>}
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 2. CustomizerCategoryBar — Clean Tab Navigation + View All / Extra Toggle
 * ------------------------------------------------------------------------ */
export interface CustomizerCategoryBarProps {
  tabs: CustomizerTabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  showAllSections?: boolean;
  onToggleShowAll?: () => void;
  showExtendedOptions?: boolean;
  onToggleExtendedOptions?: () => void;
  compactMode?: boolean;
  rightActionsSlot?: React.ReactNode;
}

export const CustomizerCategoryBar: React.FC<CustomizerCategoryBarProps> = ({
  tabs,
  activeTab,
  onTabChange,
  showAllSections = false,
  onToggleShowAll,
  showExtendedOptions,
  onToggleExtendedOptions,
  compactMode = false,
  rightActionsSlot,
}) => {
  return (
    <div className="space-y-2 pb-3 border-b border-[#E6EDF2] dark:border-[#345E67]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`flex items-center gap-1 p-1 rounded-xl bg-[#EDF2F6] dark:bg-[#141E26] border border-[#CFDCE4] dark:border-[#345E67] overflow-x-auto sm:overflow-visible no-scrollbar w-full sm:w-auto max-w-full ${
            compactMode ? 'flex-1' : 'sm:flex-1 sm:min-w-fit'
          }`}
        >
          {tabs.map((tab, idx) => {
            const isSelected = !showAllSections && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playAtelierSound('threadSnap');
                  if (showAllSections && onToggleShowAll) {
                    onToggleShowAll();
                  }
                  onTabChange(tab.id);
                }}
                className={`flex-1 min-w-fit min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer select-none ${
                  isSelected
                    ? 'bg-[#143C42] dark:bg-[#B87542] text-white shadow-2xs'
                    : 'text-stone-700 dark:text-[#A9B7C0] hover:bg-white/75 dark:hover:bg-[#1B2B34]'
                }`}
              >
                {tab.icon ? (
                  <span className="shrink-0">{tab.icon}</span>
                ) : (
                  <span
                    className={`w-4 h-4 rounded text-[10px] font-black flex items-center justify-center shrink-0 tabular-nums ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-stone-200/80 dark:bg-[#1D2B33] text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {idx + 1}
                  </span>
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {(onToggleShowAll || onToggleExtendedOptions || rightActionsSlot) && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {onToggleExtendedOptions && (
              <button
                type="button"
                onClick={() => {
                  playAtelierSound('modeSwitch');
                  onToggleExtendedOptions();
                }}
                className={`min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  showExtendedOptions
                    ? 'bg-[#143C42]/10 dark:bg-[#B87542]/15 border-[#143C42]/30 dark:border-[#B87542]/45 text-[#143C42] dark:text-[#F0A85E]'
                    : 'bg-[#FAFAF8] dark:bg-[#1B2B34] border-[#CFDCE4] dark:border-[#345E67] text-stone-700 dark:text-stone-200 hover:border-[#B87542]'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3 shrink-0" />
                <span>{showExtendedOptions ? 'الأساسيات' : 'خيارات إضافية'}</span>
              </button>
            )}

            {onToggleShowAll && (
              <button
                type="button"
                onClick={() => {
                  playAtelierSound('modeSwitch');
                  onToggleShowAll();
                }}
                className={`min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  showAllSections
                    ? 'bg-[#143C42] dark:bg-[#B87542] border-transparent text-white'
                    : 'bg-[#FAFAF8] dark:bg-[#1B2B34] border-[#CFDCE4] dark:border-[#345E67] text-stone-700 dark:text-stone-200 hover:border-[#B87542]'
                }`}
                title={showAllSections ? 'الرجوع للعرض المبسط بالتبويبات' : 'عرض جميع الأقسام معاً'}
              >
                {showAllSections ? (
                  <>
                    <Layers className="w-3 h-3 shrink-0" />
                    <span>تبويبات</span>
                  </>
                ) : (
                  <>
                    <LayoutGrid className="w-3 h-3 shrink-0" />
                    <span>عرض الكل</span>
                  </>
                )}
              </button>
            )}

            {rightActionsSlot}
          </div>
        )}
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 3. CustomizationSection — Clean Unboxed Section with Live Selection Readout
 * ------------------------------------------------------------------------ */
export interface CustomizationSectionProps {
  id?: string;
  index?: number;
  title: string;
  activeValue?: string;
  activeColorHex?: string;
  divided?: boolean;
  actionSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const CustomizationSection: React.FC<CustomizationSectionProps> = ({
  id,
  index,
  title,
  activeValue,
  activeColorHex,
  divided = false,
  actionSlot,
  children,
}) => {
  return (
    <div
      id={id}
      className={`space-y-2 scroll-mt-6 ${
        divided ? 'pt-3.5 border-t border-[#E6EDF2] dark:border-[#345E67]' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {typeof index === 'number' && (
            <span className="w-5 h-5 rounded-md bg-[#EEF2F6] dark:bg-[#1E2B33] border border-[#CFDCE4] dark:border-[#345E67] text-[#143C42] dark:text-[#F0A85E] text-[10px] font-black flex items-center justify-center shrink-0 tabular-nums">
              {index}
            </span>
          )}
          <span className="text-xs font-black text-stone-900 dark:text-white truncate">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          {activeValue && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] truncate max-w-[200px]">
              {activeColorHex && (
                <span
                  className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                  style={{ backgroundColor: activeColorHex }}
                />
              )}
              <span className="truncate">{activeValue}</span>
            </span>
          )}
          {actionSlot}
        </div>
      </div>

      {children}
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 4. ColorSwatchGrid — Uniform Aligned Swatch Grid + Optional Custom Picker
 * ------------------------------------------------------------------------ */
export interface ColorPresetItem {
  id?: string;
  hex: string;
  name: string;
  shortName?: string;
  border?: string;
}

export interface ColorSwatchGridProps {
  presets: ColorPresetItem[];
  selectedHex: string;
  onSelect: (hex: string, name: string) => void;
  disabled?: boolean;
  tone?: 'amber' | 'sky';
  columnsClassName?: string;
  allowCustomColor?: boolean;
  customColorLabel?: string;
  customColorName?: string;
  onCustomColorNameChange?: (name: string) => void;
  customNamePlaceholder?: string;
}

export const ColorSwatchGrid: React.FC<ColorSwatchGridProps> = ({
  presets,
  selectedHex,
  onSelect,
  disabled = false,
  tone = 'amber',
  columnsClassName = 'grid-cols-2 xs:grid-cols-3 sm:grid-cols-4',
  allowCustomColor = false,
  customColorLabel = 'لون مخصص',
  customColorName,
  onCustomColorNameChange,
  customNamePlaceholder = 'اسم اللون',
}) => {
  return (
    <div className="space-y-2.5">
      <div className={`grid ${columnsClassName} gap-1.5 sm:gap-2`}>
        {presets.map((clr) => {
          const hex = clr.hex;
          const isSelected = (selectedHex || '').toLowerCase() === hex.toLowerCase();
          return (
            <OptionTile
              key={clr.id || hex}
              selected={isSelected}
              tone={tone}
              soundType="fabricSilk"
              disabled={disabled}
              onClick={() => onSelect(hex, clr.name)}
              className="px-2.5 py-2 !min-h-[38px] flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`relative w-6 h-6 rounded-full shrink-0 transition-transform ${
                    isSelected
                      ? 'ring-2 ring-[#E08A3C] ring-offset-1 ring-offset-white dark:ring-offset-[#1B2B34] scale-105 shadow-xs'
                      : `border ${clr.border || 'border-stone-300 dark:border-[#3E5358]'} shadow-2xs`
                  }`}
                  style={{
                    backgroundColor: hex,
                    backgroundImage:
                      'repeating-linear-gradient(45deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 3px), radial-gradient(circle at 30% 25%, rgba(255,255,255,0.28) 0%, rgba(0,0,0,0.08) 80%)',
                  }}
                />
                <span className="text-[11.5px] font-bold text-stone-900 dark:text-stone-100 truncate">
                  {clr.shortName || clr.name}
                </span>
              </div>
              {isSelected && (
                <Check className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E] shrink-0 stroke-[2.75]" />
              )}
            </OptionTile>
          );
        })}
      </div>

      {allowCustomColor && (
        <div className="flex flex-wrap items-center gap-2 pt-1.5">
          <AtelierColorPicker
            value={selectedHex || '#18181b'}
            onChange={(hex) => onSelect(hex, customColorName || 'لون مخصص')}
            disabled={disabled}
            label={customColorLabel}
            size="sm"
            showHex
            colorName={customColorName}
            onColorNameChange={onCustomColorNameChange}
            colorNamePlaceholder={customNamePlaceholder}
          />

          {onCustomColorNameChange && (
            <input
              type="text"
              disabled={disabled}
              value={customColorName || ''}
              onChange={(e) => onCustomColorNameChange(e.target.value)}
              placeholder={customNamePlaceholder}
              className="kh-input flex-1 min-w-[140px] !min-h-[36px] !py-1 text-xs font-bold"
            />
          )}
        </div>
      )}
    </div>
  );
};
