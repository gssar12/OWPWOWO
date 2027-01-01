import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Flame, RotateCw, Shirt, Sparkles, Sun, ZoomIn } from 'lucide-react';
import { SuitVestDesignDetails } from '../types';
import { normalizeSuitVestDesign } from '../data/suitOptions';

export type SuitVestPreviewViewSide = 'front' | 'back';
export type SuitVestPreviewZoom = 'fit' | 'collar' | 'pockets';
export type SuitVestPreviewLighting = 'natural' | 'warm' | 'bright';

export interface SuitVestPreviewSVGProps {
  design?: Partial<SuitVestDesignDetails> | null;
  compact?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  showStudioControls?: boolean;
  initialViewSide?: SuitVestPreviewViewSide;
  initialZoom?: SuitVestPreviewZoom;
  initialLighting?: SuitVestPreviewLighting;
  showHanger?: boolean;
}

const VIEWBOX_PRESETS: Record<
  SuitVestPreviewZoom,
  { box: [number, number, number, number]; label: string }
> = {
  fit: { box: [0, 0, 280, 355], label: 'كامل' },
  collar: { box: [56, 36, 168, 148], label: 'الياقة والفتحة' },
  pockets: { box: [46, 144, 188, 174], label: 'الأزرار والجيوب' },
};

const LIGHTING_OPTIONS: Array<{
  id: SuitVestPreviewLighting;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'natural', label: 'طبيعية', icon: Sun },
  { id: 'warm', label: 'دافئة', icon: Flame },
  { id: 'bright', label: 'ساطعة', icon: Sparkles },
];

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#1B2D48').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 27, g: 45, b: 72 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixColors(hexA: string, hexB: string, ratioB: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex(
    a.r * (1 - t) + b.r * t,
    a.g * (1 - t) + b.g * t,
    a.b * (1 - t) + b.b * t
  );
}

