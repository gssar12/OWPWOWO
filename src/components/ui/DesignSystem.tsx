import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';
import {
  AtelierButtonOrnaments,
  AtelierCornerCrests,
  AtelierOrnamentalDivider,
  AtelierSilkThreadArc,
  AtelierTapeRulerTrim,
} from './AtelierCraftVectors';
import { playAtelierSound, wasAtelierSoundPlayedRecently, type AtelierSoundType } from '../../utils/atelierAudio';
import { dispatchAtelierBurst, wasAtelierBurstDispatchedRecently } from '../../utils/transitionLogic';
import { AnimatedCounter } from './AnimatedCounter';
import { isImagePreloaded } from '../../utils/offlineImagePreloader';
export { Select } from './Select';
export type { SelectOptionItem, SelectProps } from './Select';
export { GhurzahAlertBadge } from './GhurzahAlertBadge';
export type { GhurzahAlertBadgeProps } from './GhurzahAlertBadge';

function resolveClickCoords(e: React.MouseEvent<HTMLElement>): { x: number; y: number } {
  if (e.clientX > 0 || e.clientY > 0) {
    return { x: e.clientX, y: e.clientY };
  }
  const rect = e.currentTarget.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/* ============================================================================
 * KHAYAT / غُرزة Unified Design System Primitives
 * Single Source of Truth for Buttons, Cards, Headers, Stats, Filters,
 * Badges, Empty States, Tables, Modals, and Drawers across Light & Dark mode.
 * ============================================================================ */

export type ButtonVariant =
  | 'primary'
  | 'luxury'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'success'
  | 'sky';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const BUTTON_BASE_CORE =
  'group/btn isolate relative overflow-hidden items-center justify-center gap-2 font-bold rounded-xl transition-all duration-150 motion-reduce:transition-none cursor-pointer select-none whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.975] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-[#9A7945] dark:focus-visible:outline-[#D9BE89] focus-visible:outline-offset-2';

const BUTTON_BASE = `${BUTTON_BASE_CORE} inline-flex`;

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-[#175146] to-[#0E362E] hover:from-[#1D6053] hover:to-[#124238] text-white border border-[#E8C986]/48 atelier-btn-highlight atelier-primary-interactive dark:from-[#1A584C] dark:to-[#103B33] dark:hover:from-[#21695B] dark:hover:to-[#14473E] dark:border-[#E8C986]/55',
  luxury:
    'atelier-button-luxury atelier-gold-sheen atelier-primary-interactive text-[#FFFDF8] font-bold tracking-[0.01em]',
  secondary:
    'atelier-btn-parchment bg-gradient-to-b from-[#FAF7F1] to-[#EFE8DA] hover:from-[#FFFFFF] hover:to-[#F3EDE0] text-[#121817] border border-[#D8CBB3] dark:from-[#1E3339] dark:to-[#16272C] dark:hover:from-[#243D44] dark:hover:to-[#1B2F35] dark:text-white dark:border-[#344E56]',
  outline:
    'atelier-btn-parchment bg-gradient-to-b from-[#FFFFFF] to-[#FBF8F2] hover:from-[#FFFFFF] hover:to-[#F4EEE2] text-[#121817] border border-[#DDD1BC] dark:from-[#17282D] dark:to-[#122024] dark:hover:from-[#1D3238] dark:hover:to-[#16272C] dark:text-[#E6EFF2] dark:border-[#314A52]',
  ghost:
    'bg-transparent hover:bg-[#EAE1D0]/75 text-[#3F4745] hover:text-[#121817] border border-transparent dark:hover:bg-[#1D3137] dark:text-[#C9D8DE] dark:hover:text-white',
  danger:
    'bg-gradient-to-b from-[#BD3A4E] to-[#98293A] hover:from-[#CA4459] hover:to-[#A63042] text-white border border-[#F0B8C1]/48 atelier-btn-highlight',
  success:
    'bg-gradient-to-b from-[#218D5C] to-[#166E45] hover:from-[#269E68] hover:to-[#1A7D4F] text-white border border-[#8CE0B8]/46 atelier-btn-highlight atelier-primary-interactive dark:from-[#218D5C] dark:to-[#166E45] dark:hover:from-[#27A069] dark:hover:to-[#1B8051]',
  sky:
    'bg-gradient-to-b from-[#1E5B6B] to-[#144350] hover:from-[#246A7D] hover:to-[#19505F] text-white border border-[#84DCE4]/45 atelier-btn-highlight atelier-primary-interactive dark:from-[#1F6172] dark:to-[#154856] dark:hover:from-[#267387] dark:hover:to-[#1A5566]',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] sm:min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[44px] px-4 py-2 text-xs sm:text-sm',
  lg: 'min-h-[48px] px-5 py-2.5 text-sm',
  icon: 'min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] p-2 text-xs',
};

