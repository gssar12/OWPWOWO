import React, { useEffect, useRef, useState } from 'react';
import { GhorzahAiMark } from '../AppLogo';
import type { AppTab, WorkshopType } from '../../types';
import { getTabDisplayLabel } from '../../utils/workshopRouting';
import {
  AI_PORTAL_EVENT,
  THEME_ECLIPSE_EVENT,
  computeEclipseMaxRadius,
  resolveSectionTransitionVariant,
  type EclipseOrigin,
  type SectionTransitionVariant,
} from '../../utils/transitionLogic';
import { playAtelierSound } from '../../utils/atelierAudio';
import { AtelierInteractiveFx } from './AtelierInteractiveFx';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isCompactMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < 768;
}

/**
 * 1. انتقال بوابة المساعد الذكي الأسطوري (AI Sovereign Portal Reveal):
 * ستارتان من الساتان الداكن بحواف ذهبية مصقولة تنفرجان من المنتصف مع انفجار نجمي هندسي
 * وحلقات غرزة دوارة ثم تتلاشيان بسلاسة دون حجب أي تفاعل.
 */
const AiPortalOverlayMarkup: React.FC = () => (
  <div
    aria-hidden="true"
    data-testid="ai-portal-entrance-overlay"
    className="ai-portal-stage pointer-events-none fixed inset-0 z-[75] overflow-hidden"
  >
    {/* نصف الستارة الأيمن */}
    <div className="ai-portal-curtain ai-portal-curtain-right absolute inset-y-0 right-0 w-1/2">
      <div className="ai-portal-seam ai-portal-seam-left absolute inset-y-0 left-0 w-[2px]" />
    </div>

    {/* نصف الستارة الأيسر */}
    <div className="ai-portal-curtain ai-portal-curtain-left absolute inset-y-0 left-0 w-1/2">
      <div className="ai-portal-seam ai-portal-seam-right absolute inset-y-0 right-0 w-[2px]" />
    </div>

    {/* خط الخيط الذهبي الأفقي المضيء */}
    <div className="ai-portal-horizon-line absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px]" />

    {/* الهالة المركزية والنجم الهندسي الدوار */}
    <div className="ai-portal-core absolute inset-0 flex flex-col items-center justify-center">
      <div className="ai-portal-flare absolute w-72 h-72 rounded-full" />

      <div className="relative flex items-center justify-center w-32 h-32">
        <svg
          viewBox="0 0 120 120"
          className="ai-portal-ring-outer absolute inset-0 w-full h-full"
          fill="none"
        >
          <circle
            cx="60"
            cy="60"
            r="54"
            stroke="rgba(240,204,152,0.5)"
            strokeWidth="1.25"
            strokeDasharray="4 6"
          />
          <circle
            cx="60"
            cy="60"
            r="43"
            stroke="url(#aiPortalRingGrad)"
            strokeWidth="1.8"
          />
          <defs>
            <linearGradient id="aiPortalRingGrad" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F2DFBF" />
              <stop offset="50%" stopColor="#D98E4C" />
              <stop offset="100%" stopColor="#E6C696" />
            </linearGradient>
          </defs>
        </svg>

        <div className="ai-portal-medallion w-16 h-16 rounded-2xl flex items-center justify-center">
          <GhorzahAiMark className="ai-portal-star w-9 h-9 text-[#FCE0B6]" />
        </div>
      </div>

      <div className="ai-portal-caption mt-4 text-center space-y-1">
        <div className="text-base sm:text-lg font-black text-[#FFF7EA] tracking-normal drop-shadow-sm">
          مساعد غُرزة الذكي
        </div>
        <div className="text-[11px] font-bold text-[#F0A85E]">
          دار التفصيل الرقمية
        </div>
      </div>
    </div>
  </div>
);

