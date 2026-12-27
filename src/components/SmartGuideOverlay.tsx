import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  SkipForward,
  X,
  CheckCircle2,
  Sparkles,
  Lightbulb,
  Compass,
} from 'lucide-react';
import { AppTab } from '../types';
import {
  GuideStepDefinition,
  GuideWorkflowDefinition,
} from '../utils/smartGuideRegistry';
import { AtelierButtonOrnaments } from './ui/AtelierCraftVectors';

interface SmartGuideOverlayProps {
  workflow: GuideWorkflowDefinition | null;
  stepIndex: number;
  isPaused: boolean;
  activeTab: AppTab;
  onNavigateTab: (tab: AppTab, options?: { immediate?: boolean }) => void;
  onStepChange: (nextIndex: number) => void;
  onPause: () => void;
  onClose: () => void;
  onComplete: () => void;
  onAttemptOpenMissingTarget?: (step: GuideStepDefinition) => void;
}

interface TargetBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.getClientRects().length === 0) return false;

  const rect = el.getBoundingClientRect();
  if (rect.width <= 4 || rect.height <= 4) return false;

  if (el.closest('[aria-hidden="true"]')) return false;

  let cur: HTMLElement | null = el;
  while (cur && cur !== document.documentElement) {
    const style = window.getComputedStyle(cur);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
    const opacity = parseFloat(style.opacity || '1');
    if (!Number.isNaN(opacity) && opacity < 0.25) {
      return false;
    }
    cur = cur.parentElement;
  }

  return true;
}

function findFirstVisibleTarget(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    try {
      const nodes = document.querySelectorAll<HTMLElement>(sel);
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (isElementVisible(node)) {
          return node;
        }
      }
    } catch {
      // Ignore malformed selector
    }
  }
  return null;
}

