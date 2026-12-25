import React, { useState, useEffect } from 'react';
import { BookmarkPlus, Check, Sparkles, X } from 'lucide-react';
import {
  THOBE_QUICK_PRESETS,
  ThobeQuickPreset,
  getSavedThobePresets,
  saveCustomThobePreset,
  deleteCustomThobePreset,
} from '../../data/thobeDesignOptions';
import { ThobeDesignOptions } from '../../types';

export interface ThobeQuickPresetsBarProps {
  currentDesign: Partial<ThobeDesignOptions>;
  onApplyPreset: (preset: ThobeQuickPreset) => void;
  shopId?: string;
  readOnly?: boolean;
  allowSaveCustom?: boolean;
  compact?: boolean;
  ageFilter?: 'all' | 'adult' | 'kids';
}

function doesDesignMatchPreset(
  design: Partial<ThobeDesignOptions>,
  preset: ThobeQuickPreset
): boolean {
  const p = preset.design;
  return (
    (design.cutStyle || 'saudi_classic') === p.cutStyle &&
    (design.collarStyle || 'collar_turn_down') === p.collarStyle &&
    (design.cuffStyle || 'plain') === p.cuffStyle &&
    (design.placketStyle || 'hidden_zip') === p.placketStyle
  );
}

export const ThobeQuickPresetsBar: React.FC<ThobeQuickPresetsBarProps> = ({
  currentDesign,
  onApplyPreset,
  shopId,
  readOnly = false,
  allowSaveCustom = true,
  compact = false,
  ageFilter = 'all',
}) => {
  const [customPresets, setCustomPresets] = useState<ThobeQuickPreset[]>(() =>
    getSavedThobePresets(shopId)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  useEffect(() => {
    setCustomPresets(getSavedThobePresets(shopId));
    const sync = () => setCustomPresets(getSavedThobePresets(shopId));
    window.addEventListener('thobePresetsUpdated', sync);
    return () => window.removeEventListener('thobePresetsUpdated', sync);
  }, [shopId]);

  const builtInFiltered = THOBE_QUICK_PRESETS.filter((p) =>
    ageFilter === 'all' ? true : p.ageCategory === ageFilter
  );
  const customFiltered = customPresets.filter((p) =>
    ageFilter === 'all' ? true : p.ageCategory === ageFilter
  );
  const allPresets = [...customFiltered, ...builtInFiltered];

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPresetName.trim()) return;
    const updated = saveCustomThobePreset(shopId, newPresetName, {
      ageCategory: currentDesign.ageCategory === 'kids' ? 'kids' : 'adult',
      cutStyle: currentDesign.cutStyle || 'saudi_classic',
      collarStyle: currentDesign.collarStyle || 'collar_turn_down',
      sleeveStyle: (currentDesign.sleeveStyle as any) || 'classic_straight',
      cuffStyle: currentDesign.cuffStyle || 'plain',
      placketStyle: currentDesign.placketStyle || 'hidden_zip',
      pocketStyle: currentDesign.pocketStyle || 'external_pointed',
      fabricTexture: currentDesign.fabricTexture,
      thobeColor: currentDesign.thobeColor,
    });
    setCustomPresets(updated);
    setNewPresetName('');
    setIsSaving(false);
  };

  const handleDeleteCustom = (e: React.MouseEvent, presetId: string) => {
    e.stopPropagation();
    const updated = deleteCustomThobePreset(shopId, presetId);
    setCustomPresets(updated);
  };

  return (
    <div
      className={
        compact
          ? 'space-y-2'
          : 'rounded-2xl border border-[#CFDCE4] dark:border-[#304750] bg-[#F9FBFD] dark:bg-[#0F1B23] p-3 sm:p-3.5 space-y-2.5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-[#111820] dark:text-white">
          <Sparkles className="w-3.5 h-3.5 text-[#B87542] dark:text-[#F0B173] shrink-0" />
          <span>موديلات جاهزة بضغطة واحدة</span>
          <span className="text-[11px] font-medium text-[#626B73] dark:text-[#93A1AA] hidden sm:inline">
            · يضبط القصة والياقة والكبك والصدر تلقائياً
          </span>
        </div>

        {allowSaveCustom && !readOnly && !isSaving && (
          <button
            type="button"
            onClick={() => setIsSaving(true)}
            className="px-2.5 py-1 rounded-lg border border-[#CFDCE4] dark:border-[#364F59] bg-white dark:bg-[#1B2B34] hover:border-[#B87542] text-[11px] font-bold text-[#143C42] dark:text-[#78D3DC] flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>حفظ التوليفة بالمحل</span>
          </button>
        )}
      </div>

      {isSaving && (
        <form onSubmit={handleSaveCustom} className="flex flex-wrap items-center gap-2 pt-0.5">
          <input
            type="text"
            value={newPresetName}
            onChange={(e) => setNewPresetName(e.target.value)}
            placeholder="اسم القالب (مثال: تفصيل المحل الرسمي)..."
            maxLength={32}
            autoFocus
            className="kh-input flex-1 min-w-[180px] !min-h-[36px] !py-1 text-xs font-bold"
          />
          <button
            type="submit"
            disabled={!newPresetName.trim()}
            className="px-3 min-h-[36px] rounded-lg bg-[#143C42] text-white text-xs font-black disabled:opacity-50 cursor-pointer"
          >
            حفظ
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSaving(false);
              setNewPresetName('');
            }}
            className="px-2.5 min-h-[36px] rounded-lg border border-[#CFDCE4] dark:border-[#364F59] text-xs font-bold text-[#525E68] dark:text-[#A6B6C0] cursor-pointer"
          >
            إلغاء
          </button>
        </form>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {allPresets.map((preset) => {
          const isActive = doesDesignMatchPreset(currentDesign, preset);
          return (
            <div
              key={preset.id}
              onClick={() => !readOnly && onApplyPreset(preset)}
              role="button"
              tabIndex={readOnly ? -1 : 0}
              onKeyDown={(e) => {
                if (!readOnly && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onApplyPreset(preset);
                }
              }}
              title={preset.subtitle}
              className={`group relative shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors select-none min-h-[36px] ${
                readOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              } ${
                isActive
                  ? 'bg-[#143C42] dark:bg-[#B87542] text-white border-[#143C42] dark:border-[#B87542] shadow-2xs'
                  : preset.isCustom
                    ? 'bg-amber-50/70 dark:bg-amber-500/10 text-amber-950 dark:text-amber-200 border-amber-300/80 dark:border-amber-500/35 hover:border-amber-500'
                    : 'bg-white dark:bg-[#1B2B34] text-[#111820] dark:text-stone-100 border-[#CFDCE4] dark:border-[#364F59] hover:border-[#B87542] hover:bg-[#FAF7F2] dark:hover:bg-[#22353E]'
              }`}
            >
              {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
              <span className="whitespace-nowrap">{preset.name}</span>
              {preset.isCustom && !readOnly && (
                <button
                  type="button"
                  onClick={(e) => handleDeleteCustom(e, preset.id)}
                  className={`p-0.5 rounded hover:bg-black/15 transition-colors cursor-pointer ${
                    isActive ? 'text-white/80 hover:text-white' : 'text-amber-700 dark:text-amber-300'
                  }`}
                  aria-label={`حذف ${preset.name}`}
                  title="حذف القالب المحفوظ"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