/**
 * 2 + 3 + 4. مسرح الانتقالات العالمي للنظام (AtelierTransitionStage):
 * - بوابة المساعد الذكي الأسطورية الفورية (AI Sovereign Portal — 0ms)
 * - انتقال التنقل بين الأقسام بمسار الخيط الذهبي (Golden Silk Sweep)
 * - انتقال كشاف استوديو التصميم الفاخر (Studio Spotlight Reveal)
 * - موجة الكسوف الذهبية لتبديل الوضع النهاري / الليلي (Solar/Obsidian Eclipse Wave)
 */
const AtelierTransitionStageComponent: React.FC<{
  activeTab: AppTab;
  navDirection: 'forward' | 'backward' | 'none';
  workshopType?: WorkshopType;
}> = ({ activeTab, navDirection, workshopType = 'thobe' }) => {
  const prevTabRef = useRef<AppTab | null>(null);
  const [aiPortalKey, setAiPortalKey] = useState<number | null>(null);
  const [sectionFx, setSectionFx] = useState<{
    key: number;
    variant: SectionTransitionVariant;
    direction: 'forward' | 'backward' | 'none';
    label: string;
  } | null>(null);

  const [eclipseFx, setEclipseFx] = useState<{
    key: number;
    origin: EclipseOrigin;
  } | null>(null);

  // Instant 0ms AI Sovereign Portal trigger
  useEffect(() => {
    let timer: number | undefined;
    const onAiPortal = () => {
      if (prefersReducedMotion()) return;
      const key = Date.now();
      setAiPortalKey(key);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setAiPortalKey((current) => (current === key ? null : current));
      }, 860);
    };
    window.addEventListener(AI_PORTAL_EVENT, onAiPortal);
    return () => {
      window.removeEventListener(AI_PORTAL_EVENT, onAiPortal);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // Trigger section transition on real tab switches (skip initial mount)
  useEffect(() => {
    const prev = prevTabRef.current;
    prevTabRef.current = activeTab;
    if (!prev || prev === activeTab) return;

    const compactMobile = isCompactMobileViewport();
    const rawVariant = resolveSectionTransitionVariant(prev, activeTab, prefersReducedMotion());
    if (rawVariant === 'none') return;
    // On phones, keep only a crisp lightweight top thread bar (no heavy full-screen veil/spotlight GPU sweep)
    const variant: SectionTransitionVariant = compactMobile ? 'silk_sweep' : rawVariant;

    const key = Date.now();
    const label = getTabDisplayLabel(activeTab, workshopType);
    setSectionFx({ key, variant, direction: navDirection, label });
    if (!compactMobile && variant === 'studio_spotlight') {
      playAtelierSound('atelierReveal');
    }

    const duration = compactMobile ? 200 : variant === 'studio_spotlight' ? 520 : 400;
    const timer = window.setTimeout(() => {
      setSectionFx((current) => (current?.key === key ? null : current));
    }, duration);
    return () => window.clearTimeout(timer);
  }, [activeTab, navDirection, workshopType]);

  // Listen for theme toggle eclipse wave events from Navbar
  useEffect(() => {
    let timer: number | undefined;
    let morphTimer: number | undefined;
    const onThemeEclipse = (evt: Event) => {
      if (prefersReducedMotion()) return;

      if (typeof document !== 'undefined') {
        document.documentElement.classList.add('atelier-theme-morphing');
        if (morphTimer) window.clearTimeout(morphTimer);
        morphTimer = window.setTimeout(() => {
          document.documentElement.classList.remove('atelier-theme-morphing');
        }, 260);
      }

      if (isCompactMobileViewport()) return;
      const detail = (evt as CustomEvent<{ x: number; y: number; toDark: boolean }>).detail;
      if (!detail) return;

      const maxRadius = computeEclipseMaxRadius(
        detail.x,
        detail.y,
        window.innerWidth,
        window.innerHeight
      );
      const key = Date.now();
      setEclipseFx({
        key,
        origin: {
          x: detail.x,
          y: detail.y,
          maxRadius,
          toDark: detail.toDark,
        },
      });

      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setEclipseFx((current) => (current?.key === key ? null : current));
      }, 460);
    };

    window.addEventListener(THEME_ECLIPSE_EVENT, onThemeEclipse);
    return () => {
      window.removeEventListener(THEME_ECLIPSE_EVENT, onThemeEclipse);
      if (timer) window.clearTimeout(timer);
      if (morphTimer) window.clearTimeout(morphTimer);
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove('atelier-theme-morphing');
      }
    };
  }, []);

  return (
    <>
      {/* 1. بوابة المساعد الذكي الأسطورية الفورية */}
      {aiPortalKey !== null && <AiPortalOverlayMarkup key={aiPortalKey} />}

      {/* 2. انتقال التنقل بين الأقسام: خيط الحرير الذهبي أو كشاف الاستوديو */}
      {sectionFx && sectionFx.variant === 'silk_sweep' && (
        <div
          key={sectionFx.key}
          aria-hidden="true"
          data-testid="atelier-section-silk-sweep"
          data-direction={sectionFx.direction}
          className="atelier-route-stage pointer-events-none fixed inset-0 z-[45] overflow-hidden"
        >
          {/* شريط الخيط الذهبي اللامع أعلى الشاشة */}
          <div className="atelier-route-thread-bar absolute top-14 sm:top-16 inset-x-0 h-[2.5px]" />
          {/* موجة الحرير المائلة العابرة (للآيباد والكمبيوتر فقط لتفادي التعليق على الجوال) */}
          <div
            className={`hidden md:block atelier-route-silk-veil absolute -inset-y-8 w-[62vw] min-w-[340px] ${
              sectionFx.direction === 'backward'
                ? 'atelier-route-silk-veil-backward'
                : 'atelier-route-silk-veil-forward'
            }`}
          />
        </div>
      )}

      {sectionFx && sectionFx.variant === 'studio_spotlight' && (
        <div
          key={sectionFx.key}
          aria-hidden="true"
          data-testid="atelier-studio-spotlight"
          className="atelier-studio-stage pointer-events-none fixed inset-0 z-[45] overflow-hidden"
        >
          <div className="atelier-studio-beam absolute inset-0" />
          <div className="atelier-studio-grid absolute inset-0" />
          <div className="atelier-studio-crest absolute inset-0 flex items-center justify-center">
            <div className="px-6 py-3 rounded-2xl bg-[#09151C]/92 border border-[#F0A85E]/65 shadow-2xl flex items-center gap-3">
              <span className="w-2 h-2 rotate-45 bg-[#F0A85E]" />
              <span className="text-sm sm:text-base font-black text-[#FFF7EA]">
                {sectionFx.label}
              </span>
              <span className="w-2 h-2 rotate-45 bg-[#F0A85E]" />
            </div>
          </div>
        </div>
      )}

      {/* 3. موجة الكسوف الذهبية عند تبديل الوضع الليلي والنهاري */}
      {eclipseFx && (
        <div
          key={eclipseFx.key}
          aria-hidden="true"
          data-testid="atelier-theme-eclipse"
          className="pointer-events-none fixed inset-0 z-[65] overflow-hidden"
        >
          <div
            className={`atelier-eclipse-wave ${
              eclipseFx.origin.toDark ? 'atelier-eclipse-to-dark' : 'atelier-eclipse-to-light'
            }`}
            style={
              {
                left: `${eclipseFx.origin.x}px`,
                top: `${eclipseFx.origin.y}px`,
                width: '240px',
                height: '240px',
                '--eclipse-scale': String(Math.max(1.5, Number((eclipseFx.origin.maxRadius / 120).toFixed(2)))),
              } as React.CSSProperties
            }
          />
          <div
            className={`atelier-eclipse-ring ${
              eclipseFx.origin.toDark ? 'atelier-eclipse-ring-dark' : 'atelier-eclipse-ring-light'
            }`}
            style={{
              left: `${eclipseFx.origin.x}px`,
              top: `${eclipseFx.origin.y}px`,
              width: '88px',
              height: '88px',
            }}
          />
        </div>
      )}

      {/* 4. مؤثرات النقر التفاعلية واحتفالية إنجاز الطلبات */}
      <AtelierInteractiveFx />
    </>
  );
};

export const AtelierTransitionStage = React.memo(AtelierTransitionStageComponent);
