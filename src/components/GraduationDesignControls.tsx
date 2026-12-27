import React from 'react';
import { Check, GraduationCap, Ribbon, Shirt, Sparkles } from 'lucide-react';
import type {
  GraduationDesignOptions,
  GraduationKitComponents,
} from '../types';
import {
  GRADUATION_CAP_STYLE_OPTIONS,
  GRADUATION_COLLAR_STYLE_OPTIONS,
  GRADUATION_QUICK_PRESETS,
  GRADUATION_ROBE_CUT_OPTIONS,
  GRADUATION_SASH_STYLE_OPTIONS,
  GRADUATION_SASH_TRIM_OPTIONS,
  GRADUATION_SLEEVE_STYLE_OPTIONS,
  GRADUATION_TASSEL_STYLE_OPTIONS,
  type GraduationOptionItem,
  type GraduationQuickPreset,
  resolveGraduationDesign,
} from '../data/graduationOptions';
import {
  resolveThreadColor,
  type GraduationPreviewZoom,
} from '../utils/graduationPreview';
import { CollapsibleOptionGroup } from './design-options/CollapsibleOptionGroup';
import { playAtelierSound } from '../utils/atelierAudio';

export interface GraduationDesignControlsProps {
  components: GraduationKitComponents;
  design: GraduationDesignOptions;
  onChangeDesign: (patch: Partial<GraduationDesignOptions>) => void;
  onApplyPreset?: (preset: GraduationQuickPreset) => void;
  onFocusZoom?: (zoom: GraduationPreviewZoom) => void;
}

type VisualKind =
  | 'capStyle'
  | 'tasselStyle'
  | 'sashStyle'
  | 'sashTrimStyle'
  | 'robeCut'
  | 'sleeveStyle'
  | 'collarStyle';

