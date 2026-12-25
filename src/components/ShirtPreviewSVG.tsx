import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Flame, RotateCw, Shirt, Sparkles, Sun, ZoomIn } from 'lucide-react';
import { ShirtDesignDetails } from '../types';
import { SHIRT_BUTTON_TYPES, normalizeShirtDesign } from '../data/shirtOptions';

export type ShirtPreviewViewSide = 'front' | 'back';
export type ShirtPreviewZoom = 'fit' | 'collar' | 'pocket' | 'cuffs';
export type ShirtPreviewLighting = 'natural' | 'warm' | 'bright';

export interface ShirtPreviewSVGProps {
  design?: Partial<ShirtDesignDetails> | null;
  compact?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  showStudioControls?: boolean;
  initialViewSide?: ShirtPreviewViewSide;
  initialZoom?: ShirtPreviewZoom;
  initialLighting?: ShirtPreviewLighting;
  showHanger?: boolean;
}

const VIEWBOX_PRESETS: Record<
  ShirtPreviewZoom,
  { box: [number, number, number, number]; label: string }
> = {
  fit: { box: [4, 0, 352, 428], label: 'كامل' },
  collar: { box: [96, 14, 168, 138], label: 'الياقة' },
  pocket: { box: [94, 96, 172, 146], label: 'الصدر' },
  cuffs: { box: [14, 232, 332, 146], label: 'الأساور' },
};

const LIGHTING_OPTIONS: Array<{
  id: ShirtPreviewLighting;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'natural', label: 'طبيعية', icon: Sun },
  { id: 'warm', label: 'دافئة', icon: Flame },
  { id: 'bright', label: 'ساطعة', icon: Sparkles },
];

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#FFFFFF').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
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

