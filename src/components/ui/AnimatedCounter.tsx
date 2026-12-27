import React, { useState, useEffect, useRef } from 'react';

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  animateOnMount?: boolean;
}
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  duration = 400,
  className = '',
  decimals = 0,
  prefix = '',
  suffix = '',
  animateOnMount = true,
}) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  const isFirstMountRef = useRef(true);
  const prevValueRef = useRef<number>(safeValue);

  // Initialize displayValue: starts from 0 on initial mount if animated, or safeValue if reduced motion
  const [displayValue, setDisplayValue] = useState<number>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return safeValue;
    }
    return animateOnMount ? 0 : safeValue;
  });

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplayValue(safeValue);
      prevValueRef.current = safeValue;
      isFirstMountRef.current = false;
      return;
    }

    const isFirstMount = isFirstMountRef.current;
    isFirstMountRef.current = false;

    const startVal = isFirstMount
      ? animateOnMount
        ? 0
        : safeValue
      : prevValueRef.current;

    if (startVal === safeValue) {
      setDisplayValue(safeValue);
      prevValueRef.current = safeValue;
      return;
    }

    const diff = safeValue - startVal;
    const startTime = performance.now();
    let frameId: number;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Gentle ease-out cubic for a calm, artisan count up
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = startVal + diff * ease;

      if (progress < 1) {
        setDisplayValue(current);
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(safeValue);
        prevValueRef.current = safeValue;
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [safeValue, duration, animateOnMount]);

  const formattedNumber =
    decimals > 0
      ? displayValue.toFixed(decimals)
      : Math.round(displayValue).toLocaleString('en-US');

  return (
    <span
      dir="ltr"
      lang="en"
      className={`ghorzah-kpi-num tabular-nums font-semibold inline-block ${className}`}
      style={{
        fontFamily: "'Outfit', 'Cairo', system-ui, -apple-system, sans-serif",
        fontWeight: 600,
        letterSpacing: '-0.015em',
        fontVariantNumeric: 'tabular-nums lining-nums',
        fontFeatureSettings: '"locl" 0, "lnum" 1, "tnum" 1',
      }}
    >
      {prefix}
      {formattedNumber}
      {suffix}
    </span>
  );
};


