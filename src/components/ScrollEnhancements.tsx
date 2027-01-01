import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { resolveBackToTopVisibility } from '../utils/scrollVisibility';

const ScrollProgressBarComponent: React.FC = () => {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    let resizeRafId = 0;
    let maxScroll = 0;

    const recalcMaxScroll = () => {
      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    };

    const updateProgress = () => {
      rafId = 0;
      const el = barRef.current;
      if (!el) return;
      const ratio = maxScroll > 20 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      el.style.transform = `scaleX(${ratio})`;
      el.style.opacity = ratio > 0.01 ? '1' : '0';
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    const scheduleRecalc = (alsoUpdate = false) => {
      if (resizeRafId) return;
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = 0;
        recalcMaxScroll();
        if (alsoUpdate) updateProgress();
      });
    };

    const onResize = () => {
      scheduleRecalc(true);
    };

    recalcMaxScroll();
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      ro = new ResizeObserver(() => {
        scheduleRecalc(false);
      });
      ro.observe(document.body);
    }

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeRafId) window.cancelAnimationFrame(resizeRafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-50 h-[2px] pointer-events-none no-print"
    >
      <div
        ref={barRef}
        style={{ transform: 'scaleX(0)', transformOrigin: 'right center', opacity: 0 }}
        className="h-full w-full bg-gradient-to-l from-[#E08A3C] via-[#F0A85E] to-[#1E2B33] transition-opacity duration-150 will-change-transform"
      />
    </div>
  );
};

export const ScrollProgressBar = React.memo(ScrollProgressBarComponent);

const BackToTopButtonComponent: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const prevScrollYRef = useRef<number>(typeof window !== 'undefined' ? window.scrollY : 0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;

    const checkScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const prevScrollY = prevScrollYRef.current;
      prevScrollYRef.current = scrollY;
      setVisible((prev) => {
        const next = resolveBackToTopVisibility({
          scrollY,
          prevScrollY,
          viewportWidth: window.innerWidth,
          currentlyVisible: prev,
        });
        return prev === next ? prev : next;
      });
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(checkScroll);
      }
    };

    checkScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleScrollTop = () => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label="العودة إلى الأعلى"
      title="العودة إلى الأعلى"
      className={`fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] md:bottom-6 right-3.5 md:right-auto md:left-6 z-25 w-11 h-11 rounded-full bg-[#1E2B33]/95 dark:bg-[#1E2B33]/95 text-[#F4DC9F] border-[1.5px] border-[#E08A3C]/85 shadow-[0_8px_22px_-6px_rgba(20,30,38,0.45)] hover:bg-[#264B53] dark:hover:bg-[#264B53] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] flex items-center justify-center cursor-pointer no-print transition-[opacity,transform,background-color] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <ArrowUp className="w-4.5 h-4.5 stroke-[2.3]" />
    </button>
  );
};

export const BackToTopButton = React.memo(BackToTopButtonComponent);