const GraduationMiniSvg: React.FC<{
  kind: VisualKind;
  optionId: string;
  selected: boolean;
}> = React.memo(({ kind, optionId, selected }) => {
  const stroke = selected ? '#B55E24' : '#3E4C56';
  const fillSoft = selected ? 'rgba(204,114,51,0.16)' : 'rgba(30,43,51,0.08)';
  const accent = selected ? '#E08A3C' : '#C2934B';

  if (kind === 'capStyle') {
    if (optionId === 'velvet_tam') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M18 24 L46 24 L44 33 Q32 37 20 33 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M10 19 C10 11 20 6 32 6 C44 6 54 11 54 19 C54 25 44 28 32 28 C20 28 10 25 10 19 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.6" />
          <path d="M32 16 L18 14 M32 16 L32 7 M32 16 L46 14 M32 16 L43 24 M32 16 L21 24" stroke={stroke} strokeWidth="1" opacity="0.55" />
          <path d="M20 30 Q32 34 44 30" fill="none" stroke={accent} strokeWidth="1.8" />
          <circle cx="32" cy="16" r="2.2" fill={accent} />
        </svg>
      );
    }
    if (optionId === 'square_curved') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M18 22 L46 22 L44 33 Q32 37 20 33 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M32 6 Q46 11 56 18 Q45 26 32 29 Q19 26 8 18 Q18 11 32 6 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.6" />
          <path d="M10 19 Q20 27 32 30 Q44 27 54 19" fill="none" stroke={accent} strokeWidth="1.6" />
          <circle cx="32" cy="17" r="2" fill={accent} />
        </svg>
      );
    }
    if (optionId === 'royal_trimmed') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M18 22 L46 22 L44 33 Q32 37 20 33 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M19 30 Q32 34 45 30" fill="none" stroke={accent} strokeWidth="2" />
          <polygon points="32,6 57,17 32,28 7,17" fill={fillSoft} stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="32,10 50,17 32,24 14,17" fill="none" stroke={stroke} strokeWidth="0.9" opacity="0.6" />
          <circle cx="32" cy="17" r="2.2" fill={accent} />
        </svg>
      );
    }
    // square_classic
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <path d="M18 22 L46 22 L44 33 Q32 37 20 33 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
        <polygon points="32,6 57,17 32,28 7,17" fill={fillSoft} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="32" cy="17" r="2" fill={accent} />
        <path d="M32 17 C40 18 47 21 50 26 V34" fill="none" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'tasselStyle') {
    const isLeft = optionId === 'classic_left';
    const xDrop = isLeft ? 15 : 49;
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <polygon points="32,7 55,15 32,23 9,15" fill={fillSoft} stroke={stroke} strokeWidth="1.3" opacity="0.6" />
        <circle cx="32" cy="15" r="2.2" fill={accent} />
        <path
          d={isLeft ? 'M32 15 C24 16 17 19 15 24 V29' : 'M32 15 C40 16 47 19 49 24 V29'}
          fill="none"
          stroke={accent}
          strokeWidth={optionId === 'double_cord' ? '2.8' : '1.9'}
          strokeLinecap="round"
        />
        <polygon points={`${xDrop - 2},29 ${xDrop + 2},29 ${xDrop + 4.5},37 ${xDrop - 4.5},37`} fill={accent} />
        {optionId === 'beaded_gold' && (
          <rect x="33" y="27" width="12" height="7.5" rx="2" fill={accent} stroke={stroke} strokeWidth="0.8" />
        )}
      </svg>
    );
  }

  if (kind === 'sashStyle') {
    if (optionId === 'angled_modern') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M22 6 Q32 12 42 6" fill="none" stroke={stroke} strokeWidth="2.5" />
          <path d="M18 7 L29 12 L27 36 L14 29 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M46 7 L35 12 L37 36 L50 29 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    }
    if (optionId === 'straight_fringe') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M18 7 L29 12 L27 29 L15 29 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M46 7 L35 12 L37 29 L49 29 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M16 30 V36 M19 30 V36 M22 30 V36 M25 30 V36 M39 30 V36 M42 30 V36 M45 30 V36 M48 30 V36" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    }
    if (optionId === 'cape_shawl') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M14 11 C8 14 7 20 8 25 L16 23 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
          <path d="M50 11 C56 14 57 20 56 25 L48 23 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
          <path d="M18 7 L30 13 L28 34 L21 30 L14 34 L15 11 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M46 7 L34 13 L36 34 L43 30 L50 34 L49 11 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    }
    if (optionId === 'layered_double') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M15 8 L29 13 L27 37 L21 31 L13 37 Z" fill="none" stroke={accent} strokeWidth="1.6" />
          <path d="M49 8 L35 13 L37 37 L43 31 L51 37 Z" fill="none" stroke={accent} strokeWidth="1.6" />
          <path d="M18 7 L28 12 L26 33 L21 28 L16 33 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M46 7 L36 12 L38 33 L43 28 L48 33 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
    }
    // classic_v
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <path d="M18 7 L29 12 L27 36 L21 29 L15 36 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M46 7 L35 12 L37 36 L43 29 L49 36 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }

  if (kind === 'sashTrimStyle') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <rect x="14" y="6" width="36" height="28" rx="4" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
        {optionId === 'gold_border' && (
          <rect x="18" y="10" width="28" height="20" rx="2" fill="none" stroke={accent} strokeWidth="2.2" />
        )}
        {optionId === 'double_stitch' && (
          <>
            <rect x="17" y="9" width="30" height="22" rx="2" fill="none" stroke={accent} strokeWidth="1.8" />
            <rect x="21" y="13" width="22" height="14" rx="1" fill="none" stroke={accent} strokeWidth="1" strokeDasharray="2.5 2" />
          </>
        )}
        {optionId === 'sadu_heritage' && (
          <g>
            {[11, 18, 25].map((y) => (
              <React.Fragment key={y}>
                <polygon points={`20,${y} 23,${y + 3} 20,${y + 6} 17,${y + 3}`} fill={accent} />
                <polygon points={`44,${y} 47,${y + 3} 44,${y + 6} 41,${y + 3}`} fill={accent} />
              </React.Fragment>
            ))}
            <line x1="27" y1="20" x2="37" y2="20" stroke={stroke} strokeWidth="1.4" opacity="0.6" />
          </g>
        )}
        {optionId === 'minimal_clean' && (
          <line x1="25" y1="20" x2="39" y2="20" stroke={stroke} strokeWidth="1.5" opacity="0.55" />
        )}
      </svg>
    );
  }

  if (kind === 'robeCut') {
    if (optionId === 'bisht_abaya') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M22 6 Q32 10 42 6 L54 35 Q32 38 10 35 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M26 11 L21 35 M38 11 L43 35" stroke={stroke} strokeWidth="1" opacity="0.45" />
        </svg>
      );
    }
    if (optionId === 'open_front') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M21 6 L43 6 L49 35 L15 35 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M28 7 L36 7 L38 35 L26 35 Z" fill="#FFFFFF" fillOpacity="0.85" stroke={accent} strokeWidth="1.4" />
        </svg>
      );
    }
    if (optionId === 'doctoral_bars') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M21 6 L43 6 L49 35 L15 35 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <rect x="25" y="7" width="5" height="28" fill={stroke} opacity="0.7" />
          <rect x="34" y="7" width="5" height="28" fill={stroke} opacity="0.7" />
          <line x1="25" y1="7" x2="25" y2="35" stroke={accent} strokeWidth="1" />
          <line x1="39" y1="7" x2="39" y2="35" stroke={accent} strokeWidth="1" />
        </svg>
      );
    }
    // academic_pleated
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <path d="M21 6 Q32 10 43 6 L49 35 Q32 37 15 35 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
        <path d="M19 14 Q32 17 45 14" fill="none" stroke={stroke} strokeWidth="1.2" />
        <path d="M24 16 L21 34 M32 16 V35 M40 16 L43 34" stroke={stroke} strokeWidth="1.1" opacity="0.6" />
      </svg>
    );
  }

  if (kind === 'sleeveStyle') {
    if (optionId === 'straight_cuff') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M24 6 L44 6 L39 34 L21 34 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <rect x="21" y="27" width="18" height="7" fill={fillSoft} stroke={accent} strokeWidth="1.5" />
        </svg>
      );
    }
    if (optionId === 'slit_cape') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M28 9 L42 9 L39 33 L27 33 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.2" opacity="0.6" />
          <path d="M26 6 C18 14 15 24 14 36 C21 36 25 32 28 24 L36 8 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <path d="M16 35 L27 14" stroke={accent} strokeWidth="1.4" />
        </svg>
      );
    }
    if (optionId === 'doctoral_velvet') {
      return (
        <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
          <path d="M25 6 L45 6 L47 34 L17 34 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
          <line x1="22" y1="16" x2="43" y2="16" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="21" y1="22" x2="44" y2="22" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="20" y1="28" x2="45" y2="28" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    }
    // bell_wide
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <path d="M27 6 L43 6 L49 34 Q32 37 15 34 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
        <path d="M15 34 Q32 31 49 34" fill="none" stroke={stroke} strokeWidth="1.1" opacity="0.55" />
      </svg>
    );
  }

  // collarStyle
  if (optionId === 'mandarin_stand') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <path d="M20 13 Q32 18 44 13 L43 7 Q32 12 21 7 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.5" />
        <path d="M21 8.5 Q32 13.5 43 8.5" fill="none" stroke={accent} strokeWidth="1.4" />
        <path d="M14 20 L20 13 Q32 18 44 13 L50 20 V35 H14 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
      </svg>
    );
  }
  if (optionId === 'shawl_lapel') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <path d="M14 14 L22 9 Q32 17 42 9 L50 14 V35 H14 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
        <path d="M22 9 C20 18 26 27 32 31 C28 24 26 16 26 11 Z" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.3" />
        <path d="M42 9 C44 18 38 27 32 31 C36 24 38 16 38 11 Z" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.3" />
      </svg>
    );
  }
  if (optionId === 'buttons_placket') {
    return (
      <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
        <path d="M14 14 L22 9 Q32 16 42 9 L50 14 V35 H14 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
        <line x1="32" y1="14" x2="32" y2="35" stroke={stroke} strokeWidth="1.2" />
        <circle cx="32" cy="19" r="2" fill={accent} />
        <circle cx="32" cy="25" r="2" fill={accent} />
        <circle cx="32" cy="31" r="2" fill={accent} />
      </svg>
    );
  }
  // hidden_zipper
  return (
    <svg viewBox="0 0 64 40" className="w-14 h-9" aria-hidden="true">
      <path d="M14 14 L22 9 Q32 16 42 9 L50 14 V35 H14 Z" fill={fillSoft} stroke={stroke} strokeWidth="1.4" />
      <line x1="32" y1="14" x2="32" y2="35" stroke={stroke} strokeWidth="1.3" strokeDasharray="2 1.5" />
      <rect x="30.3" y="15" width="3.4" height="6" rx="1" fill={accent} />
    </svg>
  );
});
GraduationMiniSvg.displayName = 'GraduationMiniSvg';

