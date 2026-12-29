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
import { AtelierBrandLoaderSVG } from './GhurzahAestheticArt';
import { playAtelierSound, wasAtelierSoundPlayedRecently, type AtelierSoundType } from '../../utils/atelierAudio';
import { dispatchAtelierBurst, wasAtelierBurstDispatchedRecently } from '../../utils/transitionLogic';
import { AnimatedCounter } from './AnimatedCounter';
import { isImagePreloaded } from '../../utils/offlineImagePreloader';
import { formatMoneyParts, type CurrencyCode } from '../../utils/currency';
export { Select } from './Select';
export type { SelectOptionItem, SelectProps } from './Select';
export { GhurzahAlertBadge } from './GhurzahAlertBadge';
export type { GhurzahAlertBadgeProps } from './GhurzahAlertBadge';

export interface MoneyDisplayProps {
  amount: number | undefined | null;
  currency?: CurrencyCode | string;
  amountClassName?: string;
  unitClassName?: string;
  className?: string;
  prefix?: React.ReactNode;
}

/**
 * Renders formatted monetary amount and currency symbol aligned strictly on a 0px baseline
 * with a crisp spacing gap and tabular Western numerals.
 */
export const MoneyDisplay: React.FC<MoneyDisplayProps> = ({
  amount,
  currency,
  amountClassName = 'font-bold',
  unitClassName = 'text-xs font-semibold opacity-80',
  className = '',
  prefix,
}) => {
  const { formattedNumber, symbol } = formatMoneyParts(amount, currency);
  return (
    <span className={`inline-flex items-baseline gap-1 tabular-nums whitespace-nowrap ${className}`}>
      {prefix}
      <span className={amountClassName}>{formattedNumber}</span>
      <span className={unitClassName}>{symbol}</span>
    </span>
  );
};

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
  'group/btn isolate relative overflow-hidden items-center justify-center gap-2 font-bold rounded-xl transition-all duration-150 motion-reduce:transition-none cursor-pointer select-none whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none active:scale-[0.975] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-[#E08A3C] dark:focus-visible:outline-[#F0A85E] focus-visible:outline-offset-2';

const BUTTON_BASE = `${BUTTON_BASE_CORE} inline-flex`;

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-[#264B53] to-[#1E2B33] hover:from-[#345E67] hover:to-[#244951] text-[#F2F4F5] border border-[#E08A3C]/55 atelier-btn-highlight atelier-primary-interactive dark:from-[#264B53] dark:to-[#1E2B33] dark:hover:from-[#345E67] dark:hover:to-[#244951] dark:border-[#E08A3C]/55',
  luxury:
    'atelier-button-luxury atelier-gold-sheen atelier-primary-interactive text-[#FFFDF8] font-bold tracking-[0.01em]',
  secondary:
    'atelier-btn-parchment bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] hover:from-[#FFFFFF] hover:to-[#F5E9D0] text-[#1E2B33] border border-[#D1BC8E] dark:from-[#264B53] dark:to-[#244951] dark:hover:from-[#345E67] dark:hover:to-[#264B53] dark:text-[#F2F4F5] dark:border-[#345E67]',
  outline:
    'atelier-btn-parchment bg-gradient-to-b from-[#FFFCF5] to-[#F5E9D0] hover:from-[#FFFFFF] hover:to-[#F0E2C6] text-[#1E2B33] border border-[#DECDA6] dark:from-[#244951] dark:to-[#1E2B33] dark:hover:from-[#264B53] dark:hover:to-[#244951] dark:text-[#F2F4F5] dark:border-[#345E67]',
  ghost:
    'bg-transparent hover:bg-[#F0E2C6]/75 text-[#345E67] hover:text-[#1E2B33] border border-transparent dark:hover:bg-[#264B53] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5]',
  danger:
    'bg-gradient-to-b from-[#B94A58] to-[#963744] hover:from-[#C95866] hover:to-[#A8404E] text-white border border-[#F0C4CE]/55 atelier-btn-highlight',
  success:
    'bg-gradient-to-b from-[#264B53] to-[#1E2B33] hover:from-[#345E67] hover:to-[#244951] text-[#F2F4F5] border border-[#E08A3C]/45 atelier-btn-highlight atelier-primary-interactive dark:from-[#264B53] dark:to-[#1E2B33] dark:hover:from-[#345E67] dark:hover:to-[#244951]',
  sky:
    'bg-gradient-to-b from-[#264B53] to-[#1E2B33] hover:from-[#345E67] hover:to-[#244951] text-[#F2F4F5] border border-[#345E67] atelier-btn-highlight atelier-primary-interactive dark:from-[#264B53] dark:to-[#1E2B33] dark:hover:from-[#345E67] dark:hover:to-[#244951]',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 py-2 text-xs',
  md: 'min-h-[44px] px-4 py-2 text-xs sm:text-sm',
  lg: 'min-h-[46px] sm:min-h-[48px] px-5 py-2.5 text-sm',
  icon: 'min-h-[44px] min-w-[44px] p-2 text-xs',
};

