import React, { useEffect, useState } from 'react';
import {
  ATELIER_BURST_EVENT,
  ATELIER_CELEBRATE_EVENT,
  type AtelierBurstDetail,
  type AtelierBurstTone,
  type AtelierCelebrationDetail,
} from '../../utils/transitionLogic';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface ActiveBurst {
  id: number;
  x: number;
  y: number;
  tone: AtelierBurstTone;
  intensity: 'micro' | 'subtle' | 'vivid';
}

interface ActiveCelebration {
  id: number;
  label?: string;
  tone: AtelierBurstTone;
  x: number;
  y: number;
}

const SPARK_VECTORS_VIVID = [
  { dx: 0, dy: -46, rot: 0, delay: 0, scale: 1.08 },
  { dx: 33, dy: -33, rot: 45, delay: 18, scale: 0.92 },
  { dx: 48, dy: 0, rot: 90, delay: 8, scale: 1.05 },
  { dx: 33, dy: 33, rot: 135, delay: 24, scale: 0.88 },
  { dx: 0, dy: 46, rot: 180, delay: 12, scale: 1.02 },
  { dx: -33, dy: 33, rot: 225, delay: 20, scale: 0.9 },
  { dx: -48, dy: 0, rot: 270, delay: 6, scale: 1.04 },
  { dx: -33, dy: -33, rot: 315, delay: 16, scale: 0.94 },
];

const SPARK_VECTORS_SUBTLE = [
  { dx: 0, dy: -28, rot: 0, delay: 0, scale: 0.82 },
  { dx: 24, dy: -20, rot: 45, delay: 12, scale: 0.74 },
  { dx: 30, dy: 4, rot: 90, delay: 6, scale: 0.8 },
  { dx: -24, dy: -20, rot: 315, delay: 14, scale: 0.76 },
  { dx: -30, dy: 4, rot: 270, delay: 8, scale: 0.8 },
  { dx: 0, dy: 28, rot: 180, delay: 10, scale: 0.75 },
];

const SPARK_VECTORS_SUBTLE_MOBILE = [
  { dx: 0, dy: -24, rot: 0, delay: 0, scale: 0.78 },
  { dx: 24, dy: 0, rot: 90, delay: 8, scale: 0.76 },
  { dx: 0, dy: 24, rot: 180, delay: 10, scale: 0.74 },
  { dx: -24, dy: 0, rot: 270, delay: 6, scale: 0.76 },
];

const CELEBRATION_RIBBONS = [
  { left: '12%', dx: -34, dy: 240, rot: 140, delay: 0, kind: 'diamond', tone: 'gold' },
  { left: '19%', dx: 28, dy: 280, rot: -165, delay: 45, kind: 'thread', tone: 'emerald' },
  { left: '26%', dx: -22, dy: 230, rot: 210, delay: 80, kind: 'diamond', tone: 'copper' },
  { left: '33%', dx: 42, dy: 295, rot: -120, delay: 20, kind: 'thread', tone: 'gold' },
  { left: '40%', dx: -18, dy: 260, rot: 185, delay: 110, kind: 'diamond', tone: 'gold' },
  { left: '46%', dx: 24, dy: 310, rot: -200, delay: 35, kind: 'thread', tone: 'emerald' },
  { left: '52%', dx: -30, dy: 285, rot: 160, delay: 65, kind: 'diamond', tone: 'copper' },
  { left: '58%', dx: 18, dy: 250, rot: -145, delay: 15, kind: 'thread', tone: 'gold' },
  { left: '64%', dx: -38, dy: 300, rot: 195, delay: 95, kind: 'diamond', tone: 'emerald' },
  { left: '70%', dx: 32, dy: 245, rot: -175, delay: 40, kind: 'thread', tone: 'copper' },
  { left: '76%', dx: -20, dy: 275, rot: 150, delay: 75, kind: 'diamond', tone: 'gold' },
  { left: '83%', dx: 26, dy: 235, rot: -130, delay: 25, kind: 'thread', tone: 'emerald' },
  { left: '89%', dx: -28, dy: 265, rot: 170, delay: 90, kind: 'diamond', tone: 'gold' },
  { left: '49%', dx: 0, dy: 210, rot: 225, delay: 5, kind: 'diamond', tone: 'gold' },
] as const;

let fxSeq = 1;