interface OptionGridProps<T extends string> {
  label: string;
  kind: VisualKind;
  options: GraduationOptionItem<T>[];
  value: T;
  onSelect: (id: T) => void;
  columnsClass?: string;
}

function GraduationOptionGrid<T extends string>({
  label,
  kind,
  options,
  value,
  onSelect,
  columnsClass = 'grid-cols-2 sm:grid-cols-4',
}: OptionGridProps<T>) {
  const activeOption = options.find((o) => o.id === value);

  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2">
        <span className="text-xs font-black text-[#1E2B33] dark:text-white whitespace-nowrap">
          {label}
        </span>
        {activeOption && (
          <span className="text-xs font-medium text-[#6F6046] dark:text-[#98ACB8] leading-snug">
            {activeOption.description}
          </span>
        )}
      </div>
      <div className={`grid ${columnsClass} gap-2`}>
        {options.map((opt) => {
          const isSelected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                playAtelierSound('threadSnap');
                onSelect(opt.id);
              }}
              className={`group relative min-h-[76px] rounded-xl border p-2 flex flex-col items-center justify-between gap-1.5 text-center cursor-pointer transition-all duration-150 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                isSelected
                  ? 'border-[#8A6B3E] bg-gradient-to-b from-[#FFFDF9] to-[#FFF4E8] dark:from-[#E08A3C]/18 dark:to-[#E08A3C]/10 ring-1 ring-[#E08A3C]/35 shadow-2xs text-[#763913] dark:text-[#F8D1AA]'
                  : 'border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] text-[#3F382E] dark:text-[#CBD8E0] hover:-translate-y-0.5 hover:shadow-2xs hover:border-[#E08A3C]/75'
              }`}
            >
              {isSelected && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-md bg-[#806237] text-white flex items-center justify-center shadow-2xs">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              )}
              <div className="w-full flex items-center justify-center pt-0.5">
                <GraduationMiniSvg kind={kind} optionId={opt.id} selected={isSelected} />
              </div>
              <span className="text-xs font-bold leading-tight line-clamp-2 w-full">
                {opt.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const GraduationDesignControls: React.FC<GraduationDesignControlsProps> = ({
  components,
  design,
  onChangeDesign,
  onApplyPreset,
  onFocusZoom,
}) => {
  const resolved = resolveGraduationDesign(design);

  const capSummary = `${
    GRADUATION_CAP_STYLE_OPTIONS.find((o) => o.id === resolved.capStyle)?.shortLabel || ''
  } · ${
    GRADUATION_TASSEL_STYLE_OPTIONS.find((o) => o.id === resolved.tasselStyle)?.shortLabel || ''
  }`;

  const sashSummary = `${
    GRADUATION_SASH_STYLE_OPTIONS.find((o) => o.id === resolved.sashStyle)?.shortLabel || ''
  } · ${
    GRADUATION_SASH_TRIM_OPTIONS.find((o) => o.id === resolved.sashTrimStyle)?.shortLabel || ''
  }`;

  const robeSummary = `${
    GRADUATION_ROBE_CUT_OPTIONS.find((o) => o.id === resolved.robeCut)?.shortLabel || ''
  } · ${
    GRADUATION_SLEEVE_STYLE_OPTIONS.find((o) => o.id === resolved.sleeveStyle)?.shortLabel || ''
  } · ${
    GRADUATION_COLLAR_STYLE_OPTIONS.find((o) => o.id === resolved.collarStyle)?.shortLabel || ''
  }`;

  const hasAnyPiece = Boolean(components.cap || components.sash || components.robe);
  if (!hasAnyPiece) return null;

  return (
    <div className="space-y-3" data-testid="graduation-design-controls">
      {/* Quick Curated Style Presets */}
      <div className="rounded-2xl border border-[#DFD2BA] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#1E2B33] dark:text-white">
            <Sparkles className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E] shrink-0" />
            <span>قوالب تصميم جاهزة</span>
          </div>
          <span className="text-xs font-medium text-[#6F6046] dark:text-[#98ACB8]">
            تطبيق فوري مع إمكانية تعديل كل تفصيل
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {GRADUATION_QUICK_PRESETS.map((preset) => {
            const isMatched =
              resolved.capStyle === preset.design.capStyle &&
              resolved.sashStyle === preset.design.sashStyle &&
              resolved.sashTrimStyle === preset.design.sashTrimStyle &&
              resolved.robeCut === preset.design.robeCut;
            const threadSwatchHex = resolveThreadColor(preset.threadColor).hex;
            const silkSheen =
              'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 64%)';
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isMatched}
                onClick={() => {
                  playAtelierSound('pop');
                  if (onApplyPreset) {
                    onApplyPreset(preset);
                  } else {
                    onChangeDesign(preset.design);
                  }
                  onFocusZoom?.('fit');
                }}
                className={`min-h-[54px] px-2.5 py-2 rounded-xl border text-right cursor-pointer transition-all duration-150 motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                  isMatched
                    ? 'bg-gradient-to-l from-[#1B5363] to-[#1A5A63] text-white border-[#1B5363] dark:border-[#9AC9D6]/60 shadow-xs ring-1 ring-[#C8A25B]/45'
                    : 'bg-[#F0E2C6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#DFD2BA] dark:border-[#345E67] hover:-translate-y-0.5 hover:shadow-2xs hover:border-[#8A6B3E]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black leading-snug">{preset.label}</span>
                  <span className="flex items-center -space-x-1 space-x-reverse shrink-0" aria-hidden="true">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/65 shadow-2xs"
                      style={{ backgroundColor: preset.design.robeColor, backgroundImage: silkSheen }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/65 shadow-2xs"
                      style={{ backgroundColor: preset.design.sashColor, backgroundImage: silkSheen }}
                    />
                    <span
                      className="w-2 h-2 rounded-full border border-white/70 shadow-2xs"
                      style={{ backgroundColor: threadSwatchHex, backgroundImage: silkSheen }}
                    />
                  </span>
                </div>
                <div
                  className={`text-xs mt-0.5 leading-snug ${
                    isMatched ? 'text-white/85' : 'text-[#6F6046] dark:text-[#8CA0AC]'
                  }`}
                >
                  {preset.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Cap & Tassel Tailoring Details */}
      {components.cap && (
        <CollapsibleOptionGroup
          title="تفصيل القبعة والطربوشة"
          icon={<GraduationCap className="w-4 h-4" />}
          selectedSummary={capSummary}
          colorSwatchHex={resolved.robeColor}
          defaultOpen
          headerRightSlot={
            onFocusZoom ? (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusZoom('cap');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onFocusZoom('cap');
                  }
                }}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-xs font-bold text-[#1B5363] dark:text-[#9AC9D6] hover:underline px-2.5 rounded-lg"
              >
                تركيز
              </span>
            ) : undefined
          }
        >
          <GraduationOptionGrid
            label="شكل القبعة"
            kind="capStyle"
            options={GRADUATION_CAP_STYLE_OPTIONS}
            value={resolved.capStyle}
            onSelect={(capStyle) => onChangeDesign({ capStyle })}
          />
          <div className="pt-2 border-t border-[#E6DAC4]/70 dark:border-[#345E67]">
            <GraduationOptionGrid
              label="شكل واتجاه الطربوشة"
              kind="tasselStyle"
              options={GRADUATION_TASSEL_STYLE_OPTIONS}
              value={resolved.tasselStyle}
              onSelect={(tasselStyle) => onChangeDesign({ tasselStyle })}
            />
          </div>
        </CollapsibleOptionGroup>
      )}

      {/* 2. Sash / Shawl Shape & Border Trim */}
      {components.sash && (
        <CollapsibleOptionGroup
          title="تفصيل شكل الشال / الوشاح والزخرفة"
          icon={<Ribbon className="w-4 h-4" />}
          selectedSummary={sashSummary}
          colorSwatchHex={resolved.sashColor}
          defaultOpen
          headerRightSlot={
            onFocusZoom ? (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusZoom('sash');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onFocusZoom('sash');
                  }
                }}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-xs font-bold text-[#1B5363] dark:text-[#9AC9D6] hover:underline px-2.5 rounded-lg"
              >
                تركيز
              </span>
            ) : undefined
          }
        >
          <GraduationOptionGrid
            label="شكل وقصّة الشال"
            kind="sashStyle"
            options={GRADUATION_SASH_STYLE_OPTIONS}
            value={resolved.sashStyle}
            onSelect={(sashStyle) => onChangeDesign({ sashStyle })}
            columnsClass="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          />
          <div className="pt-2 border-t border-[#E6DAC4]/70 dark:border-[#345E67]">
            <GraduationOptionGrid
              label="إطار وزخرفة الشال"
              kind="sashTrimStyle"
              options={GRADUATION_SASH_TRIM_OPTIONS}
              value={resolved.sashTrimStyle}
              onSelect={(sashTrimStyle) => onChangeDesign({ sashTrimStyle })}
            />
          </div>
        </CollapsibleOptionGroup>
      )}

      {/* 3. Robe Cut, Sleeves & Collar */}
      {components.robe && (
        <CollapsibleOptionGroup
          title="تفصيل الروب / العباية والأكمام والياقة"
          icon={<Shirt className="w-4 h-4" />}
          selectedSummary={robeSummary}
          colorSwatchHex={resolved.robeColor}
          defaultOpen
          headerRightSlot={
            onFocusZoom ? (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusZoom('robe');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onFocusZoom('robe');
                  }
                }}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-xs font-bold text-[#1B5363] dark:text-[#9AC9D6] hover:underline px-2.5 rounded-lg"
              >
                تركيز
              </span>
            ) : undefined
          }
        >
          <GraduationOptionGrid
            label="قصة الروب"
            kind="robeCut"
            options={GRADUATION_ROBE_CUT_OPTIONS}
            value={resolved.robeCut}
            onSelect={(robeCut) => onChangeDesign({ robeCut })}
          />
          <div className="pt-2 border-t border-[#E6DAC4]/70 dark:border-[#345E67]">
            <GraduationOptionGrid
              label="شكل الأكمام"
              kind="sleeveStyle"
              options={GRADUATION_SLEEVE_STYLE_OPTIONS}
              value={resolved.sleeveStyle}
              onSelect={(sleeveStyle) => onChangeDesign({ sleeveStyle })}
            />
          </div>
          <div className="pt-2 border-t border-[#E6DAC4]/70 dark:border-[#345E67]">
            <GraduationOptionGrid
              label="الياقة والإغلاق الأمامي"
              kind="collarStyle"
              options={GRADUATION_COLLAR_STYLE_OPTIONS}
              value={resolved.collarStyle}
              onSelect={(collarStyle) => onChangeDesign({ collarStyle })}
            />
          </div>
        </CollapsibleOptionGroup>
      )}
    </div>
  );
};