export const buttonVariantClasses = (
  variant: ButtonVariant = 'secondary',
  size: ButtonSize = 'md',
  extra = ''
) => {
  const hasBaseHidden = /(?:^|\s)hidden(?:\s|$)/.test(extra);
  const base = hasBaseHidden ? BUTTON_BASE_CORE : BUTTON_BASE;
  const hasCustomBg = /(?:^|\s)(?:[a-z0-9-]+:)*!?bg-(?!none\b|clip-|origin-|size-|position-|repeat-)/.test(extra);
  let variantCls = BUTTON_VARIANTS[variant];
  if (hasCustomBg && (variant === 'secondary' || variant === 'outline')) {
    variantCls = 'border transition-colors bg-none';
  }
  return `${base} ${variantCls} ${BUTTON_SIZES[size]} ${extra}`.trim();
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
      className={`kh-surface atelier-luxe-frame atelier-copper-edge-highlight rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] ${padCls} ${
        interactive
          ? 'atelier-card-interactive atelier-hover-sheen hover:border-[#E08A3C]/75 dark:hover:border-[#F0A85E]/60 cursor-pointer'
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
  navy: 'bg-gradient-to-b from-[#1E2B33] to-[#1E2B33] text-[#F0A85E] border-[#E08A3C]/55 dark:from-[#264B53] dark:to-[#1E2B33] dark:text-[#F0A85E] dark:border-[#F0A85E]/48',
  amber: 'bg-gradient-to-b from-[#E08A3C] to-[#A65C1B] text-[#FFFDF8] border-[#F0A85E]/60 dark:from-[#E08A3C]/45 dark:to-[#A65C1B]/45 dark:text-[#F0A85E] dark:border-[#F0A85E]/48',
  sky: 'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-white border-[#E6ECEF]/45 dark:from-[#264B53]/75 dark:to-[#1E2B33]/75 dark:text-[#E6ECEF] dark:border-[#345E67]/40',
  emerald: 'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-white border-[#E6ECEF]/45 dark:from-[#264B53]/75 dark:to-[#1E2B33]/75 dark:text-[#E6ECEF] dark:border-[#345E67]/40',
  rose: 'bg-gradient-to-b from-[#B94A58] to-[#9E4136] text-white border-[#F7E7E1]/50 dark:from-[#B94A58]/48 dark:to-[#8E352B]/48 dark:text-[#F7E7E1] dark:border-[#E87E8B]/45',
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
    // Normalize legacy full-bleed left-anchored positions into balanced centered framing inside the dedicated 4K gallery stage
    const normalizedGalleryPosition =
      !backdropPositionClass ||
      backdropPositionClass === 'object-left' ||
      backdropPositionClass.startsWith('object-[18%') ||
      backdropPositionClass.startsWith('object-[0%') ||
      backdropPositionClass.startsWith('object-[22%')
        ? 'object-center'
        : backdropPositionClass;

    return (
      <section
        className={`atelier-royal-stage group relative overflow-hidden rounded-[22px] sm:rounded-[26px] border border-[#E08A3C]/48 ring-1 ring-inset ring-[#F0A85E]/20 text-white ${className}`}
      >
        {/* Top champagne-gold filigree crown line */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-30 atelier-gold-hairline opacity-95"
        />

        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Editorial Content Column (RTL Right on iPad & Laptop) */}
          <div className="order-2 md:order-1 md:col-span-7 lg:col-span-7 xl:col-span-8 relative px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6 flex flex-col justify-center gap-3.5 sm:gap-4 min-w-0">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-[0.08]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-12 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(240,168,94,0.16)_0%,rgba(224,138,60,0.04)_48%,transparent_72%)]"
            />
            <AtelierSilkThreadArc className="pointer-events-none absolute inset-x-0 bottom-0 h-16 opacity-35" />

            <div className="relative z-10 flex items-start gap-3 sm:gap-4 min-w-0">
              <div className="atelier-medallion w-11 h-11 sm:w-[52px] sm:h-[52px] rounded-2xl bg-gradient-to-b from-[#264B53] to-[#112028] border border-[#F0A85E]/55 shadow-[inset_0_1px_0_rgba(255,244,220,0.28),0_10px_22px_-10px_rgba(0,0,0,0.6)] flex items-center justify-center shrink-0 text-[#F0A85E]">
                {icon}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <h1 className="text-lg sm:text-2xl lg:text-[26px] font-black text-[#FFFDF8] tracking-tight leading-snug break-words min-w-0 drop-shadow-[0_2px_8px_rgba(7,17,22,0.55)]">
                    {title}
                  </h1>
                  {badge}
                </div>
                {subtitle && (
                  <div className="text-xs sm:text-[13.5px] text-[#D7E3E8] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 leading-relaxed break-words">
                    {subtitle}
                  </div>
                )}
              </div>
            </div>

            {actions && (
              <div className="relative z-10 flex flex-wrap items-center gap-2 pt-0.5 w-full">
                {actions}
              </div>
            )}

            {bottomSlot && (
              <div className="relative z-10 pt-2.5 border-t border-[#F0A85E]/18">
                {bottomSlot}
              </div>
            )}
          </div>

          {/* Dedicated Crystal-Clear 4K Gallery Showcase (RTL Left on iPad & Laptop, Full-Width Top on Mobile) */}
          <div className="order-1 md:order-2 md:col-span-5 lg:col-span-5 xl:col-span-4 atelier-gallery-stage relative aspect-[16/9] md:aspect-auto md:min-h-[208px] lg:min-h-[228px] xl:min-h-[238px] overflow-hidden shrink-0">
            <img
              src={backdropImage}
              alt={backdropAlt || title}
              loading="eager"
              decoding={isPreloaded ? 'sync' : 'async'}
              referrerPolicy="no-referrer"
              className={`${isPreloaded ? '' : 'atelier-hero-backdrop-settle '}atelier-photo-crisp w-full h-full object-cover ${normalizedGalleryPosition} group-hover:scale-[1.03]`}
            />
            {/* Seamless editorial edge feathering — leaves 90% of the 4K image completely clear and luminous */}
            <div
              aria-hidden="true"
              className="pointer-events-none hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#18323B] via-[#18323B]/48 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none md:hidden absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#11232B] via-[#11232B]/45 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1E25]/24 via-transparent to-[#0D1E25]/10"
            />
            {/* Champagne-gold museum interior mat & corner crests */}
            <span aria-hidden="true" className="atelier-gallery-mat z-10" />
            <AtelierCornerCrests tone="gold" className="inset-2.5 opacity-85 z-20" />
          </div>
        </div>

        <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-8 opacity-30 z-20" />
      </section>
    );
  }

  return (
    <section
      className={`relative overflow-hidden bg-gradient-to-b from-[#FFFCF5] to-[#F5E9D0] dark:from-[#244951] dark:to-[#141E26] rounded-[20px] border border-[#DECDA6] dark:border-[#345E67] atelier-luxe-frame px-4 py-3.5 sm:px-6 sm:py-5 flex flex-col gap-2.5 sm:gap-3.5 ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full atelier-twill-weave opacity-30 dark:opacity-35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/75 to-transparent"
      />
      <AtelierCornerCrests tone="subtle" className="inset-2 opacity-65" />
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div
            className={`atelier-medallion w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl border flex items-center justify-center shrink-0 ${HEADER_ICON_TONES[tone]}`}
          >
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <h1 className="text-base sm:text-xl font-black text-[#1E2B33] dark:text-[#F2F4F5] tracking-tight leading-snug break-words min-w-0">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <div className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#6F6046] dark:text-[#A9B7C0] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 line-clamp-2 sm:line-clamp-none break-words">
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
    'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#F2F4F5] border border-[#345E67] shadow-[inset_0_1px_0_rgba(242,244,245,0.2),inset_0_-1.5px_0_rgba(20,30,38,0.42),0_5px_12px_-3px_rgba(20,30,38,0.36)] dark:from-[#264B53] dark:to-[#1E2B33] dark:text-[#F2F4F5] dark:border-[#345E67]',
  amber:
    'bg-gradient-to-b from-[#E08A3C] to-[#916D22] text-white border border-[#F0A85E]/60 shadow-[inset_0_1px_0_rgba(255,250,224,0.42),inset_0_-1.5px_0_rgba(74,46,6,0.36),0_5px_14px_-3px_rgba(166,92,27,0.38)] dark:from-[#E08A3C]/42 dark:to-[#A65C1B]/46 dark:text-[#F0A85E] dark:border-[#E08A3C]/52',
  emerald:
    'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#F2F4F5] border border-[#345E67] shadow-[inset_0_1px_0_rgba(242,244,245,0.2),inset_0_-1.5px_0_rgba(20,30,38,0.42),0_5px_14px_-3px_rgba(20,30,38,0.38)] dark:from-[#264B53] dark:to-[#1E2B33] dark:text-[#F2F4F5] dark:border-[#345E67]',
  rose:
    'bg-gradient-to-b from-[#B94A58] to-[#9E4136] text-white border border-[#F7E7E1]/50 shadow-[inset_0_1px_0_rgba(255,240,238,0.36),inset_0_-1.5px_0_rgba(68,18,14,0.36),0_5px_14px_-3px_rgba(158,65,54,0.36)] dark:from-[#B94A58]/45 dark:to-[#8C281F]/45 dark:text-[#F7E7E1] dark:border-[#E87E8B]/42',
  sky:
    'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#F2F4F5] border border-[#345E67] shadow-[inset_0_1px_0_rgba(242,244,245,0.2),inset_0_-1.5px_0_rgba(20,30,38,0.42),0_5px_14px_-3px_rgba(20,30,38,0.38)] dark:from-[#264B53] dark:to-[#1E2B33] dark:text-[#F2F4F5] dark:border-[#345E67]',
  burgundy:
    'bg-gradient-to-b from-[#B87355] to-[#8F5338] text-white border border-[#F5DCBB]/45 shadow-[inset_0_1px_0_rgba(255,242,236,0.32),inset_0_-1.5px_0_rgba(52,18,10,0.4),0_5px_14px_-3px_rgba(143,83,56,0.38)] dark:from-[#B87355]/58 dark:to-[#844C33]/68 dark:text-[#F5DCBB] dark:border-[#E09F84]/42',
};

const STAT_ACTIVE_TONES: Record<StatTone, string> = {
  default: 'border-[#1E2B33] dark:border-[#E08A3C] ring-1 ring-[#1E2B33]/22 dark:ring-[#E08A3C]/32',
  amber: 'border-[#E08A3C] dark:border-[#E08A3C] ring-1 ring-[#E08A3C]/28 dark:ring-[#E08A3C]/32',
  emerald: 'border-[#1E2B33] dark:border-[#E08A3C] ring-1 ring-[#1E2B33]/22 dark:ring-[#E08A3C]/30',
  rose: 'border-[#B94A58] dark:border-[#E87E8B] ring-1 ring-[#B94A58]/24 dark:ring-[#E87E8B]/30',
  sky: 'border-[#1E2B33] dark:border-[#E08A3C] ring-1 ring-[#1E2B33]/22 dark:ring-[#E08A3C]/30',
  burgundy: 'border-[#B87355] dark:border-[#E09F84] ring-1 ring-[#B87355]/24 dark:ring-[#E09F84]/30',
};

const STAT_STITCH_TONES: Record<StatTone, string> = {
  default: 'border-[#D1BC8E]/70 dark:border-[#345E67]/85 group-hover:border-[#1E2B33]/40 dark:group-hover:border-[#E08A3C]/45',
  amber: 'border-[#E08A3C]/42 dark:border-[#E08A3C]/32 group-hover:border-[#E08A3C]/72',
  emerald: 'border-[#CFD6DA]/90 dark:border-[#345E67]/85 group-hover:border-[#1E2B33]/42 dark:group-hover:border-[#E08A3C]/45',
  rose: 'border-[#EBD6D1]/90 dark:border-[#E87E8B]/25 group-hover:border-[#B94A58]/52',
  sky: 'border-[#CFD6DA]/90 dark:border-[#345E67]/85 group-hover:border-[#1E2B33]/42 dark:group-hover:border-[#E08A3C]/45',
  burgundy: 'border-[#EBDAC7]/90 dark:border-[#B87355]/28 group-hover:border-[#B87355]/55',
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
    tone === 'emerald' || tone === 'sky'
      ? 'from-[#1E2B33] via-[#345E67] to-[#1E2B33]'
      : tone === 'rose'
      ? 'from-[#B94A58] via-[#E87E8B] to-[#B94A58]'
      : tone === 'burgundy'
      ? 'from-[#B87355] via-[#E08A3C] to-[#B87355]'
      : 'from-[#E08A3C] via-[#F0A85E] to-[#E08A3C]';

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
      className={`ghorzah-stat-card group relative overflow-hidden text-right w-full bg-gradient-to-b from-[#FFFCF5] to-[#F5E9D0] dark:from-[#264B53] dark:to-[#244951] rounded-2xl border p-3.5 sm:p-5 transition-[transform,border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(209,188,142,0.22),0_1px_2px_rgba(30,43,51,0.05),0_8px_20px_-8px_rgba(20,30,38,0.11)] dark:shadow-[inset_0_1px_0_rgba(240,168,94,0.16),inset_0_-1px_0_rgba(0,0,0,0.36),0_2px_4px_rgba(0,0,0,0.3),0_12px_26px_-10px_rgba(0,0,0,0.58)] ${
        active
          ? STAT_ACTIVE_TONES[tone] + ' shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_12px_26px_-8px_rgba(20,30,38,0.16)] atelier-hover-sheen'
          : 'border-[#DECDA6] dark:border-[#345E67] ' +
            (onClick
              ? 'atelier-card-interactive atelier-hover-sheen hover:border-[#E08A3C]/80 dark:hover:border-[#F0A85E]/65 hover:-translate-y-0.5 cursor-pointer active:scale-[0.985]'
              : 'hover:border-[#D1BC8E] dark:hover:border-[#264B53]')
      } ${className}`}
    >
      {/* Silky architectural inner bevel & soft warm corner glow (zero-blur GPU-free) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[5px] rounded-[12px] border transition-colors duration-200 opacity-55 ${STAT_STITCH_TONES[tone]}`}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 -left-8 w-32 h-32 rounded-full bg-[radial-gradient(circle,rgba(224,138,60,0.18)_0%,rgba(224,138,60,0.04)_52%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(240,168,94,0.20)_0%,rgba(240,168,94,0.04)_52%,transparent_72%)] opacity-0 group-hover:opacity-100 transition-opacity duration-250"
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-gradient-to-l ${topAccentColor} transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'opacity-100 scale-x-100' : 'opacity-45 scale-x-75 group-hover:opacity-100 group-hover:scale-x-100'
        }`}
      />
      <div className="relative z-10 flex items-start sm:items-center justify-between gap-2">
        <span className="text-[12.5px] sm:text-[13.5px] font-extrabold text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-1.5 min-w-0 leading-snug">
          <span className="line-clamp-2 sm:line-clamp-none sm:truncate">{label}</span>
          {badge}
        </span>
        {icon && (
          <div
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] group-hover:-translate-y-0.5 ${STAT_ICON_TONES[tone]}`}
          >
            {icon}
          </div>
        )}
      </div>
      <div className="relative z-10 text-[22px] sm:text-[30px] lg:text-[34px] font-black text-[#1E2B33] dark:text-[#F2F4F5] mt-2 sm:mt-3 ghorzah-kpi-num tabular-nums leading-tight tracking-[-0.02em] min-w-0 max-w-full overflow-hidden text-ellipsis transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[-1px]">
        {typeof value === 'number' ? <AnimatedCounter value={value} /> : value}
      </div>
      {hint && (
        <div className="relative z-10 text-xs sm:text-[12.5px] text-[#6F6046] dark:text-[#A9B7C0] mt-2 sm:mt-2 font-semibold leading-snug break-words">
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
      ? 'min-h-[44px] px-3 sm:px-3.5 text-xs'
      : 'min-h-[44px] px-3.5 sm:px-4 text-xs sm:text-sm';
  return (
    <div
      ref={containerRef}
      className={`ghorzah-recessed-track relative flex flex-nowrap items-center gap-1 p-1 rounded-xl bg-[#F0E2C6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] overflow-x-auto no-scrollbar shrink-0 ${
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
          className="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-gradient-to-b from-[#264B53] to-[#1E2B33] dark:from-[#264B53] dark:to-[#1E2B33] border border-[#E08A3C]/65 shadow-[inset_0_1px_0_rgba(255,250,232,0.28),inset_0_-1.5px_0_rgba(20,30,38,0.42),0_4px_12px_-3px_rgba(30,43,51,0.45)] transition-[transform,width,height] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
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
              e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }}
            className={`relative z-[1] ${btnHeight} rounded-lg font-bold transition-[background-color,color,border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
              fullWidth ? 'flex-1' : ''
            } ${
              isActive
                ? indicator.ready
                  ? 'text-[#FFFCF5] border border-transparent'
                  : 'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#FFFCF5] atelier-btn-highlight border border-[#E08A3C]/60'
                : 'text-[#1E2B33] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5] hover:bg-[#FFFCF5]/85 dark:hover:bg-[#264B53]/85 border border-transparent'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`text-xs font-bold tabular-nums ${
                  isActive
                    ? 'text-[#F0A85E]'
                    : 'text-[#6F6046] dark:text-[#A9B7C0]'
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
      className={`bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-3 sm:p-4 atelier-luxe-frame space-y-3 ${className}`}
    >
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        <div className="group relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#7A6B50] dark:text-[#A9B7C0] group-focus-within:text-[#E08A3C] dark:group-focus-within:text-[#F0A85E] transition-colors absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
            className="w-full min-h-[44px] pr-10 pl-10 py-2 bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] rounded-xl text-xs sm:text-sm font-medium text-[#1E2B33] dark:text-[#F2F4F5] placeholder:text-[#7A6B50] dark:text-[#A9B7C0]/75 shadow-[inset_0_1.5px_3px_rgba(30,43,51,0.055),0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.42)] focus:bg-[#FFFFFF] dark:focus:bg-[#244951] focus:outline-none focus:border-[#E08A3C] dark:focus:border-[#E08A3C] focus:ring-2 focus:ring-[#E08A3C]/22 transition-[border-color,background-color,box-shadow]"
          />
          {searchValue ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              title="مسح البحث (Esc)"
              className="absolute left-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] p-2 rounded-lg text-[#6F6046] hover:text-[#1E2B33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] transition-colors cursor-pointer flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 rounded-md bg-[#F0E2C6] dark:bg-[#264B53] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-mono font-bold text-[#6F6046] dark:text-[#A9B7C0] group-focus-within:opacity-0 transition-opacity absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
  neutral: 'bg-[#F0E2C6] text-[#1E2B33] border-[#D1BC8E] dark:bg-[#264B53] dark:text-[#F2F4F5] dark:border-[#345E67]',
  amber: 'bg-[#F5DCBB] text-[#6B4A12] border-[#DFBE91] dark:bg-[#E08A3C]/20 dark:text-[#F0A85E] dark:border-[#E08A3C]/42',
  emerald: 'bg-[#E7F6F1] text-[#217860] border-[#B2DEC9] dark:bg-[#217860]/28 dark:text-[#5CD1B0] dark:border-[#5CD1B0]/38',
  rose: 'bg-[#FAECEF] text-[#B94A58] border-[#E7B6BE] dark:bg-[#B94A58]/22 dark:text-[#E87E8B] dark:border-[#E87E8B]/40',
  sky: 'bg-[#ECEFF1] text-[#1E2B33] border-[#C6D0D6] dark:bg-[#244951] dark:text-[#D4DEE4] dark:border-[#345E67]',
  indigo: 'bg-[#ECEFF1] text-[#1E2B33] border-[#C6D0D6] dark:bg-[#244951] dark:text-[#D4DEE4] dark:border-[#345E67]',
  blue: 'bg-[#ECEFF1] text-[#1E2B33] border-[#C6D0D6] dark:bg-[#244951] dark:text-[#D4DEE4] dark:border-[#345E67]',
  purple: 'bg-[#F3EAE0] text-[#7D5033] border-[#DEC9B3] dark:bg-[#B87355]/20 dark:text-[#E0B89E] dark:border-[#B87355]/38',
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
  const sizeCls = size === 'xs' ? 'px-2.5 py-0.5 text-xs leading-tight' : 'px-2.5 py-1 text-xs';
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
  icon?: React.ReactNode;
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
  const resolvedIcon = icon ?? <AtelierBrandLoaderSVG variant="shears" className="w-14 h-14" />;
  if (backdropImage) {
    return (
      <section
        role="status"
        aria-live="polite"
        className={`empty-state-root group relative rounded-[26px] overflow-hidden border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFDFA] to-[#F7ECDA] dark:from-[#1F3A42] dark:to-[#13232A] shadow-[0_16px_38px_-18px_rgba(14,28,34,0.28)] ${className}`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-20 atelier-gold-hairline opacity-85"
        />
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 lg:col-span-5 atelier-gallery-stage relative aspect-[4/3] sm:aspect-[16/10] md:aspect-auto md:min-h-[296px] bg-gradient-to-br from-[#F0E2C6] to-[#DECDA6] dark:from-[#112027] dark:to-[#182E36] overflow-hidden">
            <img
              src={backdropImage}
              alt={backdropAlt || title}
              loading="eager"
              decoding={isImagePreloaded(backdropImage) ? 'sync' : 'async'}
              referrerPolicy="no-referrer"
              className="atelier-photo-crisp w-full h-full object-cover object-center group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E1E25]/22 via-transparent to-transparent"
            />
            <span aria-hidden="true" className="atelier-gallery-mat z-10" />
            <AtelierCornerCrests tone="gold" className="inset-2.5 opacity-80 z-20" />
          </div>
          <div className="md:col-span-7 lg:col-span-7 p-6 sm:p-10 text-center md:text-right flex flex-col justify-center space-y-4">
            <div className="empty-state-medallion inline-flex items-center justify-center w-12 h-12 p-2.5 rounded-2xl bg-gradient-to-b from-[#FFFDF8] to-[#F2E3C6] dark:from-[#264B53] dark:to-[#162B32] border border-[#E08A3C]/40 dark:border-[#F0A85E]/38 text-[#8A523B] dark:text-[#F0A85E] mx-auto md:mx-0 shadow-xs">
              {resolvedIcon}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg sm:text-xl font-black text-[#1E2B33] dark:text-[#F5F2EB] tracking-tight">
                {title}
              </h3>
              {description && (
                <p className="text-xs sm:text-sm text-[#6E5F47] dark:text-[#B5C6CE] leading-relaxed max-w-md mx-auto md:mx-0 font-medium">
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
      className={`empty-state-root group relative overflow-hidden bg-gradient-to-b from-[#FFFCF5] via-[#FBF3E2] to-[#F0E2C6] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26] rounded-3xl border border-[#DECDA6] dark:border-[#345E67] py-10 sm:py-14 px-4 sm:px-6 text-center atelier-luxe-frame transition-colors motion-reduce:transition-none ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-15 dark:opacity-15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-[radial-gradient(circle,rgba(224,138,60,0.16)_0%,rgba(224,138,60,0.04)_50%,transparent_72%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/70 to-transparent"
      />
      <AtelierCornerCrests tone="subtle" className="inset-3 sm:inset-4 opacity-50 dark:opacity-40" />

      <div className="relative z-10 max-w-lg mx-auto">
        <div className="empty-state-medallion atelier-medallion relative inline-flex min-w-14 min-h-14 sm:min-w-16 sm:min-h-16 p-3 mx-auto rounded-2xl bg-gradient-to-br from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#141E26] border border-[#E08A3C]/45 dark:border-[#E08A3C]/40 items-center justify-center text-[#1E2B33] dark:text-[#F0A85E] mb-3.5 group-hover:scale-[1.04] transition-transform duration-200 ease-out motion-reduce:transition-none motion-reduce:transform-none">
          <div className="relative z-10 flex items-center justify-center">
            {resolvedIcon}
          </div>
        </div>

        <div className="max-w-[120px] mx-auto mb-3 opacity-80">
          <AtelierOrnamentalDivider />
        </div>

        <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] tracking-tight">
          {title}
        </h3>
        {description && (
          <p className="text-xs sm:text-sm text-[#7A6B50] dark:text-[#A9B7C0] mt-1.5 max-w-md mx-auto leading-relaxed font-medium">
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
    className={`bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] atelier-luxe-frame atelier-copper-edge-highlight overflow-hidden ${className}`}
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
  navy: 'bg-gradient-to-l from-[#1E2B33] via-[#1E2B33] to-[#264B53] text-[#FFFCF5] border-b border-[#E08A3C]/42',
  amber: 'bg-gradient-to-l from-[#1E2B33] via-[#1E2B33] to-[#264B53] text-[#FFFCF5] border-b border-[#F0A85E]/50',
  sky: 'bg-gradient-to-l from-[#1E2B33] via-[#264B53] to-[#264B53] text-[#FFFCF5] border-b border-[#E6ECEF]/35',
  emerald: 'bg-gradient-to-l from-[#1E2B33] via-[#1E2B33] to-[#264B53] text-[#FFFCF5] border-b border-[#E6ECEF]/35',
  rose: 'bg-gradient-to-l from-[#6A2B24] via-[#8F3B32] to-[#A8483E] text-[#FFFCF5] border-b border-[#F3D2CA]/45',
  light: 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-b border-[#DECDA6] dark:border-[#345E67]',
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
      setIsVisible(true);
      return;
    }

    setIsVisible(false);
    if (reduced) {
      setShouldRender(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 145);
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
      className={`fixed inset-0 ${zIndexClass} overflow-y-auto overflow-x-hidden overscroll-contain bg-[#141E26]/78 md:bg-[#141E26]/74 md:backdrop-blur-[2px] flex items-center justify-center ${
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
        className={`relative w-full ${MODAL_SIZES[size]} bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#F2F4F5] atelier-modal-elevation border border-[#DECDA6] dark:border-[#345E67] overflow-clip flex flex-col ${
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
          className={`relative overflow-hidden shrink-0 px-3 py-2 sm:px-5 sm:py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 ${MODAL_HEADERS[headerTone]} ${
            printable ? 'no-print' : ''
          }`}
        >
          {!isLightHeader && (
            <>
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-45" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#F0A85E]/75 to-transparent"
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
                      ? 'bg-[#1E2B33] text-[#F0A85E] border border-[#E08A3C]/45'
                      : headerTone === 'sky'
                      ? 'bg-[#1E2B33]/75 text-[#F0A85E] border border-[#E08A3C]/38'
                      : headerTone === 'emerald'
                      ? 'bg-[#1E2B33]/75 text-[#A9B7C0] border border-[#A9B7C0]/35'
                      : headerTone === 'rose'
                      ? 'bg-[#B94A58]/28 text-[#F7E7E1] border border-[#F3D2CA]/40'
                      : 'bg-[#1E2B33] text-[#F0A85E] border border-[#E08A3C]/42'
                  }`}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    id={ariaLabelledBy}
                    className={`text-sm sm:text-[17px] font-black tracking-tight leading-snug break-words ${
                      isLightHeader ? 'text-[#1E2B33] dark:text-[#F2F4F5]' : 'text-[#FFFCF5]'
                    }`}
                  >
                    {title}
                  </h2>
                  {badge}
                </div>
                {subtitle && (
                  <p
                    className={`text-xs mt-0.5 leading-snug line-clamp-2 sm:line-clamp-none break-words ${
                      isLightHeader ? 'text-[#6F6046] dark:text-[#A9B7C0]' : 'text-[#A9B7C0]'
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
              className={`group/close ${headerActions ? 'sm:hidden ' : ''}shrink-0 min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                isLightHeader
                  ? 'text-[#6F6046] hover:text-[#1E2B33] hover:bg-[#F0E2C6] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] dark:hover:bg-[#264B53]'
                  : 'text-[#A9B7C0] hover:text-white hover:bg-white/10'
              }`}
            >
              <X className="w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/close:rotate-90" />
            </button>
          </div>

          {headerActions && (
            <div
              className={`relative z-10 flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 ${
                isLightHeader
                  ? 'border-[#DECDA6] dark:border-[#345E67]'
                  : 'border-white/10'
              }`}
            >
              <div className="flex items-center gap-1.5 flex-1 sm:flex-initial overflow-x-auto no-scrollbar sm:flex-nowrap min-w-0">
                {headerActions}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                title="إغلاق"
                className={`group/close hidden sm:flex shrink-0 min-h-[44px] min-w-[44px] rounded-xl items-center justify-center transition-colors cursor-pointer ${
                  isLightHeader
                    ? 'text-[#6F6046] hover:text-[#1E2B33] hover:bg-[#F0E2C6] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] dark:hover:bg-[#264B53]'
                    : 'text-[#A9B7C0] hover:text-white hover:bg-white/10'
                }`}
              >
                <X className="w-5 h-5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/close:rotate-90" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y ${
            printable ? 'print:overflow-visible print:max-h-none' : ''
          } ${bodyClassName}`}
        >
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div
            className={`shrink-0 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3 bg-[#FBF3E2] dark:bg-[#1E2B33] border-t border-[#DECDA6] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-2 ${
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
        className={`fixed inset-0 bg-[#141E26]/75 dark:bg-[#141E26]/85 md:bg-[#141E26]/70 md:dark:bg-[#141E26]/80 md:backdrop-blur-[3px] transition-opacity duration-[230ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none cursor-pointer ${
          isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel with smooth sliding motion */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 w-full ${sizeClass} bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#F2F4F5] h-[100dvh] atelier-modal-elevation border-r border-[#DECDA6] dark:border-[#345E67] flex flex-col will-change-transform transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isVisible ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="relative overflow-hidden shrink-0 bg-gradient-to-l from-[#1E2B33] via-[#1E2B33] to-[#264B53] text-[#FFFCF5] px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-b border-[#E08A3C]/38">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-40" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-l from-transparent via-[#F0A85E]/75 to-transparent"
          />
          <div className="relative z-10 flex items-center justify-between gap-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {icon && (
                <div className="atelier-medallion w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-[#264B53] to-[#1E2B33] border border-[#F0A85E]/42 flex items-center justify-center shrink-0">
                  {icon}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-black text-[#FFFCF5] break-words">{title}</h3>
                {subtitle && (
                  <p className="text-xs text-[#DFD4BA] mt-0.5 break-words">{subtitle}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className={`${headerActions ? 'sm:hidden ' : ''}shrink-0 min-h-[44px] min-w-[44px] rounded-xl text-[#DFD4BA] hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer`}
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
                className="hidden sm:flex shrink-0 min-h-[44px] min-w-[44px] rounded-xl text-[#DFD4BA] hover:text-white hover:bg-white/10 items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {subHeader}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y">{children}</div>

        {footer && (
          <div className="shrink-0 px-4 py-3 bg-[#FBF3E2] dark:bg-[#141E26] border-t border-[#DECDA6] dark:border-[#345E67]">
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
  className?: string;
}

const STAT_STRIP_TONES: Record<NonNullable<StatStripItem['tone']>, string> = {
  default: 'text-[#1E2B33] dark:text-[#F2F4F5]',
  amber: 'text-[#A65C1B] dark:text-[#F0A85E]',
  emerald: 'text-[#264B53] dark:text-[#A9B7C0]',
  rose: 'text-[#B94A58] dark:text-[#E87E8B]',
  sky: 'text-[#1E2B33] dark:text-[#A9B7C0]',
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
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-4');

  return (
    <div className={`grid ${gridCols} gap-3 ${className}`}>
      {items.map((item, idx) => {
        const autoThirdSpan =
          !columnsClassName && items.length === 3 && idx === 2 ? 'col-span-2 sm:col-span-1' : '';
        return (
          <div
            key={idx}
            className={`group relative overflow-hidden rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] atelier-luxe-frame p-3.5 sm:p-4 text-right min-w-0 transition-colors hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] ${autoThirdSpan} ${item.className || ''}`}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-4 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/50 to-transparent opacity-45 group-hover:opacity-100 transition-opacity"
            />
            <div className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] leading-snug line-clamp-2 sm:line-clamp-none">
              {item.label}
            </div>
            <div
              className={`ghorzah-kpi-num text-[15px] sm:text-lg font-extrabold tabular-nums leading-[1.25] py-0.5 mt-1 max-w-full overflow-hidden text-ellipsis ${
                STAT_STRIP_TONES[item.tone || 'default']
              }`}
            >
              {item.value}
            </div>
            {item.hint && (
              <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]/90 mt-0.5 leading-snug line-clamp-2 sm:line-clamp-none break-words">
                {item.hint}
              </div>
            )}
          </div>
        );
      })}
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
  <div className={`relative flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#DECDA6] dark:border-[#345E67] ${className}`}>
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[-1px] right-0 w-16 h-[2px] rounded-full bg-gradient-to-l from-[#E08A3C] to-transparent dark:from-[#F0A85E]"
    />
    <div className="flex items-center gap-2 min-w-0">
      {icon ? (
        <span className="text-[#A65C1B] dark:text-[#F0A85E] shrink-0 flex items-center justify-center">
          {icon}
        </span>
      ) : (
        <span className="w-1.5 h-1.5 rotate-45 bg-[#E08A3C] dark:bg-[#F0A85E] shrink-0" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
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
      ? 'border-[#1E2B33] bg-[#E6ECEF]/45 dark:bg-[#264B53]/45 dark:border-[#345E67]/80 text-[#1E2B33] dark:text-[#F2F4F5] ring-1 ring-[#1E2B33]/22'
      : tone === 'navy'
      ? 'border-[#1E2B33] bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-[#FFFCF5] dark:border-[#F0A85E]'
      : 'border-[#E08A3C] bg-[#E08A3C]/12 dark:bg-[#E08A3C]/18 dark:border-[#F0A85E] text-[#1E2B33] dark:text-[#F2F4F5] ring-1 ring-[#E08A3C]/28';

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
          : 'border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#A9B7C0] hover:border-[#E08A3C]/70 dark:hover:border-[#F0A85E]/65 hover:bg-[#F5E9D0] dark:hover:bg-[#264B53] hover:-translate-y-0.5'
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
  'p-0 flex flex-col !overflow-hidden bg-[#FBF3E2] dark:bg-[#141E26]';
export const ORDER_MODAL_VIEWPORT_CLASS =
  'flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 sm:px-5 lg:px-6 py-3 sm:py-4 pb-6 space-y-3 sm:space-y-4 focus:outline-none';
export const ORDER_MODAL_CARD_CLASS =
  'bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-3.5 sm:p-5 atelier-luxe-frame';
export const ORDER_MODAL_INSET_CLASS =
  'bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67]';

/**
 * Compact VIP Urgent toggle placed cleanly inside ModalShell headerActions across all tailoring modals.
 */
export const OrderUrgentHeaderToggle: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}> = ({ checked, onChange, className = '' }) => (
  <label
    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-xl border text-xs font-black cursor-pointer transition-colors shrink-0 whitespace-nowrap select-none ${
      checked
        ? 'bg-[#B94A58] border-[#F7E7E1]/60 text-white shadow-xs'
        : 'bg-white/10 hover:bg-white/15 border-white/20 text-[#F7E7E1]'
    } ${className}`}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-4 h-4 accent-[#B94A58] rounded cursor-pointer shrink-0"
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
      ? 'bg-[#1E2B33] text-white border border-[#A9B7C0]/50 shadow-xs'
      : tone === 'emerald'
      ? 'bg-[#1E2B33] text-white border border-[#A9B7C0]/50 shadow-xs'
      : 'bg-[#1E2B33] dark:bg-[#E08A3C] text-[#FFFCF5] dark:text-[#1E2B33] border border-[#E08A3C]/55 shadow-xs';

  const activeBadgeCls =
    tone === 'sky'
      ? 'bg-[#264B53] text-white dark:bg-white dark:text-[#1E2B33]'
      : tone === 'emerald'
      ? 'bg-[#264B53] text-white dark:bg-white dark:text-[#1E2B33]'
      : 'bg-[#E08A3C] text-[#1E2B33] dark:bg-[#1E2B33] dark:text-[#F0A85E]';

  const passedBtnCls =
    tone === 'sky'
      ? 'bg-[#E6ECEF]/65 dark:bg-[#264B53]/40 text-[#1E2B33] dark:text-[#A9B7C0] border border-[#264B53]/30 dark:border-[#345E67]/35 hover:bg-[#E6ECEF]'
      : tone === 'emerald'
      ? 'bg-[#E6ECEF]/65 dark:bg-[#264B53]/40 text-[#1E2B33] dark:text-[#A9B7C0] border border-[#264B53]/30 dark:border-[#345E67]/35 hover:bg-[#E6ECEF]'
      : 'bg-[#F5DCBB]/55 dark:bg-[#E08A3C]/15 text-[#A65C1B] dark:text-[#F0A85E] border border-[#E08A3C]/38 dark:border-[#E08A3C]/35 hover:bg-[#F5DCBB]/80';

  const passedBadgeCls =
    tone === 'sky'
      ? 'bg-[#264B53] text-white'
      : tone === 'emerald'
      ? 'bg-[#264B53] text-white'
      : 'bg-[#A65C1B] text-white';

  const progressPct = steps.length > 0 ? Math.min(100, Math.max(0, (currentStep / steps.length) * 100)) : 0;

  return (
    <div
      className={`relative bg-[#FBF3E2] dark:bg-[#141E26] border-b border-[#DECDA6] dark:border-[#345E67] shrink-0 ${className}`}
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
                className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-[0.98] whitespace-nowrap min-h-[44px] ${
                  isActive
                    ? activeBtnCls
                    : isPassed
                    ? passedBtnCls
                    : 'bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#A9B7C0] border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/60 hover:bg-[#F5E9D0] dark:hover:bg-[#264B53]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-black shrink-0 tabular-nums ${
                    isActive
                      ? activeBadgeCls
                      : isPassed
                      ? passedBadgeCls
                      : 'bg-[#F0E2C6] dark:bg-[#264B53] text-[#6F6046] dark:text-[#A9B7C0]'
                  }`}
                >
                  {isPassed ? <Check className="w-3 h-3 stroke-[3]" /> : s.step}
                </span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {/* Sleek Step Progress Track */}
      <div className="h-[2.5px] w-full bg-[#DECDA6]/65 dark:bg-[#345E67] overflow-hidden">
        <div
          className="h-full bg-gradient-to-l from-[#E08A3C] to-[#1E2B33] dark:from-[#F0A85E] dark:to-[#E08A3C] transition-[width] duration-200"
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

      <div className="min-w-0 text-xs text-[#6F6046] dark:text-[#A9B7C0] font-bold tabular-nums text-center px-1">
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


