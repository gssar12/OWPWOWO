import type { AppTab } from '../types';

export type SectionTransitionVariant = 'studio_spotlight' | 'silk_sweep' | 'none';

export interface EclipseOrigin {
  x: number;
  y: number;
  maxRadius: number;
  toDark: boolean;
}

/**
 * Resolves which signature transition choreography should play when navigating
 * between two workspace tabs.
 */
export function resolveSectionTransitionVariant(
  fromTab: AppTab | null | undefined,
  toTab: AppTab | null | undefined,
  reducedMotion = false
): SectionTransitionVariant {
  if (reducedMotion || !fromTab || !toTab || fromTab === toTab) {
    return 'none';
  }
  if (toTab === 'customizer') {
    return 'studio_spotlight';
  }
  return 'silk_sweep';
}

/**
 * Computes the exact farthest-corner radius needed so a radial eclipse wave
 * starting at (x, y) completely covers a viewport of (viewportWidth x viewportHeight).
 */
export function computeEclipseMaxRadius(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number
): number {
  const safeW = Math.max(1, Number.isFinite(viewportWidth) ? viewportWidth : 1440);
  const safeH = Math.max(1, Number.isFinite(viewportHeight) ? viewportHeight : 900);
  const clampedX = Math.min(safeW, Math.max(0, Number.isFinite(x) ? x : safeW / 2));
  const clampedY = Math.min(safeH, Math.max(0, Number.isFinite(y) ? y : 0));

  const dx = Math.max(clampedX, safeW - clampedX);
  const dy = Math.max(clampedY, safeH - clampedY);
  return Math.ceil(Math.hypot(dx, dy));
}

export const THEME_ECLIPSE_EVENT = 'ghorzah:theme-eclipse';
export const AI_PORTAL_EVENT = 'ghorzah:ai-portal-launch';
export const ATELIER_BURST_EVENT = 'ghorzah:atelier-burst';
export const ATELIER_CELEBRATE_EVENT = 'ghorzah:atelier-celebrate';

export type AtelierBurstTone = 'gold' | 'emerald' | 'teal';

export interface AtelierBurstDetail {
  x: number;
  y: number;
  tone?: AtelierBurstTone;
  intensity?: 'micro' | 'subtle' | 'vivid';
}

export interface AtelierCelebrationDetail {
  label?: string;
  tone?: AtelierBurstTone;
  x?: number;
  y?: number;
}

export function dispatchThemeEclipseEvent(detail: {
  x: number;
  y: number;
  toDark: boolean;
}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(THEME_ECLIPSE_EVENT, { detail }));
}

export function dispatchAiPortalEvent(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AI_PORTAL_EVENT));
}

let lastBurstDispatchedMs = 0;

export function wasAtelierBurstDispatchedRecently(windowMs = 45): boolean {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return now - lastBurstDispatchedMs < windowMs;
}

export function dispatchAtelierBurst(detail: AtelierBurstDetail): void {
  if (typeof window === 'undefined') return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  // Avoid stacking duplicate bursts when nested handlers fire in the same click tick
  if (detail.intensity !== 'vivid' && now - lastBurstDispatchedMs < 45) return;
  lastBurstDispatchedMs = now;
  window.dispatchEvent(new CustomEvent(ATELIER_BURST_EVENT, { detail }));
}

export function dispatchAtelierCelebration(detail?: AtelierCelebrationDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(ATELIER_CELEBRATE_EVENT, { detail: detail || {} }));
}

