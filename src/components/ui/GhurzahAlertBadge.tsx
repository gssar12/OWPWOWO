import React, { useState, useEffect, useRef } from 'react';
import { AnimatedCounter } from './AnimatedCounter';

export interface GhurzahAlertBadgeProps {
  count: number;
  className?: string;
  tone?: 'rose' | 'amber' | 'emerald' | 'navy';
  ariaLabel?: string;
  size?: 'sm' | 'md';
}

export const GhurzahAlertBadge: React.FC<GhurzahAlertBadgeProps> = ({
  count,
  className = '',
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

  const toneClasses = {
    rose: 'bg-[#C42D42] text-white border border-white/20 dark:border-black/30 shadow-[0_2px_8px_-2px_rgba(196,45,66,0.5)]',
    amber: 'bg-[#806237] text-white border border-white/20 dark:border-black/30 shadow-[0_2px_8px_-2px_rgba(128,98,55,0.34)]',
    emerald: 'bg-[#177247] text-white border border-white/20 dark:border-black/30 shadow-[0_2px_8px_-2px_rgba(23,114,71,0.5)]',
    navy: 'bg-[#154A52] text-white border border-white/20 dark:border-black/30 shadow-[0_2px_8px_-2px_rgba(21,74,82,0.5)]',
  }[tone];

  const sizeClasses =
    size === 'sm'
      ? 'min-w-[15px] h-[15px] px-0.5 text-[9.5px]'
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
