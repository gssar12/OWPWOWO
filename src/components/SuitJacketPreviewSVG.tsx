import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Flame, RotateCw, Shirt, Sparkles, Sun, ZoomIn } from 'lucide-react';
import { SuitJacketDesignDetails } from '../types';
import { normalizeSuitJacketDesign } from '../data/suitOptions';

export type SuitJacketPreviewViewSide = 'front' | 'back';
export type SuitJacketPreviewZoom = 'fit' | 'lapel' | 'front' | 'cuffs';
export type SuitJacketPreviewLighting = 'natural' | 'warm' | 'bright';

export interface SuitJacketPreviewSVGProps {
  design?: Partial<SuitJacketDesignDetails> | null;
  compact?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  showStudioControls?: boolean;
  initialViewSide?: SuitJacketPreviewViewSide;
  initialZoom?: SuitJacketPreviewZoom;
  initialLighting?: SuitJacketPreviewLighting;
  showHanger?: boolean;
}

const VIEWBOX_PRESETS: Record<
  SuitJacketPreviewZoom,
  { box: [number, number, number, number]; label: string }
> = {
  fit: { box: [0, 0, 340, 430], label: 'كامل' },
  lapel: { box: [76, 26, 188, 174], label: 'اللفّة والصدر' },
  front: { box: [62, 162, 216, 212], label: 'الأزرار والجيوب' },
  cuffs: { box: [0, 218, 340, 146], label: 'أطراف الكم' },
};

