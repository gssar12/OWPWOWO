import { useCallback, useEffect, useRef, useState, useTransition } from 'react';

export interface UseProgressiveListOptions {
  totalCount: number;
  initialLimit?: number;
  step?: number;
  rootMargin?: string;
  enabled?: boolean;
  resetDeps?: readonly unknown[];
}

export interface UseProgressiveListResult {
  visibleLimit: number;
  hasMore: boolean;
  isExpanding: boolean;
  sentinelRef: (node: HTMLDivElement | null) => void;
  loadMore: () => void;
  resetLimit: () => void;
}

/**
 * Progressive list rendering hook with smooth IntersectionObserver auto-loading
 * and React startTransition scheduling to keep scrolling silky at 60/120fps.
 */
export function useProgressiveList({
  totalCount,
  initialLimit = 40,
  step = 40,
  rootMargin = '480px 0px',
  enabled = true,
  resetDeps = [],
}: UseProgressiveListOptions): UseProgressiveListResult {
  const [visibleLimit, setVisibleLimit] = useState(initialLimit);
  const [isExpanding, startTransition] = useTransition();
  const [sentinelNode, setSentinelNode] = useState<HTMLDivElement | null>(null);
  const isFirstMountRef = useRef(true);

  const sentinelRef = useCallback((node: HTMLDivElement | null) => {
    setSentinelNode(node);
  }, []);

  const resetLimit = useCallback(() => {
    setVisibleLimit(initialLimit);
  }, [initialLimit]);

  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    setVisibleLimit(initialLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLimit, ...resetDeps]);

  const loadMore = useCallback(() => {
    startTransition(() => {
      setVisibleLimit((prev) => (prev >= totalCount ? prev : Math.min(totalCount, prev + step)));
    });
  }, [totalCount, step]);

  const hasMore = enabled && visibleLimit < totalCount;

  useEffect(() => {
    if (!hasMore || !sentinelNode) return;
    if (typeof IntersectionObserver === 'undefined') return;

    let scheduled = false;
    let rafId = 0;

    const triggerExpand = () => {
      if (scheduled) return;
      scheduled = true;
      rafId = window.requestAnimationFrame(() => {
        startTransition(() => {
          setVisibleLimit((prev) =>
            prev >= totalCount ? prev : Math.min(totalCount, prev + step)
          );
        });
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            triggerExpand();
            break;
          }
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(sentinelNode);

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [hasMore, sentinelNode, totalCount, visibleLimit, step, rootMargin]);

  return {
    visibleLimit,
    hasMore,
    isExpanding,
    sentinelRef,
    loadMore,
    resetLimit,
  };
}
