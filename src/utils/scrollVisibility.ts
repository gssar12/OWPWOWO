export interface BackToTopVisibilityInput {
  scrollY: number;
  prevScrollY: number;
  viewportWidth: number;
  currentlyVisible: boolean;
}

/**
 * Computes calm directional Back-to-Top button visibility:
 * - Hidden until scroll passes the viewport threshold.
 * - Hides while user is actively scrolling down so lower cards/actions stay unobstructed.
 * - Reveals cleanly when user scrolls upward while still below the fold.
 */
export function resolveBackToTopVisibility({
  scrollY,
  prevScrollY,
  viewportWidth,
  currentlyVisible,
}: BackToTopVisibilityInput): boolean {
  const threshold = viewportWidth < 768 ? 520 : 360;
  if (!Number.isFinite(scrollY) || scrollY <= threshold) {
    return false;
  }
  const delta = scrollY - prevScrollY;
  if (delta > 6) {
    return false;
  }
  if (delta < -4) {
    return true;
  }
  return currentlyVisible;
}