export const buttonVariantClasses = (
  variant: ButtonVariant = 'secondary',
  size: ButtonSize = 'md',
  extra = ''
) => {
  const hasBaseHidden = /(?:^|\s)hidden(?:\s|$)/.test(extra);
  const base = hasBaseHidden ? BUTTON_BASE_CORE : BUTTON_BASE;
  return `${base} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${extra}`.trim();
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  soundType?: AtelierSoundType | null;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  soundType,
  children,
  disabled,
  className = '',
  type = 'button',
  onClick,
  ...rest
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const coords = !disabled && !loading ? resolveClickCoords(e) : null;
    onClick?.(e);
    if (!disabled && !loading && coords) {
      if (soundType !== null && !wasAtelierSoundPlayedRecently(45)) {
        const defaultSound: AtelierSoundType =
          soundType ??
          (variant === 'luxury' || variant === 'sky'
            ? 'threadSnap'
            : variant === 'success'
            ? 'stitch'
            : 'softTap');
        playAtelierSound(defaultSound);
      }
      if (!wasAtelierBurstDispatchedRecently(45)) {
        const isHighEmphasis =
          variant === 'luxury' || variant === 'primary' || variant === 'success' || variant === 'sky';
        dispatchAtelierBurst({
          ...coords,
          tone: variant === 'success' ? 'emerald' : variant === 'luxury' ? 'gold' : 'teal',
          intensity: variant === 'luxury' ? 'vivid' : isHighEmphasis ? 'subtle' : 'micro',
        });
      }
    }
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={handleClick}
      className={buttonVariantClasses(variant, size, `${fullWidth ? 'w-full' : ''} ${className}`)}
      {...rest}
    >
      <AtelierButtonOrnaments variant={variant} size={size} rounded2xl={className.includes('rounded-2xl')} />
      {loading ? (
        <Loader2 className="relative z-[1] w-4 h-4 animate-spin shrink-0" />
      ) : leftIcon ? (
        <span className="relative z-[1] shrink-0 inline-flex items-center justify-center transition-transform duration-150 motion-reduce:transition-none group-hover/btn:scale-110">
          {leftIcon}
        </span>
      ) : null}
      {children}
      {!loading && rightIcon ? (
        <span className="relative z-[1] shrink-0 inline-flex items-center justify-center transition-transform duration-150 motion-reduce:transition-none group-hover/btn:scale-110">
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
};

/* ----------------------------------------------------------------------------
 * Surface / Section Card
 * -------------------------------------------------------------------------- */
export interface SectionCardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...rest
}) => {
  const padCls =
    padding === 'none'
      ? ''
      : padding === 'sm'
      ? 'p-3.5 sm:p-4'
      : padding === 'lg'
      ? 'p-5 sm:p-6'
      : 'p-4 sm:p-5';

  return (
    <div
      className={`kh-surface atelier-luxe-frame atelier-copper-edge-highlight rounded-2xl border border-[#E3D9C6] dark:border-[#273E44] bg-[#FFFFFF] dark:bg-[#142327] ${padCls} ${
        interactive
          ? 'atelier-card-interactive atelier-hover-sheen hover:border-[#C5963E]/65 dark:hover:border-[#D4B272]/60 cursor-pointer'
          : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

/* ----------------------------------------------------------------------------
 * Unified Page Header
 * -------------------------------------------------------------------------- */
export type HeaderAccentTone = 'navy' | 'amber' | 'sky' | 'emerald' | 'rose';

const HEADER_ICON_TONES: Record<HeaderAccentTone, string> = {
  navy: 'bg-gradient-to-b from-[#174A40] to-[#0C2A24] text-[#E8C986] border-[#C5963E]/45 dark:from-[#1A5247] dark:to-[#0F352E] dark:text-[#ECCD8B] dark:border-[#D4B272]/45',
  amber: 'bg-gradient-to-b from-[#CA9B43] to-[#986B22] text-[#FFFDF8] border-[#E8C986]/50 dark:from-[#B58735]/35 dark:to-[#8C631E]/35 dark:text-[#ECCD8B] dark:border-[#D4B272]/45',
  sky: 'bg-gradient-to-b from-[#20586B] to-[#133B48] text-white border-[#52BFC9]/38 dark:from-[#1F586A]/70 dark:to-[#133A47]/70 dark:text-[#84DCE5] dark:border-[#52BFC9]/40',
  emerald: 'bg-gradient-to-b from-[#1C6B4E] to-[#124A36] text-white border-[#4CD493]/40 dark:from-[#1B6449]/60 dark:to-[#114230]/60 dark:text-[#6EE7B7] dark:border-[#4CD493]/40',
  rose: 'bg-gradient-to-b from-[#BD3A4E] to-[#942738] text-white border-[#F0B8C1]/40 dark:from-[#B83448]/45 dark:to-[#8C2334]/45 dark:text-[#F594A1] dark:border-[#EE687B]/45',
};

export interface PageHeaderProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  tone?: HeaderAccentTone;
  actions?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  backdropImage?: string;
  backdropAlt?: string;
  backdropPositionClass?: string;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  icon,
  title,
  subtitle,
  badge,
  tone = 'navy',
  actions,
  bottomSlot,
  backdropImage,
  backdropAlt,
  backdropPositionClass = 'object-[18%_58%]',
  className = '',
}) => {
  if (backdropImage) {
    const isPreloaded = isImagePreloaded(backdropImage);
    return (
      <section
        className={`relative overflow-hidden rounded-[24px] bg-gradient-to-l from-[#0C2A24] via-[#123A32] to-[#174239] border border-[#C5963E]/42 ring-1 ring-inset ring-[#E8C986]/16 px-4 py-5 sm:px-7 sm:py-6 text-white ghorzah-hero-depth min-h-[134px] sm:min-h-[152px] flex flex-col justify-center gap-3.5 sm:gap-4 ${className}`}
      >
        <img
          src={backdropImage}
          alt={backdropAlt || title}
          loading="eager"
          decoding={isPreloaded ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          className={`${isPreloaded ? '' : 'atelier-hero-backdrop-settle '}pointer-events-none absolute inset-0 w-full h-full object-cover ${backdropPositionClass} opacity-90 sm:opacity-95`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full bg-gradient-to-l from-[#0B2620]/90 via-[#0F322B]/66 to-[#133D35]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full bg-gradient-to-b from-[#081F1A]/26 via-transparent to-[#081F1A]/50"
        />
        <AtelierSilkThreadArc className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-45" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#E8C986]/82 to-transparent"
        />
        <AtelierCornerCrests tone="gold" className="inset-2.5 opacity-80" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-5">
          <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
            <div className="atelier-medallion w-11 h-11 sm:w-[52px] sm:h-[52px] rounded-2xl bg-gradient-to-b from-[#174A40]/92 to-[#0B2620]/92 backdrop-blur-sm border border-[#E8C986]/46 flex items-center justify-center shrink-0 text-[#ECCD8B]">
              {icon}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight leading-snug">
                  {title}
                </h1>
                {badge}
              </div>
              {subtitle && (
                <div className="text-xs sm:text-[13.5px] text-[#DCE8E4]/92 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 leading-relaxed line-clamp-2 sm:line-clamp-none">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          {actions && (
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
              {actions}
            </div>
          )}
        </div>

        {bottomSlot && <div className="relative z-10">{bottomSlot}</div>}
        <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-8 opacity-32" />
      </section>
    );
  }

  return (
    <section
      className={`relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] to-[#FBF9F4] dark:from-[#16272B] dark:to-[#122024] rounded-2xl border border-[#E3D9C6] dark:border-[#273E44] atelier-luxe-frame px-3.5 py-3 sm:px-6 sm:py-5 flex flex-col gap-2.5 sm:gap-4 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full atelier-twill-weave opacity-30 dark:opacity-35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-l from-transparent via-[#C5963E]/62 to-transparent"
      />
      <AtelierCornerCrests tone="subtle" className="inset-2 opacity-65" />
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div
            className={`atelier-medallion w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl border flex items-center justify-center shrink-0 ${HEADER_ICON_TONES[tone]}`}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-black text-[#121817] dark:text-white tracking-tight leading-snug">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <div className="mt-0.5 sm:mt-1 text-[11.5px] sm:text-sm text-[#4A524F] dark:text-[#C8D8DE] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 line-clamp-2 sm:line-clamp-none">
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
            {actions}
          </div>
        )}
      </div>

      {bottomSlot}
      <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-6 opacity-35" />
    </section>
  );
};

/* ----------------------------------------------------------------------------
 * Unified KPI / Stat Card
 * -------------------------------------------------------------------------- */
export type StatTone = 'default' | 'amber' | 'emerald' | 'rose' | 'sky' | 'burgundy';

const STAT_ICON_TONES: Record<StatTone, string> = {
  default:
    'bg-gradient-to-b from-[#1A5548] to-[#0E342C] text-white border border-[#246A5B]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1.5px_0_rgba(5,20,16,0.42),0_5px_12px_-3px_rgba(12,42,36,0.36)] dark:from-[#21454A] dark:to-[#153034] dark:text-[#D9ECE8] dark:border-[#396268]',
  amber:
    'bg-gradient-to-b from-[#D2A34B] to-[#9E7023] text-white border border-[#EAC987]/55 shadow-[inset_0_1px_0_rgba(255,250,235,0.46),inset_0_-1.5px_0_rgba(68,42,8,0.36),0_5px_14px_-3px_rgba(164,116,36,0.42)] dark:from-[#C2933C]/40 dark:to-[#8C641D]/45 dark:text-[#F0D395] dark:border-[#E8C986]/50',
  emerald:
    'bg-gradient-to-b from-[#1A584B] to-[#0E362E] text-white border border-[#348573]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1.5px_0_rgba(5,20,16,0.42),0_5px_14px_-3px_rgba(12,42,36,0.42)] dark:from-[#1B5749] dark:to-[#10382F] dark:text-[#8EE7C5] dark:border-[#4CD493]/42',
  rose:
    'bg-gradient-to-b from-[#C64256] to-[#982839] text-white border border-[#F0A4B0]/50 shadow-[inset_0_1px_0_rgba(255,240,242,0.4),inset_0_-1.5px_0_rgba(68,14,22,0.36),0_5px_14px_-3px_rgba(180,50,69,0.4)] dark:from-[#B83448]/42 dark:to-[#852131]/48 dark:text-[#F7A3B0] dark:border-[#EE687B]/45',
  sky:
    'bg-gradient-to-b from-[#23566B] to-[#143746] text-white border border-[#4E89A1]/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1.5px_0_rgba(8,24,32,0.42),0_5px_14px_-3px_rgba(24,59,74,0.4)] dark:from-[#1F5569]/78 dark:to-[#123745]/84 dark:text-[#92E1EB] dark:border-[#52BFC9]/42',
  burgundy:
    'bg-gradient-to-b from-[#823846] to-[#5B232E] text-white border border-[#C67A88]/45 shadow-[inset_0_1px_0_rgba(255,242,244,0.32),inset_0_-1.5px_0_rgba(38,12,18,0.44),0_5px_14px_-3px_rgba(106,43,54,0.42)] dark:from-[#7A3240]/78 dark:to-[#531F2A]/84 dark:text-[#F4B5C0] dark:border-[#D97A88]/42',
};

const STAT_ACTIVE_TONES: Record<StatTone, string> = {
  default: 'border-[#123E35] dark:border-[#D4B272] ring-1 ring-[#123E35]/20 dark:ring-[#D4B272]/28',
  amber: 'border-[#C5963E] dark:border-[#E8C986] ring-1 ring-[#C5963E]/24 dark:ring-[#E8C986]/32',
  emerald: 'border-[#123E35] dark:border-[#4CD493] ring-1 ring-[#123E35]/24 dark:ring-[#4CD493]/30',
  rose: 'border-[#B43245] dark:border-[#EE687B] ring-1 ring-[#B43245]/22 dark:ring-[#EE687B]/30',
  sky: 'border-[#1B4252] dark:border-[#52BFC9] ring-1 ring-[#1B4252]/22 dark:ring-[#52BFC9]/30',
  burgundy: 'border-[#6A2B36] dark:border-[#D97A88] ring-1 ring-[#6A2B36]/22 dark:ring-[#D97A88]/30',
};

const STAT_STITCH_TONES: Record<StatTone, string> = {
  default: 'border-[#CBB896]/52 dark:border-[#69B7A3]/20 group-hover:border-[#123E35]/38',
  amber: 'border-[#D1B57D]/60 dark:border-[#E8C986]/22 group-hover:border-[#C5963E]/55',
  emerald: 'border-[#9CC3B5]/58 dark:border-[#69B7A3]/24 group-hover:border-[#123E35]/45',
  rose: 'border-[#D9A7AE]/56 dark:border-[#EE687B]/22 group-hover:border-[#B43245]/45',
  sky: 'border-[#9EBBC6]/58 dark:border-[#52BFC9]/22 group-hover:border-[#1B4252]/45',
  burgundy: 'border-[#CCA7AE]/58 dark:border-[#D97A88]/22 group-hover:border-[#6A2B36]/45',
};

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  hint?: React.ReactNode;
  tone?: StatTone;
  active?: boolean;
  onClick?: () => void;
  className?: string;
  badge?: React.ReactNode;
}

export const StatCard: React.FC<StatCardProps> = React.memo(({
  label,
  value,
  icon,
  hint,
  tone = 'default',
  active = false,
  onClick,
  className = '',
  badge,
}) => {
  const Tag = onClick ? 'button' : 'div';
  const topAccentColor =
    tone === 'emerald'
      ? 'from-[#123E35] via-[#2A7867] to-[#123E35]'
      : tone === 'rose'
      ? 'from-[#B43245] via-[#E25368] to-[#B43245]'
      : tone === 'sky'
      ? 'from-[#1B4252] via-[#3A7D96] to-[#1B4252]'
      : tone === 'burgundy'
      ? 'from-[#6A2B36] via-[#9E4B5A] to-[#6A2B36]'
      : 'from-[#C5963E] via-[#E8C986] to-[#C5963E]';

  const handleStatClick = onClick
    ? (e: React.MouseEvent<HTMLElement>) => {
        const coords = resolveClickCoords(e);
        onClick();
        if (!wasAtelierSoundPlayedRecently(45)) {
          playAtelierSound('softTap');
        }
        if (!wasAtelierBurstDispatchedRecently(45)) {
          dispatchAtelierBurst({
            ...coords,
            tone: tone === 'emerald' ? 'emerald' : tone === 'sky' ? 'teal' : 'gold',
            intensity: 'micro',
          });
        }
      }
    : undefined;

  return (
    <Tag
      {...(handleStatClick ? { type: 'button' as const, onClick: handleStatClick } : {})}
      className={`ghorzah-stat-card group relative overflow-hidden text-right w-full bg-gradient-to-b from-[#FFFFFF] to-[#FDFBF7] dark:from-[#17282D] dark:to-[#122024] rounded-2xl border p-3.5 sm:p-5 transition-[transform,border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(196,178,145,0.16),0_1px_2px_rgba(12,42,36,0.045),0_8px_20px_-8px_rgba(18,32,28,0.11)] dark:shadow-[inset_0_1px_0_rgba(232,201,134,0.15),inset_0_-1px_0_rgba(0,0,0,0.36),0_2px_4px_rgba(0,0,0,0.3),0_12px_26px_-10px_rgba(0,0,0,0.58)] ${
        active
          ? STAT_ACTIVE_TONES[tone] + ' shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_12px_26px_-8px_rgba(18,32,28,0.16)] atelier-hover-sheen'
          : 'border-[#E3D9C6] dark:border-[#273E44] ' +
            (onClick
              ? 'atelier-card-interactive atelier-hover-sheen hover:border-[#C5963E]/72 dark:hover:border-[#D4B272]/65 cursor-pointer active:scale-[0.985]'
              : 'hover:border-[#CFC1A7] dark:hover:border-[#36535B]')
      } ${className}`}
    >
      {/* Subtle 1px dashed tailoring stitch frame along card edges */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[4px] rounded-[12px] border border-dashed transition-colors duration-200 ${STAT_STITCH_TONES[tone]}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-gradient-to-l ${topAccentColor} transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'opacity-100 scale-x-100' : 'opacity-30 scale-x-75 group-hover:opacity-95 group-hover:scale-x-100'
        }`}
      />
      <div className="relative z-10 flex items-start sm:items-center justify-between gap-2">
        <span className="text-[11.5px] sm:text-xs font-bold text-[#353C3A] dark:text-[#D3E0E4] flex items-center gap-1.5 min-w-0 leading-snug">
          <span className="line-clamp-2 sm:line-clamp-none sm:truncate">{label}</span>
          {badge}
        </span>
        {icon && (
          <div
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] group-hover:-translate-y-0.5 ${STAT_ICON_TONES[tone]}`}
          >
            {icon}
          </div>
        )}
      </div>
      <div className="relative z-10 text-xl sm:text-3xl font-black text-[#121817] dark:text-white mt-1.5 sm:mt-2.5 tabular-nums tracking-tight transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[-1px]">
        {typeof value === 'number' ? <AnimatedCounter value={value} /> : value}
      </div>
      {hint && (
        <div className="relative z-10 text-[10.5px] sm:text-xs text-[#565249] dark:text-[#A9BCC2] mt-1 sm:mt-1.5 font-medium leading-snug">
          {hint}
        </div>
      )}
    </Tag>
  );
});

/* ----------------------------------------------------------------------------
 * Unified Segmented Tabs / View Switchers
 * -------------------------------------------------------------------------- */
export interface SegmentedTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  buttonId?: string;
}

export interface SegmentedTabsProps<T extends string = string> {
  items: SegmentedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export function SegmentedTabs<T extends string = string>({
  items,
  value,
  onChange,
  size = 'md',
  fullWidth = false,
  className = '',
}: SegmentedTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    ready: boolean;
  }>({ left: 0, top: 0, width: 0, height: 0, ready: false });

  const syncIndicator = useCallback(() => {
    const activeBtn = tabRefs.current[value];
    if (!activeBtn) {
      setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    setIndicator({
      left: activeBtn.offsetLeft,
      top: activeBtn.offsetTop,
      width: activeBtn.offsetWidth,
      height: activeBtn.offsetHeight,
      ready: true,
    });
  }, [value]);

  const itemsSignature = items.map((i) => `${i.id}:${i.label}:${i.count ?? ''}`).join('|');

  useLayoutEffect(() => {
    syncIndicator();
  }, [syncIndicator, itemsSignature]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncIndicator());
    ro.observe(container);
    const activeBtn = tabRefs.current[value];
    if (activeBtn) {
      ro.observe(activeBtn);
    }
    return () => ro.disconnect();
  }, [syncIndicator, value, itemsSignature]);

  const btnHeight =
    size === 'sm'
      ? 'min-h-[38px] sm:min-h-[36px] px-2.5 sm:px-3 text-[11px] sm:text-xs'
      : 'min-h-[42px] px-3 sm:px-3.5 text-xs sm:text-sm';
  return (
    <div
      ref={containerRef}
      className={`ghorzah-recessed-track relative flex flex-wrap sm:inline-flex sm:flex-nowrap items-center gap-1 p-1 rounded-xl bg-[#ECE5D7] dark:bg-[#0A1417] border border-[#DDD1BC] dark:border-[#24393F] sm:overflow-x-auto no-scrollbar shrink-0 ${
        fullWidth ? 'w-full' : 'w-full sm:w-auto max-w-full'
      } ${className}`}
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          style={{
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-gradient-to-b from-[#175146] to-[#0E362E] border border-[#E8C986]/58 shadow-[inset_0_1px_0_rgba(255,250,232,0.28),inset_0_-1.5px_0_rgba(4,18,15,0.42),0_4px_12px_-3px_rgba(12,42,36,0.45)] transition-[transform,width,height] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        />
      )}
      {items.map((item) => {
        const isActive = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[item.id] = el;
            }}
            id={item.buttonId}
            type="button"
            onClick={(e) => {
              if (item.id !== value) {
                playAtelierSound('threadSnap');
                const coords = resolveClickCoords(e);
                dispatchAtelierBurst({ ...coords, tone: 'teal', intensity: 'subtle' });
              }
              onChange(item.id);
            }}
            className={`relative z-[1] ${btnHeight} rounded-lg font-bold transition-[background-color,color,border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-auto sm:flex-initial ${
              fullWidth ? 'sm:flex-1' : ''
            } ${
              isActive
                ? indicator.ready
                  ? 'text-white border border-transparent'
                  : 'bg-gradient-to-b from-[#175146] to-[#0E362E] text-white atelier-btn-highlight border border-[#E8C986]/55'
                : 'text-[#3F4745] dark:text-[#C8D8DE] hover:text-[#121817] dark:hover:text-white hover:bg-[#FFFFFF]/70 dark:hover:bg-[#17282D]/80 border border-transparent'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`text-[11px] font-bold tabular-nums ${
                  isActive
                    ? 'text-[#F0D395]'
                    : 'text-[#5A564D] dark:text-[#9DB4BC]'
                }`}
              >
                ({item.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Unified Search & Filter Toolbar
 * -------------------------------------------------------------------------- */
export interface FilterToolbarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  inputId?: string;
  rightSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  className?: string;
}

export const FilterToolbar: React.FC<FilterToolbarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'ابحث هنا...',
  inputId,
  rightSlot,
  bottomSlot,
  className = '',
}) => {
  return (
    <section
      className={`bg-[#FFFFFF] dark:bg-[#142327] rounded-2xl border border-[#E3D9C6] dark:border-[#273E44] p-3 sm:p-4 atelier-luxe-frame space-y-3 ${className}`}
    >
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        <div className="group relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#666B6E] dark:text-[#9CB2B9] group-focus-within:text-[#C5963E] dark:group-focus-within:text-[#E8C986] transition-colors absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id={inputId}
            data-atelier-search="true"
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchValue) {
                e.preventDefault();
                onSearchChange('');
              }
            }}
            placeholder={searchPlaceholder}
            className="w-full min-h-[44px] pr-10 pl-10 py-2 bg-[#FAF8F3] dark:bg-[#0B1518] border border-[#DDD1BC] dark:border-[#273E44] rounded-xl text-xs sm:text-sm font-medium text-[#121817] dark:text-white placeholder:text-[#666B6E] dark:placeholder:text-[#869EA6] shadow-[inset_0_1.5px_3px_rgba(12,42,36,0.055),0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.42)] focus:bg-[#FFFFFF] dark:focus:bg-[#0E1B1F] focus:outline-none focus:border-[#C5963E] dark:focus:border-[#D4B272] focus:ring-2 focus:ring-[#C5963E]/18 transition-[border-color,background-color,box-shadow]"
          />
          {searchValue ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              title="مسح البحث (Esc)"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#666B6E] hover:text-[#121817] dark:text-[#C8D8DE] dark:hover:text-white hover:bg-[#EFE8DA] dark:hover:bg-[#1E3339] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-[#F3EDE0] dark:bg-[#142327] border border-[#DDD1BC] dark:border-[#273E44] text-[10px] font-mono font-bold text-[#666B6E] dark:text-[#93A8B0] group-focus-within:opacity-0 transition-opacity absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              /
            </span>
          )}
        </div>

        {rightSlot && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {rightSlot}
          </div>
        )}
      </div>

      {bottomSlot}
    </section>
  );
};

/* ----------------------------------------------------------------------------
 * Unified Status Badge
 * -------------------------------------------------------------------------- */
export type BadgeTone =
  | 'neutral'
  | 'amber'
  | 'emerald'
  | 'rose'
  | 'sky'
  | 'indigo'
  | 'blue'
  | 'purple';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-[#DDD0B8] text-[#171C20] border-[#C9B99B] dark:bg-[#233742] dark:text-[#D0DBE2] dark:border-[#364F59]',
  amber: 'bg-[#CC7233]/14 text-[#9E4F1B] border-[#CC7233]/35 dark:bg-[#E5944D]/18 dark:text-[#F0B173] dark:border-[#E5944D]/45',
  emerald: 'bg-[#1F8F5A]/14 text-[#177247] border-[#1F8F5A]/35 dark:bg-[#4CD493]/16 dark:text-[#4CD493] dark:border-[#4CD493]/40',
  rose: 'bg-[#D83E53]/14 text-[#BD2B3F] border-[#D83E53]/35 dark:bg-[#EE687B]/18 dark:text-[#F594A1] dark:border-[#EE687B]/40',
  sky: 'bg-[#154A52]/12 text-[#154A52] border-[#154A52]/30 dark:bg-[#1E616B]/45 dark:text-[#78D3DC] dark:border-[#52BFC9]/40',
  indigo: 'bg-[#3B6CB7]/12 text-[#295190] border-[#3B6CB7]/30 dark:bg-[#3B6CB7]/22 dark:text-[#A5C3EC] dark:border-[#7DA8E3]/40',
  blue: 'bg-[#2B82C9]/12 text-[#1C619A] border-[#2B82C9]/30 dark:bg-[#2B82C9]/22 dark:text-[#8AC9F0] dark:border-[#5EB3E8]/40',
  purple: 'bg-[#8E5BC4]/12 text-[#6B3E9C] border-[#8E5BC4]/30 dark:bg-[#8E5BC4]/22 dark:text-[#D1B8F0] dark:border-[#B894E8]/40',
};

export interface StatusBadgeProps {
  tone?: BadgeTone;
  size?: 'xs' | 'sm';
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  tone = 'neutral',
  size = 'sm',
  icon,
  children,
  className = '',
}) => {
  const sizeCls = size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border font-bold whitespace-nowrap atelier-badge-depth transition-colors ${sizeCls} ${BADGE_TONES[tone]} ${className}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
};

/* ----------------------------------------------------------------------------
 * Unified Empty State
 * -------------------------------------------------------------------------- */
export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  backdropImage?: string;
  backdropAlt?: string;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  backdropImage,
  backdropAlt,
  className = '',
}) => {
  if (backdropImage) {
    return (
      <section
        role="status"
        aria-live="polite"
        className={`empty-state-root rounded-[24px] overflow-hidden border border-[#CFC0A5] dark:border-[#2B414C] bg-[#FBF6EB] dark:bg-[#182730] shadow-[0_8px_28px_-16px_rgba(23,28,32,0.16)] ${className}`}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 items-center">
          <div className="md:col-span-5 relative h-48 md:h-full md:min-h-[250px] bg-gradient-to-br from-[#EDE3CF] to-[#E2D4BA] dark:from-[#122028] dark:to-[#0C161D] overflow-hidden">
            <img
              src={backdropImage}
              alt={backdropAlt || title}
              loading="eager"
              decoding={isImagePreloaded(backdropImage) ? 'sync' : 'async'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[#0A1F26]/14 dark:bg-[#08171D]/28"
            />
          </div>
          <div className="md:col-span-7 p-6 sm:p-10 text-center md:text-right space-y-4">
            <div className="empty-state-medallion inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#CC7233]/12 dark:bg-[#E5944D]/15 border border-[#CC7233]/25 dark:border-[#E5944D]/30 text-[#9E4F1B] dark:text-[#F0B173] mx-auto md:mx-0">
              {icon}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg sm:text-xl font-black text-[#151B1F] dark:text-white tracking-tight">
                {title}
              </h3>
              {description && (
                <p className="text-xs sm:text-sm text-[#61584B] dark:text-[#9CB0BC] leading-relaxed max-w-md mx-auto md:mx-0 font-medium">
                  {description}
                </p>
              )}
            </div>
            {action && (
              <div className="pt-1 flex flex-wrap items-center justify-center md:justify-start gap-2.5 empty-state-actions">
                {action}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div
      className={`empty-state-root group relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#FDFBF6] to-[#F7F2E8] dark:from-[#16272B] dark:via-[#122125] dark:to-[#0E1A1E] rounded-3xl border border-[#E3D9C6] dark:border-[#273E44] py-10 sm:py-14 px-4 sm:px-6 text-center atelier-luxe-frame transition-colors motion-reduce:transition-none ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-15 dark:opacity-15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 sm:w-64 sm:h-64 rounded-full bg-[#C5963E]/8 dark:bg-[#C5963E]/10 blur-3xl"
      />
      <AtelierCornerCrests tone="subtle" className="inset-3 sm:inset-4 opacity-50 dark:opacity-40" />

      <div className="relative z-10 max-w-lg mx-auto">
        <div className="empty-state-medallion atelier-medallion relative w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#FBF7EE] to-[#EDE4D3] dark:from-[#1B3136] dark:to-[#101E22] border border-[#C5963E]/35 dark:border-[#E8C986]/32 flex items-center justify-center text-[#986B22] dark:text-[#ECCD8B] mb-3.5 group-hover:scale-[1.04] transition-transform duration-200 ease-out motion-reduce:transition-none motion-reduce:transform-none">
          <div className="relative z-10 flex items-center justify-center">
            {icon}
          </div>
        </div>

        <div className="max-w-[120px] mx-auto mb-3 opacity-80">
          <AtelierOrnamentalDivider />
        </div>

        <h3 className="text-sm sm:text-base font-black text-[#121817] dark:text-white tracking-tight">
          {title}
        </h3>
        {description && (
          <p className="text-xs sm:text-sm text-[#5A564D] dark:text-[#A9BCC2] mt-1.5 max-w-md mx-auto leading-relaxed font-medium">
            {description}
          </p>
        )}
        {action && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 empty-state-actions">
            {action}
          </div>
        )}
      </div>
    </div>
  );
};

/* ----------------------------------------------------------------------------
 * Unified Responsive Data Table Wrapper
 * -------------------------------------------------------------------------- */
export const DataTableContainer: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`bg-[#FFFFFF] dark:bg-[#142327] rounded-2xl border border-[#E3D9C6] dark:border-[#273E44] atelier-luxe-frame atelier-copper-edge-highlight overflow-hidden ${className}`}
  >
    <div className="overflow-x-auto">{children}</div>
  </div>
);

/* ----------------------------------------------------------------------------
 * Unified Modal Shell
 * Responsive: Mobile-friendly full/tall sheet or centered card on desktop,
 * unified header, scrollable min-h-0 body, optional sticky footer, ESC support.
 * -------------------------------------------------------------------------- */
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | 'full';
export type ModalHeaderTone = 'navy' | 'amber' | 'sky' | 'emerald' | 'rose' | 'light';

const MODAL_SIZES: Record<ModalSize, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  '2xl': 'sm:max-w-2xl',
  '3xl': 'sm:max-w-3xl',
  '4xl': 'sm:max-w-4xl',
  '5xl': 'sm:max-w-5xl',
  full: 'sm:max-w-[96vw] xl:max-w-[1320px]',
};

const MODAL_HEADERS: Record<ModalHeaderTone, string> = {
  navy: 'bg-gradient-to-l from-[#0C2A24] via-[#123A32] to-[#164239] text-white border-b border-[#C5963E]/38',
  amber: 'bg-gradient-to-l from-[#0C2A24] via-[#123A32] to-[#164239] text-white border-b border-[#E8C986]/45',
  sky: 'bg-gradient-to-l from-[#103542] via-[#164757] to-[#1C5566] text-white border-b border-[#52BFC9]/35',
  emerald: 'bg-gradient-to-l from-[#0C2A24] via-[#134235] to-[#175040] text-white border-b border-[#4CD493]/35',
  rose: 'bg-gradient-to-l from-[#321218] via-[#461A22] to-[#57212B] text-white border-b border-[#EE687B]/45',
  light: 'bg-[#FAF7F1] dark:bg-[#0E1A1D] text-[#121817] dark:text-white border-b border-[#E3D9C6] dark:border-[#273E44]',
};

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  headerActions?: React.ReactNode;
  headerTone?: ModalHeaderTone;
  size?: ModalSize;
  mobileFullScreen?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
  bodyClassName?: string;
  panelClassName?: string;
  zIndexClass?: string;
  closeOnBackdropClick?: boolean;
  portal?: boolean;
  printable?: boolean;
  ariaLabelledBy?: string;
}

let activeOverlayCount = 0;
let savedBodyOverflow = '';

const acquireOverlayScrollLock = () => {
  if (typeof document === 'undefined') return () => {};
  if (activeOverlayCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeOverlayCount += 1;
  return () => {
    activeOverlayCount = Math.max(0, activeOverlayCount - 1);
    if (activeOverlayCount === 0) {
      document.body.style.overflow = savedBodyOverflow;
    }
  };
};

export const ModalShell: React.FC<ModalShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  badge,
  headerActions,
  headerTone = 'navy',
  size = '2xl',
  mobileFullScreen = false,
  footer,
  children,
  bodyClassName = 'p-3.5 sm:p-6 space-y-4 sm:space-y-5',
  panelClassName = '',
  zIndexClass = 'z-[60]',
  closeOnBackdropClick = true,
  portal = true,
  printable = false,
  ariaLabelledBy = 'kh-modal-title',
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(() => (printable ? isOpen : false));

  useEffect(() => {
    const reduced =
      printable ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (isOpen) {
      setShouldRender(true);
      if (reduced) {
        setIsVisible(true);
        return;
      }
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    if (reduced) {
      setShouldRender(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 185);
    return () => window.clearTimeout(timer);
  }, [isOpen, printable]);

  useEffect(() => {
    if (!isOpen) return;
    const releaseScrollLock = acquireOverlayScrollLock();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      releaseScrollLock();
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const isLightHeader = headerTone === 'light';
  const isClosing = !isOpen && !isVisible;

  const content = (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      className={`fixed inset-0 ${zIndexClass} overflow-y-auto overflow-x-hidden overscroll-contain bg-[#0A171D]/78 md:bg-[#0A171D]/74 md:backdrop-blur-[2px] flex items-center justify-center ${
        mobileFullScreen ? 'p-0 sm:p-4 md:p-6' : 'p-2 sm:p-4 md:p-6'
      } ${
        printable
          ? 'print-modal-root print:static print:inset-auto print:bg-white print:p-0 print:block print:overflow-visible'
          : 'no-print'
      } ${isClosing ? 'modal-backdrop-closing pointer-events-none' : 'modal-backdrop-animate'} select-text`}
    >
      <div
        className="fixed inset-0 -z-10 no-print"
        onClick={closeOnBackdropClick && isOpen ? onClose : undefined}
        aria-hidden="true"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${MODAL_SIZES[size]} bg-[#FFFFFF] dark:bg-[#142327] text-[#121817] dark:text-white atelier-modal-elevation border border-[#DDD1BC] dark:border-[#273E44] overflow-clip flex flex-col ${
          mobileFullScreen
            ? 'h-[100dvh] sm:h-auto max-h-[100dvh] sm:max-h-[94dvh] rounded-none sm:rounded-3xl border-0 sm:border'
            : 'rounded-2xl sm:rounded-3xl max-h-[92dvh] sm:max-h-[92dvh]'
        } ${
          printable
            ? 'print:max-w-none print:w-full print:h-auto print:max-h-none print:rounded-none print:border-0 print:shadow-none print:overflow-visible print:bg-white print:text-slate-900'
            : ''
        } my-auto ${isClosing ? 'modal-panel-closing' : panelClassName ? panelClassName : 'modal-content-animate'}`}
      >
        {/* Unified Modal Header */}
        <div
          className={`relative overflow-hidden shrink-0 px-3 py-2.5 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 ${MODAL_HEADERS[headerTone]} ${
            printable ? 'no-print' : ''
          }`}
        >
          {!isLightHeader && (
            <>
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-45" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#F6D692]/75 to-transparent"
              />
              <AtelierCornerCrests tone="gold" className="inset-1.5 opacity-60 hidden sm:block" />
            </>
          )}
          <div className="relative z-10 flex items-center justify-between gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              {icon && (
                <div
                  className={`atelier-medallion w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isLightHeader
                      ? 'bg-[#0F1B23] text-[#E5944D] border border-[#CC7233]/45'
                      : headerTone === 'sky'
                      ? 'bg-[#1E616B]/65 text-[#F0B173] border border-[#E5944D]/35'
                      : headerTone === 'emerald'
                      ? 'bg-[#1B604C]/70 text-[#86EFAC] border border-[#4CD493]/35'
                      : headerTone === 'rose'
                      ? 'bg-[#D83E53]/25 text-[#F594A1] border border-[#EE687B]/40'
                      : 'bg-[#154A52] text-[#E5944D] border border-[#E5944D]/40'
                  }`}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    id={ariaLabelledBy}
                    className={`text-sm sm:text-lg font-black tracking-tight leading-snug break-words ${
                      isLightHeader ? 'text-[#171C20] dark:text-white' : 'text-white'
                    }`}
                  >
                    {title}
                  </h2>
                  {badge}
                </div>
                {subtitle && (
                  <p
                    className={`text-[11px] sm:text-xs mt-0.5 leading-snug truncate sm:whitespace-normal ${
                      isLightHeader ? 'text-[#4F565B] dark:text-[#D0DBE2]' : 'text-[#D0DBE2]'
                    }`}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              title="إغلاق"
              className={`group/close ${headerActions ? 'sm:hidden ' : ''}shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                isLightHeader
                  ? 'text-[#4F565B] hover:text-[#171C20] hover:bg-[#DDD0B8] dark:text-[#D0DBE2] dark:hover:text-white dark:hover:bg-[#233742]'
                  : 'text-[#D0DBE2] hover:text-white hover:bg-white/10'
              }`}
            >
              <X className="w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/close:rotate-90" />
            </button>
          </div>

          {headerActions && (
            <div
              className={`flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 ${
                isLightHeader
                  ? 'border-[#C9B99B] dark:border-[#304750]'
                  : 'border-white/10'
              }`}
            >
              <div className="flex items-center gap-1.5 flex-1 sm:flex-initial overflow-x-auto no-scrollbar">
                {headerActions}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                title="إغلاق"
                className={`group/close hidden sm:flex shrink-0 min-h-[40px] min-w-[40px] rounded-xl items-center justify-center transition-colors cursor-pointer ${
                  isLightHeader
                    ? 'text-[#4F565B] hover:text-[#171C20] hover:bg-[#DDD0B8] dark:text-[#D0DBE2] dark:hover:text-white dark:hover:bg-[#233742]'
                    : 'text-[#D0DBE2] hover:text-white hover:bg-white/10'
                }`}
              >
                <X className="w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/close:rotate-90" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y ${
            printable ? 'print:overflow-visible print:max-h-none' : ''
          } ${bodyClassName}`}
        >
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div
            className={`shrink-0 px-3 py-2.5 sm:px-5 sm:py-3 bg-[#FAF7F1] dark:bg-[#0E1A1D] border-t border-[#E3D9C6] dark:border-[#273E44] flex flex-wrap items-center justify-between gap-2 ${
              printable ? 'no-print' : ''
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (portal && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

/* ----------------------------------------------------------------------------
 * Unified Side Drawer Shell
 * -------------------------------------------------------------------------- */
export interface DrawerShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerActions?: React.ReactNode;
  subHeader?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  sizeClass?: string;
}

export const DrawerShell: React.FC<DrawerShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  headerActions,
  subHeader,
  footer,
  children,
  sizeClass = 'max-w-lg',
}) => {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    } else {
      setIsVisible(false);
      const timer = window.setTimeout(() => {
        setShouldRender(false);
      }, 260);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const releaseScrollLock = acquireOverlayScrollLock();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      releaseScrollLock();
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const drawerContent = (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] overflow-hidden flex justify-end no-print select-text"
    >
      {/* Dimmed backdrop with gradual fade */}
      <div
        className={`fixed inset-0 bg-[#0A171D]/75 dark:bg-[#071117]/85 md:bg-[#0A171D]/70 md:dark:bg-[#071117]/80 md:backdrop-blur-[3px] transition-opacity duration-[230ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer ${
          isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel with smooth sliding motion */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 w-full ${sizeClass} bg-[#FFFFFF] dark:bg-[#142327] text-[#121817] dark:text-white h-[100dvh] atelier-modal-elevation border-r border-[#DDD1BC] dark:border-[#273E44] flex flex-col will-change-transform transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isVisible ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="relative overflow-hidden shrink-0 bg-gradient-to-l from-[#0C2A24] via-[#123A32] to-[#164239] text-white px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-b border-[#C5963E]/38">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-40" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-l from-transparent via-[#E8C986]/75 to-transparent"
          />
          <div className="relative z-10 flex items-center justify-between gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {icon && (
                <div className="atelier-medallion w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-[#1A5247] to-[#0E342C] border border-[#E8C986]/42 flex items-center justify-center shrink-0">
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-black text-white break-words">{title}</h3>
                {subtitle && (
                  <p className="text-[11px] sm:text-xs text-[#D3E3DE] mt-0.5 break-words">{subtitle}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className={`${headerActions ? 'sm:hidden ' : ''}shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl text-[#D3E3DE] hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {headerActions && (
            <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t border-white/10 sm:border-t-0">
              <div className="flex items-center gap-1.5 flex-1 sm:flex-initial overflow-x-auto no-scrollbar">
                {headerActions}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="hidden sm:flex shrink-0 min-h-[40px] min-w-[40px] rounded-xl text-[#D3E3DE] hover:text-white hover:bg-white/10 items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {subHeader}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y">{children}</div>

        {footer && (
          <div className="shrink-0 px-4 py-3 bg-[#FAF7F1] dark:bg-[#0E1A1D] border-t border-[#E3D9C6] dark:border-[#273E44]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(drawerContent, document.body);
  }
  return drawerContent;
};

/* ----------------------------------------------------------------------------
 * Hairline Stat Strip (Compact non-nested metric row for headers & detail modals)
 * -------------------------------------------------------------------------- */
export interface StatStripItem {
  label: string;
  value: React.ReactNode;
  tone?: 'default' | 'amber' | 'emerald' | 'rose' | 'sky';
  hint?: React.ReactNode;
}

const STAT_STRIP_TONES: Record<NonNullable<StatStripItem['tone']>, string> = {
  default: 'text-[#171C20] dark:text-white',
  amber: 'text-[#C86F32] dark:text-[#E5944D]',
  emerald: 'text-[#177247] dark:text-[#4CD493]',
  rose: 'text-[#BD2B3F] dark:text-[#EE687B]',
  sky: 'text-[#154A52] dark:text-[#78D3DC]',
};

export const StatStrip: React.FC<{
  items: StatStripItem[];
  columnsClassName?: string;
  className?: string;
}> = ({ items, columnsClassName, className = '' }) => {
  const gridCols =
    columnsClassName ||
    (items.length === 2
      ? 'grid-cols-2'
      : items.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-4');

  return (
    <div
      className={`grid ${gridCols} gap-px bg-[#E3D9C6] dark:bg-[#273E44] border border-[#E3D9C6] dark:border-[#273E44] atelier-luxe-frame rounded-2xl overflow-hidden ${className}`}
    >
      {items.map((item, idx) => (
        <div
          key={idx}
          className="bg-[#FFFFFF] dark:bg-[#142327] px-3 py-2.5 sm:px-4 sm:py-3.5 text-right min-w-0 transition-colors hover:bg-[#FAF7F1] dark:hover:bg-[#192C31]"
        >
          <div className="text-[11px] font-bold text-[#4F565B] dark:text-[#C8D8DE] leading-snug line-clamp-2 sm:line-clamp-none sm:truncate">
            {item.label}
          </div>
          <div
            className={`text-base sm:text-lg font-black tabular-nums mt-0.5 truncate ${
              STAT_STRIP_TONES[item.tone || 'default']
            }`}
          >
            {item.value}
          </div>
          {item.hint && (
            <div className="text-[11px] text-[#666B6E] dark:text-[#9CB2B9] mt-0.5 leading-snug line-clamp-2 sm:truncate">
              {item.hint}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

/* ----------------------------------------------------------------------------
 * Section Heading (Consistent sub-section header inside cards & modals)
 * -------------------------------------------------------------------------- */
export const SectionHeading: React.FC<{
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, icon, actions, className = '' }) => (
  <div className={`relative flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E3D9C6] dark:border-[#273E44] ${className}`}>
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[-1px] right-0 w-16 h-[2px] rounded-full bg-gradient-to-l from-[#C5963E] to-transparent dark:from-[#E8C986]"
    />
    <div className="flex items-center gap-2 min-w-0">
      {icon ? (
        <span className="text-[#B58530] dark:text-[#E8C986] shrink-0 flex items-center justify-center">
          {icon}
        </span>
      ) : (
        <span className="w-1.5 h-1.5 rotate-45 bg-[#C5963E] dark:bg-[#E8C986] shrink-0" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <h3 className="text-sm sm:text-base font-black text-[#121817] dark:text-white leading-snug">
          {title}
        </h3>
        {subtitle && (
          <p className="text-[11px] sm:text-xs text-[#5A564D] dark:text-[#A9BCC2] mt-0.5">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

/* ----------------------------------------------------------------------------
 * Option Tile (Unified radio/selectable option card for wizards & settings)
 * -------------------------------------------------------------------------- */
export interface OptionTileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  tone?: 'amber' | 'sky' | 'navy';
  soundType?: AtelierSoundType | null;
}

export const OptionTile: React.FC<OptionTileProps> = React.memo(({
  selected = false,
  tone = 'amber',
  soundType = 'threadSnap',
  className = '',
  children,
  type = 'button',
  onClick,
  disabled,
  ...rest
}) => {
  const activeStyle =
    tone === 'sky'
      ? 'border-[#123E35] bg-[#123E35]/10 dark:bg-[#194A40]/45 dark:border-[#52BFC9]/80 text-[#121817] dark:text-white ring-1 ring-[#123E35]/22'
      : tone === 'navy'
      ? 'border-[#0C2A24] bg-gradient-to-b from-[#175146] to-[#0E362E] text-white dark:border-[#E8C986]'
      : 'border-[#C5963E] bg-[#C5963E]/10 dark:bg-[#C5963E]/18 dark:border-[#E8C986] text-[#121817] dark:text-white ring-1 ring-[#C5963E]/28';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      if (soundType) {
        playAtelierSound(soundType);
      }
      const coords = resolveClickCoords(e);
      dispatchAtelierBurst({
        ...coords,
        tone: tone === 'sky' ? 'teal' : 'gold',
        intensity: 'subtle',
      });
    }
    onClick?.(e);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`text-right rounded-xl border transition-[transform,border-color,background-color,box-shadow] duration-150 cursor-pointer select-none min-h-[44px] active:scale-[0.985] atelier-luxe-frame ${
        selected
          ? activeStyle + ' shadow-sm'
          : 'border-[#E3D9C6] dark:border-[#273E44] bg-[#FFFFFF] dark:bg-[#142327] text-[#121817] dark:text-[#D3E0E4] hover:border-[#C5963E]/70 dark:hover:border-[#D4B272]/65 hover:bg-[#FAF7F1] dark:hover:bg-[#1A2D32] hover:-translate-y-0.5'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ----------------------------------------------------------------------------
 * Unified Order Wizard Primitives (Shared across all 6 Garment Order Modals)
 * -------------------------------------------------------------------------- */
export const ORDER_MODAL_BODY_CLASS =
  'p-0 flex flex-col !overflow-hidden bg-[#F5F0E6] dark:bg-[#0C1719]';
export const ORDER_MODAL_VIEWPORT_CLASS =
  'flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 sm:px-5 lg:px-6 py-3 sm:py-4 pb-6 space-y-3 sm:space-y-4 focus:outline-none';
export const ORDER_MODAL_CARD_CLASS =
  'bg-[#FFFFFF] dark:bg-[#142327] rounded-2xl border border-[#E3D9C6] dark:border-[#273E44] p-3.5 sm:p-5 atelier-luxe-frame';
export const ORDER_MODAL_INSET_CLASS =
  'bg-[#FAF7F1] dark:bg-[#0E1A1D] rounded-xl border border-[#E3D9C6] dark:border-[#273E44]';

/**
 * Compact VIP Urgent toggle placed cleanly inside ModalShell headerActions across all tailoring modals.
 */
export const OrderUrgentHeaderToggle: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}> = ({ checked, onChange, className = '' }) => (
  <label
    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-xl border text-[11px] sm:text-xs font-black cursor-pointer transition-colors shrink-0 whitespace-nowrap select-none ${
      checked
        ? 'bg-[#D83E53] border-[#F594A1]/60 text-white shadow-xs'
        : 'bg-white/10 hover:bg-white/15 border-white/20 text-[#F5C7CE]'
    } ${className}`}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-3.5 h-3.5 accent-[#D83E53] rounded cursor-pointer shrink-0"
    />
    <span className="hidden sm:inline">مستعجل VIP</span>
    <span className="sm:hidden">VIP</span>
  </label>
);

export interface OrderWizardStepItem {
  step: number;
  label: string;
}

export interface OrderWizardStepperProps {
  steps: ReadonlyArray<OrderWizardStepItem>;
  currentStep: number;
  onStepClick: (step: number) => void;
  tone?: 'amber' | 'sky' | 'emerald' | 'navy';
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  activeStepBtnRef?: React.RefObject<HTMLButtonElement | null>;
  className?: string;
}

export const OrderWizardStepper: React.FC<OrderWizardStepperProps> = ({
  steps,
  currentStep,
  onStepClick,
  tone = 'amber',
  scrollRef,
  activeStepBtnRef,
  className = '',
}) => {
  const internalScrollRef = useRef<HTMLDivElement | null>(null);
  const internalActiveBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const container = scrollRef?.current ?? internalScrollRef.current;
    const activeBtn = activeStepBtnRef?.current ?? internalActiveBtnRef.current;
    if (!container || !activeBtn) return;
    if (container.scrollWidth <= container.clientWidth + 1) return;
    const cRect = container.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    const delta = bRect.left + bRect.width / 2 - (cRect.left + cRect.width / 2);
    if (Math.abs(delta) > 2) {
      container.scrollTo({
        left: container.scrollLeft + delta,
        behavior: 'smooth',
      });
    }
  }, [currentStep, scrollRef, activeStepBtnRef]);

  const setContainerRef = (el: HTMLDivElement | null) => {
    internalScrollRef.current = el;
    if (scrollRef) (scrollRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
  };

  const setActiveBtnRef = (el: HTMLButtonElement | null) => {
    internalActiveBtnRef.current = el;
    if (activeStepBtnRef) (activeStepBtnRef as React.MutableRefObject<HTMLButtonElement | null>).current = el;
  };

  const activeBtnCls =
    tone === 'sky'
      ? 'bg-[#154A52] text-white border border-[#52BFC9]/50 shadow-xs'
      : tone === 'emerald'
      ? 'bg-[#154A52] text-white border border-[#4CD493]/50 shadow-xs'
      : 'bg-[#154A52] dark:bg-[#B87542] text-white border border-[#E5944D]/55 shadow-xs';

  const activeBadgeCls =
    tone === 'sky'
      ? 'bg-[#226B76] text-white dark:bg-white dark:text-[#154A52]'
      : tone === 'emerald'
      ? 'bg-[#1F8F5A] text-white dark:bg-white dark:text-[#177247]'
      : 'bg-[#806237] text-white dark:bg-white dark:text-[#694E28]';

  const passedBtnCls =
    tone === 'sky'
      ? 'bg-[#154A52]/10 dark:bg-[#1E616B]/30 text-[#154A52] dark:text-[#78D3DC] border border-[#154A52]/30 dark:border-[#52BFC9]/35 hover:bg-[#154A52]/15'
      : tone === 'emerald'
      ? 'bg-[#1F8F5A]/10 dark:bg-[#4CD493]/15 text-[#177247] dark:text-[#4CD493] border border-[#1F8F5A]/30 dark:border-[#4CD493]/35 hover:bg-[#1F8F5A]/15'
      : 'bg-[#CC7233]/12 dark:bg-[#E5944D]/15 text-[#9E4F1B] dark:text-[#F0B173] border border-[#CC7233]/35 dark:border-[#E5944D]/35 hover:bg-[#CC7233]/18';

  const passedBadgeCls =
    tone === 'sky'
      ? 'bg-[#154A52] text-white'
      : tone === 'emerald'
      ? 'bg-[#1F8F5A] text-white'
      : 'bg-[#806237] text-white';

  const progressPct = steps.length > 0 ? Math.min(100, Math.max(0, (currentStep / steps.length) * 100)) : 0;

  return (
    <div
      className={`relative bg-[#FAF7F1] dark:bg-[#0E1A1D] border-b border-[#E3D9C6] dark:border-[#273E44] shrink-0 ${className}`}
    >
      <div
        ref={setContainerRef}
        className="px-2.5 sm:px-5 lg:px-6 py-2 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain"
      >
        <div className="flex sm:grid sm:grid-flow-col sm:auto-cols-fr items-center gap-1.5 sm:gap-2 min-w-max sm:min-w-0 w-full">
          {steps.map((s) => {
            const isActive = currentStep === s.step;
            const isPassed = currentStep > s.step;
            return (
              <button
                key={s.step}
                ref={isActive ? setActiveBtnRef : null}
                type="button"
                aria-current={isActive ? 'step' : undefined}
                onClick={(e) => {
                  if (s.step !== currentStep) {
                    playAtelierSound('modeSwitch');
                    const coords = resolveClickCoords(e);
                    dispatchAtelierBurst({
                      ...coords,
                      tone: tone === 'emerald' ? 'emerald' : tone === 'sky' ? 'teal' : 'gold',
                      intensity: 'micro',
                    });
                  }
                  onStepClick(s.step);
                }}
                className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11.5px] sm:text-xs font-bold transition-all cursor-pointer active:scale-[0.98] whitespace-nowrap min-h-[36px] ${
                  isActive
                    ? activeBtnCls
                    : isPassed
                    ? passedBtnCls
                    : 'bg-[#FFFFFF] dark:bg-[#142327] text-[#3F4745] dark:text-[#C8D8DE] border border-[#E3D9C6] dark:border-[#273E44] hover:border-[#C5963E]/60 hover:bg-[#F5F0E6] dark:hover:bg-[#1B2F34]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center text-[10.5px] font-black shrink-0 tabular-nums ${
                    isActive
                      ? activeBadgeCls
                      : isPassed
                      ? passedBadgeCls
                      : 'bg-[#EFE8DA] dark:bg-[#1D3238] text-[#4F565B] dark:text-[#C8D8DE]'
                  }`}
                >
                  {isPassed ? <Check className="w-3 h-3 stroke-[3]" /> : s.step}
                </span>
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {/* Sleek Step Progress Track */}
      <div className="h-[2.5px] w-full bg-[#E3D9C6]/65 dark:bg-[#1E3338] overflow-hidden">
        <div
          className="h-full bg-gradient-to-l from-[#C5963E] to-[#123E35] dark:from-[#E8C986] dark:to-[#4CD493] transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </div>
  );
};

export interface OrderWizardFooterProps {
  currentStep: number;
  totalSteps: number;
  currentLabel?: string;
  onBack: () => void;
  onNext: () => void;
  onSubmit: () => void;
  submitLabel: string;
  nextLabel?: string;
  nextButtonId?: string;
  submitButtonId?: string;
  nextVariant?: ButtonVariant;
  submitVariant?: ButtonVariant;
  submitIcon?: React.ReactNode;
  extraFinalActions?: React.ReactNode;
  isSubmitting?: boolean;
  submitDisabled?: boolean;
}

export const OrderWizardFooter: React.FC<OrderWizardFooterProps> = ({
  currentStep,
  totalSteps,
  currentLabel,
  onBack,
  onNext,
  onSubmit,
  submitLabel,
  nextLabel = 'التالي',
  nextButtonId,
  submitButtonId,
  nextVariant = 'luxury',
  submitVariant = 'primary',
  submitIcon,
  extraFinalActions,
  isSubmitting = false,
  submitDisabled = false,
}) => {
  return (
    <div className="w-full min-w-0 flex items-center justify-between gap-2 sm:gap-3">
      <Button
        variant="outline"
        size="md"
        disabled={currentStep <= 1 || isSubmitting || submitDisabled}
        onClick={onBack}
        leftIcon={<ChevronRight className="w-4 h-4" />}
        className="shrink-0 px-3 sm:px-4"
      >
        السابق
      </Button>

      <div className="min-w-0 text-[11px] sm:text-xs text-[#4F565B] dark:text-[#A6B6C0] font-bold tabular-nums text-center truncate px-1">
        <span className="md:hidden">
          {currentStep} من {totalSteps}
        </span>
        <span className="hidden md:inline">
          الخطوة {currentStep} من {totalSteps}
          {currentLabel ? ` · ${currentLabel}` : ''}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0 min-w-0">
        {currentStep < totalSteps ? (
          <Button
            variant={nextVariant}
            size="md"
            id={nextButtonId}
            onClick={onNext}
            rightIcon={<ChevronLeft className="w-4 h-4" />}
            className="px-5 sm:px-8 min-w-[112px] sm:min-w-[136px]"
          >
            {nextLabel}
          </Button>
        ) : (
          <>
            {extraFinalActions}
            <Button
              variant={submitVariant}
              size="md"
              id={submitButtonId}
              loading={isSubmitting}
              disabled={submitDisabled || isSubmitting}
              onClick={onSubmit}
              leftIcon={submitIcon || <Check className="w-4 h-4 text-emerald-400" />}
              className="px-3.5 sm:px-7"
            >
              {submitLabel}
            </Button>
          </>
        )}
      </div>
    </div>
  );
};