const AtelierInteractiveFxComponent: React.FC = () => {
  const [bursts, setBursts] = useState<ActiveBurst[]>([]);
  const [celebration, setCelebration] = useState<ActiveCelebration | null>(null);

  useEffect(() => {
    const timers: number[] = [];

    const onBurst = (evt: Event) => {
      if (prefersReducedMotion()) return;
      const detail = (evt as CustomEvent<AtelierBurstDetail>).detail;
      if (!detail || !Number.isFinite(detail.x) || !Number.isFinite(detail.y)) return;

      const id = ++fxSeq;
      const tone: AtelierBurstTone = detail.tone || 'gold';
      const intensity = detail.intensity || 'subtle';

      setBursts((prev) => [...prev.slice(-3), { id, x: detail.x, y: detail.y, tone, intensity }]);

      const ttl = intensity === 'micro' ? 300 : 500;
      const t = window.setTimeout(() => {
        setBursts((prev) => prev.filter((item) => item.id !== id));
      }, ttl);
      timers.push(t);
    };

    const onCelebrate = (evt: Event) => {
      if (prefersReducedMotion()) return;
      const detail = (evt as CustomEvent<AtelierCelebrationDetail>).detail || {};
      const id = ++fxSeq;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

      setCelebration({
        id,
        label: detail.label,
        tone: detail.tone || 'gold',
        x: typeof detail.x === 'number' && Number.isFinite(detail.x) ? detail.x : vw / 2,
        y: typeof detail.y === 'number' && Number.isFinite(detail.y) ? detail.y : Math.min(vh * 0.28, 220),
      });

      const t = window.setTimeout(() => {
        setCelebration((current) => (current?.id === id ? null : current));
      }, 1500);
      timers.push(t);
    };

    window.addEventListener(ATELIER_BURST_EVENT, onBurst);
    window.addEventListener(ATELIER_CELEBRATE_EVENT, onCelebrate);

    return () => {
      window.removeEventListener(ATELIER_BURST_EVENT, onBurst);
      window.removeEventListener(ATELIER_CELEBRATE_EVENT, onCelebrate);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  if (bursts.length === 0 && !celebration) return null;

  const isCompactMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[85] overflow-hidden"
    >
      {/* نقرات التوهج والغرزة التفاعلية */}
      {bursts.map((burst) => {
        const vectors =
          burst.intensity === 'micro'
            ? []
            : burst.intensity === 'vivid'
            ? SPARK_VECTORS_VIVID
            : isCompactMobile
            ? SPARK_VECTORS_SUBTLE_MOBILE
            : SPARK_VECTORS_SUBTLE;
        return (
          <div
            key={burst.id}
            data-tone={burst.tone}
            data-intensity={burst.intensity}
            className={`atelier-burst-origin atelier-burst-tone-${burst.tone} atelier-burst-${burst.intensity}`}
            style={{
              left: `${burst.x}px`,
              top: `${burst.y}px`,
            }}
          >
            <span className="atelier-burst-ring" />
            {burst.intensity === 'vivid' && <span className="atelier-burst-ring-inner" />}
            {vectors.map((v, idx) => (
              <span
                key={idx}
                className="atelier-burst-spark"
                style={
                  {
                    '--fx-dx': `${v.dx}px`,
                    '--fx-dy': `${v.dy}px`,
                    '--fx-rot': `${v.rot}deg`,
                    '--fx-scale': String(v.scale),
                    animationDelay: `${v.delay}ms`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        );
      })}

      {/* احتفالية إتمام أو جاهزية الطلب (Royal Atelier Celebration) */}
      {celebration && (
        <div
          key={celebration.id}
          data-testid="atelier-celebration-overlay"
          className="atelier-celebration-stage absolute inset-0 overflow-hidden"
        >
          {/* هالة نبض مركزي */}
          <div
            className={`atelier-celebration-halo atelier-burst-tone-${celebration.tone}`}
            style={{
              left: `${celebration.x}px`,
              top: `${celebration.y}px`,
            }}
          />

          {/* خيوط حريرية وماسات ذهبية متساقطة بانسيابية */}
          {CELEBRATION_RIBBONS.map((r, i) => (
            <span
              key={i}
              className={`atelier-celebration-piece atelier-celebration-piece-${r.kind} atelier-celebration-tint-${r.tone}`}
              style={
                {
                  left: r.left,
                  top: '56px',
                  '--fx-dx': `${r.dx}px`,
                  '--fx-dy': `${r.dy}px`,
                  '--fx-rot': `${r.rot}deg`,
                  animationDelay: `${r.delay}ms`,
                } as React.CSSProperties
              }
            />
          ))}

          {/* شارة الإنجاز الفاخرة العلوية */}
          {celebration.label && (
            <div className="atelier-celebration-crest fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-5 py-2.5 rounded-2xl bg-[#0B1922]/[0.96] md:bg-[#0B1922]/92 border border-[#F0A85E]/65 shadow-[0_14px_38px_-10px_rgba(229,148,77,0.52)] md:backdrop-blur-md">
              <span className="w-2 h-2 rotate-45 bg-[#F8D5A3]" />
              <span className="text-xs sm:text-sm font-black text-[#FFF7EA] whitespace-nowrap">
                {celebration.label}
              </span>
              <span className="w-2 h-2 rotate-45 bg-[#2DD4BF]" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AtelierInteractiveFx = React.memo(AtelierInteractiveFxComponent);
