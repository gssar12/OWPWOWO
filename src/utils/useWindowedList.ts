import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

export interface ResponsiveColumnConfig {
  base: number;
  sm?: number;
  md?: number;
  lg?: number;
  xl?: number;
}

export interface UseWindowedListOptions<T> {
  items: readonly T[];
  estimateRowHeight: number;
  columns?: number;
  columnsByBreakpoint?: ResponsiveColumnConfig;
  gapPx?: number;
  overscanRows?: number;
  minItemsToVirtualize?: number;
  enabled?: boolean;
}

export interface UseWindowedListResult<T> {
  containerRef: React.RefObject<HTMLDivElement | null>;
  gridRef: React.RefObject<HTMLDivElement | null>;
  visibleItems: T[];
  startIndex: number;
  topSpacerHeight: number;
  bottomSpacerHeight: number;
  totalRows: number;
  columnCount: number;
  isVirtualized: boolean;
}

export interface ComputeWindowedRangeInput {
  totalRows: number;
  estimateRowHeight: number;
  gapPx: number;
  overscanRows: number;
  viewTopRel: number;
  viewBottomRel: number;
  getRowHeight?: (rowIndex: number) => number | undefined;
}

export interface WindowedRangeResult {
  startRow: number;
  endRow: number;
}

export function computeWindowedListRange({
  totalRows,
  estimateRowHeight,
  gapPx,
  overscanRows,
  viewTopRel,
  viewBottomRel,
  getRowHeight,
}: ComputeWindowedRangeInput): WindowedRangeResult {
  if (totalRows <= 0) {
    return { startRow: 0, endRow: 0 };
  }

  const safeOverscan = Math.max(0, overscanRows);
  const safeGap = Math.max(0, gapPx);
  const safeEstimate = Math.max(1, estimateRowHeight);

  // Container sits completely below the current viewport: pre-warm minimal top row.
  if (viewBottomRel < 0) {
    return {
      startRow: 0,
      endRow: Math.min(totalRows, 1),
    };
  }

  let cursorY = 0;
  let firstVisibleRow = 0;
  let foundStart = false;
  let lastVisibleRow = totalRows - 1;
  let foundEnd = false;

  for (let r = 0; r < totalRows; r++) {
    const rawH = getRowHeight?.(r);
    const rowH = rawH && rawH > 0 ? rawH : safeEstimate;
    const step = rowH + (r < totalRows - 1 ? safeGap : 0);
    const rowBottom = cursorY + rowH;

    if (!foundStart && rowBottom >= viewTopRel) {
      firstVisibleRow = r;
      foundStart = true;
    }

    if (cursorY > viewBottomRel) {
      lastVisibleRow = Math.max(firstVisibleRow, r - 1);
      foundEnd = true;
      break;
    }

    cursorY += step;
  }

  if (!foundStart) {
    firstVisibleRow = Math.max(0, totalRows - 1);
    lastVisibleRow = totalRows - 1;
  } else if (!foundEnd) {
    lastVisibleRow = totalRows - 1;
  }

  return {
    startRow: Math.max(0, firstVisibleRow - safeOverscan),
    endRow: Math.min(totalRows, lastVisibleRow + 1 + safeOverscan),
  };
}

function resolveColumns(
  viewportWidth: number,
  fixedColumns: number,
  config?: ResponsiveColumnConfig
): number {
  if (!config) return Math.max(1, fixedColumns);
  if (viewportWidth >= 1280 && config.xl) return Math.max(1, config.xl);
  if (viewportWidth >= 1024 && config.lg) return Math.max(1, config.lg);
  if (viewportWidth >= 768 && config.md) return Math.max(1, config.md);
  if (viewportWidth >= 640 && config.sm) return Math.max(1, config.sm);
  return Math.max(1, config.base);
}