const ShirtPreviewSVGComponent: React.FC<ShirtPreviewSVGProps> = ({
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
  const uid = `shirt_${rawUid || 'svg'}`;

  const [viewSide, setViewSide] = useState<ShirtPreviewViewSide>(initialViewSide);
  const [zoom, setZoom] = useState<ShirtPreviewZoom>(initialZoom);
  const [lighting, setLighting] = useState<ShirtPreviewLighting>(initialLighting);
  const [hangerVisible, setHangerVisible] = useState<boolean>(
    showHangerProp !== undefined ? showHangerProp : !compact
  );

  const [animatedBox, setAnimatedBox] = useState<[number, number, number, number]>(
    VIEWBOX_PRESETS[initialZoom].box
  );
  const animBoxRef = useRef<[number, number, number, number]>(VIEWBOX_PRESETS[initialZoom].box);

  // Subtle interactive tilt & specular sheen on desktop hover (RAF-throttled)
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

  const d = useMemo(() => normalizeShirtDesign(design), [design]);
  const btnSpec = useMemo(
    () => SHIRT_BUTTON_TYPES.find((b) => b.id === d.buttonType) || SHIRT_BUTTON_TYPES[0],
    [d.buttonType]
  );

  // Luminance-aware bespoke fabric lighting & shading palette
  const palette = useMemo(() => {
    const rawColor = d.fabricColor;
    const litBase =
      lighting === 'warm'
        ? mixColors(rawColor, '#FFF1D6', 0.085)
        : lighting === 'bright'
        ? mixColors(rawColor, '#FFFFFF', 0.075)
        : rawColor;

    const lum = getRelativeLuminance(litBase);
    const isDark = lum < 0.34;
    const isVeryDark = lum < 0.16;
    const isVeryLight = lum > 0.87;

    // Subtle emerald-neutral studio shadow bounce so white fabric sits organically inside the #0E2722-#16362F emerald studio
    const shadowTint = lighting === 'warm' ? '#362D24' : '#1E302E';
    const highlightTint = lighting === 'warm' ? '#FFF8EB' : '#FFFFFF';

    const shadeColor = isDark
      ? mixColors(litBase, '#03080E', isVeryDark ? 0.52 : 0.42)
      : mixColors(litBase, shadowTint, isVeryLight ? 0.115 : 0.20);

    const deepShadeColor = isDark
      ? mixColors(litBase, '#000000', isVeryDark ? 0.72 : 0.62)
      : mixColors(litBase, shadowTint, isVeryLight ? 0.22 : 0.34);

    const midShadowColor = isDark
      ? mixColors(litBase, '#040A11', 0.28)
      : mixColors(litBase, shadowTint, isVeryLight ? 0.068 : 0.125);

    const highlightColor = isDark
      ? mixColors(litBase, highlightTint, isVeryDark ? 0.24 : 0.21)
      : mixColors(litBase, highlightTint, lighting === 'bright' ? 0.68 : 0.58);

    const seamStroke = isDark
      ? mixColors(litBase, '#DCE6EE', isVeryDark ? 0.28 : 0.34)
      : mixColors(litBase, lighting === 'warm' ? '#3D352E' : '#2D3C3A', isVeryLight ? 0.18 : 0.35);

    const subtleSeam = isDark
      ? mixColors(litBase, '#DCE6EE', 0.17)
      : mixColors(litBase, lighting === 'warm' ? '#4B4239' : '#3A4A48', isVeryLight ? 0.115 : 0.20);

    // Refined fine dove-grey couture topstitching harmonized cleanly with the fabric
    const stitchStroke = isDark
      ? 'rgba(226, 236, 244, 0.28)'
      : isVeryLight
      ? lighting === 'warm'
        ? 'rgba(112, 106, 98, 0.42)'
        : 'rgba(92, 104, 110, 0.40)'
      : 'rgba(34, 44, 48, 0.35)';

    const foldShadow = isDark
      ? 'rgba(0, 0, 0, 0.54)'
      : isVeryLight
      ? lighting === 'warm'
        ? 'rgba(52, 40, 28, 0.145)'
        : 'rgba(28, 44, 42, 0.14)'
      : 'rgba(16, 28, 30, 0.21)';

    const castShadow = isDark
      ? 'rgba(0, 0, 0, 0.62)'
      : isVeryLight
      ? lighting === 'warm'
        ? 'rgba(48, 36, 24, 0.22)'
        : 'rgba(24, 39, 38, 0.215)'
      : 'rgba(12, 24, 26, 0.29)';

    const foldHighlight = isDark
      ? 'rgba(255, 255, 255, 0.12)'
      : 'rgba(255, 255, 252, 0.66)';

    const innerNeckDark = isDark
      ? mixColors(litBase, '#000000', 0.78)
      : mixColors(litBase, lighting === 'warm' ? '#362B22' : '#1E302E', isVeryLight ? 0.25 : 0.46);

    const innerNeckMid = isDark
      ? mixColors(litBase, '#02060B', 0.58)
      : mixColors(litBase, lighting === 'warm' ? '#4C3E32' : '#334846', isVeryLight ? 0.14 : 0.31);

    const innerBackTail = isDark
      ? mixColors(litBase, '#000000', 0.66)
      : mixColors(litBase, shadowTint, isVeryLight ? 0.18 : 0.34);

    // Ultra-fine cotton poplin/twill micro-weave stroke calibrated for quiet moderate clarity on white
    const textureStroke = isDark
      ? 'rgba(255, 255, 255, 0.11)'
      : isVeryLight
      ? lighting === 'warm'
        ? 'rgba(94, 84, 72, 0.148)'
        : 'rgba(68, 82, 86, 0.145)'
      : 'rgba(18, 30, 32, 0.115)';

    const sheenIntensity =
      lighting === 'bright'
        ? isDark
          ? 0.27
          : 0.33
        : lighting === 'warm'
        ? isDark
          ? 0.22
          : 0.26
        : isDark
        ? 0.23
        : 0.29;

    return {
      litBase,
      isDark,
      isVeryDark,
      isVeryLight,
      shadeColor,
      deepShadeColor,
      midShadowColor,
      highlightColor,
      seamStroke,
      subtleSeam,
      stitchStroke,
      foldShadow,
      castShadow,
      foldHighlight,
      innerNeckDark,
      innerNeckMid,
      innerBackTail,
      textureStroke,
      sheenIntensity,
    };
  }, [d.fabricColor, lighting]);

  // Sculpted Anatomical Dress Shirt Geometry (360x428, Center X = 180)
  // Neckline: X=142..218 @ Y=57 | Shoulders: (94, 75) & (266, 75)
  // Armpits: (100, 152) & (260, 152) | Waist suppression: (105, 252) & (255, 252)
  // Side hem gussets: (100, 356) & (260, 356) | Curved shirttail front hem bottom: (180, 386)
  const frontTorsoPath = `
    M 142 57
    C 126 62, 108 68, 94 75
    C 99 101, 102 127, 100 152
    C 103 194, 106 226, 105 262
    C 104 298, 101 328, 100 356
    C 101 368, 113 375, 130 380
    Q 155 386, 180 386
    Q 205 386, 230 380
    C 247 375, 259 368, 260 356
    C 259 328, 256 298, 255 262
    C 254 226, 257 194, 260 152
    C 258 127, 261 101, 266 75
    C 252 68, 234 62, 218 57
    Q 180 70, 142 57
    Z
  `;

  const backTorsoPath = `
    M 142 51
    C 126 57, 108 65, 94 74
    C 99 100, 102 127, 100 152
    C 103 194, 106 226, 105 262
    C 104 298, 101 328, 100 356
    C 101 369, 114 377, 132 382
    Q 156 389, 180 389
    Q 204 389, 228 382
    C 246 377, 259 369, 260 356
    C 259 328, 256 298, 255 262
    C 254 226, 257 194, 260 152
    C 258 127, 261 100, 266 74
    C 252 65, 234 57, 218 51
    Q 180 57, 142 51
    Z
  `;

  // Visible curved back shirttail peeking slightly behind the front hem (3D garment depth)
  const innerBackTailPath = `
    M 101 354
    C 104 372, 118 383, 138 389
    Q 159 395, 180 395
    Q 201 395, 222 389
    C 242 383, 256 372, 259 354
    L 254 342
    L 106 342
    Z
  `;

  // Natural gracefully-draped tailored sleeves (rounded shoulder caps + natural arm drape)
  const leftSleevePath = `
    M 94 75
    C 76 80, 65 96, 60 118
    C 53 154, 48 202, 43 250
    C 41 268, 40 282, 39 294
    L 72 299.5
    C 77 262, 82 224, 88 188
    C 92 170, 96 159, 100 152
    C 102 127, 99 101, 94 75
    Z
  `;

  const rightSleevePath = `
    M 266 75
    C 284 80, 295 96, 300 118
    C 307 154, 312 202, 317 250
    C 319 268, 320 282, 321 294
    L 288 299.5
    C 283 262, 278 224, 272 188
    C 268 170, 264 159, 260 152
    C 258 127, 261 101, 266 75
    Z
  `;

  const handleZoneZoom = useCallback(
    (target: ShirtPreviewZoom) => {
      if (!showStudioControls) return;
      if (target === 'pocket' && viewSide === 'back') return;
      setZoom((prev) => (prev === target ? 'fit' : target));
    },
    [showStudioControls, viewSide]
  );

  const renderButton = (cx: number, cy: number, r = 3.05, key?: React.Key) => {
    const isPearl = d.buttonType === 'pearl_white';
    const holeOffset = r * 0.24;
    const holeR = Math.max(0.35, r * 0.122);
    const holeFill = isPearl ? '#5C6066' : btnSpec.rimHex;
    const threadColor = palette.isDark
      ? '#DCE4EC'
      : isPearl
      ? lighting === 'warm'
        ? '#777068'
        : '#69727D'
      : '#525C66';

    return (
      <g key={key ?? `btn-${cx}-${cy}`}>
        {/* Two-tier directional soft ambient contact shadow beneath button (cast gently right-down) */}
        <ellipse
          cx={cx + 0.55}
          cy={cy + 0.92}
          rx={r + 0.46}
          ry={r + 0.24}
          fill={palette.isDark ? 'rgba(0,0,0,0.46)' : 'rgba(22,36,35,0.20)'}
        />
        <ellipse
          cx={cx + 0.25}
          cy={cy + 0.44}
          rx={r + 0.14}
          ry={r + 0.06}
          fill={palette.isDark ? 'rgba(0,0,0,0.56)' : 'rgba(22,36,35,0.26)'}
        />
        {/* Sculpted button disc */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={`url(#${uid}_btnGrad)`}
          stroke={isPearl ? '#8A8B86' : btnSpec.rimHex}
          strokeWidth="0.52"
        />
        {/* Soft iridescent mother-of-pearl sheen layer */}
        {isPearl && (
          <circle
            cx={cx}
            cy={cy}
            r={r * 0.92}
            fill={`url(#${uid}_mopSheen)`}
            opacity="0.82"
          />
        )}
        {/* Refined beveled inner rim & concave dish wall */}
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.69}
          fill="none"
          stroke={isPearl ? '#989993' : btnSpec.rimHex}
          strokeWidth="0.38"
          opacity="0.7"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.61}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="0.32"
          opacity={isPearl ? '0.84' : '0.34'}
        />
        {/* Crisp pearlescent directional specular crescent (upper-left key light) */}
        <path
          d={`M ${cx - r * 0.58} ${cy - r * 0.16} A ${r * 0.62} ${r * 0.62} 0 0 1 ${cx + r * 0.16} ${cy - r * 0.6}`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={Math.max(0.5, r * 0.17)}
          strokeLinecap="round"
          opacity={isPearl ? '0.82' : '0.5'}
        />
        <ellipse
          cx={cx - r * 0.28}
          cy={cy - r * 0.3}
          rx={r * 0.26}
          ry={r * 0.14}
          transform={`rotate(-30 ${cx - r * 0.28} ${cy - r * 0.3})`}
          fill="#FFFFFF"
          opacity={isPearl ? '0.68' : '0.42'}
        />
        {/* Crisp 4 recessed pinholes with micro-rim catchlight */}
        {[
          [-holeOffset, -holeOffset],
          [holeOffset, -holeOffset],
          [-holeOffset, holeOffset],
          [holeOffset, holeOffset],
        ].map(([dx, dy], i) => (
          <g key={i}>
            <circle cx={cx + dx + 0.05} cy={cy + dy + 0.1} r={holeR + 0.12} fill="#FFFFFF" opacity={isPearl ? '0.72' : '0.24'} />
            <circle cx={cx + dx} cy={cy + dy} r={holeR} fill={holeFill} />
          </g>
        ))}
        {/* Precision cross-stitch cotton thread */}
        <line
          x1={cx - holeOffset}
          y1={cy - holeOffset}
          x2={cx + holeOffset}
          y2={cy + holeOffset}
          stroke={threadColor}
          strokeWidth={Math.max(0.35, r * 0.125)}
          strokeLinecap="round"
          opacity="0.8"
        />
        <line
          x1={cx + holeOffset}
          y1={cy - holeOffset}
          x2={cx - holeOffset}
          y2={cy + holeOffset}
          stroke={threadColor}
          strokeWidth={Math.max(0.32, r * 0.12)}
          strokeLinecap="round"
          opacity="0.74"
        />
      </g>
    );
  };

  const renderButtonhole = (cx: number, cy: number, vertical = true) =>
    vertical ? (
      <g key={`bh-${cx}-${cy}`}>
        <rect
          x={cx - 0.8}
          y={cy - 4.2}
          width="1.6"
          height="8.4"
          rx="0.8"
          fill={palette.deepShadeColor}
          opacity="0.56"
        />
        <rect
          x={cx - 1.2}
          y={cy - 4.55}
          width="2.4"
          height="9.1"
          rx="1.2"
          fill="none"
          stroke={palette.stitchStroke}
          strokeWidth="0.52"
        />
      </g>
    ) : (
      <g key={`bhh-${cx}-${cy}`}>
        <rect
          x={cx - 4.1}
          y={cy - 0.78}
          width="8.2"
          height="1.56"
          rx="0.78"
          fill={palette.deepShadeColor}
          opacity="0.56"
        />
        <rect
          x={cx - 4.45}
          y={cy - 1.12}
          width="8.9"
          height="2.24"
          rx="1.12"
          fill="none"
          stroke={palette.stitchStroke}
          strokeWidth="0.52"
        />
      </g>
    );

  const renderCufflink = (cx: number, cy: number, angleDeg = 0) => {
    const style = d.cufflinkStyle || 'round';
    return (
      <g key={`cl-${cx}-${cy}`} transform={`translate(${cx}, ${cy}) rotate(${angleDeg})`}>
        {/* Soft cast shadow */}
        <ellipse cx="0.6" cy="1.35" rx="6.2" ry="4.4" fill="rgba(12,20,28,0.28)" />
        {style === 'square' ? (
          <>
            <rect
              x="-5"
              y="-5"
              width="10"
              height="10"
              rx="1.7"
              fill={`url(#${uid}_cuffMetal)`}
              stroke="#334155"
              strokeWidth="0.8"
            />
            <rect
              x="-2.9"
              y="-2.9"
              width="5.8"
              height="5.8"
              rx="0.85"
              fill={`url(#${uid}_cuffInlay)`}
              stroke="#C5A059"
              strokeWidth="0.5"
            />
            <line x1="-3.4" y1="-3.7" x2="2.2" y2="-3.7" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.72" />
          </>
        ) : style === 'rectangle' ? (
          <>
            <rect
              x="-6.6"
              y="-3.2"
              width="13.2"
              height="6.4"
              rx="1.35"
              fill={`url(#${uid}_cuffMetal)`}
              stroke="#334155"
              strokeWidth="0.8"
            />
            <rect
              x="-4.5"
              y="-1.45"
              width="9"
              height="2.9"
              rx="0.65"
              fill={`url(#${uid}_cuffInlay)`}
              stroke="#C5A059"
              strokeWidth="0.48"
            />
            <line x1="-4.8" y1="-2.1" x2="3.4" y2="-2.1" stroke="#FFFFFF" strokeWidth="0.65" opacity="0.72" />
          </>
        ) : (
          <>
            <circle
              cx="0"
              cy="0"
              r="5.1"
              fill={`url(#${uid}_cuffMetal)`}
              stroke="#334155"
              strokeWidth="0.8"
            />
            <circle
              cx="0"
              cy="0"
              r="2.8"
              fill={`url(#${uid}_cuffInlay)`}
              stroke="#C5A059"
              strokeWidth="0.5"
            />
            <path
              d="M -2.9 -2.5 A 3.7 3.7 0 0 1 2.1 -3"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.82"
              strokeLinecap="round"
              opacity="0.75"
            />
          </>
        )}
      </g>
    );
  };

  // Sleeve Gauntlet (House-shaped Tower Placket) & Crisp Wrist Pleats above each cuff
  const renderSleeveDetails = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    if (isLeft) {
      return (
        <g>
          {/* Twin wrist pleats tucking into cuff seam */}
          <path d="M 52 282 L 50.5 296" stroke={palette.subtleSeam} strokeWidth="0.68" strokeLinecap="round" />
          <path d="M 59.5 284 L 58.5 297.5" stroke={palette.subtleSeam} strokeWidth="0.68" strokeLinecap="round" />
          {/* Tailored gauntlet tower placket along outer forearm */}
          <path
            d="M 42.5 256 L 46.2 248.5 L 49.5 256.5 L 45.8 294.5 L 39.5 293.5 Z"
            fill={mixColors(palette.litBase, palette.highlightColor, 0.22)}
            stroke={palette.subtleSeam}
            strokeWidth="0.62"
            strokeLinejoin="round"
          />
          <path
            d="M 42.5 256 L 46.2 248.5 L 49.5 256.5 L 45.8 294.5 L 39.5 293.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.82"
          />
          <line
            x1="46"
            y1="255"
            x2="42.8"
            y2="293"
            stroke={palette.stitchStroke}
            strokeWidth="0.44"
            strokeDasharray="1.6 1.05"
            strokeLinecap="round"
          />
          {renderButton(44.8, 272.5, 1.75, 'gauntlet-l')}
        </g>
      );
    }

    return (
      <g>
        <path d="M 308 282 L 309.5 296" stroke={palette.subtleSeam} strokeWidth="0.68" strokeLinecap="round" />
        <path d="M 300.5 284 L 301.5 297.5" stroke={palette.subtleSeam} strokeWidth="0.68" strokeLinecap="round" />
        <path
          d="M 317.5 256 L 313.8 248.5 L 310.5 256.5 L 314.2 294.5 L 320.5 293.5 Z"
          fill={mixColors(palette.litBase, palette.highlightColor, 0.22)}
          stroke={palette.subtleSeam}
          strokeWidth="0.62"
          strokeLinejoin="round"
        />
        <path
          d="M 317.5 256 L 313.8 248.5 L 310.5 256.5 L 314.2 294.5 L 320.5 293.5 Z"
          fill={`url(#${uid}_tex)`}
          opacity="0.82"
        />
        <line
          x1="314"
          y1="255"
          x2="317.2"
          y2="293"
          stroke={palette.stitchStroke}
          strokeWidth="0.44"
          strokeDasharray="1.6 1.05"
          strokeLinecap="round"
        />
        {renderButton(315.2, 272.5, 1.75, 'gauntlet-r')}
      </g>
    );
  };

  // Sculpted 3D Tubular Cuffs with Inner Opening Depth
  const renderCuff = (side: 'left' | 'right') => {
    const isFrench = d.cuffStyle === 'french_double';
    const isAngled = d.cuffStyle === 'angled_mitered';
    const isRounded = d.cuffStyle === 'rounded_single';
    const isConvertible = d.cuffStyle === 'convertible_double';

    const cuffHeight = isFrench ? 38 : isConvertible ? 33 : 29;
    const isLeft = side === 'left';

    const x1 = isLeft ? 38.5 : 287.5;
    const y1 = isLeft ? 293.5 : 299.5;
    const x2 = isLeft ? 72.5 : 321.5;
    const y2 = isLeft ? 299.5 : 293.5;
    const dx = isLeft ? -2.2 : 2.2;
    const dy = cuffHeight;

    let path = '';
    if (isLeft) {
      if (isRounded) {
        path = `
          M ${x1} ${y1}
          L ${x2} ${y2}
          L ${x2 + dx + 0.5} ${y2 + dy - 7.5}
          Q ${x2 + dx - 0.8} ${y2 + dy + 1.5}, ${x2 + dx - 9} ${y2 + dy - 0.2}
          L ${x1 + dx + 7.5} ${y1 + dy - 1.4}
          Q ${x1 + dx} ${y1 + dy - 2.6}, ${x1 + dx + 0.5} ${y1 + dy - 10}
          Z
        `;
      } else if (isAngled) {
        path = `
          M ${x1} ${y1}
          L ${x2} ${y2}
          L ${x2 + dx + 0.4} ${y2 + dy - 9}
          L ${x2 + dx - 7.5} ${y2 + dy}
          L ${x1 + dx + 6.8} ${y1 + dy - 1.5}
          L ${x1 + dx} ${y1 + dy - 9.5}
          Z
        `;
      } else {
        path = `
          M ${x1} ${y1}
          L ${x2} ${y2}
          L ${x2 + dx} ${y2 + dy}
          L ${x1 + dx} ${y1 + dy}
          Z
        `;
      }
    } else {
      if (isRounded) {
        path = `
          M ${x1} ${y1}
          L ${x2} ${y2}
          L ${x2 + dx - 0.5} ${y2 + dy - 10}
          Q ${x2 + dx} ${y2 + dy - 2.6}, ${x2 + dx - 7.5} ${y2 + dy - 1.4}
          L ${x1 + dx + 9} ${y1 + dy - 0.2}
          Q ${x1 + dx + 0.8} ${y1 + dy + 1.5}, ${x1 + dx - 0.5} ${y1 + dy - 7.5}
          Z
        `;
      } else if (isAngled) {
        path = `
          M ${x1} ${y1}
          L ${x2} ${y2}
          L ${x2 + dx} ${y2 + dy - 9.5}
          L ${x2 + dx - 6.8} ${y2 + dy - 1.5}
          L ${x1 + dx + 7.5} ${y1 + dy}
          L ${x1 + dx - 0.4} ${y1 + dy - 9}
          Z
        `;
      } else {
        path = `
          M ${x1} ${y1}
          L ${x2} ${y2}
          L ${x2 + dx} ${y2 + dy}
          L ${x1 + dx} ${y1 + dy}
          Z
        `;
      }
    }

    const midX = (x1 + x2) / 2 + (isLeft ? -1.1 : 1.1);
    const midY = (y1 + y2) / 2;
    const tiltAngle = isLeft ? 9.5 : -9.5;
    const cavityCx = (x1 + x2) / 2 + dx;
    const cavityCy = (y1 + y2) / 2 + dy + 0.6;

    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('cuffs') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {/* Subtle hollow tubular cuff opening peeking underneath */}
        <ellipse
          cx={cavityCx}
          cy={cavityCy}
          rx="14.2"
          ry="3.2"
          transform={`rotate(${tiltAngle} ${cavityCx} ${cavityCy})`}
          fill={palette.innerNeckDark}
          opacity="0.72"
        />
        {/* Soft seam shadow underneath cuff */}
        <path
          d={path}
          transform="translate(0, 1.5)"
          fill={palette.castShadow}
          opacity="0.32"
          filter={`url(#${uid}_microBlur)`}
        />
        {/* Cuff base fabric */}
        <path
          d={path}
          fill={palette.litBase}
          stroke={palette.seamStroke}
          strokeWidth="0.96"
          strokeLinejoin="round"
        />
        <path d={path} fill={`url(#${uid}_tex)`} opacity="0.9" />
        <path
          d={path}
          fill={isLeft ? `url(#${uid}_sleeveLeftGrad)` : `url(#${uid}_sleeveRightGrad)`}
          opacity="0.9"
        />
        {/* Crisp top seam ambient occlusion where sleeve enters cuff */}
        <line
          x1={x1 + 1.2}
          y1={y1 + 1.1}
          x2={x2 - 1.2}
          y2={y2 + 1.1}
          stroke={palette.foldShadow}
          strokeWidth="1.9"
          opacity="0.52"
          filter={`url(#${uid}_contactBlur)`}
        />
        {/* Cuff upper and lower refined edge topstitching */}
        <line
          x1={x1 + 2.4}
          y1={y1 + 3.2}
          x2={x2 - 2.4}
          y2={y2 + 3.2}
          stroke={palette.stitchStroke}
          strokeWidth="0.52"
          strokeDasharray="1.6 1.05"
          strokeLinecap="round"
        />
        <line
          x1={x1 + dx + 4.4}
          y1={y1 + dy - 3.9}
          x2={x2 + dx - 4.4}
          y2={y2 + dy - 3.9}
          stroke={palette.stitchStroke}
          strokeWidth="0.52"
          strokeDasharray="1.6 1.05"
          strokeLinecap="round"
        />
        {/* French double cuff fold-back layer & highlight */}
        {isFrench && (
          <>
            <line
              x1={x1 + dx * 0.45}
              y1={y1 + 18.2}
              x2={x2 + dx * 0.45}
              y2={y2 + 18.2}
              stroke={palette.foldShadow}
              strokeWidth="2.2"
              opacity="0.55"
            />
            <line
              x1={x1 + dx * 0.45}
              y1={y1 + 18.5}
              x2={x2 + dx * 0.45}
              y2={y2 + 18.5}
              stroke={palette.seamStroke}
              strokeWidth="1.05"
            />
            <line
              x1={x1 + dx * 0.45}
              y1={y1 + 19.9}
              x2={x2 + dx * 0.45}
              y2={y2 + 19.9}
              stroke={palette.foldHighlight}
              strokeWidth="0.95"
            />
          </>
        )}
        {/* Cuff closure hardware */}
        {viewSide === 'front' && (
          <>
            {d.cuffClosure === 'cufflink' ? (
              renderCufflink(midX, midY + (isFrench ? 25.5 : 15), tiltAngle)
            ) : isConvertible ? (
              <>
                {renderButton(midX - 5.2, midY + (isLeft ? 13.5 : 15.5), 2.45, `cuff-${side}-1`)}
                {renderButton(midX + 5.2, midY + (isLeft ? 15.5 : 13.5), 2.45, `cuff-${side}-2`)}
              </>
            ) : (
              renderButton(midX, midY + 14.5, 2.65, `cuff-${side}`)
            )}
          </>
        )}
      </g>
    );
  };

  // Sculpted Bespoke Chest Pocket(s)
  const renderPocket = () => {
    if (viewSide !== 'front' || d.pocketStyle === 'none') return null;

    const drawSingleChestPocket = (cx: number, isMitered: boolean, withFlap: boolean) => {
      const topY = 128;
      const w = 38;
      const h = 42;
      const left = cx - w / 2;
      const right = cx + w / 2;

      const pocketPath = isMitered
        ? `M ${left} ${topY} L ${right} ${topY} L ${right} ${topY + h - 8.5} L ${right - 7.5} ${topY + h} L ${left + 7.5} ${topY + h} L ${left} ${topY + h - 8.5} Z`
        : `M ${left} ${topY} L ${right} ${topY} L ${right} ${topY + h - 6} L ${cx} ${topY + h + 2.8} L ${left} ${topY + h - 6} Z`;

      const stitchInsetPath = isMitered
        ? `M ${left + 2.1} ${topY + 2} L ${left + 2.1} ${topY + h - 9.2} L ${left + 8.1} ${topY + h - 2.1} L ${right - 8.1} ${topY + h - 2.1} L ${right - 2.1} ${topY + h - 9.2} L ${right - 2.1} ${topY + 2}`
        : `M ${left + 2.1} ${topY + 2} L ${left + 2.1} ${topY + h - 6.8} L ${cx} ${topY + h + 0.5} L ${right - 2.1} ${topY + h - 6.8} L ${right - 2.1} ${topY + 2}`;

      return (
        <g
          key={`pocket-${cx}`}
          onClick={showStudioControls ? () => handleZoneZoom('pocket') : undefined}
          className={showStudioControls ? 'cursor-pointer' : undefined}
        >
          {/* Whisper-soft directional edge contact shadow (never pasted-on) */}
          <path
            d={pocketPath}
            transform="translate(1.2, 1.6)"
            fill={palette.castShadow}
            opacity="0.28"
            filter={`url(#${uid}_softBlur)`}
          />
          <path
            d={pocketPath}
            transform="translate(0.45, 0.7)"
            fill={palette.castShadow}
            opacity="0.24"
            filter={`url(#${uid}_contactBlur)`}
          />
          {/* Pocket fabric seamlessly matched to torso lighting + continuous micro-weave */}
          <path
            d={pocketPath}
            fill={palette.litBase}
            stroke={palette.subtleSeam}
            strokeWidth="0.62"
            strokeLinejoin="round"
          />
          <path d={pocketPath} fill={`url(#${uid}_tex)`} opacity="0.98" />
          <path d={pocketPath} fill={`url(#${uid}_torsoHoriz)`} opacity="0.88" />
          <path d={pocketPath} fill={`url(#${uid}_chestGlow)`} opacity="0.24" />
          {/* Soft ambient occlusion inside the top pocket opening lip & inner recess */}
          <rect
            x={left + 0.6}
            y={topY + 0.5}
            width={w - 1.2}
            height="4.8"
            fill={palette.foldHighlight}
            opacity="0.32"
          />
          <rect
            x={left + 0.9}
            y={topY + 0.4}
            width={w - 1.8}
            height="3.2"
            fill={`url(#${uid}_pocketInnerAO)`}
            opacity="0.62"
          />
          <rect
            x={left + 0.9}
            y={topY + 5.6}
            width={w - 1.8}
            height="6.4"
            fill={`url(#${uid}_pocketInnerAO)`}
            opacity="1"
          />
          <line
            x1={left + 0.8}
            y1={topY + 5.7}
            x2={right - 0.8}
            y2={topY + 5.7}
            stroke={palette.subtleSeam}
            strokeWidth="0.52"
            opacity="0.7"
          />
          {/* Fine harmonized couture topstitching (22-SPI cadence) */}
          <path
            d={stitchInsetPath}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.48"
            strokeDasharray="1.4 0.92"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1={left + 1.1}
            y1={topY + 4.8}
            x2={right - 1.1}
            y2={topY + 4.8}
            stroke={palette.stitchStroke}
            strokeWidth="0.48"
            strokeDasharray="1.4 0.92"
            strokeLinecap="round"
          />
          {/* Precision corner reinforcement bartacks */}
          <line x1={left + 0.7} y1={topY + 1.5} x2={left + 3.4} y2={topY + 1.5} stroke={palette.subtleSeam} strokeWidth="0.82" strokeLinecap="round" />
          <line x1={right - 3.4} y1={topY + 1.5} x2={right - 0.7} y2={topY + 1.5} stroke={palette.subtleSeam} strokeWidth="0.82" strokeLinecap="round" />

          {withFlap && (
            <g>
              {/* Soft directional shadow cast underneath flap */}
              <path
                d={`M ${left - 0.8} ${topY + 1.6} L ${right + 0.8} ${topY + 1.6} L ${right + 0.8} ${topY + 12.2} L ${cx} ${topY + 17.5} L ${left - 0.8} ${topY + 12.2} Z`}
                transform="translate(0.7, 0.4)"
                fill={palette.castShadow}
                opacity="0.46"
                filter={`url(#${uid}_softBlur)`}
              />
              <path
                d={`M ${left - 0.6} ${topY + 0.6} L ${right + 0.6} ${topY + 0.6} L ${right + 0.6} ${topY + 10.6} L ${cx} ${topY + 16} L ${left - 0.6} ${topY + 10.6} Z`}
                fill={palette.castShadow}
                opacity="0.32"
                filter={`url(#${uid}_contactBlur)`}
              />
              {/* Tailored pocket flap */}
              <path
                d={`M ${left - 0.8} ${topY - 1.2} L ${right + 0.8} ${topY - 1.2} L ${right + 0.8} ${topY + 9.8} L ${cx} ${topY + 15.2} L ${left - 0.8} ${topY + 9.8} Z`}
                fill={`url(#${uid}_collarLit)`}
                stroke={palette.subtleSeam}
                strokeWidth="0.72"
                strokeLinejoin="round"
              />
              <path
                d={`M ${left - 0.8} ${topY - 1.2} L ${right + 0.8} ${topY - 1.2} L ${right + 0.8} ${topY + 9.8} L ${cx} ${topY + 15.2} L ${left - 0.8} ${topY + 9.8} Z`}
                fill={`url(#${uid}_tex)`}
                opacity="0.98"
              />
              <path
                d={`M ${left + 1.4} ${topY + 0.6} L ${left + 1.4} ${topY + 8.5} L ${cx} ${topY + 13} L ${right - 1.4} ${topY + 8.5} L ${right - 1.4} ${topY + 0.6}`}
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.48"
                strokeDasharray="1.4 0.92"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {renderButton(cx, topY + 9, 2.15, `pkt-btn-${cx}`)}
            </g>
          )}
        </g>
      );
    };

    if (d.pocketStyle === 'dual_flap') {
      return (
        <g>
          {drawSingleChestPocket(136, false, true)}
          {drawSingleChestPocket(224, false, true)}
        </g>
      );
    }

    return drawSingleChestPocket(224, d.pocketStyle === 'mitered_chest', false);
  };

  // Understated Dark Espresso Walnut Hanger & Matte Antique Bronze Hook (quietly recessed behind collar)
  const renderHangerHook = () => {
    if (!hangerVisible) return null;
    return (
      <g opacity="0.76">
        {/* Matte Antique Bronze Swivel Hook */}
        <path
          d="M 180 35 L 180 24.5 C 180 21, 174.5 19, 174.5 14.5 C 174.5 10.6, 177.8 8.2, 181.2 8.2 C 185 8.2, 187.5 11.1, 186.8 14.5 C 186.4 16.2, 185 17, 183.8 16.5"
          fill="none"
          stroke={`url(#${uid}_brassHook)`}
          strokeWidth="1.95"
          strokeLinecap="round"
        />
        {/* Subtle side-lit specular glint on dark bronze hook */}
        <path
          d="M 175.8 14.2 C 176 11.6, 178.2 9.6, 180.8 9.5"
          fill="none"
          stroke="#F2E4CC"
          strokeWidth="0.52"
          strokeLinecap="round"
          opacity="0.28"
        />
        {/* Subdued Turned Dark Bronze Ferrule Collar */}
        <rect
          x="177.2"
          y="32.2"
          width="5.6"
          height="4.0"
          rx="1.15"
          fill={`url(#${uid}_brassHook)`}
          stroke="rgba(34, 24, 16, 0.55)"
          strokeWidth="0.42"
          opacity="0.88"
        />
        {/* Dark Espresso Walnut Neck Arch (low contrast against emerald backdrop) */}
        <path
          d="M 180 35 C 164 35.5, 146 43, 134 53 C 132.5 54.5, 133 58, 137 59 C 151 54, 166 51, 180 51 C 194 51, 209 54, 223 59 C 227 58, 227.5 54.5, 226 53 C 214 43, 196 35.5, 180 35 Z"
          fill={`url(#${uid}_walnutWood)`}
          stroke="rgba(16, 11, 8, 0.52)"
          strokeWidth="0.6"
        />
        {/* Subtle dark walnut wood grain contours */}
        <path
          d="M 146 50.5 C 158 43.5, 170 40.5, 180 40.5 C 190 40.5, 202 43.5, 214 50.5"
          fill="none"
          stroke="rgba(15, 9, 5, 0.28)"
          strokeWidth="0.48"
          strokeLinecap="round"
        />
        <path
          d="M 155 48 C 164 44.5, 172 43.2, 180 43.2 C 188 43.2, 196 44.5, 205 48"
          fill="none"
          stroke="rgba(220, 192, 160, 0.1)"
          strokeWidth="0.42"
          strokeLinecap="round"
        />
        {/* Whisper-soft left-side top rim catchlight */}
        <path
          d="M 141 51.8 C 152 43.2, 166 38.2, 180 38 C 192 38.2, 204 42.2, 214 48.8"
          fill="none"
          stroke="rgba(245, 232, 212, 0.16)"
          strokeWidth="0.65"
          strokeLinecap="round"
        />
      </g>
    );
  };

  // Sculpted 3D Front Collar (all 5 styles) with soft cast shadows & S-roll sheen
  const renderFrontCollar = () => {
    const backNeckCavity = (
      <g>
        {/* Outer rear collar stand wall (clean interior — no logos or text) */}
        <path
          d="M 140.5 56 C 149 39.5, 211 39.5, 219.5 56 C 205 68, 155 68, 140.5 56 Z"
          fill={`url(#${uid}_innerNeckGrad)`}
          stroke={palette.seamStroke}
          strokeWidth="0.96"
        />
        {/* Clean stitched inner collar-stand lining tape */}
        <path
          d="M 145 53.5 C 155 43.5, 205 43.5, 215 53.5"
          fill="none"
          stroke={palette.stitchStroke}
          strokeWidth="0.48"
          strokeDasharray="1.4 0.92"
          strokeLinecap="round"
        />
        <path
          d="M 151 56.2 C 161 48.2, 199 48.2, 209 56.2"
          fill="none"
          stroke={palette.foldShadow}
          strokeWidth="2.4"
          filter={`url(#${uid}_contactBlur)`}
          opacity="0.48"
        />
      </g>
    );

    const wrapCollar = (content: React.ReactNode) => (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('collar') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {content}
      </g>
    );

    if (d.collarStyle === 'mandarin_stand') {
      return wrapCollar(
        <>
          {backNeckCavity}
          {/* Two-tier soft ambient occlusion beneath standing band */}
          <path
            d="M 141 59 Q 180 74 219 59 L 216 70 Q 180 82 144 70 Z"
            fill={palette.castShadow}
            opacity="0.44"
            filter={`url(#${uid}_softBlur)`}
          />
          <path
            d="M 141 58 Q 180 71 219 58 L 217 65 Q 180 76 143 65 Z"
            fill={palette.castShadow}
            opacity="0.28"
            filter={`url(#${uid}_contactBlur)`}
          />
          {/* Left & Right Curved Standing Band */}
          <path
            d="M 141 54 C 143 44, 159 41.5, 180 42.5 L 180 67 C 160 68, 145 64, 139.5 57.5 Z"
            fill={`url(#${uid}_collarLit)`}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 141 54 C 143 44, 159 41.5, 180 42.5 L 180 67 C 160 68, 145 64, 139.5 57.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.9"
          />
          <path
            d="M 219 54 C 217 44, 201 41.5, 180 42.5 L 180 67 C 200 68, 215 64, 220.5 57.5 Z"
            fill={`url(#${uid}_collarLit)`}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 219 54 C 217 44, 201 41.5, 180 42.5 L 180 67 C 200 68, 215 64, 220.5 57.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.9"
          />
          {/* Rounded Front Overlap Tab */}
          <path
            d="M 143 50.5 C 155 56.5, 168 58.5, 179.5 58.5 Q 184.5 58.5, 184.5 64 Q 184.5 69.2, 178.5 69.2 C 163 69.2, 148 64.5, 140 57.5 Z"
            fill={`url(#${uid}_collarLit)`}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 143 50.5 C 155 56.5, 168 58.5, 179.5 58.5 Q 184.5 58.5, 184.5 64 Q 184.5 69.2, 178.5 69.2 C 163 69.2, 148 64.5, 140 57.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.9"
          />
          <path
            d="M 144 54 C 156 59, 168 61, 178.5 61"
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.5"
            strokeDasharray="1.6 1.05"
            strokeLinecap="round"
          />
          {renderButtonhole(178.8, 64, false)}
          {renderButton(178.8, 64, 2.7, 'collar-mandarin')}
        </>
      );
    }

    if (d.collarStyle === 'french_wing') {
      return wrapCollar(
        <>
          {backNeckCavity}
          {/* High Sculpted Formal Evening Collar Stand */}
          <path
            d="M 140 55 Q 180 43 220 55 L 216 71 Q 180 78 144 71 Z"
            fill={mixColors(palette.litBase, palette.midShadowColor, 0.22)}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 140 55 Q 180 43 220 55 L 216 71 Q 180 78 144 71 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.88"
          />
          <path
            d="M 145 67 Q 180 74 215 67"
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.5"
            strokeDasharray="1.6 1.05"
            strokeLinecap="round"
          />
          {/* Two-tier soft under-wing ambient occlusion */}
          <path
            d="M 142 54 L 168 67 L 148 82.5 L 136 66 Z M 218 54 L 192 67 L 212 82.5 L 224 66 Z"
            fill={palette.castShadow}
            opacity="0.46"
            filter={`url(#${uid}_softBlur)`}
          />
          <path
            d="M 142 53 L 168 66 L 148 80.5 L 136 65 Z M 218 53 L 192 66 L 212 80.5 L 224 65 Z"
            fill={palette.castShadow}
            opacity="0.28"
            filter={`url(#${uid}_contactBlur)`}
          />
          {/* Crisp Formal Upturned Wing Tips */}
          <path
            d="M 142 50.5 C 154 54.5, 164 60.5, 170 64.5 L 148 79.5 L 135 63.5 Z"
            fill={`url(#${uid}_collarLit)`}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 142 50.5 C 154 54.5, 164 60.5, 170 64.5 L 148 79.5 L 135 63.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.9"
          />
          <path
            d="M 218 50.5 C 206 54.5, 196 60.5, 190 64.5 L 212 79.5 L 225 63.5 Z"
            fill={`url(#${uid}_collarLit)`}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 218 50.5 C 206 54.5, 196 60.5, 190 64.5 L 212 79.5 L 225 63.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.9"
          />
          <path d="M 139 63.5 L 148 75.5 L 165.5 64" fill="none" stroke={palette.stitchStroke} strokeWidth="0.54" strokeDasharray="1.6 1.05" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 221 63.5 L 212 75.5 L 194.5 64" fill="none" stroke={palette.stitchStroke} strokeWidth="0.54" strokeDasharray="1.6 1.05" strokeLinecap="round" strokeLinejoin="round" />
          {renderButton(180, 64, 2.7, 'collar-wing')}
        </>
      );
    }

    if (d.collarStyle === 'spread_italian') {
      return wrapCollar(
        <>
          {backNeckCavity}
          {/* Sculpted Front Collar Stand at Throat */}
          <path
            d="M 143 55 Q 180 64.5 217 55 L 214 69.5 Q 180 76 146 69.5 Z"
            fill={mixColors(palette.litBase, palette.midShadowColor, 0.24)}
            stroke={palette.seamStroke}
            strokeWidth="0.88"
          />
          <path
            d="M 143 55 Q 180 64.5 217 55 L 214 69.5 Q 180 76 146 69.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.88"
          />
          {/* Subtle throat AO beneath collar stand */}
          <path
            d="M 148 70.2 Q 180 77 212 70.2"
            fill="none"
            stroke={palette.castShadow}
            strokeWidth="4.2"
            opacity="0.42"
            filter={`url(#${uid}_softBlur)`}
          />
          {renderButton(180, 64.5, 2.75, 'collar-spread')}
          {/* Two-tier soft ambient occlusion beneath cutaway spread wings */}
          <path
            d="M 140 55 Q 160 58 176.5 64.5 L 131 96 L 122 69 Z M 220 55 Q 200 58 183.5 64.5 L 229 96 L 238 69 Z"
            fill={palette.castShadow}
            opacity="0.45"
            filter={`url(#${uid}_softBlur)`}
          />
          <path
            d="M 140 54 Q 160 57 176.5 64 L 131 93 L 122.5 66 Z M 220 54 Q 200 57 183.5 64 L 229 93 L 237.5 66 Z"
            fill={palette.castShadow}
            opacity="0.28"
            filter={`url(#${uid}_contactBlur)`}
          />
          {/* Wide Cutaway Italian Spread Collar Leaves */}
          <path
            d="M 140.5 50.5 C 153 52.5, 166 57, 176.8 63.2 L 130.5 91.5 C 126 81.5, 123 71.5, 122.5 63.5 C 126.5 56.5, 133.5 52.2, 140.5 50.5 Z"
            fill={`url(#${uid}_collarLit)`}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 140.5 50.5 C 153 52.5, 166 57, 176.8 63.2 L 130.5 91.5 C 126 81.5, 123 71.5, 122.5 63.5 C 126.5 56.5, 133.5 52.2, 140.5 50.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.9"
          />
          <path
            d="M 219.5 50.5 C 207 52.5, 194 57, 183.2 63.2 L 229.5 91.5 C 234 81.5, 237 71.5, 237.5 63.5 C 233.5 56.5, 226.5 52.2, 219.5 50.5 Z"
            fill={`url(#${uid}_collarLit)`}
            stroke={palette.seamStroke}
            strokeWidth="0.96"
            strokeLinejoin="round"
          />
          <path
            d="M 219.5 50.5 C 207 52.5, 194 57, 183.2 63.2 L 229.5 91.5 C 234 81.5, 237 71.5, 237.5 63.5 C 233.5 56.5, 226.5 52.2, 219.5 50.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.9"
          />
          {/* Specular roll highlight along top fold */}
          <path d="M 139 52.5 C 151 54.5, 163 58, 173 63" fill="none" stroke={palette.foldHighlight} strokeWidth="1.25" strokeLinecap="round" opacity="0.6" />
          <path d="M 221 52.5 C 209 54.5, 197 58, 187 63" fill="none" stroke={palette.foldHighlight} strokeWidth="1.25" strokeLinecap="round" opacity="0.6" />
          {/* Fine dove-grey edge topstitching */}
          <path d="M 126.2 64.5 L 132.5 87.2 L 171.5 64" fill="none" stroke={palette.stitchStroke} strokeWidth="0.54" strokeDasharray="1.6 1.05" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 233.8 64.5 L 227.5 87.2 L 188.5 64" fill="none" stroke={palette.stitchStroke} strokeWidth="0.54" strokeDasharray="1.6 1.05" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    }

    const isButtonDown = d.collarStyle === 'button_down';
    const leftLeafPath = isButtonDown
      ? 'M 140.5 50.5 C 154 53.5, 166 57.5, 176.8 63 C 171 75, 162 88, 155.5 101.5 C 145.5 91.5, 136 79, 130.5 66.5 C 133.5 57.5, 136.5 52.5, 140.5 50.5 Z'
      : 'M 140.5 50.5 C 154 53.5, 166 57.5, 176.8 63 C 170 77.5, 163 91, 155 102.5 C 145 91.5, 136 78.5, 130.5 66.5 C 133.5 57.5, 136.5 52.5, 140.5 50.5 Z';
    const rightLeafPath = isButtonDown
      ? 'M 219.5 50.5 C 206 53.5, 194 57.5, 183.2 63 C 189 75, 198 88, 204.5 101.5 C 214.5 91.5, 224 79, 229.5 66.5 C 226.5 57.5, 223.5 52.5, 219.5 50.5 Z'
      : 'M 219.5 50.5 C 206 53.5, 194 57.5, 183.2 63 C 190 77.5, 197 91, 205 102.5 C 215 91.5, 224 78.5, 229.5 66.5 C 226.5 57.5, 223.5 52.5, 219.5 50.5 Z';

    // Classic Point & Ivy Button-Down Collar with Soft S-Roll Contour
    return wrapCollar(
      <>
        {backNeckCavity}
        {/* Front Collar Stand */}
        <path
          d="M 143 55 Q 180 64.5 217 55 L 214 69.5 Q 180 76 146 69.5 Z"
          fill={mixColors(palette.litBase, palette.midShadowColor, 0.24)}
          stroke={palette.seamStroke}
          strokeWidth="0.88"
        />
        <path
          d="M 143 55 Q 180 64.5 217 55 L 214 69.5 Q 180 76 146 69.5 Z"
          fill={`url(#${uid}_tex)`}
          opacity="0.88"
        />
        {/* Subtle throat AO directly beneath collar band */}
        <path
          d="M 148 70.5 Q 180 77.5 212 70.5"
          fill="none"
          stroke={palette.castShadow}
          strokeWidth="4.6"
          opacity="0.54"
          filter={`url(#${uid}_softBlur)`}
        />
        {renderButton(180, 64.5, 2.75, 'collar-classic')}
        {/* Two-tier directional soft ambient occlusion cast by collar leaves onto chest */}
        <path
          d="M 141 56 C 156 59, 169 62, 177.8 66 L 157 110.5 L 131.5 72.5 Z M 221 56 C 206 59, 193 62, 184.2 66 L 206 110.5 L 230.5 72.5 Z"
          fill={palette.castShadow}
          opacity="0.62"
          filter={`url(#${uid}_softBlur)`}
        />
        <path
          d="M 141 53 C 154.5 56, 166.5 59, 177.2 64 L 156.2 104.5 L 131 69 Z M 220 53 C 206.5 56, 194.5 59, 183.8 64 L 205.2 104.5 L 230 69 Z"
          fill={palette.castShadow}
          opacity="0.38"
          filter={`url(#${uid}_contactBlur)`}
        />
        {/* Left & Right Sculpted Collar Leaves with continuous micro-weave */}
        <path
          d={leftLeafPath}
          fill={`url(#${uid}_collarLit)`}
          stroke={palette.seamStroke}
          strokeWidth="0.88"
          strokeLinejoin="round"
        />
        <path d={leftLeafPath} fill={`url(#${uid}_tex)`} opacity="0.98" />
        <path
          d={rightLeafPath}
          fill={`url(#${uid}_collarLit)`}
          stroke={palette.seamStroke}
          strokeWidth="0.88"
          strokeLinejoin="round"
        />
        <path d={rightLeafPath} fill={`url(#${uid}_tex)`} opacity="0.98" />
        {/* Specular roll highlight along collar crest (stronger on key-lit left leaf) */}
        <path d="M 139.5 53 C 152 55.5, 163 59, 172.5 63.5" fill="none" stroke={palette.foldHighlight} strokeWidth="1.35" strokeLinecap="round" opacity="0.72" />
        <path d="M 220.5 53 C 208 55.5, 197 59, 187.5 63.5" fill="none" stroke={palette.foldHighlight} strokeWidth="1.15" strokeLinecap="round" opacity="0.46" />
        {/* Refined fine topstitching along leaf perimeter */}
        <path d="M 134.8 66 C 142 76, 148 86, 155 97.5 L 171.8 64.2" fill="none" stroke={palette.stitchStroke} strokeWidth="0.48" strokeDasharray="1.4 0.92" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M 225.2 66 C 218 76, 212 86, 205 97.5 L 188.2 64.2" fill="none" stroke={palette.stitchStroke} strokeWidth="0.48" strokeDasharray="1.4 0.92" strokeLinecap="round" strokeLinejoin="round" />
        {isButtonDown && (
          <>
            {renderButton(155.5, 93.2, 2.0, 'bd-left')}
            {renderButton(204.5, 93.2, 2.0, 'bd-right')}
          </>
        )}
      </>
    );
  };

  const renderBackCollar = () => {
    const isMandarin = d.collarStyle === 'mandarin_stand';
    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('collar') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {/* Back collar stand */}
        <path
          d="M 141 50 Q 180 57 219 50 L 221 58.5 Q 180 66.5 139 58.5 Z"
          fill={mixColors(palette.litBase, palette.midShadowColor, 0.2)}
          stroke={palette.seamStroke}
          strokeWidth="0.94"
        />
        <path
          d="M 141 50 Q 180 57 219 50 L 221 58.5 Q 180 66.5 139 58.5 Z"
          fill={`url(#${uid}_tex)`}
          opacity="0.88"
        />
        {!isMandarin ? (
          <>
            <path
              d="M 139 53 Q 180 63 221 53 L 225 69.5 Q 180 78.5 135 69.5 Z"
              fill={palette.castShadow}
              opacity="0.46"
              filter={`url(#${uid}_softBlur)`}
            />
            <path
              d="M 139 48 Q 180 55 221 48 L 225 64.5 Q 180 73.5 135 64.5 Z"
              fill={`url(#${uid}_collarLit)`}
              stroke={palette.seamStroke}
              strokeWidth="0.96"
              strokeLinejoin="round"
            />
            <path
              d="M 139 48 Q 180 55 221 48 L 225 64.5 Q 180 73.5 135 64.5 Z"
              fill={`url(#${uid}_tex)`}
              opacity="0.9"
            />
            <path
              d="M 142 50.5 Q 180 57 218 50.5"
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="1.15"
              strokeLinecap="round"
              opacity="0.56"
            />
            <path
              d="M 137.5 61.5 Q 180 69.5 222.5 61.5"
              fill="none"
              stroke={palette.stitchStroke}
              strokeWidth="0.5"
              strokeDasharray="1.6 1.05"
              strokeLinecap="round"
            />
            {d.collarStyle === 'button_down' && renderButton(180, 57.5, 1.95, 'bd-back')}
          </>
        ) : (
          <>
            <path
              d="M 142 45 Q 180 50.5 218 45 L 220 55.5 Q 180 61.5 140 55.5 Z"
              fill={`url(#${uid}_collarLit)`}
              stroke={palette.seamStroke}
              strokeWidth="0.96"
            />
            <path
              d="M 142 45 Q 180 50.5 218 45 L 220 55.5 Q 180 61.5 140 55.5 Z"
              fill={`url(#${uid}_tex)`}
              opacity="0.9"
            />
          </>
        )}
      </g>
    );
  };

  // Placket vertical buttons along X=180 (last button uses bespoke horizontal buttonhole)
  const placketButtonYs = [108, 152, 196, 240, 284, 328];

  const renderFrontPlacket = () => {
    if (d.placketStyle === 'covered_fly') {
      return (
        <g>
          {/* Soft shadow along concealed fly opening */}
          <rect
            x="171.8"
            y="67"
            width="17.8"
            height="318"
            fill={palette.castShadow}
            opacity="0.34"
            filter={`url(#${uid}_microBlur)`}
          />
          <path
            d="M 171.5 67 L 188.5 67 L 188.5 385.5 Q 180 386, 171.5 385.5 Z"
            fill={mixColors(palette.litBase, palette.highlightColor, 0.2)}
            stroke={palette.seamStroke}
            strokeWidth="0.78"
          />
          <path
            d="M 171.5 67 L 188.5 67 L 188.5 385.5 Q 180 386, 171.5 385.5 Z"
            fill={`url(#${uid}_tex)`}
            opacity="0.88"
          />
          {/* Subtle concealed fly shadow line along opening edge */}
          <line x1="172.6" y1="69" x2="172.6" y2="384" stroke={palette.shadeColor} strokeWidth="0.95" opacity="0.46" />
          <line
            x1="185.4"
            y1="69"
            x2="185.4"
            y2="383"
            stroke={palette.stitchStroke}
            strokeWidth="0.5"
            strokeDasharray="1.6 1.05"
            strokeLinecap="round"
          />
        </g>
      );
    }

    if (d.placketStyle === 'french_front') {
      return (
        <g>
          {/* Seamless French front folded center crease */}
          <line
            x1="180.9"
            y1="68"
            x2="180.9"
            y2="385"
            stroke={palette.foldShadow}
            strokeWidth="2.0"
            opacity="0.52"
            filter={`url(#${uid}_contactBlur)`}
          />
          <line
            x1="179.4"
            y1="68"
            x2="179.4"
            y2="385.5"
            stroke={palette.subtleSeam}
            strokeWidth="0.72"
            opacity="0.72"
          />
          {placketButtonYs.map((y, idx) => (
            <g key={y}>
              {renderButtonhole(180, y, idx !== placketButtonYs.length - 1)}
              {renderButton(180, y, 2.95, `fr-${y}`)}
            </g>
          ))}
        </g>
      );
    }

    // Standard Classic Raised Front Placket with Refined Couture Topstitching
    return (
      <g>
        <rect
          x="172.2"
          y="67"
          width="17.8"
          height="318"
          fill={palette.castShadow}
          opacity="0.28"
          filter={`url(#${uid}_softBlur)`}
        />
        <rect
          x="171.9"
          y="67"
          width="16.8"
          height="318"
          fill={palette.castShadow}
          opacity="0.18"
          filter={`url(#${uid}_contactBlur)`}
        />
        <path
          d="M 171.8 67 L 188.2 67 L 188.2 385.5 Q 180 386, 171.8 385.5 Z"
          fill={mixColors(palette.litBase, palette.highlightColor, 0.22)}
          stroke={palette.subtleSeam}
          strokeWidth="0.68"
        />
        <path
          d="M 171.8 67 L 188.2 67 L 188.2 385.5 Q 180 386, 171.8 385.5 Z"
          fill={`url(#${uid}_tex)`}
          opacity="0.96"
        />
        {/* Crisp double edge harmonized topstitching */}
        <line x1="174.4" y1="70" x2="174.4" y2="383" stroke={palette.stitchStroke} strokeWidth="0.48" strokeDasharray="1.4 0.92" strokeLinecap="round" />
        <line x1="185.6" y1="70" x2="185.6" y2="383" stroke={palette.stitchStroke} strokeWidth="0.48" strokeDasharray="1.4 0.92" strokeLinecap="round" />
        {placketButtonYs.map((y, idx) => (
          <g key={y}>
            {renderButtonhole(180, y, idx !== placketButtonYs.length - 1)}
            {renderButton(180, y, 2.95, `std-${y}`)}
          </g>
        ))}
      </g>
    );
  };

  // Luxury Micro-Weave Cotton Patterns (Poplin, Twill, Egyptian Cotton, Oxford, Linen)
  const renderFabricPattern = () => {
    switch (d.fabricType) {
      case 'twill_herringbone':
        return (
          <pattern id={`${uid}_tex`} width="4.6" height="4.6" patternUnits="userSpaceOnUse">
            <path d="M 0 4.6 L 4.6 0 M -1.15 1.15 L 1.15 -1.15 M 3.45 5.75 L 5.75 3.45" stroke={palette.textureStroke} strokeWidth="0.66" />
            <path d="M 0 2.3 L 2.3 0 M 2.3 4.6 L 4.6 2.3" stroke={palette.foldHighlight} strokeWidth="0.34" opacity="0.58" />
          </pattern>
        );
      case 'oxford_weave':
        return (
          <pattern id={`${uid}_tex`} width="4.0" height="4.0" patternUnits="userSpaceOnUse">
            <rect x="0.15" y="0.15" width="1.55" height="1.55" fill={palette.textureStroke} />
            <rect x="2.1" y="2.1" width="1.55" height="1.55" fill={palette.textureStroke} />
            <line x1="0" y1="2.0" x2="4.0" y2="2.0" stroke={palette.foldHighlight} strokeWidth="0.28" opacity="0.5" />
          </pattern>
        );
      case 'linen_breeze':
        return (
          <pattern id={`${uid}_tex`} width="10" height="8" patternUnits="userSpaceOnUse">
            <line x1="0" y1="2" x2="6.5" y2="2" stroke={palette.textureStroke} strokeWidth="0.56" />
            <line x1="3.5" y1="5.5" x2="10" y2="5.5" stroke={palette.textureStroke} strokeWidth="0.52" />
            <line x1="2.4" y1="0" x2="2.4" y2="5.2" stroke={palette.textureStroke} strokeWidth="0.36" opacity="0.76" />
            <line x1="7.4" y1="2.6" x2="7.4" y2="8" stroke={palette.textureStroke} strokeWidth="0.3" opacity="0.66" />
          </pattern>
        );
      case 'poplin_crisp':
        return (
          <pattern id={`${uid}_tex`} width="3.4" height="3.4" patternUnits="userSpaceOnUse">
            <line x1="0" y1="1.7" x2="3.4" y2="1.7" stroke={palette.textureStroke} strokeWidth="0.5" />
            <line x1="1.7" y1="0" x2="1.7" y2="3.4" stroke={palette.textureStroke} strokeWidth="0.34" opacity="0.74" />
            <rect x="0.3" y="0.3" width="1.0" height="1.0" fill={palette.foldHighlight} opacity="0.44" />
          </pattern>
        );
      case 'egyptian_cotton':
      default:
        return (
          <pattern id={`${uid}_tex`} width="3.6" height="3.6" patternUnits="userSpaceOnUse">
            <path d="M 3.6 0 L 0 0 0 3.6" fill="none" stroke={palette.textureStroke} strokeWidth="0.46" />
            <path d="M 0 3.6 L 3.6 0" stroke={palette.textureStroke} strokeWidth="0.3" opacity="0.56" />
            <rect x="0.65" y="0.65" width="1.15" height="1.15" fill={palette.foldHighlight} opacity="0.38" />
          </pattern>
        );
    }
  };

  const renderBtnGradStops = () => {
    switch (d.buttonType) {
      case 'charcoal_dark':
        return (
          <>
            <stop offset="0%" stopColor="#71717A" />
            <stop offset="45%" stopColor="#27272A" />
            <stop offset="85%" stopColor="#18181B" />
            <stop offset="100%" stopColor="#09090B" />
          </>
        );
      case 'horn_wood':
        return (
          <>
            <stop offset="0%" stopColor="#C88B5E" />
            <stop offset="42%" stopColor="#8A5632" />
            <stop offset="82%" stopColor="#5C361C" />
            <stop offset="100%" stopColor="#3B200E" />
          </>
        );
      case 'navy_matte':
        return (
          <>
            <stop offset="0%" stopColor="#4F79B0" />
            <stop offset="48%" stopColor="#1E3A5F" />
            <stop offset="86%" stopColor="#122640" />
            <stop offset="100%" stopColor="#0A1628" />
          </>
        );
      case 'metal_silver':
        return (
          <>
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="32%" stopColor="#E2E8F0" />
            <stop offset="72%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </>
        );
      case 'pearl_white':
      default:
        return (
          <>
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor="#F8F6F1" />
            <stop offset="72%" stopColor="#E6E4DE" />
            <stop offset="100%" stopColor="#C8C4BA" />
          </>
        );
    }
  };

  const flushTiltDom = useCallback(() => {
    tiltRafRef.current = null;
    const { rx, ry, gx, gy, active } = tiltTargetRef.current;
    if (tiltWrapperRef.current) {
      tiltWrapperRef.current.style.transform = active
        ? `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
        : 'perspective(950px) rotateX(0deg) rotateY(0deg)';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = active ? '1' : '0';
      if (active) {
        glareRef.current.style.background = `radial-gradient(circle 210px at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,248,236,0.14), transparent 72%)`;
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
        rx: -ny * 4.5,
        ry: nx * 5.5,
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

  const currentTorsoPath = viewSide === 'front' ? frontTorsoPath : backTorsoPath;
  const viewBoxStr = animatedBox.map((n) => n.toFixed(1)).join(' ');

  const svgElement = (
    <svg
      ref={svgRef}
      viewBox={viewBoxStr}
      xmlns="http://www.w3.org/2000/svg"
      className={compact ? 'w-full h-full max-h-full' : 'w-full max-w-[305px] sm:max-w-[335px] h-auto'}
      role="img"
      aria-label={`معاينة القميص (${viewSide === 'front' ? 'أمامي' : 'خلفي'}) - ${d.collarName} - ${d.fabricColorName}`}
    >
      <defs>
        {renderFabricPattern()}

        {/* Lightweight Gaussian Blurs for layered ambient occlusion & realistic soft drapery */}
        <filter id={`${uid}_softBlur`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="3.1" />
        </filter>
        <filter id={`${uid}_contactBlur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.05" />
        </filter>
        <filter id={`${uid}_drapeBlur`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="4.8" />
        </filter>
        <filter id={`${uid}_microBlur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.45" />
        </filter>

        {/* Clip paths so soft drapery folds never bleed outside garment edges */}
        <clipPath id={`${uid}_torsoClip`}>
          <path d={currentTorsoPath} />
        </clipPath>
        <clipPath id={`${uid}_leftSleeveClip`}>
          <path d={leftSleevePath} />
        </clipPath>
        <clipPath id={`${uid}_rightSleeveClip`}>
          <path d={rightSleevePath} />
        </clipPath>

        {/* Directional Side-Lit Cylindrical Torso Lighting (calm key light from upper-left) */}
        <linearGradient id={`${uid}_torsoHoriz`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.shadeColor} stopOpacity="0.30" />
          <stop offset="14%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 1.05} />
          <stop offset="36%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.96} />
          <stop offset="60%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="82%" stopColor={palette.shadeColor} stopOpacity="0.30" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.52" />
        </linearGradient>

        {/* Studio Softbox Vertical Falloff */}
        <linearGradient id={`${uid}_torsoVert`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity="0.30" />
          <stop offset="34%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="76%" stopColor={palette.shadeColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.31" />
        </linearGradient>

        {/* Soft Directional Side-Lit Chest Key Light */}
        <radialGradient id={`${uid}_chestGlow`} cx="34%" cy="24%" r="52%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 1.25} />
          <stop offset="52%" stopColor={palette.highlightColor} stopOpacity="0.08" />
          <stop offset="100%" stopColor={palette.litBase} stopOpacity="0" />
        </radialGradient>

        {/* Inner Back Tail Interior Depth */}
        <linearGradient id={`${uid}_innerTailGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.innerNeckDark} />
          <stop offset="100%" stopColor={palette.innerBackTail} />
        </linearGradient>

        {/* Directional Side-Lit Cylindrical Left & Right Sleeve Lighting */}
        <linearGradient id={`${uid}_sleeveLeftGrad`} x1="0%" y1="10%" x2="100%" y2="25%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.65} />
          <stop offset="34%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 1.12} />
          <stop offset="70%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.46" />
        </linearGradient>

        <linearGradient id={`${uid}_sleeveRightGrad`} x1="100%" y1="10%" x2="0%" y2="25%">
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.52" />
          <stop offset="34%" stopColor={palette.shadeColor} stopOpacity="0.22" />
          <stop offset="66%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.68} />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.44" />
        </linearGradient>

        {/* Sculpted Collar 2.5D Directional Roll Sheen */}
        <linearGradient id={`${uid}_collarLit`} x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor={mixColors(palette.litBase, palette.highlightColor, 0.42)} />
          <stop offset="54%" stopColor={palette.litBase} />
          <stop offset="100%" stopColor={mixColors(palette.litBase, palette.midShadowColor, 0.28)} />
        </linearGradient>

        {/* Inner Neck Cavity Shading */}
        <linearGradient id={`${uid}_innerNeckGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.innerNeckDark} />
          <stop offset="58%" stopColor={palette.innerNeckMid} />
          <stop offset="100%" stopColor={palette.innerNeckDark} />
        </linearGradient>

        {/* Dark Espresso Walnut Wood & Matte Antique Bronze Hanger */}
        <linearGradient id={`${uid}_walnutWood`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#574232" />
          <stop offset="48%" stopColor="#3B2B20" />
          <stop offset="100%" stopColor="#241912" />
        </linearGradient>
        <linearGradient id={`${uid}_brassHook`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9C8A70" />
          <stop offset="48%" stopColor="#75654E" />
          <stop offset="100%" stopColor="#4E4233" />
        </linearGradient>

        {/* Soft inner pocket opening ambient occlusion */}
        <linearGradient id={`${uid}_pocketInnerAO`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.castShadow} stopOpacity="0.62" />
          <stop offset="52%" stopColor={palette.foldShadow} stopOpacity="0.26" />
          <stop offset="100%" stopColor={palette.castShadow} stopOpacity="0" />
        </linearGradient>

        {/* Subtle iridescent mother-of-pearl luster overlay */}
        <linearGradient id={`${uid}_mopSheen`} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#F4FAFC" stopOpacity="0.78" />
          <stop offset="35%" stopColor="#FBF4EE" stopOpacity="0.54" />
          <stop offset="68%" stopColor="#E6F2F0" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#DDD4C7" stopOpacity="0.30" />
        </linearGradient>

        {/* 3D Button & Cufflink Gradients */}
        <radialGradient id={`${uid}_btnGrad`} cx="34%" cy="30%" r="70%">
          {renderBtnGradStops()}
        </radialGradient>
        <linearGradient id={`${uid}_cuffMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#E2E8F0" />
          <stop offset="72%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <radialGradient id={`${uid}_cuffInlay`} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="55%" stopColor="#17242E" />
          <stop offset="100%" stopColor="#091117" />
        </radialGradient>

        {/* Soft Studio Ambient Shadow on Dark Emerald Backdrop */}
        <radialGradient id={`${uid}_floorShadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#040D0B" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#061411" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#0E2722" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft Directional Backdrop Cast Shadow onto Dark Emerald Studio Wall */}
      <g opacity="0.44" transform="translate(8, 10)" filter={`url(#${uid}_drapeBlur)`}>
        <path d={currentTorsoPath} fill="#04100D" />
        <path d={leftSleevePath} fill="#04100D" />
        <path d={rightSleevePath} fill="#04100D" />
      </g>

      {/* Grounded Ambient Studio Shadow */}
      <ellipse
        cx="184"
        cy="411"
        rx="102"
        ry="11"
        fill={`url(#${uid}_floorShadow)`}
        opacity="0.56"
      />

      {/* Understated Dark Walnut Hanger (quietly tucked behind collar) */}
      {renderHangerHook()}

      <g>
        {/* 3D Inner Back Shirttail peeking subtly behind the curved front hem */}
        {viewSide === 'front' && (
          <path
            d={innerBackTailPath}
            fill={`url(#${uid}_innerTailGrad)`}
            stroke={palette.seamStroke}
            strokeWidth="0.9"
            opacity="0.92"
          />
        )}

        {/* Left Sculpted Sleeve */}
        <g>
          <path
            d={leftSleevePath}
            fill={palette.litBase}
            stroke={palette.seamStroke}
            strokeWidth="0.98"
            strokeLinejoin="round"
          />
          <path d={leftSleevePath} fill={`url(#${uid}_tex)`} opacity="0.98" />
          <path d={leftSleevePath} fill={`url(#${uid}_sleeveLeftGrad)`} />

          {/* Soft Clipped Sleeve Drapery Folds & Shoulder Cap Shading */}
          <g clipPath={`url(#${uid}_leftSleeveClip)`}>
            {/* Upper shoulder-cap ambient occlusion hugging armscye */}
            <path
              d="M 94 75 C 99 101, 102 127, 100 152"
              fill="none"
              stroke={palette.castShadow}
              strokeWidth="9.0"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.58"
            />
            {/* Inner armhole cast shadow */}
            <path
              d="M 96 144 C 89 166, 80 218, 70 298"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="7.5"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.72"
            />
            {/* Soft shoulder cap highlight */}
            <path
              d="M 88 84 C 75 91, 67 106, 63 130"
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="4.2"
              strokeLinecap="round"
              filter={`url(#${uid}_softBlur)`}
              opacity="0.54"
            />
            {/* Gentle natural elbow bend fold */}
            <path
              d="M 46 198 Q 61 205, 78 200"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="4.8"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.56"
            />
            <path
              d="M 44 206 Q 59 211, 75 206"
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="2.8"
              strokeLinecap="round"
              filter={`url(#${uid}_softBlur)`}
              opacity="0.46"
            />
          </g>
          {renderSleeveDetails('left')}
        </g>

        {/* Right Sculpted Sleeve */}
        <g>
          <path
            d={rightSleevePath}
            fill={palette.litBase}
            stroke={palette.seamStroke}
            strokeWidth="0.98"
            strokeLinejoin="round"
          />
          <path d={rightSleevePath} fill={`url(#${uid}_tex)`} opacity="0.98" />
          <path d={rightSleevePath} fill={`url(#${uid}_sleeveRightGrad)`} />

          <g clipPath={`url(#${uid}_rightSleeveClip)`}>
            <path
              d="M 266 75 C 261 101, 258 127, 260 152"
              fill="none"
              stroke={palette.castShadow}
              strokeWidth="9.0"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.58"
            />
            <path
              d="M 264 144 C 271 166, 280 218, 290 298"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="7.5"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.72"
            />
            <path
              d="M 272 84 C 285 91, 293 106, 297 130"
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="4.2"
              strokeLinecap="round"
              filter={`url(#${uid}_softBlur)`}
              opacity="0.54"
            />
            <path
              d="M 314 198 Q 299 205, 282 200"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="4.8"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.56"
            />
            <path
              d="M 316 206 Q 301 211, 285 206"
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="2.8"
              strokeLinecap="round"
              filter={`url(#${uid}_softBlur)`}
              opacity="0.46"
            />
          </g>
          {renderSleeveDetails('right')}
        </g>

        {/* Main Tailored Torso Body */}
        <g>
          <path
            d={currentTorsoPath}
            fill={palette.litBase}
            stroke={palette.seamStroke}
            strokeWidth="1.02"
            strokeLinejoin="round"
          />
          <path d={currentTorsoPath} fill={`url(#${uid}_tex)`} opacity="0.98" />
          <path d={currentTorsoPath} fill={`url(#${uid}_torsoHoriz)`} />
          <path d={currentTorsoPath} fill={`url(#${uid}_torsoVert)`} />
          <path d={currentTorsoPath} fill={`url(#${uid}_chestGlow)`} />

          {/* Soft Clipped Sculptural Fabric Drapery Folds & Shoulder/Armscye Ambient Occlusion */}
          <g clipPath={`url(#${uid}_torsoClip)`}>
            {/* Shoulder slope ambient occlusion */}
            <path
              d="M 94 75 C 110 67, 126 62, 142 57"
              fill="none"
              stroke={palette.castShadow}
              strokeWidth="8.2"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.46"
            />
            <path
              d="M 266 75 C 250 67, 234 62, 218 57"
              fill="none"
              stroke={palette.castShadow}
              strokeWidth="8.2"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.46"
            />
            {/* Soft armhole/armscye inner ambient occlusion */}
            <path
              d="M 96 77 C 102 102, 105 127, 103 152"
              fill="none"
              stroke={palette.castShadow}
              strokeWidth="7.4"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.54"
            />
            <path
              d="M 264 77 C 258 102, 255 127, 257 152"
              fill="none"
              stroke={palette.castShadow}
              strokeWidth="7.4"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.54"
            />
            {/* Soft underarm tension shadows */}
            <path
              d="M 101 151 C 110 166, 118 184, 121 206"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="7.8"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.78"
            />
            <path
              d="M 259 151 C 250 166, 242 184, 239 206"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="7.8"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.78"
            />
            {/* Waist suppression soft vertical drapery troughs */}
            <path
              d="M 116 224 C 118 262, 116 300, 113 356"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="8.5"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.68"
            />
            <path
              d="M 244 224 C 242 262, 244 300, 247 356"
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="8.5"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.68"
            />
            {/* Subtle specular fabric drape ridges */}
            <path
              d="M 136 270 Q 139 326, 134 374"
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="5.8"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.48"
            />
            <path
              d="M 224 270 Q 221 326, 226 374"
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="5.8"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeBlur)`}
              opacity="0.48"
            />
            {/* Soft forward shoulder yoke shadow beneath seam */}
            {viewSide === 'front' && (
              <>
                <path
                  d="M 96 81.5 Q 120 71.5, 143 64"
                  fill="none"
                  stroke={palette.foldShadow}
                  strokeWidth="3.8"
                  filter={`url(#${uid}_softBlur)`}
                  opacity="0.42"
                />
                <path
                  d="M 264 81.5 Q 240 71.5, 217 64"
                  fill="none"
                  stroke={palette.foldShadow}
                  strokeWidth="3.8"
                  filter={`url(#${uid}_softBlur)`}
                  opacity="0.42"
                />
              </>
            )}
          </g>

          {/* Softly Blended Continuous Armscye Seams + Fine Topstitching (zero harsh shoulder dividers) */}
          <path
            d="M 94 75 C 99 101, 102 127, 100 152"
            fill="none"
            stroke={palette.subtleSeam}
            strokeWidth="0.65"
            opacity="0.58"
          />
          <path
            d="M 97 77 C 102 102, 105 127, 103 151"
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.48"
            strokeDasharray="1.4 0.92"
            strokeLinecap="round"
          />
          <path
            d="M 266 75 C 261 101, 258 127, 260 152"
            fill="none"
            stroke={palette.subtleSeam}
            strokeWidth="0.65"
            opacity="0.58"
          />
          <path
            d="M 263 77 C 258 102, 255 127, 257 151"
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.48"
            strokeDasharray="1.4 0.92"
            strokeLinecap="round"
          />

          {/* Curved Shirttail Bottom Hem Stitch */}
          <path
            d="M 102 355 C 103 365, 114 371.5, 130 376 Q 155 381.5, 180 381.5 Q 205 381.5, 230 376 C 246 371.5, 257 365, 258 355"
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.48"
            strokeDasharray="1.4 0.92"
            strokeLinecap="round"
          />

          {/* Reinforced Bespoke Side-Seam Triangle Gussets */}
          <g>
            <path
              d="M 100 352 L 107.2 357.8 L 100.5 362 Z"
              fill={mixColors(palette.litBase, palette.highlightColor, 0.25)}
              stroke={palette.subtleSeam}
              strokeWidth="0.64"
              strokeLinejoin="round"
            />
            <path
              d="M 100 352 L 107.2 357.8 L 100.5 362 Z"
              fill={`url(#${uid}_tex)`}
              opacity="0.88"
            />
            <path
              d="M 260 352 L 252.8 357.8 L 259.5 362 Z"
              fill={mixColors(palette.litBase, palette.highlightColor, 0.25)}
              stroke={palette.subtleSeam}
              strokeWidth="0.64"
              strokeLinejoin="round"
            />
            <path
              d="M 260 352 L 252.8 357.8 L 259.5 362 Z"
              fill={`url(#${uid}_tex)`}
              opacity="0.88"
            />
          </g>

          {/* FRONT VIEW TAILORING */}
          {viewSide === 'front' ? (
            <>
              {/* Forward-pitched Shoulder Yoke Seams */}
              <path
                d="M 96 79 Q 120 69, 143 61.5"
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.48"
                strokeDasharray="1.4 0.92"
                strokeLinecap="round"
              />
              <path
                d="M 264 79 Q 240 69, 217 61.5"
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.48"
                strokeDasharray="1.4 0.92"
                strokeLinecap="round"
              />

              {/* Front Placket & Buttons */}
              {renderFrontPlacket()}

              {/* Chest Pocket(s) */}
              {renderPocket()}
            </>
          ) : (
            /* BACK VIEW TAILORING: Split Shoulder Yoke, Locker Loop & Back Pleats */
            <g>
              <path
                d="M 97 97.6 Q 138 90.6, 180 96.1 Q 222 90.6, 263 97.6"
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth="3.6"
                filter={`url(#${uid}_softBlur)`}
                opacity="0.4"
              />
              <path
                d="M 97 96 Q 138 89, 180 94.5 Q 222 89, 263 96"
                fill="none"
                stroke={palette.seamStroke}
                strokeWidth="0.88"
              />
              <path
                d="M 98 93.2 Q 138 86.2, 180 91.7 Q 222 86.2, 262 93.2"
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.5"
                strokeDasharray="1.6 1.05"
                strokeLinecap="round"
              />
              {/* Center split yoke bias seam */}
              <line x1="180" y1="62" x2="180" y2="94.5" stroke={palette.subtleSeam} strokeWidth="0.68" />
              {/* Tailored Fabric Locker Loop */}
              <path
                d="M 176.2 94.5 C 176.2 88, 183.8 88, 183.8 94.5"
                fill="none"
                stroke={palette.seamStroke}
                strokeWidth="2.0"
                strokeLinecap="round"
              />
              <path
                d="M 176.2 94.5 C 176.2 88, 183.8 88, 183.8 94.5"
                fill="none"
                stroke={palette.highlightColor}
                strokeWidth="0.78"
                strokeLinecap="round"
              />
              {/* Twin Tailored Shoulder Pleats + Soft Drape Shadows */}
              <path d="M 129 94 L 127 146" stroke={palette.subtleSeam} strokeWidth="0.9" strokeLinecap="round" />
              <path
                d="M 131.5 95 C 130 122, 130 146, 129 178"
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth="5"
                filter={`url(#${uid}_drapeBlur)`}
                opacity="0.58"
              />
              <path d="M 231 94 L 233 146" stroke={palette.subtleSeam} strokeWidth="0.9" strokeLinecap="round" />
              <path
                d="M 228.5 95 C 230 122, 230 146, 231 178"
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth="5"
                filter={`url(#${uid}_drapeBlur)`}
                opacity="0.58"
              />
              <path
                d="M 180 98 L 180 164"
                stroke={palette.foldHighlight}
                strokeWidth="4.5"
                filter={`url(#${uid}_drapeBlur)`}
                opacity="0.45"
              />
            </g>
          )}
        </g>

        {/* Sleeve Cuffs */}
        {renderCuff('left')}
        {renderCuff('right')}

        {/* Collar (Front or Back) */}
        {viewSide === 'front' ? renderFrontCollar() : renderBackCollar()}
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

  const lightingBackdropClass =
    lighting === 'warm'
      ? 'bg-[radial-gradient(ellipse_at_24%_20%,_#1F4538_0%,_#16362F_48%,_#0E2722_100%)] border border-[#2C584A]/85 shadow-[inset_0_1px_0_rgba(255,244,218,0.07),0_14px_30px_-14px_rgba(4,16,13,0.55)]'
      : lighting === 'bright'
      ? 'bg-[radial-gradient(ellipse_at_24%_20%,_#225247_0%,_#16362F_50%,_#0E2722_100%)] border border-[#2D5E52]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_14px_30px_-14px_rgba(4,16,13,0.55)]'
      : 'bg-[radial-gradient(ellipse_at_24%_20%,_#1C453C_0%,_#16362F_46%,_#0E2722_100%)] border border-[#255046]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_14px_30px_-14px_rgba(4,16,13,0.55)]';

  return (
    <div className={`w-full select-none space-y-2.5 ${className}`}>
      {/* Clean Royal Dark Emerald Studio Display Frame (#0E2722 -> #16362F), zero text/logos */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`relative w-full flex items-center justify-center overflow-hidden rounded-2xl py-3.5 px-2 transition-colors duration-200 ${lightingBackdropClass}`}
      >
        {/* Calm directional side studio lighting beam & subtle peripheral vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(122deg,rgba(255,255,255,0.065)_0%,rgba(255,255,255,0.015)_36%,rgba(5,16,13,0.22)_100%)]"
        />
        {/* Subtle interactive studio radial highlight on desktop hover */}
        <div
          ref={glareRef}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{ opacity: 0 }}
        />
        <div
          ref={tiltWrapperRef}
          className="relative z-10 w-full flex items-center justify-center transition-transform duration-200 ease-out will-change-transform"
          style={{ transform: 'perspective(950px) rotateX(0deg) rotateY(0deg)' }}
        >
          {svgElement}
        </div>
      </div>

      {/* Interactive Atelier Studio Controls (when enabled in studio/design modals) */}
      {showStudioControls && (
        <div className="space-y-2 pt-2 border-t border-[#C9B99B]/75 dark:border-[#2E4249]">
          {/* Row 1: Front/Back + Zoom Presets */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            {/* View Angle Switcher */}
            <div
              className="inline-flex items-center rounded-xl bg-[#DDD0B8]/85 dark:bg-[#0D1820] p-0.5 border border-[#C9B99B] dark:border-[#2A3F47]"
              role="group"
              aria-label="زاوية معاينة القميص"
            >
              <button
                type="button"
                onClick={() => setViewSide('front')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  viewSide === 'front'
                    ? 'bg-[#F9F3E6] dark:bg-[#1E333C] text-[#154A52] dark:text-[#F0B173] shadow-xs'
                    : 'text-[#4F565B] dark:text-[#93A1AA] hover:text-[#171C20] dark:hover:text-white'
                }`}
              >
                أمامي
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewSide('back');
                  if (zoom === 'pocket') setZoom('fit');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  viewSide === 'back'
                    ? 'bg-[#F9F3E6] dark:bg-[#1E333C] text-[#154A52] dark:text-[#F0B173] shadow-xs'
                    : 'text-[#4F565B] dark:text-[#93A1AA] hover:text-[#171C20] dark:hover:text-white'
                }`}
              >
                خلفي
              </button>
            </div>

            {/* Zoom Area Presets */}
            <div
              className="inline-flex items-center gap-0.5 rounded-xl bg-[#DDD0B8]/85 dark:bg-[#0D1820] p-0.5 border border-[#C9B99B] dark:border-[#2A3F47]"
              role="group"
              aria-label="تكبير أجزاء القميص"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[#666B6E] dark:text-[#7E909A] mx-1 shrink-0" />
              {(['fit', 'collar', 'pocket', 'cuffs'] as ShirtPreviewZoom[]).map((z) => {
                const disabled = z === 'pocket' && viewSide === 'back';
                return (
                  <button
                    key={z}
                    type="button"
                    disabled={disabled}
                    onClick={() => setZoom(z)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                      zoom === z
                        ? 'bg-[#F9F3E6] dark:bg-[#1E333C] text-[#154A52] dark:text-[#F0B173] shadow-xs cursor-pointer'
                        : disabled
                        ? 'text-[#857862]/60 dark:text-[#4F616B] cursor-not-allowed'
                        : 'text-[#4F565B] dark:text-[#93A1AA] hover:text-[#171C20] dark:hover:text-white cursor-pointer'
                    }`}
                  >
                    {VIEWBOX_PRESETS[z].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Studio Lighting + Hanger Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              className="inline-flex items-center gap-0.5 rounded-xl bg-[#DDD0B8]/85 dark:bg-[#0D1820] p-0.5 border border-[#C9B99B] dark:border-[#2A3F47]"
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
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                      lighting === opt.id
                        ? 'bg-[#F9F3E6] dark:bg-[#1E333C] text-[#154A52] dark:text-[#F0B173] shadow-xs'
                        : 'text-[#4F565B] dark:text-[#93A1AA] hover:text-[#171C20] dark:hover:text-white'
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
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  hangerVisible
                    ? 'bg-[#CC7233]/12 dark:bg-[#E5944D]/18 border-[#CC7233]/50 dark:border-[#E5944D]/50 text-[#9E4F1B] dark:text-[#F0B173]'
                    : 'bg-[#DDD0B8]/60 dark:bg-[#0D1820] border-[#C9B99B] dark:border-[#2A3F47] text-[#4F565B] dark:text-[#93A1AA]'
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
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-[#C9B99B] dark:border-[#2A3F47] bg-[#F9F3E6] dark:bg-[#0D1820] text-[11px] font-bold text-[#4F565B] dark:text-[#93A1AA] hover:text-[#171C20] dark:hover:text-white whitespace-nowrap transition-colors cursor-pointer"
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

export const ShirtPreviewSVG = React.memo(ShirtPreviewSVGComponent);
