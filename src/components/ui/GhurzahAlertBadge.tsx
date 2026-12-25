import React, { useState, useEffect, useRef } from 'react';
import { AnimatedCounter } from './AnimatedCounter';

export interface GhurzahAlertBadgeProps {
  count: number;
  className?: string;
  borderClassName?: string;
  tone?: 'rose' | 'amber' | 'emerald' | 'navy';
  ariaLabel?: string;
  size?: 'sm' | 'md';
}

export const GhurzahAlertBadge: React.FC<GhurzahAlertBadgeProps> = ({
  count,
  className = '',
  borderClassName,
  tone = 'rose',
  ariaLabel,
  size = 'md',
}) => {
  const safeCount = Math.max(0, Number(count) || 0);
  const [isPulsing, setIsPulsing] = useState(false);
  const prevCountRef = useRef(safeCount);
  const isFirstMountRef = useRef(true);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      prevCountRef.current = safeCount;
      isFirstMountRef.current = false;
      return;
    }

    // Gentle breath pulse: triggered ONLY when count strictly increases (new alert appears)
    if (!isFirstMountRef.current && safeCount > prevCountRef.current) {
      setIsPulsing(true);
      const timer = window.setTimeout(() => {
        setIsPulsing(false);
      }, 650);
      prevCountRef.current = safeCount;
      return () => window.clearTimeout(timer);
    } else {
      prevCountRef.current = safeCount;
      isFirstMountRef.current = false;
    }
  }, [safeCount]);

  if (safeCount <= 0) return null;

  const defaultBorder = 'border border-white/20 dark:border-black/30';
  const appliedBorder = borderClassName ?? defaultBorder;

  const toneClasses = {
    rose: `bg-[#C42D42] text-white ${appliedBorder} shadow-[0_2px_6px_-2px_rgba(196,45,66,0.48)]`,
    amber: `bg-[#C5963E] text-[#FFFFFF] ${appliedBorder} shadow-[0_2px_6px_-2px_rgba(148,102,32,0.38)]`,
    emerald: `bg-[#123E35] text-[#FFFFFF] ${appliedBorder} shadow-[0_2px_6px_-2px_rgba(12,42,36,0.44)]`,
    navy: `bg-[#1B4252] text-white ${appliedBorder} shadow-[0_2px_6px_-2px_rgba(27,66,82,0.48)]`,
  }[tone];

  const sizeClasses =
    size === 'sm'
      ? 'min-w-[16px] h-[16px] px-0.5 text-[9.5px]'
      : 'min-w-[18px] h-[18px] px-1 text-[10px]';

  return (
    <span
      role="status"
      aria-label={ariaLabel || `${safeCount} تنبيه`}
      className={`rounded-full font-black inline-flex items-center justify-center tabular-nums leading-none select-none transition-transform duration-200 ease-out motion-reduce:transition-none motion-reduce:animate-none ${sizeClasses} ${toneClasses} ${
        isPulsing ? 'animate-ghurzah-badge-pulse-once' : ''
      } ${className}`}
    >
      <AnimatedCounter value={safeCount} />
    </span>
  );
};