export const SmartGuideOverlay: React.FC<SmartGuideOverlayProps> = ({
  workflow,
  stepIndex,
  isPaused,
  activeTab,
  onNavigateTab,
  onStepChange,
  onPause,
  onClose,
  onComplete,
  onAttemptOpenMissingTarget,
}) => {
  const step = workflow ? workflow.steps[stepIndex] || null : null;
  const totalSteps = workflow?.steps.length || 0;
  const isLastStep = stepIndex >= totalSteps - 1;

  const [targetEl, setTargetEl] = useState<HTMLElement | null>(null);
  const [targetBox, setTargetBox] = useState<TargetBox | null>(null);
  const [isWaitingTransition, setIsWaitingTransition] = useState(true);
  const [hasInteractedWithInput, setHasInteractedWithInput] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    maxWidth: number;
    placement: 'top' | 'bottom' | 'left' | 'right' | 'center' | 'mobile-top' | 'mobile-bottom';
    arrowX?: number;
    arrowY?: number;
  }>({
    bottom: 24,
    left: 24,
    maxWidth: 360,
    placement: 'center',
  });

  const popoverRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledTargetRef = useRef<HTMLElement | null>(null);
  const clickAdvanceTimerRef = useRef<number | null>(null);
  const burstRafUntilRef = useRef<number>(0);

  // Clear per-step state on step change
  useEffect(() => {
    setHasInteractedWithInput(false);
    setTargetEl(null);
    setTargetBox(null);
    setIsWaitingTransition(true);
    lastScrolledTargetRef.current = null;
    burstRafUntilRef.current = performance.now() + 700;
    if (clickAdvanceTimerRef.current) {
      window.clearTimeout(clickAdvanceTimerRef.current);
      clickAdvanceTimerRef.current = null;
    }

    const waitTimer = window.setTimeout(() => {
      setIsWaitingTransition(false);
    }, 650);

    return () => {
      window.clearTimeout(waitTimer);
      if (clickAdvanceTimerRef.current) {
        window.clearTimeout(clickAdvanceTimerRef.current);
        clickAdvanceTimerRef.current = null;
      }
    };
  }, [workflow?.id, stepIndex]);

  // Safely navigate to step.requiredTab when needed
  useEffect(() => {
    if (!workflow || !step || isPaused) return;
    if (step.requiredTab && activeTab !== step.requiredTab) {
      onNavigateTab(step.requiredTab, { immediate: true });
    }
  }, [workflow?.id, step?.id, step?.requiredTab, activeTab, isPaused, onNavigateTab]);

  // Measure target rect & auto-scroll if outside viewport
  const syncTargetPosition = useCallback(() => {
    if (!workflow || !step || isPaused) {
      setTargetEl(null);
      setTargetBox(null);
      return;
    }

    // Do not highlight fallback elements from a previous tab before requiredTab becomes active
    if (step.requiredTab && activeTab !== step.requiredTab) {
      setTargetEl(null);
      setTargetBox(null);
      return;
    }

    const found = findFirstVisibleTarget(step.targetSelectors);
    if (!found) {
      setTargetEl(null);
      setTargetBox(null);
      return;
    }

    setTargetEl(found);
    setIsWaitingTransition(false);

    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;

    if (lastScrolledTargetRef.current !== found) {
      lastScrolledTargetRef.current = found;
      const rectCheck = found.getBoundingClientRect();
      const inView =
        rectCheck.top >= 48 &&
        rectCheck.bottom <= vh - 48 &&
        rectCheck.left >= 8 &&
        rectCheck.right <= vw - 8;

      if (!inView) {
        burstRafUntilRef.current = performance.now() + 750;
        try {
          found.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        } catch {
          found.scrollIntoView();
        }
      }
    }

    const rect = found.getBoundingClientRect();
    if (
      rect.bottom < 0 ||
      rect.top > vh ||
      rect.right < 0 ||
      rect.left > vw
    ) {
      setTargetBox(null);
      return;
    }

    const pad = 6;
    const top = Math.max(4, Math.round(rect.top - pad));
    const left = Math.max(4, Math.round(rect.left - pad));
    const width = Math.max(8, Math.min(vw - left - 4, Math.round(rect.width + pad * 2)));
    const height = Math.max(8, Math.min(vh - top - 4, Math.round(rect.height + pad * 2)));

    setTargetBox((prev) => {
      if (
        prev &&
        Math.abs(prev.top - top) < 1 &&
        Math.abs(prev.left - left) < 1 &&
        Math.abs(prev.width - width) < 1 &&
        Math.abs(prev.height - height) < 1
      ) {
        return prev;
      }
      return { top, left, width, height };
    });
  }, [workflow, step, isPaused, activeTab]);

  // Observers + rAF tracking loop for tab transitions, smooth scrolling, and viewport changes
  useEffect(() => {
    if (!workflow || !step || isPaused) return;

    syncTargetPosition();

    let rafId = 0;
    let burstRafId = 0;
    let mutationTimerId: number | null = null;
    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncTargetPosition();
      });
    };

    const scheduleThrottledMutationSync = () => {
      if (mutationTimerId !== null) return;
      mutationTimerId = window.setTimeout(() => {
        mutationTimerId = null;
        scheduleSync();
      }, 90);
    };

    const runBurstTracking = () => {
      syncTargetPosition();
      if (performance.now() < burstRafUntilRef.current) {
        burstRafId = window.requestAnimationFrame(runBurstTracking);
      }
    };
    if (performance.now() < burstRafUntilRef.current) {
      burstRafId = window.requestAnimationFrame(runBurstTracking);
    }

    const mutationObserver = new MutationObserver(scheduleThrottledMutationSync);
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });

    const resizeObserver = new ResizeObserver(scheduleSync);
    resizeObserver.observe(document.documentElement);
    if (targetEl) {
      try {
        resizeObserver.observe(targetEl);
      } catch {
        // ignore
      }
    }

    window.addEventListener('scroll', scheduleSync, { capture: true, passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    window.visualViewport?.addEventListener('resize', scheduleSync);
    window.visualViewport?.addEventListener('scroll', scheduleSync);

    const intervalId = window.setInterval(scheduleSync, 500);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (burstRafId) window.cancelAnimationFrame(burstRafId);
      if (mutationTimerId !== null) window.clearTimeout(mutationTimerId);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', scheduleSync, { capture: true });
      window.removeEventListener('resize', scheduleSync);
      window.visualViewport?.removeEventListener('resize', scheduleSync);
      window.visualViewport?.removeEventListener('scroll', scheduleSync);
      window.clearInterval(intervalId);
    };
  }, [workflow?.id, step?.id, activeTab, isPaused, syncTargetPosition, targetEl]);

  // Listen to real user interaction on highlighted element
  useEffect(() => {
    if (!workflow || !step || isPaused || !targetEl) return;

    if (step.advanceOn === 'click') {
      const handleTargetClick = () => {
        if (clickAdvanceTimerRef.current) {
          window.clearTimeout(clickAdvanceTimerRef.current);
        }
        clickAdvanceTimerRef.current = window.setTimeout(() => {
          if (isLastStep) {
            onComplete();
          } else {
            onStepChange(stepIndex + 1);
          }
        }, 280);
      };
      targetEl.addEventListener('click', handleTargetClick, { capture: true });
      return () => {
        targetEl.removeEventListener('click', handleTargetClick, { capture: true });
      };
    }

    if (step.advanceOn === 'input') {
      const handleInputActivity = () => {
        setHasInteractedWithInput(true);
      };
      targetEl.addEventListener('input', handleInputActivity, { capture: true });
      targetEl.addEventListener('change', handleInputActivity, { capture: true });
      targetEl.addEventListener('click', handleInputActivity, { capture: true });
      return () => {
        targetEl.removeEventListener('input', handleInputActivity, { capture: true });
        targetEl.removeEventListener('change', handleInputActivity, { capture: true });
        targetEl.removeEventListener('click', handleInputActivity, { capture: true });
      };
    }
  }, [
    workflow?.id,
    step?.id,
    step?.advanceOn,
    isPaused,
    targetEl,
    isLastStep,
    stepIndex,
    onStepChange,
    onComplete,
  ]);

  // Compute responsive, non-clipping popover coordinates
  useLayoutEffect(() => {
    if (!workflow || !step || isPaused) return;
    const vw = window.visualViewport?.width ?? window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const margin = 12;
    const cardW = popoverRef.current?.offsetWidth || Math.min(368, vw - margin * 2);
    const cardH = popoverRef.current?.offsetHeight || 225;

    if (!targetBox) {
      setPopoverStyle({
        bottom: vw < 640 ? 14 : 28,
        left: Math.max(margin, (vw - cardW) / 2),
        maxWidth: Math.min(390, vw - margin * 2),
        placement: 'center',
      });
      return;
    }

    const targetCenterX = targetBox.left + targetBox.width / 2;
    const targetCenterY = targetBox.top + targetBox.height / 2;

    // Mobile layout: dock cleanly on opposite vertical edge so it never covers target or clips
    if (vw < 640) {
      const dockTop = targetCenterY > vh * 0.52;
      setPopoverStyle({
        top: dockTop ? margin : undefined,
        bottom: dockTop ? undefined : margin,
        left: margin,
        right: margin,
        maxWidth: vw - margin * 2,
        placement: dockTop ? 'mobile-top' : 'mobile-bottom',
        arrowX: Math.max(24, Math.min(vw - margin * 2 - 24, targetCenterX - margin)),
      });
      return;
    }

    const gap = 14;
    const spaceBelow = vh - (targetBox.top + targetBox.height);
    const spaceAbove = targetBox.top;
    const spaceLeft = targetBox.left;
    const spaceRight = vw - (targetBox.left + targetBox.width);

    const pref = step.preferredPlacement || 'auto';
    let chosen: 'top' | 'bottom' | 'left' | 'right' = 'bottom';

    if (pref === 'bottom' && spaceBelow >= cardH + gap) chosen = 'bottom';
    else if (pref === 'top' && spaceAbove >= cardH + gap) chosen = 'top';
    else if (pref === 'left' && spaceLeft >= cardW + gap) chosen = 'left';
    else if (pref === 'right' && spaceRight >= cardW + gap) chosen = 'right';
    else if (spaceBelow >= cardH + gap) chosen = 'bottom';
    else if (spaceAbove >= cardH + gap) chosen = 'top';
    else if (spaceLeft >= cardW + gap) chosen = 'left';
    else if (spaceRight >= cardW + gap) chosen = 'right';
    else chosen = spaceBelow >= spaceAbove ? 'bottom' : 'top';

    let left = margin;
    let top = margin;

    if (chosen === 'bottom') {
      top = Math.min(vh - cardH - margin, targetBox.top + targetBox.height + gap);
      left = Math.max(margin, Math.min(vw - cardW - margin, targetCenterX - cardW / 2));
      setPopoverStyle({
        top,
        left,
        maxWidth: 372,
        placement: 'bottom',
        arrowX: Math.max(24, Math.min(cardW - 24, targetCenterX - left)),
      });
      return;
    }

    if (chosen === 'top') {
      top = Math.max(margin, targetBox.top - cardH - gap);
      left = Math.max(margin, Math.min(vw - cardW - margin, targetCenterX - cardW / 2));
      setPopoverStyle({
        top,
        left,
        maxWidth: 372,
        placement: 'top',
        arrowX: Math.max(24, Math.min(cardW - 24, targetCenterX - left)),
      });
      return;
    }

    if (chosen === 'left') {
      left = Math.max(margin, targetBox.left - cardW - gap);
      top = Math.max(margin, Math.min(vh - cardH - margin, targetCenterY - cardH / 2));
      setPopoverStyle({
        top,
        left,
        maxWidth: 360,
        placement: 'left',
        arrowY: Math.max(24, Math.min(cardH - 24, targetCenterY - top)),
      });
      return;
    }

    left = Math.min(vw - cardW - margin, targetBox.left + targetBox.width + gap);
    top = Math.max(margin, Math.min(vh - cardH - margin, targetCenterY - cardH / 2));
    setPopoverStyle({
      top,
      left,
      maxWidth: 360,
      placement: 'right',
      arrowY: Math.max(24, Math.min(cardH - 24, targetCenterY - top)),
    });
  }, [workflow?.id, step?.id, isPaused, targetBox]);

  // Escape key pauses tour gently
  useEffect(() => {
    if (!workflow || isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workflow, isPaused, onPause]);

  if (!workflow || !step || isPaused || typeof document === 'undefined') {
    return null;
  }

  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  return createPortal(
    <div
      dir="rtl"
      className="fixed inset-0 z-[220] bg-transparent dark:bg-transparent pointer-events-none select-none overflow-hidden"
    >
      {/* 1 & 2. Crisp Non-Blocking CSS Spotlight Cutout + Luminous Copper Frame (zero SVG mask bugs) */}
      {targetBox ? (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-[14px] transition-[opacity,box-shadow] duration-150"
          style={{
            top: targetBox.top,
            left: targetBox.left,
            width: targetBox.width,
            height: targetBox.height,
            backgroundColor: 'transparent',
            boxShadow:
              '0 0 0 2px #DC8F4A, 0 0 0 5px rgba(220,143,74,0.2), 0 0 0 9999px rgba(9,19,25,0.54)',
          }}
        >
          {/* Subtle Corner Beacon Pulse */}
          <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E6B882] opacity-50" />
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-[#D98E4C] border border-[#FBF3E2] shadow-sm" />
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[#091319]/56 pointer-events-none transition-opacity duration-200"
        />
      )}

      {/* 3. Interactive RTL Coach Popover Card */}
      <div
        ref={popoverRef}
        className="fixed pointer-events-auto transition-all duration-200 ease-out"
        style={{
          top: popoverStyle.top,
          bottom: popoverStyle.bottom,
          left: popoverStyle.left,
          right: popoverStyle.right,
          maxWidth: popoverStyle.maxWidth,
          width: popoverStyle.right !== undefined ? 'auto' : `min(${popoverStyle.maxWidth}px, calc(100vw - 24px))`,
        }}
      >
        {/* Directional SVG Arrow Pointer */}
        {targetBox && popoverStyle.placement === 'bottom' && popoverStyle.arrowX !== undefined && (
          <svg
            width="22"
            height="12"
            viewBox="0 0 22 12"
            className="absolute -top-[11px] pointer-events-none drop-shadow-sm"
            style={{ left: popoverStyle.arrowX - 11 }}
            aria-hidden="true"
          >
            <path d="M11 0L22 12H0L11 0Z" className="fill-[#1E2B33] dark:fill-[#13232C]" />
            <path d="M11 0L22 12M11 0L0 12" stroke="#E08A3C" strokeWidth="1.4" fill="none" />
          </svg>
        )}
        {targetBox && popoverStyle.placement === 'top' && popoverStyle.arrowX !== undefined && (
          <svg
            width="22"
            height="12"
            viewBox="0 0 22 12"
            className="absolute -bottom-[11px] pointer-events-none drop-shadow-sm"
            style={{ left: popoverStyle.arrowX - 11 }}
            aria-hidden="true"
          >
            <path d="M11 12L22 0H0L11 12Z" className="fill-white dark:fill-[#162730]" />
            <path d="M11 12L22 0M11 12L0 0" stroke="#E08A3C" strokeWidth="1.4" fill="none" />
          </svg>
        )}
        {targetBox && popoverStyle.placement === 'left' && popoverStyle.arrowY !== undefined && (
          <svg
            width="12"
            height="22"
            viewBox="0 0 12 22"
            className="absolute -right-[11px] pointer-events-none"
            style={{ top: popoverStyle.arrowY - 11 }}
            aria-hidden="true"
          >
            <path d="M12 11L0 0V22L12 11Z" className="fill-white dark:fill-[#162730]" />
          </svg>
        )}
        {targetBox && popoverStyle.placement === 'right' && popoverStyle.arrowY !== undefined && (
          <svg
            width="12"
            height="22"
            viewBox="0 0 12 22"
            className="absolute -left-[11px] pointer-events-none"
            style={{ top: popoverStyle.arrowY - 11 }}
            aria-hidden="true"
          >
            <path d="M0 11L12 0V22L0 11Z" className="fill-white dark:fill-[#162730]" />
          </svg>
        )}

        <div
          role="dialog"
          aria-modal="false"
          aria-label={`دليل تفاعلي: ${workflow.title}`}
          className="rounded-2xl overflow-hidden bg-[#FBF7EE] dark:bg-[#14222B] border-2 border-[#D48A49] dark:border-[#C4A265] shadow-[0_20px_50px_rgba(9,19,25,0.45)] text-right flex flex-col max-h-[calc(100dvh-2rem)]"
        >
          {/* Header Bar */}
          <div className="px-3.5 py-2.5 bg-gradient-to-l from-[#1E2B33] via-[#092F26] to-[#141E26] text-white flex items-center justify-between gap-2 border-b border-[#E08A3C]/35 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#E08A3C]/22 border border-[#E08A3C]/55 flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-[#F0A85E]" />
              </span>
              <div className="min-w-0">
                <div className="text-[11.5px] font-black text-[#F0A85E] truncate leading-tight">
                  {workflow.title}
                </div>
                <div className="text-[10.5px] font-bold text-[#DCE5EC] tabular-nums">
                  الخطوة {stepIndex + 1} من {totalSteps}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onPause}
                title="إيقاف الجولة مؤقتاً واستكمالها لاحقاً"
                className="min-h-[38px] sm:min-h-[30px] px-2.5 py-1 rounded-xl sm:rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-[#DCE5EC] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                <span className="hidden xs:inline">إيقاف مؤقت</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                title="إنهاء التوجيه"
                aria-label="إنهاء التوجيه"
                className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg bg-white/10 hover:bg-rose-500/80 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          </div>

          {/* Slim Progress Track */}
          <div className="h-1 w-full bg-[#E8DEC9] dark:bg-[#0D1920] shrink-0">
            <div
              className="h-full bg-gradient-to-l from-[#E08A3C] to-[#F0A85E] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Instruction Body — Scrollable on short mobile screens so footer never clips */}
          <div className="p-4 space-y-2.5 select-text overflow-y-auto overscroll-contain max-h-[42dvh] sm:max-h-[50vh]">
            <h4 className="text-[15px] sm:text-sm font-black text-[#141F26] dark:text-white leading-snug">
              {step.title}
            </h4>

            <p className="text-[13.5px] sm:text-[12.5px] text-[#2F3941] dark:text-[#D5DFE6] leading-[1.8]">
              {step.description}
            </p>

            {/* Context Guidance Tip or Interaction Status */}
            {!targetBox && !isWaitingTransition && (
              <div className="p-3 rounded-xl bg-[#FCF2EA] dark:bg-[#231914] border border-[#DFB59B] dark:border-[#5C3A28] text-xs text-[#6B3111] dark:text-[#F5BA84] space-y-2">
                <div className="flex items-start gap-2 font-bold leading-relaxed">
                  <Compass className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A464] shrink-0 mt-0.5" />
                  <span>
                    {step.missingTargetHint ||
                      'هذا العنصر غير ظاهر في الشاشة الحالية؛ نفّذ الخطوة السابقة أو افتح النافذة المطلوبة.'}
                  </span>
                </div>
                {onAttemptOpenMissingTarget && (
                  <button
                    type="button"
                    onClick={() => onAttemptOpenMissingTarget(step)}
                    className="min-h-[38px] sm:min-h-[32px] px-3 py-1.5 rounded-xl sm:rounded-lg bg-[#806237] hover:bg-[#6D522C] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    الانتقال التلقائي للخطوة
                  </button>
                )}
              </div>
            )}

            {targetBox && step.advanceOn === 'click' && (
              <div className="flex items-center gap-2 text-xs font-bold text-[#A65C1B] dark:text-[#F0A85E]">
                <Compass className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E] shrink-0" />
                <span>اضغط على العنصر المحدد وسننتقل معك للخطوة التالية تلقائياً.</span>
              </div>
            )}

            {targetBox && step.advanceOn === 'input' && hasInteractedWithInput && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>ممتاز! أكمل بياناتك ثم اضغط «التالي» للمتابعة.</span>
              </div>
            )}

            {step.tip && (
              <div className="px-3 py-2 rounded-xl bg-[#EFE6D5] dark:bg-[#141E26] border border-[#DACBB2] dark:border-[#345E67] flex items-start gap-2 text-xs text-[#4C443A] dark:text-[#B4C4CE] leading-relaxed">
                <Lightbulb className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E] shrink-0 mt-0.5" />
                <span>{step.tip}</span>
              </div>
            )}
          </div>

          {/* Action Footer: Previous / Skip / Next */}
          <div className="px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-2.5 bg-[#F2E9D8] dark:bg-[#244951] border-t border-[#DED1B9] dark:border-[#345E67] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
                  className="min-h-[42px] sm:min-h-[34px] px-3 py-1.5 rounded-xl border border-[#D4C5AC] dark:border-[#345E67] bg-[#FBF7EE] dark:bg-[#264B53] hover:bg-[#EAE0CE] dark:hover:bg-[#1E2B33] text-xs font-bold text-[#2F3941] dark:text-[#D5DFE6] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span>السابق</span>
                </button>
              )}
              {!isLastStep && (
                <button
                  type="button"
                  onClick={() => onStepChange(stepIndex + 1)}
                  className="min-h-[42px] sm:min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#5C5347] dark:text-[#A9B7C0] hover:text-[#141F26] dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  <span>تخطي</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (isLastStep) {
                  onComplete();
                } else {
                  onStepChange(stepIndex + 1);
                }
              }}
              className="group/btn relative overflow-hidden min-h-[42px] sm:min-h-[36px] px-4 py-1.5 rounded-xl atelier-button-luxury atelier-gold-sheen text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
            >
              <AtelierButtonOrnaments variant="luxury" size="sm" />
              <span className="relative z-[1] inline-flex items-center gap-1">
                {isLastStep ? (
                  <>
                    <span>تم الإنجاز</span>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </>
                ) : (
                  'التالي'
                )}
              </span>
              {!isLastStep && <ChevronLeft className="relative z-[1] w-4 h-4 sm:w-3.5 sm:h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