function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const SuitVestPreviewSVGComponent: React.FC<SuitVestPreviewSVGProps> = ({
  design,
  compact = false,
  className = '',
  svgRef,
  showStudioControls = false,
  initialViewSide = 'front',
  initialZoom = 'fit',
  initialLighting = 'natural',
  showHanger: showHangerProp,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `vest_${rawUid || 'svg'}`;

  const [viewSide, setViewSide] = useState<SuitVestPreviewViewSide>(initialViewSide);
  const [zoom, setZoom] = useState<SuitVestPreviewZoom>(initialZoom);
  const [lighting, setLighting] = useState<SuitVestPreviewLighting>(initialLighting);
  const [hangerVisible, setHangerVisible] = useState<boolean>(
    showHangerProp !== undefined ? showHangerProp : !compact
  );

  const [animatedBox, setAnimatedBox] = useState<[number, number, number, number]>(
    VIEWBOX_PRESETS[initialZoom].box
  );
  const animBoxRef = useRef<[number, number, number, number]>(VIEWBOX_PRESETS[initialZoom].box);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapperRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const tiltRafRef = useRef<number | null>(null);
  const tiltTargetRef = useRef<{ rx: number; ry: number; gx: number; gy: number; active: boolean }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 35,
    active: false,
  });

  useEffect(() => {
    return () => {
      if (tiltRafRef.current !== null) {
        window.cancelAnimationFrame(tiltRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (showHangerProp !== undefined) {
      setHangerVisible(showHangerProp);
    }
  }, [showHangerProp]);

  useEffect(() => {
    const target = VIEWBOX_PRESETS[zoom].box;
    const start = animBoxRef.current;
    if (
      Math.abs(start[0] - target[0]) < 0.2 &&
      Math.abs(start[1] - target[1]) < 0.2 &&
      Math.abs(start[2] - target[2]) < 0.2 &&
      Math.abs(start[3] - target[3]) < 0.2
    ) {
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || compact) {
      animBoxRef.current = target;
      setAnimatedBox(target);
      return;
    }

    let frameId = 0;
    const duration = 260;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const next: [number, number, number, number] = [
        start[0] + (target[0] - start[0]) * ease,
        start[1] + (target[1] - start[1]) * ease,
        start[2] + (target[2] - start[2]) * ease,
        start[3] + (target[3] - start[3]) * ease,
      ];
      animBoxRef.current = next;
      setAnimatedBox(next);
      if (t < 1) {
        frameId = requestAnimationFrame(step);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [zoom, compact]);

  const d = useMemo(() => normalizeSuitVestDesign(design), [design]);

  const palette = useMemo(() => {
    const rawColor = d.fabricColor;
    const litBase =
      lighting === 'warm'
        ? mixColors(rawColor, '#FFF4E0', 0.08)
        : lighting === 'bright'
        ? mixColors(rawColor, '#FFFFFF', 0.06)
        : rawColor;

    const lum = getRelativeLuminance(litBase);
    const isDark = lum < 0.38;
    const isVeryLight = lum > 0.85;

    const coolShadowTarget = lighting === 'warm' ? '#241811' : '#0B1220';
    const highlightTarget = lighting === 'warm' ? '#FFF6E6' : '#FFFFFF';

    const shadeColor = isDark
      ? mixColors(litBase, '#020617', 0.4)
      : mixColors(litBase, coolShadowTarget, isVeryLight ? 0.14 : 0.22);

    const deepShadeColor = isDark
      ? mixColors(litBase, '#000000', 0.62)
      : mixColors(litBase, coolShadowTarget, isVeryLight ? 0.28 : 0.36);

    const lapelColor = isDark
      ? mixColors(litBase, highlightTarget, 0.08)
      : mixColors(litBase, highlightTarget, 0.06);

    const highlightColor = isDark
      ? mixColors(litBase, highlightTarget, 0.18)
      : mixColors(litBase, highlightTarget, lighting === 'bright' ? 0.56 : 0.42);

    const seamStroke = isDark
      ? mixColors(litBase, '#E2E8F0', 0.34)
      : mixColors(litBase, '#0F172A', isVeryLight ? 0.36 : 0.48);

    const stitchStroke = isDark
      ? 'rgba(241,245,249,0.34)'
      : isVeryLight
      ? 'rgba(51,65,85,0.45)'
      : 'rgba(15,23,42,0.34)';

    const foldShadow = isDark
      ? 'rgba(0,0,0,0.48)'
      : isVeryLight
      ? 'rgba(15,23,42,0.1)'
      : 'rgba(15,23,42,0.19)';

    const textureStroke = isDark
      ? 'rgba(255,255,255,0.085)'
      : 'rgba(15,23,42,0.07)';

    const buttonFill = isDark ? '#1E293B' : '#3E3228';
    const buttonHighlight = isDark ? '#94A3B8' : '#856F5B';
    const buttonRim = isDark ? '#64748B' : '#241B14';

    const tieBase = isDark ? '#8B3A1B' : '#1E2B33';
    const tieDark = isDark ? '#4F1D0A' : '#0B2B30';
    const tieLight = isDark ? '#B95A33' : '#256F7A';

    return {
      litBase,
      isDark,
      isVeryLight,
      shadeColor,
      deepShadeColor,
      lapelColor,
      highlightColor,
      seamStroke,
      stitchStroke,
      foldShadow,
      textureStroke,
      buttonFill,
      buttonHighlight,
      buttonRim,
      tieBase,
      tieDark,
      tieLight,
    };
  }, [d.fabricColor, lighting]);

  // Anatomical Waistcoat Coordinates in 280x355 (Center X = 140; offset +20X, +24Y from old 240x320)
  const cx = 140;
  const isDouble = d.buttonStyle === 'double_6btn';
  const openingY = d.collarStyle === 'u_neck' ? 172 : d.buttonStyle === 'single_4btn' ? 166 : 150;

  const buttons = useMemo(() => {
    if (isDouble) {
      const dbStartY = d.collarStyle === 'u_neck' ? 190 : 182;
      return [
        { x: 123, y: dbStartY },
        { x: 157, y: dbStartY },
        { x: 123, y: dbStartY + 32 },
        { x: 157, y: dbStartY + 32 },
        { x: 123, y: dbStartY + 64 },
        { x: 157, y: dbStartY + 64 },
      ];
    }
    if (d.buttonStyle === 'single_4btn') {
      return [
        { x: 138, y: 178 },
        { x: 138, y: 205 },
        { x: 138, y: 232 },
        { x: 138, y: 259 },
      ];
    }
    return [
      { x: 138, y: 162 },
      { x: 138, y: 188 },
      { x: 138, y: 214 },
      { x: 138, y: 240 },
      { x: 138, y: 266 },
    ];
  }, [d.buttonStyle, isDouble]);

  const neckPathSegment =
    d.collarStyle === 'u_neck'
      ? `M 114 58 C 115 120, 122 ${openingY - 12}, 140 ${openingY} C 158 ${openingY - 12}, 165 120, 166 58`
      : `M 114 58 Q 126 ${Math.round((58 + openingY) * 0.52)}, 140 ${openingY} Q 154 ${Math.round((58 + openingY) * 0.52)}, 166 58`;

  const torsoOuterRight = [
    `C 175 61, 191 65, 200 69`,
    `Q 203 70.5, 202.5 74`,
    `C 198 110, 198 137, 211 158`,
    `C 212 198, 209 240, 206 282`,
    `Q 205 285, 201 287`,
    `L 155 309`,
    `Q 153 310, 151 307.5`,
    `L 140 292`,
    `L 129 307.5`,
    `Q 127 310, 125 309`,
    `L 79 287`,
    `Q 75 285, 74 282`,
    `C 71 240, 68 198, 69 158`,
    `C 82 137, 82 110, 77.5 74`,
    `Q 77 70.5, 80 69`,
    `C 89 65, 105 61, 114 58`,
  ].join(' ');

  const frontVestSilhouette =
    d.collarStyle === 'u_neck'
      ? `M 114 58 C 115 120, 122 ${openingY - 12}, 140 ${openingY} C 158 ${openingY - 12}, 165 120, 166 58 ${torsoOuterRight} Z`
      : `M 114 58 Q 126 ${Math.round((58 + openingY) * 0.52)}, 140 ${openingY} Q 154 ${Math.round((58 + openingY) * 0.52)}, 166 58 ${torsoOuterRight} Z`;

  // Back Satin Waistcoat Silhouette (straighter bottom + higher rear collar)
  const backVestSilhouette = `
    M 114 54
    Q ${cx} 63, 166 54
    C 175 58, 191 64, 200 69
    Q 203 70.5, 202.5 74
    C 198 110, 198 137, 211 158
    C 212 198, 209 240, 206 282
    Q 205 286, 201 287
    Q ${cx} 293, 79 287
    Q 75 286, 74 282
    C 71 240, 68 198, 69 158
    C 82 137, 82 110, 77.5 74
    Q 77 70.5, 80 69
    C 89 64, 105 58, 114 54
    Z
  `;

  const renderHanger = () => {
    if (!hangerVisible) return null;
    return (
      <g>
        <path
          d={`M ${cx} 35 L ${cx} 25 C ${cx} 21, ${cx - 6} 19, ${cx - 6} 14.5 C ${cx - 6} 10.5, ${cx - 2.5} 8, ${cx + 1} 8 C ${cx + 5} 8, ${cx + 8} 11, ${cx + 7} 14.8 C ${cx + 6.6} 16.5, ${cx + 5} 17.5, ${cx + 3.6} 17`}
          fill="none"
          stroke={`url(#${uid}_brassHook)`}
          strokeWidth="2.9"
          strokeLinecap="round"
        />
        <rect x={cx - 3.5} y="32" width="7" height="4.5" rx="1.4" fill={`url(#${uid}_brassHook)`} stroke="#78350F" strokeWidth="0.55" />
        <path
          d={`M ${cx} 35.5 C 118 36, 92 50, 74 68 C 71 71, 73 75, 78 74 C 98 63, 120 53, ${cx} 53 C 160 53, 182 63, 202 74 C 207 75, 209 71, 206 68 C 188 50, 162 36, ${cx} 35.5 Z`}
          fill={`url(#${uid}_walnutWood)`}
          stroke="#27160C"
          strokeWidth="0.9"
        />
        <path
          d={`M 82 66 C 102 51, 122 39, ${cx} 38.5 C 158 39, 178 51, 198 66`}
          fill="none"
          stroke="rgba(255,235,210,0.28)"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>
    );
  };

  const flushTiltDom = useCallback(() => {
    tiltRafRef.current = null;
    const { rx, ry, gx, gy, active } = tiltTargetRef.current;
    if (tiltWrapperRef.current) {
      tiltWrapperRef.current.style.transform = active
        ? `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
        : 'perspective(900px) rotateX(0deg) rotateY(0deg)';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = active ? '1' : '0';
      if (active) {
        glareRef.current.style.background = `radial-gradient(circle 180px at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.18), transparent 72%)`;
      }
    }
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (compact || e.pointerType !== 'mouse' || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      tiltTargetRef.current = {
        rx: -ny * 5,
        ry: nx * 6,
        gx: (nx + 0.5) * 100,
        gy: (ny + 0.5) * 100,
        active: true,
      };
      if (tiltRafRef.current === null) {
        tiltRafRef.current = window.requestAnimationFrame(flushTiltDom);
      }
    },
    [compact, flushTiltDom]
  );

  const handlePointerLeave = useCallback(() => {
    if (!tiltTargetRef.current.active) return;
    tiltTargetRef.current = { ...tiltTargetRef.current, rx: 0, ry: 0, active: false };
    if (tiltRafRef.current === null) {
      tiltRafRef.current = window.requestAnimationFrame(flushTiltDom);
    }
  }, [flushTiltDom]);

  const viewBoxStr = animatedBox.map((n) => n.toFixed(1)).join(' ');

  const svgElement = (
    <svg
      ref={svgRef}
      viewBox={viewBoxStr}
      xmlns="http://www.w3.org/2000/svg"
      className={compact ? 'w-full h-full max-h-full' : 'w-full max-w-[240px] sm:max-w-[270px] h-auto'}
      role="img"
      aria-label={`معاينة الصديري (${viewSide === 'front' ? 'أمامي' : 'خلفي'}): ${d.collarName} - ${d.buttonName} - ${d.fabricColorName}`}
      data-vest-collar={d.collarStyle}
      data-vest-buttons={d.buttonStyle}
      data-vest-pockets={d.pocketStyle}
      data-fabric-color={d.fabricColor}
    >
      <defs>
        <clipPath id={`${uid}_clip`}>
          <path d={viewSide === 'front' ? frontVestSilhouette : backVestSilhouette} />
        </clipPath>

        <linearGradient id={`${uid}_vestGrad`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.deepShadeColor} />
          <stop offset="14%" stopColor={palette.shadeColor} />
          <stop offset="46%" stopColor={palette.litBase} />
          <stop offset="54%" stopColor={palette.highlightColor} />
          <stop offset="86%" stopColor={palette.shadeColor} />
          <stop offset="100%" stopColor={palette.deepShadeColor} />
        </linearGradient>

        <linearGradient id={`${uid}_vertGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={palette.isDark ? '0.14' : '0.24'} />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity={palette.isDark ? '0.32' : '0.14'} />
        </linearGradient>

        <radialGradient id={`${uid}_chestSpot`} cx="50%" cy="32%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={palette.isDark ? '0.14' : '0.22'} />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        {/* Satin Back Cupro Lining + Diamond Jacquard */}
        <linearGradient id={`${uid}_liningGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.deepShadeColor} />
          <stop offset="100%" stopColor="#141E26" />
        </linearGradient>
        <linearGradient id={`${uid}_satinBackSheen`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#141E26" stopOpacity="0.65" />
          <stop offset="28%" stopColor={palette.deepShadeColor} stopOpacity="0.2" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="72%" stopColor={palette.deepShadeColor} stopOpacity="0.2" />
          <stop offset="100%" stopColor="#141E26" stopOpacity="0.65" />
        </linearGradient>
        <pattern id={`${uid}_liningPat`} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 4 0 L 8 4 L 4 8 L 0 4 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.09" strokeWidth="0.55" />
        </pattern>

        <linearGradient id={`${uid}_tieGrad`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.tieDark} />
          <stop offset="45%" stopColor={palette.tieLight} />
          <stop offset="100%" stopColor={palette.tieDark} />
        </linearGradient>

        <linearGradient id={`${uid}_walnutWood`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6D442B" />
          <stop offset="48%" stopColor="#4A2B18" />
          <stop offset="100%" stopColor="#2A160B" />
        </linearGradient>
        <linearGradient id={`${uid}_brassHook`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="45%" stopColor="#D99B26" />
          <stop offset="100%" stopColor="#854D0E" />
        </linearGradient>
        <linearGradient id={`${uid}_silverMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>

        <radialGradient id={`${uid}_btnGrad`} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor={palette.buttonHighlight} />
          <stop offset="55%" stopColor={palette.buttonFill} />
          <stop offset="100%" stopColor={palette.buttonRim} />
        </radialGradient>

        <pattern
          id={`${uid}_weave`}
          width={d.fabricType === 'tweed_textured' ? 8 : 6}
          height={d.fabricType === 'tweed_textured' ? 8 : 6}
          patternUnits="userSpaceOnUse"
        >
          {d.fabricType === 'tweed_textured' ? (
            <>
              <path d="M0 4 L4 0 L8 4 L4 8 Z" fill="none" stroke={palette.textureStroke} strokeWidth="0.7" />
              <circle cx="4" cy="4" r="0.7" fill={palette.textureStroke} />
            </>
          ) : d.fabricType === 'linen_blend' ? (
            <>
              <line x1="0" y1="2" x2="6" y2="2" stroke={palette.textureStroke} strokeWidth="0.65" />
              <line x1="3" y1="0" x2="3" y2="6" stroke={palette.textureStroke} strokeWidth="0.5" />
            </>
          ) : d.fabricType === 'tropical_wool' ? (
            <circle cx="3" cy="3" r="0.55" fill={palette.textureStroke} />
          ) : d.fabricType === 'cashmere_wool' ? (
            <path d="M0 3 Q 3 1.5 6 3" fill="none" stroke={palette.textureStroke} strokeWidth="0.65" />
          ) : (
            <path d="M0 6 L6 0" stroke={palette.textureStroke} strokeWidth="0.65" />
          )}
        </pattern>

        <radialGradient id={`${uid}_floorShadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="1" />
          <stop offset="55%" stopColor="#0F172A" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {!compact && (
        <ellipse
          cx={cx}
          cy="332"
          rx="78"
          ry="9.5"
          fill={`url(#${uid}_floorShadow)`}
          opacity={palette.isDark ? 0.3 : 0.16}
        />
      )}

      {renderHanger()}

      <g>
        {viewSide === 'front' ? (
          <>
            {/* Back Satin Lining Hint & Diamond Quilting */}
            <path
              d="M 112 58 Q 140 68 168 58 L 166 90 L 114 90 Z"
              fill={`url(#${uid}_liningGrad)`}
              stroke={palette.seamStroke}
              strokeWidth="0.9"
            />
            <path d="M 112 58 Q 140 68 168 58 L 166 90 L 114 90 Z" fill={`url(#${uid}_liningPat)`} />

            {/* Inner Back-Body Depth Crescents Inside Armholes */}
            <path d="M 77.5 74 C 82 110, 82 137, 69 158 C 77 138, 78 108, 77.5 74 Z" fill={`url(#${uid}_liningGrad)`} opacity="0.72" />
            <path d="M 202.5 74 C 198 110, 198 137, 211 158 C 203 138, 202 108, 202.5 74 Z" fill={`url(#${uid}_liningGrad)`} opacity="0.72" />

            {/* Crisp Dress-Shirt Opening + Collar Wings + Silk Tie */}
            <path d={`${neckPathSegment} Z`} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.85" />
            <path d="M 116 58 L 135 76 L 126 83 L 113 66 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.75" strokeLinejoin="round" />
            <path d="M 164 58 L 145 76 L 154 83 L 167 66 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.75" strokeLinejoin="round" />
            <polygon points="134.5,70 145.5,70 143.5,80 136.5,80" fill={`url(#${uid}_tieGrad)`} stroke={palette.tieDark} strokeWidth="0.5" />
            <line x1="140" y1="74" x2="140" y2="79.5" stroke={palette.tieDark} strokeWidth="1" opacity="0.65" />
            <polygon
              points={`136.5,80 143.5,80 146.5,${openingY - 6} 140,${openingY} 133.5,${openingY - 6}`}
              fill={`url(#${uid}_tieGrad)`}
              stroke={palette.tieDark}
              strokeWidth="0.45"
            />

            {/* Main Waistcoat Torso */}
            <path
              d={frontVestSilhouette}
              fill={`url(#${uid}_vestGrad)`}
              stroke={palette.seamStroke}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />

            <g clipPath={`url(#${uid}_clip)`}>
              <rect x="60" y="49" width="160" height="275" fill={`url(#${uid}_weave)`} opacity="0.74" />
              <path d={frontVestSilhouette} fill={`url(#${uid}_vertGrad)`} />
              <path d={frontVestSilhouette} fill={`url(#${uid}_chestSpot)`} />

              <g fill="none" strokeLinecap="round" opacity="0.58">
                <path d="M 108 78 Q 104 142, 112 202" stroke="#FFFFFF" strokeOpacity={palette.isDark ? '0.08' : '0.16'} strokeWidth="5.2" />
                <path d="M 172 78 Q 176 142, 168 202" stroke="#FFFFFF" strokeOpacity={palette.isDark ? '0.08' : '0.16'} strokeWidth="5.2" />
                <path d="M 78 169 Q 84 220, 82 272" stroke="#000000" strokeOpacity={palette.isDark ? '0.24' : '0.08'} strokeWidth="3.2" />
                <path d="M 202 169 Q 196 220, 198 272" stroke="#000000" strokeOpacity={palette.isDark ? '0.24' : '0.08'} strokeWidth="3.2" />
              </g>

              <path d="M 80.5 76 C 85 110, 84.5 137, 72 157" fill="none" stroke={palette.stitchStroke} strokeWidth="0.7" strokeDasharray="1.8 1.8" />
              <path d="M 199.5 76 C 195 110, 195.5 137, 208 157" fill="none" stroke={palette.stitchStroke} strokeWidth="0.7" strokeDasharray="1.8 1.8" />
            </g>

            {/* Optional Vest Lapel */}
            {d.collarStyle === 'lapel_vest' && (
              <>
                <path
                  d={`M 114 58 L 102 88 L 113 96 L 100 106 L 116 136 L 140 ${openingY} Z`}
                  fill="#000000"
                  opacity="0.16"
                  transform="translate(-1.5, 2)"
                />
                <path
                  d={`M 166 58 L 178 88 L 167 96 L 180 106 L 164 136 L 140 ${openingY} Z`}
                  fill="#000000"
                  opacity="0.16"
                  transform="translate(1.5, 2)"
                />
                <path
                  d={`M 114 58 L 102 88 L 113 96 L 100 106 L 116 136 L 140 ${openingY} Z`}
                  fill={palette.lapelColor}
                  stroke={palette.seamStroke}
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                />
                <path
                  d={`M 166 58 L 178 88 L 167 96 L 180 106 L 164 136 L 140 ${openingY} Z`}
                  fill={palette.lapelColor}
                  stroke={palette.seamStroke}
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                />
                <path
                  d={`M 105 88 L 115 96 L 103 106 L 118 134 L 138 ${openingY - 3}`}
                  fill="none"
                  stroke={palette.stitchStroke}
                  strokeWidth="0.65"
                  strokeDasharray="1.8 1.8"
                />
                <path
                  d={`M 175 88 L 165 96 L 177 106 L 162 134 L 142 ${openingY - 3}`}
                  fill="none"
                  stroke={palette.stitchStroke}
                  strokeWidth="0.65"
                  strokeDasharray="1.8 1.8"
                />
                <line x1="169" y1="86" x2="175" y2="87.5" stroke={palette.stitchStroke} strokeWidth="0.9" strokeLinecap="round" />
              </>
            )}

            {/* AMF Pick-Stitching along V-Neck / U-Neck Opening */}
            {d.collarStyle !== 'lapel_vest' && (
              <path
                d={
                  d.collarStyle === 'u_neck'
                    ? `M 111.5 60 C 112.5 122, 120 ${openingY - 10}, 140 ${openingY + 2.5} C 160 ${openingY - 10}, 167.5 122, 168.5 60`
                    : `M 111.5 60 Q 124 ${Math.round((58 + openingY) * 0.53)}, 140 ${openingY + 2.5} Q 156 ${Math.round((58 + openingY) * 0.53)}, 168.5 60`
                }
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.72"
                strokeDasharray="1.8 1.8"
              />
            )}

            {/* Vertical Front Waist Darts with subtle dart press highlight */}
            <path d="M 100 144 C 99 186, 98 229, 96 268" fill="none" stroke={palette.stitchStroke} strokeWidth="0.9" />
            <path d="M 101.2 148 C 100.2 188, 99.2 228, 97.4 265" fill="none" stroke="#FFFFFF" strokeOpacity={palette.isDark ? '0.07' : '0.18'} strokeWidth="0.75" />
            <path d="M 180 144 C 181 186, 182 229, 184 268" fill="none" stroke={palette.stitchStroke} strokeWidth="0.9" />
            <path d="M 178.8 148 C 179.8 188, 180.8 228, 182.6 265" fill="none" stroke="#FFFFFF" strokeOpacity={palette.isDark ? '0.07' : '0.18'} strokeWidth="0.75" />

            {/* Placket Seam */}
            {isDouble ? (
              (() => {
                const dbStepStartX = d.collarStyle === 'u_neck' ? 139 : 134;
                const dbStepStartY = d.collarStyle === 'u_neck' ? openingY - 1 : openingY - 6;
                const dbPath = `M ${dbStepStartX} ${dbStepStartY} L 116 ${openingY + 13} L 116 304`;
                return (
                  <>
                    <path
                      d={dbPath}
                      fill="none"
                      stroke="#000000"
                      strokeOpacity={palette.isDark ? '0.45' : '0.16'}
                      strokeWidth="2.4"
                      transform="translate(-1.2, 0.8)"
                    />
                    <path d={dbPath} fill="none" stroke={palette.seamStroke} strokeWidth="1.15" />
                  </>
                );
              })()
            ) : (
              <>
                <line x1="141.3" y1={openingY + 2} x2="141.3" y2="291" stroke="#000000" strokeOpacity={palette.isDark ? '0.42' : '0.14'} strokeWidth="2" />
                <line x1="140" y1={openingY} x2="140" y2="292" stroke={palette.seamStroke} strokeWidth="1.15" />
              </>
            )}

            {/* Upper Chest Welt Pockets */}
            {d.pocketStyle === 'four_welt' && (
              <>
                {[
                  { x: 86, y: 162 },
                  { x: 170, y: 162 },
                ].map((pk, idx) => (
                  <g key={idx} transform={`translate(${pk.x}, ${pk.y})`}>
                    <rect x="0.6" y="-0.8" width="22.8" height="1.8" rx="0.6" fill="#000000" fillOpacity="0.4" />
                    <rect x="0" y="0.4" width="24" height="4.2" rx="1.1" fill={palette.deepShadeColor} stroke={palette.seamStroke} strokeWidth="0.9" />
                    <line x1="1.2" y1="1.1" x2="22.8" y2="1.1" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.5" />
                    <line x1="0.8" y1="-0.4" x2="0.8" y2="4.6" stroke={palette.stitchStroke} strokeWidth="0.8" />
                    <line x1="23.2" y1="-0.4" x2="23.2" y2="4.6" stroke={palette.stitchStroke} strokeWidth="0.8" />
                  </g>
                ))}
              </>
            )}

            {/* Watch Pocket + Braided Gold Pocket-Watch Chain & T-Bar Toggle */}
            {d.pocketStyle === 'welt_watch' && (
              <>
                <g transform="translate(168, 184)">
                  <rect x="0.6" y="-0.8" width="20.8" height="1.8" rx="0.6" fill="#000000" fillOpacity="0.4" />
                  <rect x="0" y="0.4" width="22" height="4.2" rx="1.1" fill={palette.deepShadeColor} stroke={palette.seamStroke} strokeWidth="0.9" />
                  <line x1="1.2" y1="1.1" x2="20.8" y2="1.1" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="0.5" />
                  <line x1="0.8" y1="-0.3" x2="0.8" y2="4.6" stroke={palette.stitchStroke} strokeWidth="0.8" />
                  <line x1="21.2" y1="-0.3" x2="21.2" y2="4.6" stroke={palette.stitchStroke} strokeWidth="0.8" />
                </g>
                {/* Drop shadow beneath chain */}
                <path d="M 142 215.8 Q 162 222 176 190.8" fill="none" stroke="#000000" strokeOpacity="0.28" strokeWidth="1.6" />
                {/* Braided Curb-Link Gold Chain */}
                <path d="M 142 214 Q 162 220 176 189" fill="none" stroke="#D97706" strokeWidth="1.5" strokeDasharray="2.2 1.1" />
                <path d="M 142 214 Q 162 220 176 189" fill="none" stroke="#FEF3C7" strokeOpacity="0.68" strokeWidth="0.6" strokeDasharray="1.4 1.9" />
                {/* Anchored Albert T-Bar Toggle + Miniature Drop Fob */}
                <line x1="139.8" y1="210.8" x2="144.2" y2="217.2" stroke={`url(#${uid}_brassHook)`} strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="142" cy="214" r="1.4" fill="#FDE68A" stroke="#92400E" strokeWidth="0.5" />
                <line x1="142" y1="215.4" x2="142" y2="221" stroke="#D97706" strokeWidth="0.85" />
                <polygon points="142,220.5 144,223.2 142,225.8 140,223.2" fill={`url(#${uid}_brassHook)`} stroke="#78350F" strokeWidth="0.45" />
              </>
            )}

            {/* Lower Double-Welt Pockets */}
            {[
              { x: 84, y: 232 },
              { x: 164, y: 232 },
            ].map((pk, idx) => (
              <g key={idx} transform={`translate(${pk.x}, ${pk.y})`}>
                <rect x="0.8" y="-0.9" width="30.4" height="2" rx="0.7" fill="#000000" fillOpacity="0.42" />
                <rect x="0" y="0.4" width="32" height="4.8" rx="1.4" fill={palette.deepShadeColor} stroke={palette.seamStroke} strokeWidth="1" />
                <line x1="1.5" y1="1.2" x2="30.5" y2="1.2" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="0.55" />
                <line x1="1" y1="-0.5" x2="1" y2="5.2" stroke={palette.stitchStroke} strokeWidth="0.9" />
                <line x1="31" y1="-0.5" x2="31" y2="5.2" stroke={palette.stitchStroke} strokeWidth="0.9" />
              </g>
            ))}

            {/* 3D Sculpted Buttons + Worked Keyhole Buttonholes */}
            {buttons.map((b, i) => (
              <g key={i}>
                {!isDouble && (
                  <>
                    <line x1={b.x - 8.8} y1={b.y} x2={b.x - 2.6} y2={b.y} stroke={palette.deepShadeColor} strokeWidth="1.65" strokeLinecap="round" />
                    <circle cx={b.x - 2.7} cy={b.y} r="1.1" fill={palette.deepShadeColor} stroke={palette.stitchStroke} strokeWidth="0.45" />
                    <line x1={b.x - 8.8} y1={b.y} x2={b.x - 3.3} y2={b.y} stroke={palette.stitchStroke} strokeWidth="0.85" strokeDasharray="1.1 0.7" strokeLinecap="round" />
                    <line x1={b.x - 8.8} y1={b.y - 1.35} x2={b.x - 8.8} y2={b.y + 1.35} stroke={palette.stitchStroke} strokeWidth="0.85" strokeLinecap="round" />
                  </>
                )}
                <circle cx={b.x} cy={b.y + 0.75} r="4.15" fill="#000000" fillOpacity="0.28" />
                <circle cx={b.x} cy={b.y} r="3.9" fill={`url(#${uid}_btnGrad)`} stroke={palette.buttonRim} strokeWidth="0.8" />
                <circle cx={b.x} cy={b.y} r="2.7" fill="none" stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="0.48" />
                <line x1={b.x - 1} y1={b.y - 1} x2={b.x + 1} y2={b.y + 1} stroke={palette.buttonRim} strokeWidth="0.55" />
                <line x1={b.x + 1} y1={b.y - 1} x2={b.x - 1} y2={b.y + 1} stroke={palette.buttonRim} strokeWidth="0.55" />
                <ellipse
                  cx={b.x - 1.1}
                  cy={b.y - 1.1}
                  rx="1.1"
                  ry="0.55"
                  fill="#FFFFFF"
                  fillOpacity="0.38"
                  transform={`rotate(-25 ${b.x - 1.1} ${b.y - 1.1})`}
                />
              </g>
            ))}

            {/* Bottom Hem Pick-Stitch */}
            <path
              d="M 79 282 L 126 305 L 140 288 L 154 305 L 201 282"
              fill="none"
              stroke={palette.stitchStroke}
              strokeWidth="0.85"
              strokeDasharray="2.5 2"
            />
          </>
        ) : (
          /* BACK VIEW: Tailored Satin Cupro Back + Waist Shaping Darts + Adjustable Cinch Strap & Metallic Buckle */
          <g>
            <path
              d={backVestSilhouette}
              fill={`url(#${uid}_liningGrad)`}
              stroke={palette.seamStroke}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <g clipPath={`url(#${uid}_clip)`}>
              <path d={backVestSilhouette} fill={`url(#${uid}_liningPat)`} />
              <path d={backVestSilhouette} fill={`url(#${uid}_satinBackSheen)`} />
            </g>

            {/* Curved Rear Neck-Facing Yoke & Center Back Seam */}
            <path
              d="M 113 55 Q 140 65, 167 55 L 164 67 Q 140 75, 116 67 Z"
              fill={palette.deepShadeColor}
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="0.85"
            />
            <path d="M 117 65 Q 140 72.5, 163 65" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.65" strokeDasharray="1.8 1.6" />
            <line x1={cx} y1="71" x2={cx} y2="290" stroke="rgba(255,255,255,0.16)" strokeWidth="1.1" />
            <line x1={cx - 1.6} y1="72" x2={cx - 1.6} y2="288" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6" strokeDasharray="2 2" />
            <path d="M 108 110 C 106 168, 105 224, 104 278" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="0.9" />
            <path d="M 172 110 C 174 168, 175 224, 176 278" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="0.9" />

            {/* Subtle Satin Cinch Tension Pleats radiating from waist strap */}
            <g opacity="0.32" fill="none" strokeLinecap="round">
              <path d="M 86 206 Q 112 214, 132 217" stroke="rgba(0,0,0,0.45)" strokeWidth="1.4" />
              <path d="M 86 237 Q 112 229, 132 226" stroke="rgba(0,0,0,0.45)" strokeWidth="1.4" />
              <path d="M 194 206 Q 168 214, 148 217" stroke="rgba(0,0,0,0.45)" strokeWidth="1.4" />
              <path d="M 194 237 Q 168 229, 148 226" stroke="rgba(0,0,0,0.45)" strokeWidth="1.4" />
            </g>

            {/* Adjustable Waist Cinch Strap & Beveled Twin-Prong Buckle */}
            <g>
              {/* Strap shadow */}
              <rect x="81" y="218.5" width="118" height="11.5" rx="2" fill="rgba(0,0,0,0.24)" />
              {/* Left & Right Satin Straps with Edge Topstitching */}
              <path
                d="M 73 216 L 136 218 L 136 227 L 73 226 Z"
                fill={palette.deepShadeColor}
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="0.95"
              />
              <line x1="76" y1="218.2" x2="133" y2="219.6" stroke="rgba(255,255,255,0.16)" strokeWidth="0.55" strokeDasharray="1.8 1.5" />
              <line x1="76" y1="224.2" x2="133" y2="225.2" stroke="rgba(255,255,255,0.16)" strokeWidth="0.55" strokeDasharray="1.8 1.5" />

              <path
                d="M 207 216 L 143 218 L 143 227 L 207 226 Z"
                fill={palette.deepShadeColor}
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="0.95"
              />
              <line x1="204" y1="218.2" x2="146" y2="219.6" stroke="rgba(255,255,255,0.16)" strokeWidth="0.55" strokeDasharray="1.8 1.5" />
              <line x1="204" y1="224.2" x2="146" y2="225.2" stroke="rgba(255,255,255,0.16)" strokeWidth="0.55" strokeDasharray="1.8 1.5" />

              {/* Pointed Strap Tail tucked through left keeper */}
              <polygon points="103,218.2 128,218.8 128,226.2 103,225.8 99.5,222" fill={palette.shadeColor} stroke="rgba(255,255,255,0.22)" strokeWidth="0.7" />

              {/* Strap keeper loops */}
              <rect x="94" y="215.2" width="4.8" height="12.8" rx="1" fill={palette.shadeColor} stroke="rgba(255,255,255,0.28)" strokeWidth="0.75" />
              <rect x="181.2" y="215.2" width="4.8" height="12.8" rx="1" fill={palette.shadeColor} stroke="rgba(255,255,255,0.28)" strokeWidth="0.75" />

              {/* Brushed Silver Twin-Prong Buckle with Specular Rim */}
              <rect
                x="133.5"
                y="216.2"
                width="13"
                height="12.4"
                rx="2"
                fill="none"
                stroke={`url(#${uid}_silverMetal)`}
                strokeWidth="2.3"
              />
              <rect
                x="134.5"
                y="217.2"
                width="11"
                height="10.4"
                rx="1.2"
                fill="none"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="0.45"
              />
              <line x1="138" y1="219.5" x2="145" y2="219.5" stroke="#F8FAFC" strokeWidth="1.25" strokeLinecap="round" />
              <line x1="138" y1="225.3" x2="145" y2="225.3" stroke="#F8FAFC" strokeWidth="1.25" strokeLinecap="round" />
            </g>

            {/* Rear Bottom Satin Hem Stitch */}
            <path d="M 80 284 Q 140 289, 200 284" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.85" strokeDasharray="2.4 2" />
          </g>
        )}
      </g>
    </svg>
  );

  if (compact) {
    return (
      <div className={`relative flex items-center justify-center select-none w-full h-full ${className}`}>
        {svgElement}
      </div>
    );
  }

  return (
    <div className={`w-full select-none space-y-2.5 ${className}`}>
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative w-full flex items-center justify-center overflow-hidden rounded-2xl py-1.5"
      >
        <div
          ref={glareRef}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{ opacity: 0 }}
        />
        <div
          ref={tiltWrapperRef}
          className="w-full flex items-center justify-center transition-transform duration-200 ease-out will-change-transform"
          style={{ transform: 'perspective(900px) rotateX(0deg) rotateY(0deg)' }}
        >
          {svgElement}
        </div>
      </div>

      {showStudioControls && (
        <div className="space-y-2 pt-1 border-t border-stone-200/75 dark:border-[#2E4249]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              className="inline-flex items-center rounded-xl bg-stone-200/70 dark:bg-[#0D1820] p-0.5 border border-stone-300/60 dark:border-[#2A3F47]"
              role="group"
              aria-label="زاوية معاينة الصديري"
            >
              <button
                type="button"
                onClick={() => setViewSide('front')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                  viewSide === 'front'
                    ? 'bg-white dark:bg-[#1E333C] text-[#1E2B33] dark:text-[#78D3DC] shadow-sm'
                    : 'text-stone-600 dark:text-[#A9B7C0] hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                أمامي
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewSide('back');
                  if (zoom === 'collar') setZoom('fit');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                  viewSide === 'back'
                    ? 'bg-white dark:bg-[#1E333C] text-[#1E2B33] dark:text-[#78D3DC] shadow-sm'
                    : 'text-stone-600 dark:text-[#A9B7C0] hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                خلفي
              </button>
            </div>

            <div
              className="inline-flex items-center gap-0.5 rounded-xl bg-stone-200/70 dark:bg-[#0D1820] p-0.5 border border-stone-300/60 dark:border-[#2A3F47]"
              role="group"
              aria-label="تكبير أجزاء الصديري"
            >
              <ZoomIn className="w-3.5 h-3.5 text-stone-400 dark:text-[#7E909A] mx-1 shrink-0" />
              {(['fit', 'collar', 'pockets'] as SuitVestPreviewZoom[]).map((z) => {
                const disabled = z === 'collar' && viewSide === 'back';
                return (
                  <button
                    key={z}
                    type="button"
                    disabled={disabled}
                    onClick={() => setZoom(z)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                      zoom === z
                        ? 'bg-white dark:bg-[#1E333C] text-[#1E2B33] dark:text-[#78D3DC] shadow-sm'
                        : disabled
                        ? 'text-stone-400 dark:text-stone-600 cursor-not-allowed'
                        : 'text-stone-600 dark:text-[#A9B7C0] hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {VIEWBOX_PRESETS[z].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              className="inline-flex items-center gap-0.5 rounded-xl bg-stone-200/70 dark:bg-[#0D1820] p-0.5 border border-stone-300/60 dark:border-[#2A3F47]"
              role="group"
              aria-label="إضاءة الاستوديو"
            >
              {LIGHTING_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLighting(opt.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                      lighting === opt.id
                        ? 'bg-white dark:bg-[#1E333C] text-[#1E2B33] dark:text-[#78D3DC] shadow-sm'
                        : 'text-stone-600 dark:text-[#A9B7C0] hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setHangerVisible((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap transition-colors ${
                  hangerVisible
                    ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300/80 dark:border-amber-700/60 text-amber-800 dark:text-amber-200'
                    : 'bg-stone-100 dark:bg-[#0D1820] border-stone-300/60 dark:border-[#2A3F47] text-stone-600 dark:text-[#A9B7C0]'
                }`}
              >
                <Shirt className="w-3 h-3 shrink-0" />
                <span>العلاقة</span>
              </button>
              {zoom !== 'fit' && (
                <button
                  type="button"
                  onClick={() => setZoom('fit')}
                  title="إعادة العرض الكامل"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-stone-300/60 dark:border-[#2A3F47] bg-white/80 dark:bg-[#0D1820] text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0] hover:text-stone-900 dark:hover:text-white whitespace-nowrap transition-colors"
                >
                  <RotateCw className="w-3 h-3 shrink-0" />
                  <span>كامل</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const SuitVestPreviewSVG = React.memo(SuitVestPreviewSVGComponent);
