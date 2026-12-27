export interface RectLike {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface ComputeFloatingMenuParams {
  anchorRect: RectLike;
  menuWidth: number;
  menuHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  margin?: number;
  gap?: number;
  align?: 'left' | 'right';
}

export interface FloatingMenuPosition {
  top: number;
  left: number;
  placement: 'bottom' | 'top';
  maxHeight: number;
}

/**
 * Pure viewport-aware fixed positioning calculator for portaled dropdown menus.
 * Automatically flips upward when lower viewport space is constrained and clamps
 * horizontal coordinates so menus are never clipped by container overflow or screen edges.
 */
export function computeFloatingMenuPosition({
  anchorRect,
  menuWidth,
  menuHeight,
  viewportWidth,
  viewportHeight,
  margin = 12,
  gap = 8,
  align = 'left',
}: ComputeFloatingMenuParams): FloatingMenuPosition {
  const safeViewportW = Math.max(240, viewportWidth);
  const safeViewportH = Math.max(240, viewportHeight);
  const clampedWidth = Math.min(menuWidth, safeViewportW - margin * 2);

  const spaceBelow = Math.max(0, safeViewportH - anchorRect.bottom - gap - margin);
  const spaceAbove = Math.max(0, anchorRect.top - gap - margin);

  const shouldFlipUp = spaceBelow < menuHeight && spaceAbove > spaceBelow;
  const placement: 'bottom' | 'top' = shouldFlipUp ? 'top' : 'bottom';
  const availableVertical = placement === 'bottom' ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(160, Math.min(menuHeight, availableVertical));

  const rawTop =
    placement === 'bottom'
      ? anchorRect.bottom + gap
      : anchorRect.top - gap - Math.min(menuHeight, availableVertical);
  const top = Math.max(margin, Math.min(rawTop, safeViewportH - margin - maxHeight));

  const preferredLeft =
    align === 'left' ? anchorRect.left : anchorRect.right - clampedWidth;
  const maxLeft = Math.max(margin, safeViewportW - clampedWidth - margin);
  const left = Math.max(margin, Math.min(preferredLeft, maxLeft));

  return {
    top: Math.round(top),
    left: Math.round(left),
    placement,
    maxHeight: Math.round(maxHeight),
  };
}