const LIGHTING_OPTIONS: Array<{
  id: SuitJacketPreviewLighting;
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

const SuitJacketPreviewSVGComponent: React.FC<SuitJacketPreviewSVGProps> = ({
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
  const uid = `jacket_${rawUid || 'svg'}`;

  const [viewSide, setViewSide] = useState<SuitJacketPreviewViewSide>(initialViewSide);
  const [zoom, setZoom] = useState<SuitJacketPreviewZoom>(initialZoom);
  const [lighting, setLighting] = useState<SuitJacketPreviewLighting>(initialLighting);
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

  const d = useMemo(() => normalizeSuitJacketDesign(design), [design]);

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
      ? mixColors(litBase, '#020617', 0.42)
      : mixColors(litBase, coolShadowTarget, isVeryLight ? 0.14 : 0.22);

    const deepShadeColor = isDark
      ? mixColors(litBase, '#000000', 0.64)
      : mixColors(litBase, coolShadowTarget, isVeryLight ? 0.28 : 0.38);

    const lapelColor = isDark
      ? mixColors(litBase, highlightTarget, 0.08)
      : mixColors(litBase, highlightTarget, 0.06);

    const highlightColor = isDark
      ? mixColors(litBase, highlightTarget, 0.18)
      : mixColors(litBase, highlightTarget, lighting === 'bright' ? 0.56 : 0.44);

    const seamStroke = isDark
      ? mixColors(litBase, '#E2E8F0', 0.34)
      : mixColors(litBase, '#0F172A', isVeryLight ? 0.36 : 0.48);

    const subtleSeam = isDark
      ? mixColors(litBase, '#E2E8F0', 0.18)
      : mixColors(litBase, '#0F172A', isVeryLight ? 0.2 : 0.28);

    const stitchStroke = isDark
      ? 'rgba(241,245,249,0.34)'
      : isVeryLight
      ? 'rgba(51,65,85,0.45)'
      : 'rgba(15,23,42,0.35)';

    const foldShadow = isDark
      ? 'rgba(0,0,0,0.5)'
      : isVeryLight
      ? 'rgba(15,23,42,0.11)'
      : 'rgba(15,23,42,0.21)';

    const foldHighlight = isDark
      ? 'rgba(255,255,255,0.1)'
      : 'rgba(255,255,255,0.44)';

    const textureStroke = isDark
      ? 'rgba(255,255,255,0.085)'
      : 'rgba(15,23,42,0.07)';

    const buttonFill = isDark ? '#1E293B' : '#3E3228';
    const buttonHighlight = isDark ? '#94A3B8' : '#856F5B';
    const buttonRim = isDark ? '#64748B' : '#241B14';

    const tieBase = isDark ? '#8B3A1B' : '#1E2B33';
    const tieDark = isDark ? '#4F1D0A' : '#0B2B30';
    const tieLight = isDark ? '#B95A33' : '#256F7A';

    const sheenIntensity =
      lighting === 'bright'
        ? isDark
          ? 0.26
          : 0.3
        : lighting === 'warm'
        ? isDark
          ? 0.19
          : 0.23
        : isDark
        ? 0.21
        : 0.25;

    return {
      litBase,
      isDark,
      isVeryLight,
      shadeColor,
      deepShadeColor,
      lapelColor,
      highlightColor,
      seamStroke,
      subtleSeam,
      stitchStroke,
      foldShadow,
      foldHighlight,
      textureStroke,
      buttonFill,
      buttonHighlight,
      buttonRim,
      tieBase,
      tieDark,
      tieLight,
      sheenIntensity,
    };
  }, [d.fabricColor, lighting]);

  // Anatomical Savile-Row Suit Geometry in 340x430 (Center X = 170)
  const cx = 170;
  const isDouble = d.buttonStyle === 'double_breasted';
  const isWideOpenFront = d.frontOpeningStyle === 'wide_open_casual';
  const isStraightFront = d.frontOpeningStyle === 'straight_classic';

  const lapelJoinY = isDouble
    ? 248
    : d.buttonStyle === 'single_3btn'
    ? 176
    : d.buttonStyle === 'single_1btn'
    ? 234
    : 208;

  const buttonPositions = useMemo(() => {
    if (d.buttonStyle === 'double_breasted') {
      return [
        { x: 147, y: 222 },
        { x: 193, y: 222 },
        { x: 147, y: 258 },
        { x: 193, y: 258 },
        { x: 147, y: 294 },
        { x: 193, y: 294 },
      ];
    }
    if (d.buttonStyle === 'single_1btn') {
      return [{ x: 166.5, y: 244 }];
    }
    if (d.buttonStyle === 'single_3btn') {
      return [
        { x: 166.5, y: 192 },
        { x: 166.5, y: 230 },
        { x: 166.5, y: 268 },
      ];
    }
    return [
      { x: 166.5, y: 222 },
      { x: 166.5, y: 264 },
    ];
  }, [d.buttonStyle]);

  const sleeveButtonYs = useMemo(() => {
    switch (d.sleeveStyle) {
      case 'plain_minimal':
        return [];
      case 'buttons_3_classic':
        return [240, 250, 260];
      case 'surgeon_cuffs':
      case 'buttons_4_kissing':
      default:
        return [236, 243.2, 250.4, 257.6];
    }
  }, [d.sleeveStyle]);

  // Tailored Front Torso Silhouette (shoulders X=70..270 -> armscye -> suppressed waist X=91..249 -> skirt X=78..262)
  const frontTorsoPath = isDouble
    ? `
      M 134 52
      L 82 65
      C 71 67, 67 73, 68 83
      C 77 104, 86 124, 92 146
      C 95 178, 95 212, 91 242
      C 88 278, 82 320, 78 360
      Q 170 370, 262 360
      C 258 320, 252 278, 249 242
      C 245 212, 245 178, 248 146
      C 254 124, 263 104, 272 83
      C 273 73, 269 67, 258 65
      L 206 52
      L ${cx} ${lapelJoinY}
      Z
    `
    : isStraightFront
    ? `
      M 134 52
      L 82 65
      C 71 67, 67 73, 68 83
      C 77 104, 86 124, 92 146
      C 95 178, 95 212, 91 242
      C 88 278, 82 320, 78 360
      L 167 360
      L ${cx} 355
      L 173 360
      L 262 360
      C 258 320, 252 278, 249 242
      C 245 212, 245 178, 248 146
      C 254 124, 263 104, 272 83
      C 273 73, 269 67, 258 65
      L 206 52
      L ${cx} ${lapelJoinY}
      Z
    `
    : isWideOpenFront
    ? `
      M 134 52
      L 82 65
      C 71 67, 67 73, 68 83
      C 77 104, 86 124, 92 146
      C 95 178, 95 212, 91 242
      C 88 278, 82 316, 78 352
      Q 118 371, 149 362
      Q 165 326, ${cx} 292
      Q 175 326, 191 362
      Q 222 371, 262 352
      C 258 316, 252 278, 249 242
      C 245 212, 245 178, 248 146
      C 254 124, 263 104, 272 83
      C 273 73, 269 67, 258 65
      L 206 52
      L ${cx} ${lapelJoinY}
      Z
    `
    : `
      M 134 52
      L 82 65
      C 71 67, 67 73, 68 83
      C 77 104, 86 124, 92 146
      C 95 178, 95 212, 91 242
      C 88 278, 82 316, 78 352
      Q 122 370, 158 362
      L ${cx} 344
      L 182 362
      Q 218 370, 262 352
      C 258 316, 252 278, 249 242
      C 245 212, 245 178, 248 146
      C 254 124, 263 104, 272 83
      C 273 73, 269 67, 258 65
      L 206 52
      L ${cx} ${lapelJoinY}
      Z
    `;

  const backTorsoPath = `
    M 134 50
    L 82 64
    C 71 66, 67 73, 68 83
    C 77 104, 86 124, 92 146
    C 95 178, 95 212, 91 242
    C 88 278, 82 320, 78 360
    Q ${cx} 368, 262 360
    C 258 320, 252 278, 249 242
    C 245 212, 245 178, 248 146
    C 254 124, 263 104, 272 83
    C 273 73, 269 66, 258 64
    L 206 50
    Q ${cx} 56, 134 50
    Z
  `;

  // Sculpted Roped Shoulder Sleeves with Forearm Taper
  const leftSleevePath = `
    M 70 72
    C 56 80, 48 104, 43 136
    C 37 178, 32 228, 29 269
    L 66 276
    C 71 224, 78 176, 86 144
    L 92 134
    C 86 112, 78 92, 70 72
    Z
  `;

  const rightSleevePath = `
    M 270 72
    C 284 80, 292 104, 297 136
    C 303 178, 308 228, 311 269
    L 274 276
    C 269 224, 262 176, 254 144
    L 248 134
    C 254 112, 262 92, 270 72
    Z
  `;

  const renderHornButton = (bx: number, by: number, r = 4.6, key?: React.Key) => (
    <g key={key ?? `jbtn-${bx}-${by}`}>
      <ellipse cx={bx + 0.55} cy={by + 1.25} rx={r + 0.5} ry={r + 0.25} fill="rgba(15,23,42,0.3)" />
      <circle cx={bx} cy={by} r={r} fill={`url(#${uid}_btnGrad)`} stroke={palette.buttonRim} strokeWidth="0.8" />
      <circle cx={bx} cy={by} r={r * 0.68} fill="none" stroke={palette.buttonHighlight} strokeWidth="0.5" opacity="0.6" />
      <ellipse
        cx={bx - r * 0.28}
        cy={by - r * 0.28}
        rx={r * 0.25}
        ry={r * 0.14}
        transform={`rotate(-25 ${bx - r * 0.28} ${by - r * 0.28})`}
        fill="#FFFFFF"
        opacity="0.46"
      />
      <circle cx={bx - r * 0.23} cy={by - r * 0.23} r={Math.max(0.4, r * 0.12)} fill={palette.buttonRim} />
      <circle cx={bx + r * 0.23} cy={by - r * 0.23} r={Math.max(0.4, r * 0.12)} fill={palette.buttonRim} />
      <circle cx={bx - r * 0.23} cy={by + r * 0.23} r={Math.max(0.4, r * 0.12)} fill={palette.buttonRim} />
      <circle cx={bx + r * 0.23} cy={by + r * 0.23} r={Math.max(0.4, r * 0.12)} fill={palette.buttonRim} />
      <line
        x1={bx - r * 0.23}
        y1={by - r * 0.23}
        x2={bx + r * 0.23}
        y2={by + r * 0.23}
        stroke={palette.isDark ? '#E2E8F0' : '#D6CFC2'}
        strokeWidth="0.5"
        opacity="0.78"
      />
      <line
        x1={bx + r * 0.23}
        y1={by - r * 0.23}
        x2={bx - r * 0.23}
        y2={by + r * 0.23}
        stroke={palette.isDark ? '#E2E8F0' : '#D6CFC2'}
        strokeWidth="0.5"
        opacity="0.78"
      />
    </g>
  );

  const renderHanger = () => {
    if (!hangerVisible) return null;
    return (
      <g>
        {/* Brushed Brass Hook */}
        <path
          d={`M ${cx} 35 L ${cx} 25 C ${cx} 21, ${cx - 6.5} 19, ${cx - 6.5} 14.5 C ${cx - 6.5} 10, ${cx - 2.5} 7.5, ${cx + 1.5} 7.5 C ${cx + 5.5} 7.5, ${cx + 8.5} 11, ${cx + 7.5} 15 C ${cx + 7} 17, ${cx + 5} 17.8, ${cx + 3.8} 17.2`}
          fill="none"
          stroke={`url(#${uid}_brassHook)`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <rect x={cx - 4} y="32" width="8" height="5" rx="1.5" fill={`url(#${uid}_brassHook)`} stroke="#78350F" strokeWidth="0.6" />
        {/* Broad Sculpted Walnut Coat Hanger */}
        <path
          d={`M ${cx} 36 C 142 36.5, 102 52, 68 74 C 65 76.5, 67 82, 73 81 C 106 67, 140 53, ${cx} 53 C 200 53, 234 67, 267 81 C 273 82, 275 76.5, 272 74 C 238 52, 198 36.5, ${cx} 36 Z`}
          fill={`url(#${uid}_walnutWood)`}
          stroke="#27160C"
          strokeWidth="0.95"
        />
        <path
          d={`M 78 72 C 110 53, 144 40, ${cx} 39.5 C 196 40, 230 53, 262 72`}
          fill="none"
          stroke="rgba(255,235,210,0.28)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </g>
    );
  };

  const renderLapelsAndCollar = () => {
    const isShawl = d.collarStyle === 'shawl_lapel';
    const isPeak = d.collarStyle === 'peak_lapel';

    const leftLapelPath = isShawl
      ? `M 134 52 C 116 88, 112 144, 130 184 C 143 206, 158 220, ${cx} ${lapelJoinY} L 137 56 Z`
      : isPeak
      ? `M 134 52 L 116 78 L 131 94 L 99 84 L 122 166 L ${cx} ${lapelJoinY} L 139 56 Z`
      : `M 134 52 L 114 82 L 132 95 L 109 111 L 126 172 L ${cx} ${lapelJoinY} L 139 56 Z`;

    const rightLapelPath = isShawl
      ? `M 206 52 C 224 88, 228 144, 210 184 C 197 206, 182 220, ${cx} ${lapelJoinY} L 203 56 Z`
      : isPeak
      ? `M 206 52 L 224 78 L 209 94 L 241 84 L 218 166 L ${cx} ${lapelJoinY} L 201 56 Z`
      : `M 206 52 L 226 82 L 208 95 L 231 111 L 214 172 L ${cx} ${lapelJoinY} L 201 56 Z`;

    const leftStitchPath = isShawl
      ? `M 134 58 C 119 92, 115 144, 132 182 C 144 202, 157 215, ${cx - 3} ${lapelJoinY - 4}`
      : isPeak
      ? `M 118 79 L 133 94 L 103 86 L 125 164 L ${cx - 3} ${lapelJoinY - 4}`
      : `M 117 82 L 134 95 L 112 111 L 128 170 L ${cx - 3} ${lapelJoinY - 4}`;

    const rightStitchPath = isShawl
      ? `M 206 58 C 221 92, 225 144, 208 182 C 196 202, 183 215, ${cx + 3} ${lapelJoinY - 4}`
      : isPeak
      ? `M 222 79 L 207 94 L 237 86 L 215 164 L ${cx + 3} ${lapelJoinY - 4}`
      : `M 223 82 L 206 95 L 228 111 L 212 170 L ${cx + 3} ${lapelJoinY - 4}`;

    return (
      <g>
        {/* Soft Under-Lapel Cast Shadows Onto Jacket Chest */}
        <path d={leftLapelPath} transform="translate(-2.5, 3)" fill={palette.foldShadow} opacity="0.55" />
        <path d={rightLapelPath} transform="translate(2.5, 3)" fill={palette.foldShadow} opacity="0.55" />

        {/* Left & Right Sculpted Lapels */}
        <path
          d={leftLapelPath}
          fill={`url(#${uid}_lapelGrad)`}
          stroke={palette.seamStroke}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path d={leftLapelPath} fill={`url(#${uid}_weave)`} opacity="0.58" />

        <path
          d={rightLapelPath}
          fill={`url(#${uid}_lapelGrad)`}
          stroke={palette.seamStroke}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path d={rightLapelPath} fill={`url(#${uid}_weave)`} opacity="0.58" />

        {/* Subtle Satin Grosgrain Sheen on Shawl Evening Lapel */}
        {isShawl && (
          <>
            <path d={leftLapelPath} fill={`url(#${uid}_shawlSheen)`} opacity="0.5" />
            <path d={rightLapelPath} fill={`url(#${uid}_shawlSheen)`} opacity="0.5" />
          </>
        )}

        {/* Gorged Seam Hint + Subtle Melton Shadow on Notch/Peak */}
        {!isShawl && (
          <>
            <line x1="131" y1="94.8" x2="141" y2="91.8" stroke={palette.foldShadow} strokeWidth="1.4" opacity="0.65" />
            <line x1="209" y1="94.8" x2="199" y2="91.8" stroke={palette.foldShadow} strokeWidth="1.4" opacity="0.65" />
            <line x1="131" y1="94" x2="141" y2="91" stroke={palette.subtleSeam} strokeWidth="0.95" />
            <line x1="209" y1="94" x2="199" y2="91" stroke={palette.subtleSeam} strokeWidth="0.95" />
          </>
        )}

        {/* Sculpted Lapel Roll Ridge Catchlight */}
        <path
          d={`M 136 60 Q 134 128, ${cx - 3.5} ${lapelJoinY - 8}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.65"
        />
        <path
          d={`M 204 60 Q 206 128, ${cx + 3.5} ${lapelJoinY - 8}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Hand AMF Pick-Stitching */}
        <path d={leftStitchPath} fill="none" stroke={palette.stitchStroke} strokeWidth="0.72" strokeDasharray="1.8 1.8" />
        <path d={rightStitchPath} fill="none" stroke={palette.stitchStroke} strokeWidth="0.72" strokeDasharray="1.8 1.8" />

        {/* Worked Milanese Lapel Boutonniere Keyhole on Wearer's Left Lapel */}
        {!isShawl && (
          <g>
            <line x1="211.5" y1="118.2" x2="221.5" y2="115.4" stroke={palette.deepShadeColor} strokeWidth="1.9" strokeLinecap="round" />
            <circle cx="221.4" cy="115.4" r="1.45" fill={palette.deepShadeColor} stroke={palette.stitchStroke} strokeWidth="0.55" />
            <line x1="211.5" y1="118.2" x2="220.4" y2="115.7" stroke={palette.stitchStroke} strokeWidth="0.95" strokeDasharray="1.1 0.7" strokeLinecap="round" />
            <line x1="211.4" y1="116.8" x2="212.1" y2="119.5" stroke={palette.stitchStroke} strokeWidth="0.85" strokeLinecap="round" />
          </g>
        )}
      </g>
    );
  };

  const renderPockets = () => {
    const breast =
      d.pocketStyle === 'patch_casual' ? (
        <g>
          <path
            d="M 196 157 L 233 154 L 233 190 Q 214.5 198 196 190 Z"
            transform="translate(1, 2)"
            fill={palette.foldShadow}
            opacity="0.55"
          />
          <path
            d="M 196 156 L 233 153 L 233 189 Q 214.5 197 196 189 Z"
            fill={palette.litBase}
            stroke={palette.seamStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M 196 156 L 233 153 L 233 189 Q 214.5 197 196 189 Z"
            fill={`url(#${uid}_weave)`}
            opacity="0.7"
          />
          <path
            d="M 198.5 159 L 230.5 156.5 L 230.5 186.5 Q 214.5 193.5 198.5 186.5 Z"
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.72"
            strokeDasharray="1.9 1.7"
          />
        </g>
      ) : (
        /* Curved Barchetta Breast Welt + Hand-Rolled Silk Pocket Square */
        <g>
          {/* Three-Peak Silk Pocket Square with Hand-Rolled Edge Trim */}
          <path
            d="M 199.5 160.2 L 207 148 L 214 156.2 L 220.2 145.5 L 227 153.8 L 230.2 150.5 L 231.5 155.2 Z"
            fill="#FCFBF7"
            stroke={palette.seamStroke}
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <path d="M 207 148 L 212.5 157.5 L 214 156.2 Z" fill="#E2E8F0" opacity="0.58" />
          <path d="M 214 156.2 L 220.2 145.5 L 225.2 154.5 Z" fill="#CBD5E1" opacity="0.55" />
          {/* Delicate Gold/Silk Rolled Hem Catchlight */}
          <path
            d="M 201 158.5 L 207 149.2 L 213.8 156.8 L 220.2 146.8 L 226.8 154.2"
            fill="none"
            stroke="#D99B26"
            strokeWidth="0.55"
            opacity="0.72"
            strokeLinejoin="round"
          />
          {/* Welt shadow + curved barchetta lip */}
          <path
            d="M 195 162 Q 215 158 234 154 L 234 162 Q 215 166 195 170 Z"
            fill={palette.foldShadow}
            opacity="0.55"
          />
          <path
            d="M 195 160 Q 215 156.5 234 152.5 L 234 159.5 Q 215 163.5 195 167 Z"
            fill={mixColors(palette.litBase, palette.highlightColor, 0.22)}
            stroke={palette.seamStroke}
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path d="M 197 161.5 Q 215 158 232 154.5" fill="none" stroke={palette.foldHighlight} strokeWidth="0.7" />
          {/* Hand-sewn barchetta corner bar-tacks */}
          <line x1="195.8" y1="159.5" x2="195.8" y2="167.2" stroke={palette.seamStroke} strokeWidth="1.25" strokeLinecap="round" />
          <line x1="233.2" y1="152" x2="233.2" y2="159.8" stroke={palette.seamStroke} strokeWidth="1.25" strokeLinecap="round" />
        </g>
      );

    if (d.pocketStyle === 'patch_casual') {
      return (
        <g>
          {breast}
          {/* Left & Right Lower Hip Patch Pockets */}
          {[
            { x1: 96, x2: 141 },
            { x1: 199, x2: 244 },
          ].map((p, idx) => {
            const mx = (p.x1 + p.x2) / 2;
            const path = `M ${p.x1} 262 L ${p.x2} 262 L ${p.x2} 314 Q ${mx} 324, ${p.x1} 314 Z`;
            const stitch = `M ${p.x1 + 3} 265 L ${p.x2 - 3} 265 L ${p.x2 - 3} 311.5 Q ${mx} 320, ${p.x1 + 3} 311.5 Z`;
            return (
              <g key={idx}>
                <path d={path} transform="translate(0, 2.5)" fill={palette.foldShadow} opacity="0.55" />
                <path d={path} fill={palette.litBase} stroke={palette.seamStroke} strokeWidth="1.25" strokeLinejoin="round" />
                <path d={path} fill={`url(#${uid}_weave)`} opacity="0.7" />
                <path d={stitch} fill="none" stroke={palette.stitchStroke} strokeWidth="0.78" strokeDasharray="2.2 1.8" />
                <line x1={p.x1} y1={264} x2={p.x1 + 4} y2={264} stroke={palette.seamStroke} strokeWidth="1.5" strokeLinecap="round" />
                <line x1={p.x2 - 4} y1={264} x2={p.x2} y2={264} stroke={palette.seamStroke} strokeWidth="1.5" strokeLinecap="round" />
              </g>
            );
          })}
        </g>
      );
    }

    if (d.pocketStyle === 'besom_jetted') {
      return (
        <g>
          {breast}
          {[
            { x: 96, w: 46 },
            { x: 198, w: 46 },
          ].map((p, idx) => (
            <g key={idx}>
              <rect x={p.x} y="261" width={p.w} height="7" rx="1.6" fill={palette.foldShadow} opacity="0.52" />
              <rect x={p.x} y="262" width={p.w} height="6" rx="1.6" fill={palette.deepShadeColor} stroke={palette.seamStroke} strokeWidth="1.1" />
              <line x1={p.x + 2} y1="263.2" x2={p.x + p.w - 2} y2="263.2" stroke={palette.foldHighlight} strokeWidth="0.65" />
              <line x1={p.x + 1} y1="260.5" x2={p.x + 1} y2="269" stroke={palette.seamStroke} strokeWidth="1.3" />
              <line x1={p.x + p.w - 1} y1="260.5" x2={p.x + p.w - 1} y2="269" stroke={palette.seamStroke} strokeWidth="1.3" />
            </g>
          ))}
        </g>
      );
    }

    // flap_welt (+ Savile Row Right Ticket Pocket Accent)
    return (
      <g>
        {breast}
        {/* Bespoke Ticket Pocket Welt above Right Hip Pocket */}
        <g>
          <path d="M 96 244 L 125 244 L 124 252 Q 110.5 254.5, 97 252 Z" transform="translate(0, 1.8)" fill={palette.foldShadow} opacity="0.46" />
          <line x1="96.5" y1="242.8" x2="124.5" y2="242.8" stroke={palette.deepShadeColor} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M 96 244 L 125 244 L 124 251.5 Q 110.5 254, 97 251.5 Z" fill={palette.lapelColor} stroke={palette.seamStroke} strokeWidth="1" strokeLinejoin="round" />
          <path d="M 98 245.5 L 98.8 250 Q 110.5 252, 122.2 250 L 123 245.5" fill="none" stroke={palette.stitchStroke} strokeWidth="0.6" strokeDasharray="1.6 1.5" />
        </g>
        {[
          { x1: 95, x2: 142 },
          { x1: 198, x2: 245 },
        ].map((p, idx) => {
          const mx = (p.x1 + p.x2) / 2;
          const flap = `M ${p.x1} 262 L ${p.x2} 262 L ${p.x2 - 1.5} 280 Q ${mx} 285, ${p.x1 + 1.5} 280 Z`;
          return (
            <g key={idx}>
              {/* Upper welt lip + highlight */}
              <line x1={p.x1 + 1} y1="260.5" x2={p.x2 - 1} y2="260.5" stroke={palette.deepShadeColor} strokeWidth="2.3" strokeLinecap="round" />
              <line x1={p.x1 + 2} y1="259.6" x2={p.x2 - 2} y2="259.6" stroke={palette.foldHighlight} strokeWidth="0.6" opacity="0.6" />
              {/* Reinforced corner bar-tacks */}
              <line x1={p.x1 + 0.8} y1="259" x2={p.x1 + 0.8} y2="264" stroke={palette.seamStroke} strokeWidth="1.2" strokeLinecap="round" />
              <line x1={p.x2 - 0.8} y1="259" x2={p.x2 - 0.8} y2="264" stroke={palette.seamStroke} strokeWidth="1.2" strokeLinecap="round" />
              {/* Soft shadow beneath flap */}
              <path d={flap} transform="translate(0, 2.8)" fill={palette.foldShadow} opacity="0.55" />
              {/* Tailored pocket flap */}
              <path d={flap} fill={palette.lapelColor} stroke={palette.seamStroke} strokeWidth="1.2" strokeLinejoin="round" />
              <path d={flap} fill={`url(#${uid}_weave)`} opacity="0.6" />
              <path
                d={`M ${p.x1 + 2.5} 264 L ${p.x1 + 3.5} 278 Q ${mx} 282, ${p.x2 - 3.5} 278 L ${p.x2 - 2.5} 264`}
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.7"
                strokeDasharray="1.8 1.6"
              />
            </g>
          );
        })}
      </g>
    );
  };

  const renderSleeveHardware = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const baseBtnX = isLeft ? 37 : 303;
    const stepX = isLeft ? 0.45 : -0.45;
    const r = d.sleeveStyle === 'buttons_4_kissing' ? 2.45 : 2.35;

    return (
      <g>
        {/* Sleeve Cuff Topstitch */}
        <line
          x1={isLeft ? 30 : 310}
          y1="264"
          x2={isLeft ? 65 : 275}
          y2="271"
          stroke={palette.stitchStroke}
          strokeWidth="0.85"
          strokeDasharray="2 2"
        />

        {/* Wrist cuff vent overlap shadow + seam */}
        {d.sleeveStyle !== 'plain_minimal' && (
          <>
            <line
              x1={isLeft ? 43 : 297}
              y1="230"
              x2={isLeft ? 45.2 : 294.8}
              y2="272"
              stroke={palette.foldShadow}
              strokeWidth="2.2"
            />
            <line
              x1={isLeft ? 42 : 298}
              y1="230"
              x2={isLeft ? 44.2 : 295.8}
              y2="272"
              stroke={palette.seamStroke}
              strokeWidth="1.05"
            />
          </>
        )}

        {sleeveButtonYs.map((by, idx) => {
          const bx = baseBtnX + idx * stepX;
          const isLastWorkingHole = d.sleeveStyle === 'surgeon_cuffs' && idx === sleeveButtonYs.length - 1;
          return (
            <g key={idx}>
              {d.sleeveStyle === 'surgeon_cuffs' && (
                <>
                  <line
                    x1={isLeft ? bx - 3.8 : bx + 3.8}
                    y1={by}
                    x2={isLeft ? bx + 4.2 : bx - 4.2}
                    y2={by}
                    stroke={palette.deepShadeColor}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={isLeft ? bx + 3.9 : bx - 3.9}
                    cy={by}
                    r="1.15"
                    fill={palette.deepShadeColor}
                    stroke={isLastWorkingHole ? '#D99B26' : palette.stitchStroke}
                    strokeWidth="0.45"
                  />
                  <line
                    x1={isLeft ? bx - 3.8 : bx + 3.8}
                    y1={by}
                    x2={isLeft ? bx + 3.4 : bx - 3.4}
                    y2={by}
                    stroke={isLastWorkingHole ? '#D99B26' : palette.stitchStroke}
                    strokeWidth="0.95"
                    strokeDasharray="1.1 0.7"
                    strokeLinecap="round"
                  />
                </>
              )}
              {renderHornButton(bx, by, r, `slv-${side}-${idx}`)}
            </g>
          );
        })}
      </g>
    );
  };

  const renderBackDetails = () => (
    <g>
      {/* Curved Center Back Seam */}
      <path d={`M ${cx} 68 L ${cx} 364`} fill="none" stroke={palette.seamStroke} strokeWidth="1.2" />
      <path d={`M ${cx - 1.8} 70 L ${cx - 1.8} 360`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.65" strokeDasharray="2 2" />

      {/* Princess Side-Body Suppression Seams sweeping from armholes to side vents */}
      <path d="M 92 146 C 102 184, 104 236, 98 300 L 96 362" fill="none" stroke={palette.seamStroke} strokeWidth="1.05" />
      <path d="M 248 146 C 238 184, 236 236, 242 300 L 244 362" fill="none" stroke={palette.seamStroke} strokeWidth="1.05" />

      {/* Twin Tailored Side Vents with Overlap Shadow & Reinforced Bartacks */}
      <g>
        <path d="M 98 292 L 95 362" fill="none" stroke={palette.foldShadow} strokeWidth="3" opacity="0.52" />
        <line x1="94.5" y1="294" x2="101" y2="294" stroke={palette.seamStroke} strokeWidth="1.5" strokeLinecap="round" />

        <path d="M 242 292 L 245 362" fill="none" stroke={palette.foldShadow} strokeWidth="3" opacity="0.52" />
        <line x1="239" y1="294" x2="245.5" y2="294" stroke={palette.seamStroke} strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Soft Rear Shoulder Blade & Waist Drapery Folds */}
      <g opacity="0.52">
        <path d="M 102 92 Q 112 128, 108 164" fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" />
        <path d="M 238 92 Q 228 128, 232 164" fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" />
        <path d="M 124 218 Q 127 272, 122 332" fill="none" stroke={palette.foldHighlight} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M 216 218 Q 213 272, 218 332" fill="none" stroke={palette.foldHighlight} strokeWidth="2.5" strokeLinecap="round" />
      </g>

      {/* Folded Back Collar Hugging Nape + Under-Collar Cast Shadow */}
      <path
        d="M 132 54 Q 170 67, 208 54 L 211 72 Q 170 84, 129 72 Z"
        fill={palette.foldShadow}
        opacity="0.52"
      />
      <path
        d="M 132 48 Q 170 55, 208 48 L 211 66 Q 170 76, 129 66 Z"
        fill={`url(#${uid}_lapelGrad)`}
        stroke={palette.seamStroke}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M 132 63 Q 170 72, 208 63"
        fill="none"
        stroke={palette.stitchStroke}
        strokeWidth="0.72"
        strokeDasharray="2 1.8"
      />
    </g>
  );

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
        glareRef.current.style.background = `radial-gradient(circle 200px at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.12), transparent 72%)`;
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
        rx: -ny * 5.2,
        ry: nx * 6.2,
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
      className={compact ? 'w-full h-full max-h-full' : 'w-full max-w-[275px] sm:max-w-[305px] h-auto'}
      role="img"
      aria-label={`معاينة جاكيت البدلة (${viewSide === 'front' ? 'أمامي' : 'خلفي'}): ${d.collarName} - ${d.buttonName} - ${d.fabricColorName}`}
      data-collar-style={d.collarStyle}
      data-front-opening={d.frontOpeningStyle}
      data-sleeve-style={d.sleeveStyle}
      data-button-style={d.buttonStyle}
      data-pocket-style={d.pocketStyle}
      data-fabric-color={d.fabricColor}
    >
      <defs>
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
              <line x1="0" y1="2.5" x2="6" y2="2.5" stroke={palette.textureStroke} strokeWidth="0.65" />
              <line x1="3" y1="0" x2="3" y2="6" stroke={palette.textureStroke} strokeWidth="0.5" />
            </>
          ) : d.fabricType === 'tropical_wool' ? (
            <circle cx="3" cy="3" r="0.5" fill={palette.textureStroke} />
          ) : d.fabricType === 'cashmere_wool' ? (
            <path d="M0 3 Q 3 1.5 6 3" fill="none" stroke={palette.textureStroke} strokeWidth="0.65" />
          ) : (
            <path d="M0 6 L6 0" stroke={palette.textureStroke} strokeWidth="0.65" />
          )}
        </pattern>

        <linearGradient id={`${uid}_torsoHoriz`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.44" />
          <stop offset="14%" stopColor={palette.shadeColor} stopOpacity="0.22" />
          <stop offset="36%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.9} />
          <stop offset="50%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity} />
          <stop offset="64%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.78} />
          <stop offset="86%" stopColor={palette.shadeColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.44" />
        </linearGradient>

        <linearGradient id={`${uid}_torsoVert`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity="0.22" />
          <stop offset="35%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="76%" stopColor={palette.shadeColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.3" />
        </linearGradient>

        <linearGradient id={`${uid}_sleeveLeftGrad`} x1="0%" y1="15%" x2="100%" y2="35%">
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.36" />
          <stop offset="38%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.95} />
          <stop offset="75%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.42" />
        </linearGradient>

        <linearGradient id={`${uid}_sleeveRightGrad`} x1="100%" y1="15%" x2="0%" y2="35%">
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.36" />
          <stop offset="38%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.95} />
          <stop offset="75%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.42" />
        </linearGradient>

        <linearGradient id={`${uid}_lapelGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={mixColors(palette.litBase, palette.highlightColor, 0.25)} />
          <stop offset="48%" stopColor={palette.lapelColor} />
          <stop offset="100%" stopColor={palette.shadeColor} />
        </linearGradient>

        <linearGradient id={`${uid}_shawlSheen`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.25" />
          <stop offset="50%" stopColor="#0F172A" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.15" />
        </linearGradient>

        <linearGradient id={`${uid}_liningGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.deepShadeColor} />
          <stop offset="100%" stopColor="#060B14" />
        </linearGradient>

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

        <radialGradient id={`${uid}_btnGrad`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={palette.buttonHighlight} />
          <stop offset="56%" stopColor={palette.buttonFill} />
          <stop offset="100%" stopColor={palette.buttonRim} />
        </radialGradient>

        <radialGradient id={`${uid}_floorShadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="1" />
          <stop offset="55%" stopColor="#0F172A" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Studio Floor Drop Shadow */}
      {!compact && (
        <ellipse
          cx={cx}
          cy="402"
          rx="98"
          ry="11"
          fill={`url(#${uid}_floorShadow)`}
          opacity={palette.isDark ? 0.3 : 0.16}
        />
      )}

      {/* Walnut & Brass Coat Hanger */}
      {renderHanger()}

      <g>
        {/* FRONT VIEW ONLY: Deep Interior Lining, Woven Label, Dress Shirt + Tie */}
        {viewSide === 'front' && (
          <g>
            {/* Dark Interior Collar Cavity + Cupro Satin Lining */}
            <path
              d="M 131 50 Q 170 62 209 50 L 204 92 L 136 92 Z"
              fill={`url(#${uid}_liningGrad)`}
              stroke={palette.seamStroke}
              strokeWidth="1.05"
            />
            {/* Woven Bespoke Atelier Label inside neck with corner gold tack stitches */}
            <rect
              x="156.5"
              y="56"
              width="27"
              height="10.5"
              rx="1.2"
              fill="#0F172A"
              stroke="#C5A059"
              strokeWidth="0.65"
            />
            <rect
              x="158"
              y="57.4"
              width="24"
              height="7.7"
              rx="0.6"
              fill="none"
              stroke="#C5A059"
              strokeWidth="0.35"
              opacity="0.55"
            />
            <circle cx="157.8" cy="57.3" r="0.5" fill="#FDE68A" />
            <circle cx="182.2" cy="57.3" r="0.5" fill="#FDE68A" />
            <circle cx="157.8" cy="65.2" r="0.5" fill="#FDE68A" />
            <circle cx="182.2" cy="65.2" r="0.5" fill="#FDE68A" />
            <line x1="160.5" y1="59.8" x2="179.5" y2="59.8" stroke="#E2D3B0" strokeWidth="0.8" strokeLinecap="round" opacity="0.85" />
            <line x1="164" y1="62.8" x2="176" y2="62.8" stroke="#C5A059" strokeWidth="0.7" strokeLinecap="round" opacity="0.75" />

            {/* Crisp Dress Shirt V-Frame */}
            <path
              d={`M 136 62 L 204 62 L ${cx} ${lapelJoinY + 12} Z`}
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="0.9"
            />
            {/* Shirt Spread Collar Wings + Under-Collar Shadow */}
            <path d="M 138 61 L 164 84 L 152 93 L 135 72 Z" fill="#0F172A" opacity="0.09" transform="translate(0, 2)" />
            <path d="M 202 61 L 176 84 L 188 93 L 205 72 Z" fill="#0F172A" opacity="0.09" transform="translate(0, 2)" />
            <path d="M 138 59 L 164 82 L 152 91 L 135 70 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.85" strokeLinejoin="round" />
            <path d="M 202 59 L 176 82 L 188 91 L 205 70 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.85" strokeLinejoin="round" />

            {/* Sculpted Silk Tie (Dimpled Knot + Tapered Blade) */}
            <polygon
              points="163.5,77 176.5,77 174,88 166,88"
              fill={`url(#${uid}_tieGrad)`}
              stroke={palette.tieDark}
              strokeWidth="0.55"
            />
            {/* Tie knot dimple shadow */}
            <line x1="170" y1="81" x2="170" y2="87.5" stroke={palette.tieDark} strokeWidth="1.2" opacity="0.65" />
            <polygon
              points={`166,88 174,88 178,${Math.min(198, lapelJoinY - 8)} ${cx},${Math.min(208, lapelJoinY)} 162,${Math.min(198, lapelJoinY - 8)}`}
              fill={`url(#${uid}_tieGrad)`}
              stroke={palette.tieDark}
              strokeWidth="0.5"
            />
          </g>
        )}

        {/* Left & Right Sculpted Sleeves */}
        <g>
          <path d={leftSleevePath} fill={palette.litBase} stroke={palette.seamStroke} strokeWidth="1.3" strokeLinejoin="round" />
          <path d={leftSleevePath} fill={`url(#${uid}_weave)`} opacity="0.72" />
          <path d={leftSleevePath} fill={`url(#${uid}_sleeveLeftGrad)`} />
          {/* Elbow folds */}
          <g opacity="0.52">
            <path d="M 41 168 Q 56 175, 72 170" fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" />
            <path d="M 38 178 Q 54 184, 68 179" fill="none" stroke={palette.foldHighlight} strokeWidth="2" strokeLinecap="round" />
          </g>
          {renderSleeveHardware('left')}
        </g>

        <g>
          <path d={rightSleevePath} fill={palette.litBase} stroke={palette.seamStroke} strokeWidth="1.3" strokeLinejoin="round" />
          <path d={rightSleevePath} fill={`url(#${uid}_weave)`} opacity="0.72" />
          <path d={rightSleevePath} fill={`url(#${uid}_sleeveRightGrad)`} />
          <g opacity="0.52">
            <path d="M 299 168 Q 284 175, 268 170" fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" />
            <path d="M 302 178 Q 286 184, 272 179" fill="none" stroke={palette.foldHighlight} strokeWidth="2" strokeLinecap="round" />
          </g>
          {renderSleeveHardware('right')}
        </g>

        {/* Main Suit Jacket Torso */}
        <path
          d={currentTorsoPath}
          fill={palette.litBase}
          stroke={palette.seamStroke}
          strokeWidth="1.38"
          strokeLinejoin="round"
        />
        <path d={currentTorsoPath} fill={`url(#${uid}_weave)`} opacity="0.74" />
        <path d={currentTorsoPath} fill={`url(#${uid}_torsoHoriz)`} />
        <path d={currentTorsoPath} fill={`url(#${uid}_torsoVert)`} />

        {/* Subtle Roped Shoulder Cap Highlights & Armhole Seams */}
        <path d="M 92 146 C 85 118, 82 94, 82 65" fill="none" stroke={palette.seamStroke} strokeWidth="1.15" opacity="0.78" />
        <path d="M 248 146 C 255 118, 258 94, 258 65" fill="none" stroke={palette.seamStroke} strokeWidth="1.15" opacity="0.78" />

        {viewSide === 'front' ? (
          <>
            {/* Soft Front Chest & Waist Suppression Drapery Folds */}
            <g opacity="0.52">
              <path d="M 94 148 Q 106 168, 108 196" fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" />
              <path d="M 246 148 Q 234 168, 232 196" fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" />
              <path d="M 105 224 Q 102 278, 96 336" fill="none" stroke={palette.foldHighlight} strokeWidth="2.3" strokeLinecap="round" />
              <path d="M 235 224 Q 238 278, 244 336" fill="none" stroke={palette.foldHighlight} strokeWidth="2.3" strokeLinecap="round" />
            </g>

            {/* Vertical Tailored Front Suppression Darts */}
            <path d="M 116 156 C 115 204, 113 248, 111 304" fill="none" stroke={palette.stitchStroke} strokeWidth="0.9" />
            <path d="M 224 156 C 225 204, 227 248, 229 304" fill="none" stroke={palette.stitchStroke} strokeWidth="0.9" />

            {/* Front Closure Overlap Seam */}
            {isDouble ? (
              <>
                <path
                  d={`M 164 ${lapelJoinY - 6} L 140 ${lapelJoinY + 18} L 140 364.5`}
                  fill="none"
                  stroke={palette.foldShadow}
                  strokeWidth="2.8"
                  opacity="0.52"
                />
                <path
                  d={`M 164 ${lapelJoinY - 6} L 140 ${lapelJoinY + 18} L 140 364.5`}
                  fill="none"
                  stroke={palette.seamStroke}
                  strokeWidth="1.25"
                />
              </>
            ) : (
              <>
                <line
                  x1={cx + 1.4}
                  y1={lapelJoinY}
                  x2={cx + 1.4}
                  y2={isWideOpenFront ? 292 : isStraightFront ? 355 : 344}
                  stroke={palette.foldShadow}
                  strokeWidth="2.2"
                />
                <line
                  x1={cx}
                  y1={lapelJoinY}
                  x2={cx}
                  y2={isWideOpenFront ? 292 : isStraightFront ? 355 : 344}
                  stroke={palette.seamStroke}
                  strokeWidth="1.25"
                />
              </>
            )}

            {/* Sculpted Lapels & Pick-Stitching */}
            {renderLapelsAndCollar()}

            {/* Breast Barchetta / Patch + Lower Hip Pockets */}
            {renderPockets()}

            {/* Front Horn Buttons + Worked Savile Row Keyholes */}
            {buttonPositions.map((pos, idx) => (
              <g key={idx}>
                {!isDouble && (
                  <>
                    <line
                      x1={pos.x - 12.2}
                      y1={pos.y}
                      x2={pos.x - 4.2}
                      y2={pos.y}
                      stroke={palette.deepShadeColor}
                      strokeWidth="2.05"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={pos.x - 4.3}
                      cy={pos.y}
                      r="1.45"
                      fill={palette.deepShadeColor}
                      stroke={palette.stitchStroke}
                      strokeWidth="0.55"
                    />
                    <line
                      x1={pos.x - 12.2}
                      y1={pos.y}
                      x2={pos.x - 4.9}
                      y2={pos.y}
                      stroke={palette.stitchStroke}
                      strokeWidth="0.95"
                      strokeDasharray="1.15 0.75"
                      strokeLinecap="round"
                    />
                    <line
                      x1={pos.x - 12.3}
                      y1={pos.y - 1.5}
                      x2={pos.x - 12.3}
                      y2={pos.y + 1.5}
                      stroke={palette.stitchStroke}
                      strokeWidth="0.85"
                      strokeLinecap="round"
                    />
                  </>
                )}
                {renderHornButton(pos.x, pos.y, 4.75, `front-btn-${idx}`)}
              </g>
            ))}

            {/* Bottom Hem Pick-Stitch */}
            {isDouble || isStraightFront ? (
              <path
                d="M 81 355 Q 170 361 259 355"
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.85"
                strokeDasharray="2.4 2"
              />
            ) : isWideOpenFront ? (
              <path
                d="M 81 348 Q 118 366 147 358 M 193 358 Q 222 366 259 348"
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.85"
                strokeDasharray="2.4 2"
              />
            ) : (
              <path
                d="M 81 348 Q 122 365 156 357 M 184 357 Q 218 365 259 348"
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.85"
                strokeDasharray="2.4 2"
              />
            )}
          </>
        ) : (
          renderBackDetails()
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
        className="relative w-full flex items-center justify-center overflow-hidden rounded-2xl py-2"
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
              aria-label="زاوية معاينة الجاكيت"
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
                  if (zoom === 'lapel') setZoom('fit');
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
              aria-label="تكبير أجزاء الجاكيت"
            >
              <ZoomIn className="w-3.5 h-3.5 text-stone-400 dark:text-[#7E909A] mx-1 shrink-0" />
              {(['fit', 'lapel', 'front', 'cuffs'] as SuitJacketPreviewZoom[]).map((z) => {
                const disabled = z === 'lapel' && viewSide === 'back';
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

export const SuitJacketPreviewSVG = React.memo(SuitJacketPreviewSVGComponent);