export function useWindowedList<T>({
  items,
  estimateRowHeight,
  columns = 1,
  columnsByBreakpoint,
  gapPx = 0,
  overscanRows = 3,
  minItemsToVirtualize = 24,
  enabled = true,
}: UseWindowedListOptions<T>): UseWindowedListResult<T> {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const rowHeightsRef = useRef<Map<number, number>>(new Map());
  const rafIdRef = useRef<number | null>(null);
  const measureRafIdRef = useRef<number | null>(null);
  const measureSettleTimerRef = useRef<number | null>(null);
  const lastScrollAtRef = useRef<number>(0);

  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const columnCount = useMemo(
    () => resolveColumns(viewportWidth, columns, columnsByBreakpoint),
    [
      viewportWidth,
      columns,
      columnsByBreakpoint?.base,
      columnsByBreakpoint?.sm,
      columnsByBreakpoint?.md,
      columnsByBreakpoint?.lg,
      columnsByBreakpoint?.xl,
    ]
  );

  const totalRows = Math.ceil(items.length / columnCount);
  const isVirtualized = enabled && items.length > minItemsToVirtualize && totalRows > 0;

  const [measureVersion, setMeasureVersion] = useState(0);
  const [range, setRange] = useState<{ startRow: number; endRow: number }>(() => ({
    startRow: 0,
    endRow: Math.min(Math.max(1, totalRows), 6),
  }));

  useEffect(() => {
    rowHeightsRef.current.clear();
  }, [columnCount, estimateRowHeight, gapPx]);

  useEffect(() => {
    if (rowHeightsRef.current.size === 0) return;
    for (const key of rowHeightsRef.current.keys()) {
      if (key >= totalRows) {
        rowHeightsRef.current.delete(key);
      }
    }
  }, [totalRows]);

  const isContainerHidden = (el: HTMLElement | null): boolean =>
    Boolean(el && el.offsetParent === null && el.getClientRects().length === 0);

  const computeRange = useCallback(() => {
    if (!isVirtualized || typeof window === 'undefined') return;
    const containerEl = containerRef.current;
    if (isContainerHidden(containerEl)) return;
    const viewportHeight = window.innerHeight || 900;
    const scrollY = window.scrollY || window.pageYOffset || 0;

    let containerTopDoc = 0;
    if (containerEl) {
      const rect = containerEl.getBoundingClientRect();
      containerTopDoc = rect.top + scrollY;
    }

    const viewTopRel = scrollY - containerTopDoc;
    const viewBottomRel = viewTopRel + viewportHeight;

    const nextRange = computeWindowedListRange({
      totalRows,
      estimateRowHeight,
      gapPx,
      overscanRows,
      viewTopRel,
      viewBottomRel,
      getRowHeight: (rowIndex) => rowHeightsRef.current.get(rowIndex),
    });

    setRange((prev) =>
      prev.startRow === nextRange.startRow && prev.endRow === nextRange.endRow
        ? prev
        : nextRange
    );
  }, [isVirtualized, totalRows, estimateRowHeight, gapPx, overscanRows]);

  useLayoutEffect(() => {
    if (!isVirtualized) return;
    computeRange();
  }, [isVirtualized, computeRange, items.length, columnCount]);

  useEffect(() => {
    if (!isVirtualized || typeof window === 'undefined') return;

    if (measureRafIdRef.current !== null) {
      window.cancelAnimationFrame(measureRafIdRef.current);
      measureRafIdRef.current = null;
    }

    measureRafIdRef.current = window.requestAnimationFrame(() => {
      measureRafIdRef.current = null;
      const gridEl = gridRef.current;
      if (!gridEl || isContainerHidden(containerRef.current)) return;

      const children = gridEl.children;
      if (!children || children.length === 0) return;

      const startRow = Math.max(0, Math.min(range.startRow, totalRows));
      const endRow = Math.max(startRow, Math.min(range.endRow, totalRows));
      const visibleRowCount = endRow - startRow;
      if (visibleRowCount <= 0) return;

      let changed = false;
      for (let rOffset = 0; rOffset < visibleRowCount; rOffset++) {
        let maxRowH = 0;
        const childStart = rOffset * columnCount;
        const childEnd = Math.min(children.length, childStart + columnCount);
        for (let i = childStart; i < childEnd; i++) {
          const el = children[i] as HTMLElement | undefined;
          if (!el) continue;
          const h = el.offsetHeight || el.getBoundingClientRect().height;
          if (h > maxRowH) maxRowH = h;
        }
        if (maxRowH > 0) {
          const rowIdx = startRow + rOffset;
          const prevH = rowHeightsRef.current.get(rowIdx);
          if (prevH === undefined || Math.abs(prevH - maxRowH) > 2) {
            rowHeightsRef.current.set(rowIdx, maxRowH);
            changed = true;
          }
        }
      }

      if (changed) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const isActivelyScrolling = now - lastScrollAtRef.current < 180;
        if (measureSettleTimerRef.current !== null) {
          window.clearTimeout(measureSettleTimerRef.current);
          measureSettleTimerRef.current = null;
        }
        if (!isActivelyScrolling) {
          setMeasureVersion((v) => v + 1);
        } else {
          measureSettleTimerRef.current = window.setTimeout(() => {
            measureSettleTimerRef.current = null;
            setMeasureVersion((v) => v + 1);
          }, 190);
        }
      }
    });

    return () => {
      if (measureRafIdRef.current !== null) {
        window.cancelAnimationFrame(measureRafIdRef.current);
        measureRafIdRef.current = null;
      }
      if (measureSettleTimerRef.current !== null) {
        window.clearTimeout(measureSettleTimerRef.current);
        measureSettleTimerRef.current = null;
      }
    };
  }, [isVirtualized, range.startRow, range.endRow, columnCount, totalRows, items]);

  useEffect(() => {
    if (!isVirtualized || typeof window === 'undefined') return;

    const scheduleCompute = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        computeRange();
      });
    };

    const handleScroll = () => {
      if (isContainerHidden(containerRef.current)) return;
      lastScrollAtRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      scheduleCompute();
    };

    const handleResize = () => {
      const nextWidth = window.innerWidth;
      setViewportWidth((prevWidth) => {
        const prevCols = resolveColumns(prevWidth, columns, columnsByBreakpoint);
        const nextCols = resolveColumns(nextWidth, columns, columnsByBreakpoint);
        return prevCols === nextCols ? prevWidth : nextWidth;
      });
      scheduleCompute();
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    const containerEl = containerRef.current;
    if (typeof ResizeObserver !== 'undefined' && containerEl) {
      let lastObservedWidth = containerEl.clientWidth;
      resizeObserver = new ResizeObserver(() => {
        const nextW = containerEl.clientWidth;
        if (Math.abs(nextW - lastObservedWidth) >= 2) {
          lastObservedWidth = nextW;
          scheduleCompute();
        }
      });
      resizeObserver.observe(containerEl);
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isVirtualized, computeRange, columns, columnsByBreakpoint]);

  return useMemo(() => {
    if (!isVirtualized) {
      return {
        containerRef,
        gridRef,
        visibleItems: items as T[],
        startIndex: 0,
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
        totalRows,
        columnCount,
        isVirtualized: false,
      };
    }

    const startRow = Math.max(0, Math.min(range.startRow, totalRows));
    const endRow = Math.max(startRow, Math.min(range.endRow, totalRows));

    const startIndex = startRow * columnCount;
    const endIndex = Math.min(items.length, endRow * columnCount);

    let topSpacerHeight = 0;
    for (let r = 0; r < startRow; r++) {
      topSpacerHeight += (rowHeightsRef.current.get(r) ?? estimateRowHeight) + gapPx;
    }

    let bottomSpacerHeight = 0;
    for (let r = endRow; r < totalRows; r++) {
      bottomSpacerHeight += (rowHeightsRef.current.get(r) ?? estimateRowHeight) + gapPx;
    }

    return {
      containerRef,
      gridRef,
      visibleItems: items.slice(startIndex, endIndex),
      startIndex,
      topSpacerHeight: Math.round(topSpacerHeight),
      bottomSpacerHeight: Math.round(bottomSpacerHeight),
      totalRows,
      columnCount,
      isVirtualized: true,
    };
    // measureVersion forces spacer recalculation when row heights refine
  }, [
    isVirtualized,
    items,
    range.startRow,
    range.endRow,
    columnCount,
    totalRows,
    estimateRowHeight,
    gapPx,
    measureVersion,
  ]);
}
