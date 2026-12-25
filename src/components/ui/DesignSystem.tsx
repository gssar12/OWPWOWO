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

const BUTTON_BASE =
  'group/btn isolate relative overflow-hidden inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all duration-150 motion-reduce:transition-none cursor-pointer select-none whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.975] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-[#9A7945] dark:focus-visible:outline-[#D9BE89] focus-visible:outline-offset-2';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-[#1D626C] to-[#144952] hover:from-[#23717C] hover:to-[#18555F] text-white border border-[#DEC48C]/58 atelier-btn-highlight atelier-primary-interactive dark:from-[#1D626C] dark:to-[#144952] dark:hover:from-[#23717C] dark:hover:to-[#18555F] dark:border-[#DFC893]/62',
  luxury:
    'atelier-button-luxury atelier-gold-sheen atelier-primary-interactive text-[#FFFDF8] font-bold tracking-[0.01em]',
  secondary:
    'atelier-btn-parchment bg-[#E4D8C1] hover:bg-[#DCCEB2] text-[#171C20] border border-[#C9B389] shadow-[inset_0_1px_0_rgba(255,251,242,0.68)] dark:bg-[#273E4B] dark:hover:bg-[#2F4B5A] dark:text-white dark:border-[#506B78] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.09)]',
  outline:
    'atelier-btn-parchment bg-[#FCF7ED] hover:bg-[#EDE3CE] text-[#171C20] border border-[#CCB78E] shadow-[inset_0_1px_0_rgba(255,253,247,0.8)] dark:bg-[#1F323D] dark:hover:bg-[#273E4B] dark:text-[#E2EAF0] dark:border-[#4B6674] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]',
  ghost:
    'bg-transparent hover:bg-[#DDD0B8]/85 text-[#4F565B] hover:text-[#171C20] border border-transparent dark:hover:bg-[#233742] dark:text-[#D0DBE2] dark:hover:text-white',
  danger:
    'bg-gradient-to-b from-[#B83B4E] to-[#982C3D] hover:from-[#C44458] hover:to-[#A63345] text-white border border-[#EAB5BE]/48 atelier-btn-highlight',
  success:
    'bg-gradient-to-b from-[#238D5C] to-[#1A734A] hover:from-[#289D67] hover:to-[#1E8254] text-white border border-[#8CE0B8]/46 atelier-btn-highlight atelier-primary-interactive dark:from-[#238D5C] dark:to-[#1A734A] dark:hover:from-[#289D67] dark:hover:to-[#1E8254]',
  sky:
    'bg-gradient-to-b from-[#226D78] to-[#17555E] hover:from-[#287D8A] hover:to-[#1C636E] text-white border border-[#84DCE4]/48 atelier-btn-highlight atelier-primary-interactive dark:from-[#226D78] dark:to-[#17555E] dark:hover:from-[#2A8491] dark:hover:to-[#206D78]',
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
) => `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${extra}`.trim();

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
      className={`kh-surface atelier-luxe-frame atelier-copper-edge-highlight rounded-2xl border border-[#C9B99B] dark:border-[#304750] bg-[#F3EBD9] dark:bg-[#1B2B34] ${padCls} ${
        interactive
          ? 'atelier-card-interactive atelier-hover-sheen hover:border-[#A8844A]/65 dark:hover:border-[#C4A265]/65 cursor-pointer'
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
  navy: 'bg-[#0F1B23] text-[#D9BE89] border-[#B69458]/42 dark:bg-[#154A52] dark:text-[#E5CCA0] dark:border-[#C4A265]/48',
  amber: 'bg-[#806237] text-[#FFFDF8] border-[#DFC693]/42 dark:bg-[#9A7945]/24 dark:text-[#DFC693] dark:border-[#C4A265]/45',
  sky: 'bg-[#154A52] text-white border-[#52BFC9]/35 dark:bg-[#1E616B]/50 dark:text-[#78D3DC] dark:border-[#52BFC9]/40',
  emerald: 'bg-[#1F8F5A] text-white border-[#4CD493]/40 dark:bg-[#4CD493]/20 dark:text-[#4CD493] dark:border-[#4CD493]/40',
  rose: 'bg-[#B83B4E] text-white border-[#EAB5BE]/40 dark:bg-[#D83E53]/25 dark:text-[#EE687B] dark:border-[#EE687B]/45',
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
        className={`relative overflow-hidden rounded-[24px] bg-gradient-to-l from-[#133A42] via-[#0E2830] to-[#08151B] border border-[#E5944D]/45 ring-1 ring-inset ring-[#F6D692]/14 px-4 py-5 sm:px-7 sm:py-6 text-white shadow-[0_16px_38px_-18px_rgba(8,21,27,0.68),inset_0_1px_0_rgba(248,216,158,0.2)] min-h-[134px] sm:min-h-[152px] flex flex-col justify-center gap-3.5 sm:gap-4 ${className}`}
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
          className="pointer-events-none absolute inset-0 w-full h-full bg-gradient-to-l from-[#0A2027]/90 via-[#0A2027]/64 to-[#0A2027]/16"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full bg-gradient-to-b from-[#07181E]/28 via-transparent to-[#07181E]/52"
        />
        <AtelierSilkThreadArc className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-45" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#F6D692]/78 to-transparent"
        />
        <AtelierCornerCrests tone="gold" className="inset-2.5 opacity-82" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-5">
          <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
            <div className="atelier-medallion w-11 h-11 sm:w-[52px] sm:h-[52px] rounded-2xl bg-[#0A1E25]/85 backdrop-blur-sm border border-[#F0B173]/42 shadow-[inset_0_1px_0_rgba(245,199,148,0.26),0_8px_20px_-8px_rgba(0,0,0,0.48)] flex items-center justify-center shrink-0 text-[#F5C794]">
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
                <div className="text-xs sm:text-[13.5px] text-[#D6E2E8]/92 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 leading-relaxed line-clamp-2 sm:line-clamp-none">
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
      className={`relative overflow-hidden bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] atelier-luxe-frame px-3.5 py-3 sm:px-6 sm:py-5 flex flex-col gap-2.5 sm:gap-4 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full atelier-twill-weave opacity-60 dark:opacity-45"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-l from-transparent via-[#E5944D]/65 to-transparent"
      />
      <AtelierCornerCrests tone="subtle" className="inset-2 opacity-80" />
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div
            className={`atelier-medallion w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl border flex items-center justify-center shrink-0 ${HEADER_ICON_TONES[tone]}`}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-black text-[#171C20] dark:text-white tracking-tight leading-snug">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <div className="mt-0.5 sm:mt-1 text-[11.5px] sm:text-sm text-[#4A5156] dark:text-[#D0DBE2] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 line-clamp-2 sm:line-clamp-none">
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
      <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-6 opacity-45" />
    </section>
  );
};

/* ----------------------------------------------------------------------------
 * Unified KPI / Stat Card
 * -------------------------------------------------------------------------- */
export type StatTone = 'default' | 'amber' | 'emerald' | 'rose' | 'sky';

const STAT_ICON_TONES: Record<StatTone, string> = {
  default: 'bg-[#DDD0B8] text-[#154A52] border border-[#C9B99B] dark:bg-[#233742] dark:text-[#D0DBE2] dark:border-[#364F59]',
  amber: 'bg-[#CC7233]/14 text-[#B55E24] border border-[#CC7233]/35 dark:bg-[#E5944D]/18 dark:text-[#E5944D] dark:border-[#E5944D]/40',
  emerald: 'bg-[#1F8F5A]/14 text-[#177247] border border-[#1F8F5A]/35 dark:bg-[#4CD493]/16 dark:text-[#4CD493] dark:border-[#4CD493]/35',
  rose: 'bg-[#D83E53]/14 text-[#BD2B3F] border border-[#D83E53]/35 dark:bg-[#EE687B]/18 dark:text-[#EE687B] dark:border-[#EE687B]/35',
  sky: 'bg-[#154A52]/12 text-[#154A52] border border-[#154A52]/30 dark:bg-[#1E616B]/40 dark:text-[#78D3DC] dark:border-[#52BFC9]/35',
};

const STAT_ACTIVE_TONES: Record<StatTone, string> = {
  default: 'border-[#154A52] dark:border-[#C4A265] ring-2 ring-[#154A52]/20 dark:ring-[#E5944D]/25',
  amber: 'border-[#8A6B3E] dark:border-[#C4A265] ring-1 ring-[#CC7233]/35 dark:ring-[#E5944D]/35',
  emerald: 'border-[#1F8F5A] dark:border-[#4CD493] ring-1 ring-[#1F8F5A]/30 dark:ring-[#4CD493]/30',
  rose: 'border-[#D83E53] dark:border-[#EE687B] ring-1 ring-[#D83E53]/30 dark:ring-[#EE687B]/30',
  sky: 'border-[#1E616B] dark:border-[#52BFC9] ring-1 ring-[#1E616B]/30 dark:ring-[#52BFC9]/30',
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
      ? 'from-[#1F8F5A] to-[#4CD493]'
      : tone === 'rose'
      ? 'from-[#D83E53] to-[#EE687B]'
      : tone === 'sky'
      ? 'from-[#154A52] to-[#52BFC9]'
      : 'from-[#CC7233] to-[#F0B173]';

  const spotlightTint =
    tone === 'emerald'
      ? 'bg-[#4CD493]/14'
      : tone === 'rose'
      ? 'bg-[#EE687B]/14'
      : tone === 'sky'
      ? 'bg-[#52BFC9]/14'
      : 'bg-[#E5944D]/16';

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
      className={`group relative overflow-hidden text-right w-full bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border p-2.5 sm:p-5 transition-[transform,border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] atelier-luxe-frame ${
        active
          ? STAT_ACTIVE_TONES[tone] + ' shadow-md atelier-hover-sheen'
          : 'border-[#C9B99B] dark:border-[#304750] ' +
            (onClick
              ? 'atelier-card-interactive atelier-hover-sheen hover:border-[#CC7233]/80 dark:hover:border-[#E5944D]/75 cursor-pointer active:scale-[0.985]'
              : 'hover:border-[#B2A07F] dark:hover:border-[#415D67]')
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-gradient-to-l ${topAccentColor} transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50 group-hover:opacity-90 group-hover:scale-x-100'
        }`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-8 -left-8 w-24 h-24 rounded-full blur-xl transition-opacity duration-250 ${spotlightTint} ${
          active ? 'opacity-90' : 'opacity-0 group-hover:opacity-100'
        }`}
      />
      {/* Delicate couture embroidery corner motif */}
      <svg
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 w-3.5 h-3.5 text-[#B57B3A]/45 dark:text-[#F0CF89]/40 group-hover:text-[#CC7233]/85 dark:group-hover:text-[#F6D692]/80 transition-colors duration-200"
      >
        <path d="M 1.2 2 V 9.5 C 1.2 12.6 3.4 14.8 6.5 14.8 H 14" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
        <path d="M 4.7 10.1 L 5.9 11.3 L 4.7 12.5 L 3.5 11.3 Z" fill="currentColor" fillOpacity="0.82" />
      </svg>
      <div className="relative z-10 flex items-start sm:items-center justify-between gap-1.5 sm:gap-2">
        <span className="text-[11px] sm:text-xs font-bold text-[#464D52] dark:text-[#D0DBE2] flex items-center gap-1.5 min-w-0 leading-snug">
          <span className="line-clamp-2 sm:line-clamp-none sm:truncate">{label}</span>
          {badge}
        </span>
        {icon && (
          <div
            className={`atelier-medallion w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07] group-hover:-translate-y-0.5 ${STAT_ICON_TONES[tone]}`}
          >
            {icon}
          </div>
        )}
      </div>
      <div className="relative z-10 text-lg sm:text-3xl font-black text-[#171C20] dark:text-white mt-1 sm:mt-2 tabular-nums tracking-tight transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[-1px]">
        {typeof value === 'number' ? <AnimatedCounter value={value} /> : value}
      </div>
      {hint && (
        <div className="relative z-10 text-[10.5px] sm:text-xs text-[#52585D] dark:text-[#B3C2CB] mt-0.5 sm:mt-1.5 font-medium leading-snug">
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
      className={`relative flex flex-wrap sm:inline-flex sm:flex-nowrap items-center gap-1 p-1 rounded-xl bg-[#DDD0B8] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] shadow-[inset_0_1px_2px_rgba(34,28,18,0.08)] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)] sm:overflow-x-auto no-scrollbar shrink-0 ${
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
          className="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-gradient-to-b from-[#1C5D67] to-[#144750] border border-[#ECC882]/62 shadow-[inset_0_1px_0_rgba(255,248,226,0.32),0_3px_10px_-3px_rgba(12,30,36,0.45)] transition-[transform,width,height] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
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
                  : 'bg-[#154A52] dark:bg-[#154A52] text-white atelier-btn-highlight border border-[#E5944D]/55'
                : 'text-[#4F565B] dark:text-[#D0DBE2] hover:text-[#171C20] dark:hover:text-white hover:bg-[#E6DBC7]/65 dark:hover:bg-[#1B2B34]/75 border border-transparent'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`text-[11px] font-bold tabular-nums ${
                  isActive
                    ? 'text-[#F6D692]'
                    : 'text-[#4B5257] dark:text-[#B3C2CB]'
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
      className={`bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-3 sm:p-4 atelier-luxe-frame space-y-3 ${className}`}
    >
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        <div className="group relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#666B6E] dark:text-[#A6B6C0] group-focus-within:text-[#CC7233] dark:group-focus-within:text-[#E5944D] transition-colors absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
            className="w-full min-h-[44px] pr-10 pl-10 py-2 bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] rounded-xl text-xs sm:text-sm font-medium text-[#171C20] dark:text-white placeholder:text-[#666B6E] dark:placeholder:text-[#8D9EA9] shadow-[inset_0_1px_2px_rgba(34,28,18,0.045)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)] focus:outline-none focus:border-[#8A6B3E] transition-[border-color,background-color,box-shadow]"
          />
          {searchValue ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              title="مسح البحث (Esc)"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#666B6E] hover:text-[#171C20] dark:text-[#D0DBE2] dark:hover:text-white hover:bg-[#DDD0B8] dark:hover:bg-[#233742] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-[#DDD0B8]/90 dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] text-[10px] font-mono font-bold text-[#666B6E] dark:text-[#93A1AA] group-focus-within:opacity-0 transition-opacity absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
      className={`empty-state-root group relative overflow-hidden bg-gradient-to-b from-[#FAF5EA]/95 via-[#F6EEDD]/90 to-[#EFE4D0]/95 dark:from-[#16252E]/95 dark:via-[#132028]/90 dark:to-[#0E181F]/95 rounded-3xl border border-[#DFCFA8] dark:border-[#2C414C] py-10 sm:py-14 px-4 sm:px-6 text-center shadow-[0_2px_12px_rgba(35,28,18,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.25)] transition-colors motion-reduce:transition-none ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-20 dark:opacity-15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 sm:w-64 sm:h-64 rounded-full bg-[#E5944D]/10 dark:bg-[#E5944D]/8 blur-3xl"
      />
      <AtelierCornerCrests tone="subtle" className="inset-3 sm:inset-4 opacity-50 dark:opacity-40" />

      <div className="relative z-10 max-w-lg mx-auto">
        <div className="empty-state-medallion relative w-14 h-14 sm:w-16 sm:h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#EFE5D1] to-[#E2D2B8] dark:from-[#1E313C] dark:to-[#0F1B23] border border-[#CC7233]/25 dark:border-[#F0B173]/30 shadow-[0_4px_16px_rgba(204,114,51,0.10)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.35)] flex items-center justify-center text-[#9E4F1B] dark:text-[#F0B173] mb-3.5 group-hover:scale-[1.04] transition-transform duration-200 ease-out motion-reduce:transition-none motion-reduce:transform-none">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-b from-[#CC7233]/15 to-transparent dark:from-[#F0B173]/15 blur-xs opacity-75"
          />
          <div className="relative z-10 flex items-center justify-center">
            {icon}
          </div>
        </div>

        <div className="max-w-[120px] mx-auto mb-3 opacity-80">
          <AtelierOrnamentalDivider />
        </div>

        <h3 className="text-sm sm:text-base font-black text-[#151B1F] dark:text-white tracking-tight">
          {title}
        </h3>
        {description && (
          <p className="text-xs sm:text-sm text-[#5C5346] dark:text-[#A9BCC7] mt-1.5 max-w-md mx-auto leading-relaxed font-medium">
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
    className={`bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] atelier-luxe-frame atelier-copper-edge-highlight overflow-hidden ${className}`}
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
  navy: 'bg-[#0F1B23] text-white border-b border-[#E5944D]/35',
  amber: 'bg-[#0F1B23] text-white border-b border-[#E5944D]/45',
  sky: 'bg-[#154A52] text-white border-b border-[#E5944D]/35',
  emerald: 'bg-[#124234] text-white border-b border-[#4CD493]/35',
  rose: 'bg-[#0F1B23] text-white border-b border-[#EE687B]/45',
  light: 'bg-[#ECE2CE] dark:bg-[#0C161D] text-[#171C20] dark:text-white border-b border-[#C9B99B] dark:border-[#304750]',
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
      className={`fixed inset-0 ${zIndexClass} overflow-y-auto overscroll-contain bg-[#0A171D]/78 md:bg-[#0A171D]/74 md:backdrop-blur-[2px] flex items-center justify-center ${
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
        className={`relative w-full ${MODAL_SIZES[size]} bg-[#F3EBD9] dark:bg-[#1B2B34] text-[#171C20] dark:text-white atelier-modal-elevation border border-[#C9B99B] dark:border-[#304750] overflow-hidden flex flex-col ${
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
            className={`shrink-0 px-3 py-2.5 sm:px-5 sm:py-3 bg-[#ECE2CE] dark:bg-[#0C161D] border-t border-[#C9B99B] dark:border-[#304750] flex flex-wrap items-center justify-between gap-2 ${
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
        className={`relative z-10 w-full ${sizeClass} bg-[#F3EBD9] dark:bg-[#1B2B34] text-[#171C20] dark:text-white h-[100dvh] atelier-modal-elevation border-r border-[#C9B99B] dark:border-[#304750] flex flex-col will-change-transform transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isVisible ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="relative overflow-hidden shrink-0 bg-[#0F1B23] text-white px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-b border-[#E5944D]/35">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-45" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-l from-transparent via-[#F0B173]/65 to-transparent"
          />
          <div className="relative z-10 flex items-center justify-between gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {icon && (
                <div className="atelier-medallion w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#154A52] border border-[#E5944D]/40 flex items-center justify-center shrink-0">
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-black text-white break-words">{title}</h3>
                {subtitle && (
                  <p className="text-[11px] sm:text-xs text-[#D0DBE2] mt-0.5 break-words">{subtitle}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className={`${headerActions ? 'sm:hidden ' : ''}shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] rounded-xl text-[#D0DBE2] hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer`}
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
                className="hidden sm:flex shrink-0 min-h-[40px] min-w-[40px] rounded-xl text-[#D0DBE2] hover:text-white hover:bg-white/10 items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {subHeader}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y">{children}</div>

        {footer && (
          <div className="shrink-0 px-4 py-3 bg-[#ECE2CE] dark:bg-[#0C161D] border-t border-[#C9B99B] dark:border-[#304750]">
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
      className={`grid ${gridCols} gap-px bg-[#C9B99B] dark:bg-[#304750] border border-[#C9B99B] dark:border-[#304750] atelier-luxe-frame rounded-2xl overflow-hidden ${className}`}
    >
      {items.map((item, idx) => (
        <div
          key={idx}
          className="bg-[#ECE2CE] dark:bg-[#0C161D] px-3 py-2.5 sm:px-4 sm:py-3.5 text-right min-w-0 transition-colors hover:bg-[#E4D7BF]/90 dark:hover:bg-[#1B2B34]"
        >
          <div className="text-[11px] font-bold text-[#4F565B] dark:text-[#D0DBE2] leading-snug line-clamp-2 sm:line-clamp-none sm:truncate">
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
            <div className="text-[11px] text-[#666B6E] dark:text-[#A6B6C0] mt-0.5 leading-snug line-clamp-2 sm:truncate">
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
  <div className={`relative flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#C9B99B] dark:border-[#304750] ${className}`}>
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[-1px] right-0 w-16 h-[2px] rounded-full bg-gradient-to-l from-[#CC7233] to-transparent dark:from-[#F0B173]"
    />
    <div className="flex items-center gap-2 min-w-0">
      {icon ? (
        <span className="text-[#C86F32] dark:text-[#E5944D] shrink-0 flex items-center justify-center">
          {icon}
        </span>
      ) : (
        <span className="w-1.5 h-1.5 rotate-45 bg-[#CC7233] dark:bg-[#F0B173] shrink-0" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <h3 className="text-sm sm:text-base font-black text-[#171C20] dark:text-white leading-snug">
          {title}
        </h3>
        {subtitle && (
          <p className="text-[11px] sm:text-xs text-[#4F565B] dark:text-[#D0DBE2] mt-0.5">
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
      ? 'border-[#154A52] bg-[#154A52]/12 dark:bg-[#1E616B]/45 dark:border-[#52BFC9]/80 text-[#171C20] dark:text-white ring-1 ring-[#154A52]/25'
      : tone === 'navy'
      ? 'border-[#0F1B23] bg-[#0F1B23] text-white dark:bg-[#154A52] dark:border-[#C4A265]'
      : 'border-[#8A6B3E] bg-[#CC7233]/12 dark:bg-[#E5944D]/18 dark:border-[#C4A265] text-[#171C20] dark:text-white ring-1 ring-[#CC7233]/30';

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
          : 'border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#1B2B34] text-[#171C20] dark:text-[#D0DBE2] hover:border-[#8A6B3E] dark:hover:border-[#E5944D]/65 hover:bg-[#E4D7BF] dark:hover:bg-[#233742] hover:-translate-y-0.5'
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
  'p-0 flex flex-col !overflow-hidden bg-[#E6DBC7] dark:bg-[#131F26]';
export const ORDER_MODAL_VIEWPORT_CLASS =
  'flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 sm:px-5 lg:px-6 py-3 sm:py-4 pb-6 space-y-3 sm:space-y-4 focus:outline-none';
export const ORDER_MODAL_CARD_CLASS =
  'bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-3.5 sm:p-5 shadow-xs';
export const ORDER_MODAL_INSET_CLASS =
  'bg-[#DDD0B8]/75 dark:bg-[#0C161D] rounded-xl border border-[#C9B99B] dark:border-[#304750]';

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
      className={`relative bg-[#DDD0B8]/90 dark:bg-[#0C161D] border-b border-[#C9B99B] dark:border-[#304750] shrink-0 ${className}`}
    >
      <div
        ref={scrollRef}
        className="px-2.5 sm:px-5 lg:px-6 py-2 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain"
      >
        <div className="flex sm:grid sm:grid-flow-col sm:auto-cols-fr items-center gap-1.5 sm:gap-2 min-w-max sm:min-w-0 w-full">
          {steps.map((s) => {
            const isActive = currentStep === s.step;
            const isPassed = currentStep > s.step;
            return (
              <button
                key={s.step}
                ref={isActive ? activeStepBtnRef : null}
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
                    : 'bg-[#F3EBD9] dark:bg-[#1B2B34] text-[#4F565B] dark:text-[#D0DBE2] border border-[#C9B99B] dark:border-[#304750] hover:bg-[#D5C6AA]/65 dark:hover:bg-[#233742]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center text-[10.5px] font-black shrink-0 tabular-nums ${
                    isActive
                      ? activeBadgeCls
                      : isPassed
                      ? passedBadgeCls
                      : 'bg-[#DDD0B8] dark:bg-[#233742] text-[#4F565B] dark:text-[#D0DBE2]'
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
      <div className="h-[2.5px] w-full bg-[#C9B99B]/45 dark:bg-[#223540] overflow-hidden">
        <div
          className="h-full bg-gradient-to-l from-[#CC7233] to-[#154A52] dark:from-[#F0B173] dark:to-[#52BFC9] transition-[width] duration-200"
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
    <div className="w-full flex items-center justify-between gap-2 sm:gap-3">
      <Button
        variant="outline"
        size="md"
        disabled={currentStep <= 1 || isSubmitting || submitDisabled}
        onClick={onBack}
        leftIcon={<ChevronRight className="w-4 h-4" />}
        className="shrink-0 px-3.5 sm:px-4"
      >
        السابق
      </Button>

      <div className="text-[11px] sm:text-xs text-[#4F565B] dark:text-[#A6B6C0] font-bold tabular-nums text-center truncate px-1">
        <span className="sm:hidden">
          {currentStep} من {totalSteps}
        </span>
        <span className="hidden sm:inline">
          الخطوة {currentStep} من {totalSteps}
          {currentLabel ? ` · ${currentLabel}` : ''}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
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
              className="px-4 sm:px-8"
            >
              {submitLabel}
            </Button>
          </>
        )}
      </div>
    </div>
  );
};


