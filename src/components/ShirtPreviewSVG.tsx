import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ShirtDesignDetails } from '../types';
import {
  SHIRT_BUTTON_TYPES,
  SHIRT_COLLAR_STYLES,
  SHIRT_CUFF_STYLES,
  SHIRT_FABRIC_TYPES,
  SHIRT_POCKET_STYLES,
  normalizeShirtDesign,
} from '../data/shirtOptions';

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
  /** Optional synced fabric label from Step 3 (e.g. inventory fabric name or client description) */
  fabricDisplayLabel?: string;
  /** Optional explicit stripe/pattern hint synced from Step 3 fabric name or color */
  forceStripes?: boolean;
  /** Show compact live summary strip at bottom of the studio frame */
  showSummaryStrip?: boolean;
}

const ZOOM_PRESETS: Array<{
  id: ShirtPreviewZoom;
  label: string;
  scale: number;
  txPercent: number;
  tyPercent: number;
}> = [
  { id: 'fit', label: 'كامل', scale: 1, txPercent: 0, tyPercent: 0 },
  { id: 'collar', label: 'الياقة', scale: 2.15, txPercent: 0, tyPercent: 34 },
  { id: 'pocket', label: 'الجيب', scale: 2.05, txPercent: -10.5, tyPercent: 14 },
  { id: 'cuffs', label: 'الكم', scale: 1.55, txPercent: 0, tyPercent: -27 },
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

function scaleColor(hex: string, factor: number): string {
  const { r, g, b } = parseHexRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = parseHexRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function detectStripedFabric(text?: string): boolean {
  if (!text) return false;
  return /مقلم|مخطط|خطوط|stripe|pinstripe|bengal|candy/i.test(text);
}

// ============================================================================
// Refined Italian Luxury Tailored Slim-Fit Dress Shirt Geometry
// ViewBox: 400 × 390 (Center X = 200)
// - Structured masculine shoulders with crisp ~11.5° natural slope (102 -> 298)
// - Fuller athletic chest (118 -> 282) tapering smoothly into slim-fit waist (127 -> 273)
// - Graceful anatomical sleeves with upper-arm contour, subtle inner-elbow curve & fitted cuffs
// - Clean tailored hem curve with neat side gusset notches
// ============================================================================

const FRONT_TORSO_PATH = `
  M 168 44
  C 147 47.5, 125 51.5, 102 57.5
  C 107.5 82, 113.5 109, 118 134
  C 119 166, 127 204, 127 234
  C 127 268, 123 302, 121 334
  C 123 345, 138 351.5, 162 353.5
  Q 200 355.5, 238 353.5
  C 262 351.5, 277 345, 279 334
  C 277 302, 273 268, 273 234
  C 273 204, 281 166, 282 134
  C 286.5 109, 292.5 82, 298 57.5
  C 275 51.5, 253 47.5, 232 44
  Q 200 56, 168 44
  Z
`;

const BACK_TORSO_PATH = `
  M 168 40
  C 147 44.5, 125 50.5, 102 57.5
  C 107.5 82, 113.5 109, 118 134
  C 119 166, 127 204, 127 234
  C 127 268, 123 302, 121 334
  C 123 347.5, 139 354.5, 163 357
  Q 200 359, 237 357
  C 261 354.5, 277 347.5, 279 334
  C 277 302, 273 268, 273 234
  C 273 204, 281 166, 282 134
  C 286.5 109, 292.5 82, 298 57.5
  C 275 50.5, 253 44.5, 232 40
  Q 200 45, 168 40
  Z
`;

const LEFT_SLEEVE_PATH = `
  M 102 57.5
  C 91 65, 84 82, 80 112
  C 76 144, 73.5 178, 70.5 212
  C 67.5 246, 65 274, 63.5 296
  L 92 298.5
  C 95 266, 98.5 236, 102.5 208
  C 106.5 180, 111.5 156, 118 134
  C 113.5 109, 107.5 82, 102 57.5
  Z
`;

const RIGHT_SLEEVE_PATH = `
  M 298 57.5
  C 309 65, 316 82, 320 112
  C 324 144, 326.5 178, 329.5 212
  C 332.5 246, 335 274, 336.5 296
  L 308 298.5
  C 305 266, 301.5 236, 297.5 208
  C 293.5 180, 288.5 156, 282 134
  C 286.5 109, 292.5 82, 298 57.5
  Z
`;

// Unified outer garment silhouette strictly for soft grounded studio backdrop drop shadow
const FULL_SHADOW_SILHOUETTE = `
  M 168 42
  C 147 46.5, 125 51, 102 57.5
  C 91 65, 84 82, 80 112
  C 76 144, 73.5 178, 70.5 212
  C 67.5 246, 65 274, 63.5 296
  L 61.5 322
  L 90.5 324.5
  L 92 298.5
  C 95 266, 98.5 236, 102.5 208
  C 106.5 180, 111.5 156, 118 134
  C 119 166, 127 204, 127 234
  C 127 268, 123 302, 121 334
  C 123 347.5, 139 354.5, 163 357
  Q 200 359, 237 357
  C 261 354.5, 277 347.5, 279 334
  C 277 302, 273 268, 273 234
  C 273 204, 281 166, 282 134
  C 288.5 156, 293.5 180, 297.5 208
  C 301.5 236, 305 266, 308 298.5
  L 309.5 324.5
  L 338.5 322
  L 336.5 296
  C 335 274, 332.5 246, 329.5 212
  C 326.5 178, 324 144, 320 112
  C 316 82, 309 65, 298 57.5
  C 275 51, 253 46.5, 232 42
  Q 200 30, 168 42
  Z
`;

// Subtle back shirttail peeking naturally beneath front curved hem
const INNER_BACK_HEM_PEEK = `
  M 122 336
  C 124.5 348.5, 140 355.5, 163 358
  Q 200 360, 237 358
  C 260 355.5, 275.5 348.5, 278 336
  L 274 331
  L 126 331
  Z
`;

const ShirtPreviewSVGComponent: React.FC<ShirtPreviewSVGProps> = ({
  design,
  compact = false,
  className = '',
  svgRef,
  showStudioControls = false,
  initialViewSide = 'front',
  initialZoom = 'fit',
  initialLighting = 'natural',
  fabricDisplayLabel,
  forceStripes,
  showSummaryStrip,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `shirtit_${rawUid || 'svg'}`;

  const [viewSide, setViewSide] = useState<ShirtPreviewViewSide>(initialViewSide);
  const [zoom, setZoom] = useState<ShirtPreviewZoom>(initialZoom);
  const lighting = initialLighting;

  // Gentle desktop pointer parallax (disabled on touch & zoomed views)
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapperRef = useRef<HTMLDivElement | null>(null);
  const tiltRafRef = useRef<number | null>(null);
  const tiltTargetRef = useRef<{ rx: number; ry: number; active: boolean }>({
    rx: 0,
    ry: 0,
    active: false,
  });

  useEffect(() => {
    return () => {
      if (tiltRafRef.current !== null) {
        window.cancelAnimationFrame(tiltRafRef.current);
      }
    };
  }, []);

  const d = useMemo(() => normalizeShirtDesign(design), [design]);
  const btnSpec = useMemo(
    () => SHIRT_BUTTON_TYPES.find((b) => b.id === d.buttonType) || SHIRT_BUTTON_TYPES[0],
    [d.buttonType]
  );

  const isStriped = useMemo(
    () =>
      Boolean(
        forceStripes ||
          detectStripedFabric(d.fabricColorName) ||
          detectStripedFabric(fabricDisplayLabel) ||
          detectStripedFabric(d.additionalNotes)
      ),
    [forceStripes, d.fabricColorName, fabricDisplayLabel, d.additionalNotes]
  );

  const summaryLabels = useMemo(() => {
    const collarShort =
      SHIRT_COLLAR_STYLES.find((c) => c.id === d.collarStyle)?.shortName || d.collarName;
    const cuffShort =
      SHIRT_CUFF_STYLES.find((c) => c.id === d.cuffStyle)?.shortName || d.cuffName;
    const pocketShort =
      SHIRT_POCKET_STYLES.find((p) => p.id === d.pocketStyle)?.shortName || d.pocketName;
    const fabricShort =
      fabricDisplayLabel?.trim() ||
      SHIRT_FABRIC_TYPES.find((f) => f.id === d.fabricType)?.shortName ||
      d.fabricTypeName;
    return { collarShort, cuffShort, pocketShort, fabricShort };
  }, [
    d.collarStyle,
    d.collarName,
    d.cuffStyle,
    d.cuffName,
    d.pocketStyle,
    d.pocketName,
    d.fabricType,
    d.fabricTypeName,
    fabricDisplayLabel,
  ]);

  // ============================================================================
  // Italian Luxury Fashion Illustration Palette
  // - Soft tonal edges slightly darker than active fabric (ZERO harsh dark-grey outlines)
  // - Asymmetrical directional top-left studio key light -> gentle right-side depth
  // - Clean multiply shading keeps white crisp pressed cotton & colored fabrics vibrant
  // ============================================================================
  const palette = useMemo(() => {
    const rawColor = d.fabricColor;
    const rawLum = getRelativeLuminance(rawColor);

    const baseFill =
      rawLum > 0.96
        ? lighting === 'warm'
          ? '#FEFDF9'
          : '#FFFFFF'
        : lighting === 'warm'
        ? mixColors(rawColor, '#FFF4DE', 0.05)
        : lighting === 'bright'
        ? mixColors(rawColor, '#FFFFFF', 0.04)
        : rawColor;

    const lum = getRelativeLuminance(baseFill);
    const isDark = lum < 0.34;
    const isVeryDark = lum < 0.14;
    const isVeryLight = lum > 0.84;

    // Multiply directional light stops (ultra-clean matte pressed luxury cotton tones)
    const mulSoft =
      lighting === 'warm' ? '#F5F2EC' : '#F3F4F6';
    const mulMid =
      lighting === 'warm' ? '#EAE5DC' : '#E7EAEE';
    const mulDeep =
      lighting === 'warm' ? '#DDD7CC' : '#D9DEE4';
    const mulFold =
      lighting === 'warm' ? '#D2CBC0' : '#CDD3DA';

    // Dark-fabric direct tonal stops (for black / navy / charcoal / burgundy)
    const darkShadowSoft = mixColors(baseFill, '#04060A', isVeryDark ? 0.36 : 0.24);
    const darkShadowDeep = mixColors(baseFill, '#000000', isVeryDark ? 0.68 : 0.52);
    const darkKeyLight = mixColors(
      baseFill,
      lighting === 'warm' ? '#FFF6E6' : '#F2F5F9',
      isVeryDark ? 0.19 : 0.22
    );

    // Ultra-fine soft tonal outer edge (replaces harsh coloring-book outlines)
    const softEdgeStroke = isDark
      ? 'rgba(232,238,244,0.18)'
      : isVeryLight
      ? 'rgba(176,182,188,0.40)'
      : hexToRgba(scaleColor(baseFill, 0.66), 0.36);

    // Whisper-delicate tonal seam line (blends organically with pressed cloth)
    const softSeamStroke = isDark
      ? 'rgba(232,238,244,0.16)'
      : isVeryLight
      ? 'rgba(164,170,178,0.36)'
      : hexToRgba(scaleColor(baseFill, 0.62), 0.34);

    // Ultra-fine 22-SPI luxury micro-topstitching
    const microStitchStroke = isDark
      ? 'rgba(238,242,248,0.22)'
      : isVeryLight
      ? 'rgba(150,156,164,0.34)'
      : hexToRgba(scaleColor(baseFill, 0.48), 0.34);

    // Crisp low-opacity directional cast shadow color (under collar tips, placket, pocket)
    const castColor = isDark
      ? '#000000'
      : isVeryLight
      ? '#2A333C'
      : scaleColor(baseFill, 0.24);

    const castAlphaCollar = isDark ? 0.44 : isVeryLight ? 0.14 : 0.22;
    const castAlphaLayer = isDark ? 0.32 : isVeryLight ? 0.10 : 0.15;

    // Clean deeper shaded neck interior (sculpted studio cavity depth)
    const neckInteriorTop = isDark
      ? mixColors(baseFill, '#04070B', 0.64)
      : isVeryLight
      ? '#C3CBD4'
      : scaleColor(baseFill, 0.58);

    const neckInteriorDeep = isDark
      ? '#020407'
      : isVeryLight
      ? '#98A3AF'
      : scaleColor(baseFill, 0.40);

    // Subtle shaded back shirttail peeking below front hem
    const innerHemTop = isDark
      ? mixColors(baseFill, '#000000', 0.52)
      : isVeryLight
      ? '#CFD5DC'
      : scaleColor(baseFill, 0.66);

    const innerHemBottom = isDark
      ? mixColors(baseFill, '#000000', 0.34)
      : isVeryLight
      ? '#E3E7EC'
      : scaleColor(baseFill, 0.80);

    // Subtle champagne-gold atelier accents
    const goldAccent = isDark ? '#DFBD78' : '#BC9A58';

    // Fine tactile woven micro-grain & pinstripe
    const weaveStroke = isDark
      ? 'rgba(255,255,255,0.08)'
      : isVeryLight
      ? 'rgba(128,136,144,0.085)'
      : hexToRgba(scaleColor(baseFill, 0.36), 0.11);

    const stripeStroke = isDark
      ? 'rgba(255,255,255,0.16)'
      : isVeryLight
      ? 'rgba(54,76,104,0.16)'
      : 'rgba(255,255,255,0.22)';

    const rimCatchlight = isDark
      ? 'rgba(255,255,255,0.16)'
      : 'rgba(255,255,255,0.78)';

    return {
      baseFill,
      isDark,
      isVeryDark,
      isVeryLight,
      mulSoft,
      mulMid,
      mulDeep,
      mulFold,
      darkShadowSoft,
      darkShadowDeep,
      darkKeyLight,
      softEdgeStroke,
      softSeamStroke,
      microStitchStroke,
      castColor,
      castAlphaCollar,
      castAlphaLayer,
      neckInteriorTop,
      neckInteriorDeep,
      innerHemTop,
      innerHemBottom,
      goldAccent,
      weaveStroke,
      stripeStroke,
      rimCatchlight,
    };
  }, [d.fabricColor, lighting]);

  const handleZoneZoom = useCallback(
    (target: ShirtPreviewZoom) => {
      if (!showStudioControls) return;
      if (target === 'pocket' && viewSide === 'back') return;
      setZoom((prev) => (prev === target ? 'fit' : target));
    },
    [showStudioControls, viewSide]
  );

  // ============================================================================
  // Glossy Mother-of-Pearl / Horn / Charcoal / Silver 4-Hole Buttons
  // ============================================================================
  const renderButton = (cx: number, cy: number, r = 2.65, key?: React.Key) => {
    const isPearl = d.buttonType === 'pearl_white';
    const holeOffset = r * 0.25;
    const holeR = Math.max(0.3, r * 0.115);
    const rimStroke = isPearl ? '#A3ADB8' : btnSpec.rimHex;
    const holeFill = isPearl ? '#6A747E' : btnSpec.rimHex;
    const threadColor = palette.isDark
      ? '#E2E8F0'
      : isPearl
      ? '#7B8590'
      : '#49515A';

    return (
      <g key={key ?? `btn-${cx}-${cy}`}>
        {/* Directional bottom-right studio drop shadow */}
        <ellipse
          cx={cx + 0.58}
          cy={cy + 0.85}
          rx={r + 0.28}
          ry={r + 0.14}
          fill={palette.castColor}
          opacity={palette.isDark ? '0.52' : '0.18'}
        />
        {/* Sculpted button disc */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={`url(#${uid}_btnGrad)`}
          stroke={rimStroke}
          strokeWidth="0.44"
        />
        {/* Iridescent mother-of-pearl nacre luster */}
        {isPearl && (
          <circle
            cx={cx}
            cy={cy}
            r={r * 0.92}
            fill={`url(#${uid}_mopSheen)`}
            opacity="0.86"
          />
        )}
        {/* Concave inner bevel rim */}
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.69}
          fill="none"
          stroke={isPearl ? '#BAC4CE' : btnSpec.rimHex}
          strokeWidth="0.32"
          opacity="0.72"
        />
        {/* Top-left glossy specular crescent matching studio key light */}
        <path
          d={`M ${cx - r * 0.58} ${cy - r * 0.12} A ${r * 0.6} ${r * 0.6} 0 0 1 ${cx + r * 0.18} ${cy - r * 0.58}`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={Math.max(0.46, r * 0.16)}
          strokeLinecap="round"
          opacity={isPearl ? '0.96' : '0.58'}
        />
        {/* 4 pinholes + fine cross-stitched cotton thread */}
        {[
          [-holeOffset, -holeOffset],
          [holeOffset, -holeOffset],
          [-holeOffset, holeOffset],
          [holeOffset, holeOffset],
        ].map(([dx, dy], i) => (
          <circle key={i} cx={cx + dx} cy={cy + dy} r={holeR} fill={holeFill} opacity="0.86" />
        ))}
        <line
          x1={cx - holeOffset}
          y1={cy - holeOffset}
          x2={cx + holeOffset}
          y2={cy + holeOffset}
          stroke={threadColor}
          strokeWidth={Math.max(0.3, r * 0.115)}
          strokeLinecap="round"
          opacity="0.78"
        />
        <line
          x1={cx + holeOffset}
          y1={cy - holeOffset}
          x2={cx - holeOffset}
          y2={cy + holeOffset}
          stroke={threadColor}
          strokeWidth={Math.max(0.3, r * 0.115)}
          strokeLinecap="round"
          opacity="0.74"
        />
      </g>
    );
  };

  const renderButtonhole = (cx: number, cy: number, vertical = true, goldAccent = false) =>
    vertical ? (
      <g key={`bh-${cx}-${cy}`}>
        {/* Subtle tone-on-tone satin-stitch eyelet shadow */}
        <line
          x1={cx}
          y1={cy - 3.3}
          x2={cx}
          y2={cy + 3.3}
          stroke={palette.isDark ? '#000000' : '#69737D'}
          strokeWidth="0.72"
          strokeLinecap="round"
          opacity="0.38"
        />
        <rect
          x={cx - 0.95}
          y={cy - 3.9}
          width="1.9"
          height="7.8"
          rx="0.95"
          fill="none"
          stroke={palette.microStitchStroke}
          strokeWidth="0.44"
        />
        {/* Delicate couture bar-tacks & subtle light embroidery accent dots */}
        <line
          x1={cx - 1.25}
          y1={cy - 4.0}
          x2={cx + 1.25}
          y2={cy - 4.0}
          stroke={palette.goldAccent}
          strokeWidth="0.44"
          strokeLinecap="round"
          opacity="0.58"
        />
        <line
          x1={cx - 1.25}
          y1={cy + 4.0}
          x2={cx + 1.25}
          y2={cy + 4.0}
          stroke={palette.goldAccent}
          strokeWidth="0.44"
          strokeLinecap="round"
          opacity="0.58"
        />
        <circle cx={cx} cy={cy - 5.15} r="0.36" fill={palette.goldAccent} opacity="0.46" />
        <circle cx={cx} cy={cy + 5.15} r="0.36" fill={palette.goldAccent} opacity="0.46" />
      </g>
    ) : (
      <g key={`bhh-${cx}-${cy}`}>
        <line
          x1={cx - 3.4}
          y1={cy}
          x2={cx + 3.4}
          y2={cy}
          stroke={palette.isDark ? '#000000' : '#69737D'}
          strokeWidth="0.74"
          strokeLinecap="round"
          opacity="0.38"
        />
        <rect
          x={cx - 3.95}
          y={cy - 0.95}
          width="7.9"
          height="1.9"
          rx="0.95"
          fill="none"
          stroke={goldAccent ? palette.goldAccent : palette.microStitchStroke}
          strokeWidth={goldAccent ? '0.5' : '0.42'}
        />
        <line
          x1={cx - 4.05}
          y1={cy - 1.2}
          x2={cx - 4.05}
          y2={cy + 1.2}
          stroke={goldAccent ? palette.goldAccent : palette.microStitchStroke}
          strokeWidth="0.46"
          strokeLinecap="round"
        />
        <line
          x1={cx + 4.05}
          y1={cy - 1.2}
          x2={cx + 4.05}
          y2={cy + 1.2}
          stroke={goldAccent ? palette.goldAccent : palette.microStitchStroke}
          strokeWidth="0.46"
          strokeLinecap="round"
        />
      </g>
    );

  // Brushed Gold & Mother-of-Pearl Cufflink
  const renderCufflink = (cx: number, cy: number, angleDeg = 0) => {
    const style = d.cufflinkStyle || 'round';
    return (
      <g key={`cl-${cx}-${cy}`} transform={`translate(${cx}, ${cy}) rotate(${angleDeg})`}>
        <ellipse cx="0.6" cy="1.15" rx="5.1" ry="3.5" fill="rgba(16,20,24,0.24)" />
        {style === 'square' ? (
          <>
            <rect x="-4.2" y="-4.2" width="8.4" height="8.4" rx="1.4" fill={`url(#${uid}_cuffGold)`} stroke="#7A5A28" strokeWidth="0.5" />
            <rect x="-2.5" y="-2.5" width="5.0" height="5.0" rx="0.7" fill={`url(#${uid}_cuffInlay)`} stroke="#E5C788" strokeWidth="0.36" />
          </>
        ) : style === 'rectangle' ? (
          <>
            <rect x="-5.6" y="-2.6" width="11.2" height="5.2" rx="1.1" fill={`url(#${uid}_cuffGold)`} stroke="#7A5A28" strokeWidth="0.5" />
            <rect x="-3.8" y="-1.25" width="7.6" height="2.5" rx="0.48" fill={`url(#${uid}_cuffInlay)`} stroke="#E5C788" strokeWidth="0.34" />
          </>
        ) : (
          <>
            <circle cx="0" cy="0" r="4.3" fill={`url(#${uid}_cuffGold)`} stroke="#7A5A28" strokeWidth="0.5" />
            <circle cx="0" cy="0" r="2.7" fill={`url(#${uid}_cuffInlay)`} stroke="#E5C788" strokeWidth="0.36" />
            <path d="M -2.3 -2.0 A 3.0 3.0 0 0 1 1.7 -2.4" fill="none" stroke="#FFFFFF" strokeWidth="0.65" strokeLinecap="round" opacity="0.78" />
          </>
        )}
      </g>
    );
  };

  // ============================================================================
  // Delicate Wrist Pleats (Front) & Tailored Tower Gauntlet Placket (Back)
  // ============================================================================
  const renderSleeveDetails = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    if (viewSide === 'front') {
      return isLeft ? (
        <g opacity="0.85">
          <path d="M 73.2 283 L 72.5 296.6" stroke={palette.softSeamStroke} strokeWidth="0.5" strokeLinecap="round" />
          <path d="M 81.2 284 L 80.6 297.2" stroke={palette.softSeamStroke} strokeWidth="0.46" strokeLinecap="round" />
        </g>
      ) : (
        <g opacity="0.85">
          <path d="M 326.8 283 L 327.5 296.6" stroke={palette.softSeamStroke} strokeWidth="0.5" strokeLinecap="round" />
          <path d="M 318.8 284 L 319.4 297.2" stroke={palette.softSeamStroke} strokeWidth="0.46" strokeLinecap="round" />
        </g>
      );
    }

    // Back view: crisp wrist pleats + pointed Italian tower sleeve placket with mini button
    if (isLeft) {
      return (
        <g>
          <path d="M 76.2 283 L 75.5 296.8" stroke={palette.softSeamStroke} strokeWidth="0.5" strokeLinecap="round" />
          <path d="M 83.2 284 L 82.6 297.4" stroke={palette.softSeamStroke} strokeWidth="0.46" strokeLinecap="round" />
          <path
            d="M 66.8 261 L 69.6 254.5 L 72.4 261.2 L 70.3 296.4 L 64.9 296.0 Z"
            fill={palette.baseFill}
            stroke={palette.softSeamStroke}
            strokeWidth="0.46"
            strokeLinejoin="round"
          />
          <path
            d="M 66.8 261 L 69.6 254.5 L 72.4 261.2 L 70.3 296.4 L 64.9 296.0 Z"
            fill={`url(#${uid}_sleeveLeftLight)`}
            style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
          />
          <line
            x1="69.2"
            y1="260"
            x2="67.5"
            y2="295.2"
            stroke={palette.microStitchStroke}
            strokeWidth="0.34"
            strokeDasharray="1.15 0.85"
            strokeLinecap="round"
          />
          {renderButton(68.4, 277, 1.55, 'gauntlet-l')}
        </g>
      );
    }

    return (
      <g>
        <path d="M 323.8 283 L 324.5 296.8" stroke={palette.softSeamStroke} strokeWidth="0.5" strokeLinecap="round" />
        <path d="M 316.8 284 L 317.4 297.4" stroke={palette.softSeamStroke} strokeWidth="0.46" strokeLinecap="round" />
        <path
          d="M 333.2 261 L 330.4 254.5 L 327.6 261.2 L 329.7 296.4 L 335.1 296.0 Z"
          fill={palette.baseFill}
          stroke={palette.softSeamStroke}
          strokeWidth="0.46"
          strokeLinejoin="round"
        />
        <path
          d="M 333.2 261 L 330.4 254.5 L 327.6 261.2 L 329.7 296.4 L 335.1 296.0 Z"
          fill={`url(#${uid}_sleeveRightLight)`}
          style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
        />
        <line
          x1="330.8"
          y1="260"
          x2="332.5"
          y2="295.2"
          stroke={palette.microStitchStroke}
          strokeWidth="0.34"
          strokeDasharray="1.15 0.85"
          strokeLinecap="round"
        />
        {renderButton(331.6, 277, 1.55, 'gauntlet-r')}
      </g>
    );
  };

  // ============================================================================
  // Crisp Well-Fitted Italian Cuffs (Aligned to Tapered Sleeve Axis)
  // ============================================================================
  const renderCuff = (side: 'left' | 'right') => {
    const isFrench = d.cuffStyle === 'french_double';
    const isAngled = d.cuffStyle === 'angled_mitered';
    const isRounded = d.cuffStyle === 'rounded_single';
    const isConvertible = d.cuffStyle === 'convertible_double';

    const cuffHeight = isFrench ? 33 : isConvertible ? 28.5 : 25.5;
    const isLeft = side === 'left';

    // Fitted wrist join coordinates
    const x1 = isLeft ? 63.3 : 307.8;
    const y1 = isLeft ? 296.0 : 298.5;
    const x2 = isLeft ? 92.2 : 336.7;
    const y2 = isLeft ? 298.5 : 296.0;

    // Subtle fitted axis matching lower forearm taper
    const vx = isLeft ? -0.058 : 0.058;
    const vy = 0.998;
    const dx = vx * cuffHeight;
    const dy = vy * cuffHeight;

    const b1x = x1 + dx + (isLeft ? 0.55 : 0.3);
    const b1y = y1 + dy;
    const b2x = x2 + dx + (isLeft ? -0.3 : -0.55);
    const b2y = y2 + dy;

    let path = '';
    if (isRounded) {
      path = `
        M ${x1} ${y1}
        L ${x2} ${y2}
        L ${b2x - vx * 6.2} ${b2y - vy * 6.2}
        Q ${b2x} ${b2y}, ${b2x - 6.4} ${b2y - (isLeft ? 0.5 : -0.5)}
        L ${b1x + 6.4} ${b1y + (isLeft ? 0.5 : -0.5)}
        Q ${b1x} ${b1y}, ${b1x - vx * 6.2} ${b1y - vy * 6.2}
        Z
      `;
    } else if (isAngled) {
      path = `
        M ${x1} ${y1}
        L ${x2} ${y2}
        L ${b2x - vx * 6.8} ${b2y - vy * 6.8}
        L ${b2x - 6.0} ${b2y - (isLeft ? 0.45 : -0.45)}
        L ${b1x + 6.0} ${b1y + (isLeft ? 0.45 : -0.45)}
        L ${b1x - vx * 6.8} ${b1y - vy * 6.8}
        Z
      `;
    } else {
      path = `
        M ${x1} ${y1}
        L ${x2} ${y2}
        L ${b2x - vx * 1.4} ${b2y - vy * 1.4}
        Q ${b2x} ${b2y}, ${b2x - 1.5} ${b2y - (isLeft ? 0.1 : -0.1)}
        L ${b1x + 1.5} ${b1y + (isLeft ? 0.1 : -0.1)}
        Q ${b1x} ${b1y}, ${b1x - vx * 1.4} ${b1y - vy * 1.4}
        Z
      `;
    }

    const midTopX = (x1 + x2) / 2;
    const midTopY = (y1 + y2) / 2;
    const tiltAngle = isLeft ? 3.3 : -3.3;

    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('cuffs') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        <path
          d={path}
          fill={palette.baseFill}
          stroke={palette.softEdgeStroke}
          strokeWidth="0.48"
          strokeLinejoin="round"
        />
        {isStriped && <path d={path} fill={`url(#${uid}_stripe)`} opacity="0.88" />}
        <path d={path} fill={`url(#${uid}_tex)`} opacity="0.72" />
        {/* Asymmetrical directional cuff lighting */}
        <path
          d={path}
          fill={isLeft ? `url(#${uid}_sleeveLeftLight)` : `url(#${uid}_sleeveRightLight)`}
          style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
        />

        {/* Subtle cuff-to-sleeve join shadow */}
        <line
          x1={x1 + 0.8}
          y1={y1 + 1.1}
          x2={x2 - 0.8}
          y2={y2 + 1.1}
          stroke={palette.castColor}
          strokeWidth="1.4"
          opacity={palette.castAlphaLayer}
        />

        {/* Ultra-fine tailored edge topstitching */}
        <line
          x1={x1 + 2.0 + vx * 2.3}
          y1={y1 + vy * 2.3}
          x2={x2 - 2.0 + vx * 2.3}
          y2={y2 + vy * 2.3}
          stroke={palette.microStitchStroke}
          strokeWidth="0.36"
          strokeDasharray="1.15 0.85"
          strokeLinecap="round"
        />
        <line
          x1={b1x + 4.0 - vx * 2.7}
          y1={b1y - vy * 2.7}
          x2={b2x - 4.0 - vx * 2.7}
          y2={b2y - vy * 2.7}
          stroke={palette.microStitchStroke}
          strokeWidth="0.36"
          strokeDasharray="1.15 0.85"
          strokeLinecap="round"
        />

        {/* French double cuff fold-back layer */}
        {isFrench && (
          <>
            <line
              x1={x1 + vx * 16.0 + 0.4}
              y1={y1 + vy * 16.0}
              x2={x2 + vx * 16.0 - 0.4}
              y2={y2 + vy * 16.0}
              stroke={palette.softSeamStroke}
              strokeWidth="0.52"
            />
            <line
              x1={x1 + vx * 17.2 + 0.6}
              y1={y1 + vy * 17.2}
              x2={x2 + vx * 17.2 - 0.6}
              y2={y2 + vy * 17.2}
              stroke={palette.castColor}
              strokeWidth="1.5"
              opacity={palette.castAlphaLayer}
            />
            <line
              x1={x1 + vx * 15.1 + 0.8}
              y1={y1 + vy * 15.1}
              x2={x2 + vx * 15.1 - 0.8}
              y2={y2 + vy * 15.1}
              stroke={palette.rimCatchlight}
              strokeWidth="0.65"
              opacity="0.55"
            />
          </>
        )}

        {/* Cuff buttons or cufflinks */}
        {viewSide === 'front' && (
          <>
            {d.cuffClosure === 'cufflink' ? (
              renderCufflink(
                midTopX + vx * (isFrench ? 23.0 : 12.8),
                midTopY + vy * (isFrench ? 23.0 : 12.8),
                tiltAngle
              )
            ) : isConvertible ? (
              <>
                {renderButton(
                  midTopX + vx * 13.8 - 4.1,
                  midTopY + vy * 13.8 + (isLeft ? -0.3 : 0.3),
                  2.0,
                  `cuff-${side}-1`
                )}
                {renderButton(
                  midTopX + vx * 13.8 + 4.1,
                  midTopY + vy * 13.8 + (isLeft ? 0.3 : -0.3),
                  2.0,
                  `cuff-${side}-2`
                )}
              </>
            ) : (
              renderButton(
                midTopX + vx * 12.8,
                midTopY + vy * 12.8,
                2.2,
                `cuff-${side}`
              )
            )}
          </>
        )}
      </g>
    );
  };

  // ============================================================================
  // Seamlessly Tailored Chest Pocket(s) with Crisp Directional Cast Shadow
  // ============================================================================
  const renderPocket = () => {
    if (viewSide !== 'front' || d.pocketStyle === 'none') return null;

    const drawSingleChestPocket = (cx: number, isMitered: boolean, withFlap: boolean) => {
      const topY = 114;
      const w = 35;
      const h = 39;
      const left = cx - w / 2;
      const right = cx + w / 2;

      const pocketPath = isMitered
        ? `M ${left} ${topY} L ${right} ${topY} L ${right} ${topY + h - 7.5} L ${right - 6.8} ${topY + h} L ${left + 6.8} ${topY + h} L ${left} ${topY + h - 7.5} Z`
        : `M ${left} ${topY} L ${right} ${topY} L ${right} ${topY + h - 5.5} L ${cx} ${topY + h + 2.4} L ${left} ${topY + h - 5.5} Z`;

      const stitchInsetPath = isMitered
        ? `M ${left + 1.8} ${topY + 1.6} L ${left + 1.8} ${topY + h - 8.2} L ${left + 7.5} ${topY + h - 1.8} L ${right - 7.5} ${topY + h - 1.8} L ${right - 1.8} ${topY + h - 8.2} L ${right - 1.8} ${topY + 1.6}`
        : `M ${left + 1.8} ${topY + 1.6} L ${left + 1.8} ${topY + h - 6.2} L ${cx} ${topY + h + 0.5} L ${right - 1.8} ${topY + h - 6.2} L ${right - 1.8} ${topY + 1.6}`;

      const flapPath = `M ${left - 0.6} ${topY - 0.6} L ${right + 0.6} ${topY - 0.6} L ${right + 0.6} ${topY + 8.8} L ${cx} ${topY + 13.6} L ${left - 0.6} ${topY + 8.8} Z`;

      return (
        <g
          key={`pocket-${cx}`}
          onClick={showStudioControls ? () => handleZoneZoom('pocket') : undefined}
          className={showStudioControls ? 'cursor-pointer' : undefined}
        >
          {/* Crisp low-opacity directional cast shadow (offset bottom-right from key light) */}
          <path
            d={pocketPath}
            transform="translate(1.3, 1.8)"
            fill={palette.castColor}
            opacity={palette.castAlphaLayer}
            filter={`url(#${uid}_crispShadow)`}
          />

          {/* Pocket panel seamlessly matched to chest fabric & directional light */}
          <path
            d={pocketPath}
            fill={palette.baseFill}
            stroke={palette.softSeamStroke}
            strokeWidth="0.46"
            strokeLinejoin="round"
          />
          {isStriped && <path d={pocketPath} fill={`url(#${uid}_stripe)`} opacity="0.88" />}
          <path d={pocketPath} fill={`url(#${uid}_tex)`} opacity="0.72" />
          <path
            d={pocketPath}
            fill={`url(#${uid}_torsoDirLight)`}
            style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
          />

          {/* Subtle pressed top hem highlight + fine hem shadow */}
          <line
            x1={left + 0.7}
            y1={topY + 0.65}
            x2={right - 0.7}
            y2={topY + 0.65}
            stroke={palette.rimCatchlight}
            strokeWidth="0.75"
            opacity="0.72"
          />
          <line
            x1={left + 0.7}
            y1={topY + 4.4}
            x2={right - 0.7}
            y2={topY + 4.4}
            stroke={palette.microStitchStroke}
            strokeWidth="0.36"
            strokeDasharray="1.15 0.85"
            strokeLinecap="round"
          />
          <line
            x1={left + 0.7}
            y1={topY + 5.2}
            x2={right - 0.7}
            y2={topY + 5.2}
            stroke={palette.castColor}
            strokeWidth="0.85"
            opacity={palette.castAlphaLayer * 0.7}
          />

          {/* Fine inset micro-topstitching */}
          <path
            d={stitchInsetPath}
            fill="none"
            stroke={palette.microStitchStroke}
            strokeWidth="0.36"
            strokeDasharray="1.15 0.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Petite gold atelier corner bar-tacks */}
          <line x1={left + 0.7} y1={topY + 1.3} x2={left + 2.8} y2={topY + 1.3} stroke={palette.goldAccent} strokeWidth="0.62" strokeLinecap="round" opacity="0.72" />
          <line x1={right - 2.8} y1={topY + 1.3} x2={right - 0.7} y2={topY + 1.3} stroke={palette.goldAccent} strokeWidth="0.62" strokeLinecap="round" opacity="0.72" />

          {withFlap && (
            <g>
              <path
                d={flapPath}
                transform="translate(0.9, 1.8)"
                fill={palette.castColor}
                opacity={palette.castAlphaCollar}
                filter={`url(#${uid}_crispShadow)`}
              />
              <path
                d={flapPath}
                fill={palette.baseFill}
                stroke={palette.softSeamStroke}
                strokeWidth="0.48"
                strokeLinejoin="round"
              />
              {isStriped && <path d={flapPath} fill={`url(#${uid}_stripe)`} opacity="0.88" />}
              <path d={flapPath} fill={`url(#${uid}_tex)`} opacity="0.72" />
              <path
                d={flapPath}
                fill={`url(#${uid}_torsoDirLight)`}
                style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
              />
              <path
                d={`M ${left + 1.2} ${topY + 0.8} L ${left + 1.2} ${topY + 7.6} L ${cx} ${topY + 11.4} L ${right - 1.2} ${topY + 7.6} L ${right - 1.2} ${topY + 0.8}`}
                fill="none"
                stroke={palette.microStitchStroke}
                strokeWidth="0.36"
                strokeDasharray="1.15 0.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {renderButton(cx, topY + 8.1, 1.95, `pkt-btn-${cx}`)}
            </g>
          )}
        </g>
      );
    };

    if (d.pocketStyle === 'dual_flap') {
      return (
        <g>
          {drawSingleChestPocket(158, false, true)}
          {drawSingleChestPocket(242, false, true)}
        </g>
      );
    }

    return drawSingleChestPocket(242, d.pocketStyle === 'mitered_chest', false);
  };

  // ============================================================================
  // Sculpted Italian Bespoke Front Collar
  // - Naturally wrapped curved collar stand + clean shaded inner neck + woven label
  // - Sharp, well-proportioned collar leaves resting organically over shoulder seams
  // - Crisp directional low-opacity cast shadows directly under collar tips
  // ============================================================================
  const renderFrontCollar = () => {
    const hasBackCrest =
      d.collarStyle !== 'mandarin_stand' && d.collarStyle !== 'french_wing';

    const neckbandAndInterior = (
      <g>
        {/* Outer folded back collar roll crest wrapping behind the neck */}
        {hasBackCrest && (
          <>
            <path
              d="M 164.5 44.5 C 170.5 26.5, 229.5 26.5, 235.5 44.5 L 231.2 45.8 C 225.5 32.2, 174.5 32.2, 168.8 45.8 Z"
              fill={palette.baseFill}
              stroke={palette.softEdgeStroke}
              strokeWidth="0.48"
              strokeLinejoin="round"
            />
            {isStriped && (
              <path
                d="M 164.5 44.5 C 170.5 26.5, 229.5 26.5, 235.5 44.5 L 231.2 45.8 C 225.5 32.2, 174.5 32.2, 168.8 45.8 Z"
                fill={`url(#${uid}_stripe)`}
                opacity="0.76"
              />
            )}
            <path
              d="M 164.5 44.5 C 170.5 26.5, 229.5 26.5, 235.5 44.5 L 231.2 45.8 C 225.5 32.2, 174.5 32.2, 168.8 45.8 Z"
              fill={`url(#${uid}_standDirLight)`}
              style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
            />
            <path
              d="M 169 40.5 C 176 29.5, 224 29.5, 231 40.5"
              fill="none"
              stroke={palette.rimCatchlight}
              strokeWidth="0.95"
              strokeLinecap="round"
              opacity="0.72"
            />
          </>
        )}

        {/* Clean shaded neck interior */}
        <path
          d="M 168 44 C 174.5 31, 225.5 31, 232 44 C 222.5 58.2, 177.5 58.2, 168 44 Z"
          fill={`url(#${uid}_innerNeck)`}
          stroke={palette.softSeamStroke}
          strokeWidth="0.48"
        />
        {/* Subtle interior back yoke stitch arc */}
        <path
          d="M 173 48.2 Q 200 44, 227 48.2"
          fill="none"
          stroke={palette.neckInteriorDeep}
          strokeWidth="0.65"
          opacity="0.55"
        />
        {/* Refined dark woven emerald & gold tailor label */}
        <g opacity="0.96">
          <rect
            x="189.8"
            y="35.6"
            width="20.4"
            height="7.4"
            rx="1.1"
            fill="#0D221E"
            stroke="#C9A25B"
            strokeWidth="0.48"
          />
          <line x1="191.2" y1="36.9" x2="191.2" y2="41.7" stroke="#E5C682" strokeWidth="0.38" opacity="0.72" />
          <line x1="208.8" y1="36.9" x2="208.8" y2="41.7" stroke="#E5C682" strokeWidth="0.38" opacity="0.72" />
          <path
            d="M 196.4 39.3 L 200 37.3 L 203.6 39.3 L 200 41.3 Z"
            fill="none"
            stroke="#E5C682"
            strokeWidth="0.5"
            strokeLinejoin="round"
          />
          <circle cx="200" cy="39.3" r="0.65" fill="#E5C682" />
        </g>

        {/* Visible Curved Collar Stand Wrapping the Neck Naturally */}
        {d.collarStyle !== 'mandarin_stand' && (
          <g>
            {/* Crisp cast shadow immediately below collar stand */}
            <path
              d="M 168.5 51.4 C 178 59.2, 189 61.6, 200 61.6 C 211 61.6, 222 59.2, 231.5 51.4 L 230.6 54.4 C 221 62.2, 210.5 64.6, 200 64.6 C 189.5 64.6, 179 62.2, 169.4 54.4 Z"
              fill={palette.castColor}
              opacity={palette.castAlphaLayer}
              filter={`url(#${uid}_crispShadow)`}
            />
            <path
              d="M 168 42.2 C 177.5 49.4, 189 51, 200 51 C 211 51, 222.5 49.4, 232 42.2 L 231.5 50.8 C 222 58.6, 211 61.2, 200 61.2 C 189 61.2, 178 58.6, 168.5 50.8 Z"
              fill={palette.baseFill}
              stroke={palette.softSeamStroke}
              strokeWidth="0.48"
              strokeLinejoin="round"
            />
            <path
              d="M 168 42.2 C 177.5 49.4, 189 51, 200 51 C 211 51, 222.5 49.4, 232 42.2 L 231.5 50.8 C 222 58.6, 211 61.2, 200 61.2 C 189 61.2, 178 58.6, 168.5 50.8 Z"
              fill={`url(#${uid}_tex)`}
              opacity="0.68"
            />
            <path
              d="M 168 42.2 C 177.5 49.4, 189 51, 200 51 C 211 51, 222.5 49.4, 232 42.2 L 231.5 50.8 C 222 58.6, 211 61.2, 200 61.2 C 189 61.2, 178 58.6, 168.5 50.8 Z"
              fill={`url(#${uid}_standDirLight)`}
              style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
            />
            {/* Top lip catchlight on curved stand */}
            <path
              d="M 173 46.2 C 182 50.6, 191 52, 200 52 C 209 52, 218 50.6, 227 46.2"
              fill="none"
              stroke={palette.rimCatchlight}
              strokeWidth="0.7"
              opacity="0.66"
            />
            {/* Collar stand top button */}
            {d.placketStyle !== 'covered_fly' && renderButton(200, 55.6, 2.25, 'collar-stand-btn')}
          </g>
        )}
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

    // 1. MANDARIN STAND COLLAR
    if (d.collarStyle === 'mandarin_stand') {
      const standBand = `M 167.5 43 C 171 34, 184 31.5, 200 31.5 C 216 31.5, 229 34, 232.5 43 L 232 51.2 C 222.5 59, 211 61.5, 200 61.5 C 189 61.5, 177.5 59, 168 51.2 Z`;
      const frontTab = `M 168.2 42.2 C 177.5 48.6, 189 50.8, 200.5 50.8 Q 205.5 50.8, 205.5 55.8 Q 205.5 60.8, 199.5 60.8 C 187.5 60.8, 176 57.8, 168.2 51 Z`;
      return wrapCollar(
        <>
          {neckbandAndInterior}
          <path d={standBand} transform="translate(0.8, 2.2)" fill={palette.castColor} opacity={palette.castAlphaLayer} filter={`url(#${uid}_crispShadow)`} />
          <path d={standBand} fill={palette.baseFill} stroke={palette.softEdgeStroke} strokeWidth="0.48" strokeLinejoin="round" />
          {isStriped && <path d={standBand} fill={`url(#${uid}_stripe)`} opacity="0.86" />}
          <path d={standBand} fill={`url(#${uid}_tex)`} opacity="0.72" />
          <path d={standBand} fill={`url(#${uid}_standDirLight)`} style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }} />
          <path d={frontTab} fill={palette.baseFill} stroke={palette.softSeamStroke} strokeWidth="0.46" strokeLinejoin="round" />
          <path d={frontTab} fill={`url(#${uid}_standDirLight)`} style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }} />
          <path
            d="M 170 45.4 C 179 50.4, 189 52.2, 199 52.2"
            fill="none"
            stroke={palette.microStitchStroke}
            strokeWidth="0.36"
            strokeDasharray="1.15 0.85"
            strokeLinecap="round"
          />
          {renderButton(199.5, 55.8, 2.25, 'mandarin-btn')}
        </>
      );
    }

    // 2. FRENCH WING COLLAR (Formal Tuxedo)
    if (d.collarStyle === 'french_wing') {
      const leftWing = `M 167.5 43 L 197.5 50.8 L 179.5 66 L 164.5 51.8 Z`;
      const rightWing = `M 232.5 43 L 202.5 50.8 L 220.5 66 L 235.5 51.8 Z`;
      return wrapCollar(
        <>
          {neckbandAndInterior}
          <path d={leftWing} transform="translate(0.6, 2.2)" fill={palette.castColor} opacity={palette.castAlphaCollar * 0.9} filter={`url(#${uid}_crispShadow)`} />
          <path d={rightWing} transform="translate(1.4, 2.4)" fill={palette.castColor} opacity={palette.castAlphaCollar} filter={`url(#${uid}_crispShadow)`} />
          {[
            { wp: leftWing, grad: `${uid}_collarLeftLight` },
            { wp: rightWing, grad: `${uid}_collarRightLight` },
          ].map((item, idx) => (
            <g key={idx}>
              <path d={item.wp} fill={palette.baseFill} stroke={palette.softSeamStroke} strokeWidth="0.48" strokeLinejoin="round" />
              {isStriped && <path d={item.wp} fill={`url(#${uid}_stripe)`} opacity="0.86" />}
              <path d={item.wp} fill={`url(#${uid}_tex)`} opacity="0.72" />
              <path d={item.wp} fill={`url(#${item.grad})`} style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }} />
            </g>
          ))}
        </>
      );
    }

    // 3. ELEGANT ITALIAN SPREAD / CLASSIC POINT / BUTTON-DOWN COLLAR
    const isSpread = d.collarStyle === 'spread_italian';
    const isButtonDown = d.collarStyle === 'button_down';

    // Crisp, well-proportioned collar leaves resting naturally over the shoulder seam
    const leftLeafPath = isSpread
      ? `M 166 41.2 C 173 36.8, 186 41.5, 198 51.2 L 152.5 73.5 C 151.5 65.5, 154 57.5, 156.5 51.8 C 158.8 46.5, 162 43, 166 41.2 Z`
      : isButtonDown
      ? `M 166 41.2 C 173 36.8, 186 41.5, 198.5 51.2 C 191.5 64, 184 76.2, 176.2 86.5 C 167 77.5, 161 65.5, 158.5 55.8 C 160.2 49, 162.8 43.8, 166 41.2 Z`
      : `M 166 41.2 C 173 36.8, 186 41.5, 198.5 51.2 L 172.5 86.5 C 164.5 76.5, 159.5 64.5, 157.5 55.2 C 159.5 48.5, 162.5 43.5, 166 41.2 Z`;

    const rightLeafPath = isSpread
      ? `M 234 41.2 C 227 36.8, 214 41.5, 202 51.2 L 247.5 73.5 C 248.5 65.5, 246 57.5, 243.5 51.8 C 241.2 46.5, 238 43, 234 41.2 Z`
      : isButtonDown
      ? `M 234 41.2 C 227 36.8, 214 41.5, 201.5 51.2 C 208.5 64, 216 76.2, 223.8 86.5 C 233 77.5, 239 65.5, 241.5 55.8 C 239.8 49, 237.2 43.8, 234 41.2 Z`
      : `M 234 41.2 C 227 36.8, 214 41.5, 201.5 51.2 L 227.5 86.5 C 235.5 76.5, 240.5 64.5, 242.5 55.2 C 240.5 48.5, 237.5 43.5, 234 41.2 Z`;

    const leftRollHighlight = `M 167.2 40.6 C 174 37.8, 185.5 42.2, 196.4 50.4`;
    const rightRollHighlight = `M 232.8 40.6 C 226 37.8, 214.5 42.2, 203.6 50.4`;

    const leftStitch = isSpread
      ? `M 194.2 52.0 L 154.8 70.6 C 154 64.2, 156 57.6, 158.4 52.6 C 160.2 48.2, 163 45, 166.5 43.2`
      : isButtonDown
      ? `M 195.2 52.5 C 188.6 64, 181.8 74.8, 175.6 83.2 C 167.8 75.2, 162.8 64.5, 160.8 56.2 C 162.4 50, 164.6 45.5, 167.2 43.2`
      : `M 195.2 52.5 L 172.4 83.0 C 165.8 74.2, 161.4 63.8, 159.8 55.6 C 161.4 49.5, 164 45.2, 167.2 43.2`;

    const rightStitch = isSpread
      ? `M 205.8 52.0 L 245.2 70.6 C 246 64.2, 244 57.6, 241.6 52.6 C 239.8 48.2, 237 45, 233.5 43.2`
      : isButtonDown
      ? `M 204.8 52.5 C 211.4 64, 218.2 74.8, 224.4 83.2 C 232.2 75.2, 237.2 64.5, 239.2 56.2 C 237.6 50, 235.4 45.5, 232.8 43.2`
      : `M 204.8 52.5 L 227.6 83.0 C 234.2 74.2, 238.6 63.8, 240.2 55.6 C 238.6 49.5, 236 45.2, 232.8 43.2`;

    return wrapCollar(
      <>
        {neckbandAndInterior}

        {/* Crisp directional low-opacity cast shadows directly under collar tips (key light from top-left) */}
        <path
          d={leftLeafPath}
          transform="translate(0.55, 2.8)"
          fill={palette.castColor}
          opacity={palette.castAlphaCollar * 0.95}
          filter={`url(#${uid}_crispShadow)`}
        />
        <path
          d={rightLeafPath}
          transform="translate(1.65, 3.0)"
          fill={palette.castColor}
          opacity={palette.castAlphaCollar * 1.14}
          filter={`url(#${uid}_crispShadow)`}
        />

        {/* Sculpted Left & Right Collar Leaves */}
        {[
          { path: leftLeafPath, roll: leftRollHighlight, stitch: leftStitch, grad: `${uid}_collarLeftLight` },
          { path: rightLeafPath, roll: rightRollHighlight, stitch: rightStitch, grad: `${uid}_collarRightLight` },
        ].map((leaf, idx) => (
          <g key={idx}>
            <path
              d={leaf.path}
              fill={palette.baseFill}
              stroke={palette.softEdgeStroke}
              strokeWidth="0.5"
              strokeLinejoin="round"
            />
            {isStriped && <path d={leaf.path} fill={`url(#${uid}_stripe)`} opacity="0.86" />}
            <path d={leaf.path} fill={`url(#${uid}_tex)`} opacity="0.72" />
            <path
              d={leaf.path}
              fill={`url(#${leaf.grad})`}
              style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
            />
            {/* Sculpted collar roll fold depth under the crest */}
            <path
              d={leaf.roll}
              transform="translate(0, 1.25)"
              fill="none"
              stroke={palette.castColor}
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity={palette.castAlphaLayer * 0.85}
            />
            {/* Delicate natural roll crest highlight */}
            <path
              d={leaf.roll}
              fill="none"
              stroke={palette.rimCatchlight}
              strokeWidth="1.0"
              strokeLinecap="round"
              opacity={idx === 0 ? '0.84' : '0.52'}
            />
            {/* Ultra-fine 22-SPI edge micro-topstitching */}
            <path
              d={leaf.stitch}
              fill="none"
              stroke={palette.microStitchStroke}
              strokeWidth="0.36"
              strokeDasharray="1.15 0.85"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}

        {/* Button-Down Collar Tip Mini Mother-of-Pearl Buttons */}
        {isButtonDown && (
          <>
            {renderButton(176.2, 79.8, 1.8, 'bd-l')}
            {renderButton(223.8, 79.8, 1.8, 'bd-r')}
          </>
        )}
      </>
    );
  };

  // ============================================================================
  // Back View Sculpted Collar
  // ============================================================================
  const renderBackCollar = () => {
    const isMandarin = d.collarStyle === 'mandarin_stand';
    const collarBackBand = `
      M 166.5 42.5
      C 172 30, 185 27.5, 200 27.5
      C 215 27.5, 228 30, 233.5 42.5
      C 232 51, 220 55, 200 55
      C 180 55, 168 51, 166.5 42.5
      Z
    `;
    const collarBackLeaf = `
      M 166 40.5
      C 172 28.5, 185 26.5, 200 26.5
      C 215 26.5, 228 28.5, 234 40.5
      L 232.2 48
      C 222 53.5, 211 55.2, 200 55.2
      C 189 55.2, 178 53.5, 167.8 48
      Z
    `;
    const shape = isMandarin ? collarBackBand : collarBackLeaf;

    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('collar') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        <path
          d={shape}
          transform="translate(1.0, 2.4)"
          fill={palette.castColor}
          opacity={palette.castAlphaCollar}
          filter={`url(#${uid}_crispShadow)`}
        />
        <path
          d={shape}
          fill={palette.baseFill}
          stroke={palette.softEdgeStroke}
          strokeWidth="0.48"
          strokeLinejoin="round"
        />
        {isStriped && <path d={shape} fill={`url(#${uid}_stripe)`} opacity="0.86" />}
        <path d={shape} fill={`url(#${uid}_tex)`} opacity="0.72" />
        <path
          d={shape}
          fill={`url(#${uid}_standDirLight)`}
          style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
        />
        <path
          d="M 171 35.5 C 181 30.2, 218 30.2, 229 35.5"
          fill="none"
          stroke={palette.rimCatchlight}
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.64"
        />
        <path
          d="M 170 46.5 C 181 51.8, 219 51.8, 230 46.5"
          fill="none"
          stroke={palette.microStitchStroke}
          strokeWidth="0.36"
          strokeDasharray="1.15 0.85"
          strokeLinecap="round"
        />
      </g>
    );
  };

  // ============================================================================
  // Raised Center Placket (Standard / French Front / Covered Tuxedo Fly)
  // - 6 evenly spaced buttons ending cleanly at Y=317 (well above bottom hem stitch!)
  // - Subtle raised bevel dimension + crisp directional cast shadow on right edge
  // ============================================================================
  const renderFrontPlacket = () => {
    // 6 tailored buttons spaced 45px apart; bottom horizontal button sits at Y=317,
    // leaving a generous 35px clearance above the bottom hem stitch line (Y=352.2).
    const buttonYs = [92, 137, 182, 227, 272, 317];

    if (d.placketStyle === 'french_front') {
      return (
        <g>
          <rect x="200.2" y="60" width="3.2" height="294.8" fill={`url(#${uid}_placketCast)`} />
          <line x1="200" y1="60" x2="200" y2="354.8" stroke={palette.softSeamStroke} strokeWidth="0.46" />
          {buttonYs.map((y, idx) => (
            <g key={y}>
              {renderButtonhole(200, y, idx !== buttonYs.length - 1, idx === buttonYs.length - 1)}
              {renderButton(200, y, 2.6, `ff-btn-${y}`)}
            </g>
          ))}
        </g>
      );
    }

    if (d.placketStyle === 'covered_fly') {
      return (
        <g>
          <rect x="207.2" y="60" width="4.2" height="294.8" fill={`url(#${uid}_placketCast)`} />
          <rect
            x="192.8"
            y="60"
            width="14.4"
            height="294.8"
            fill={palette.baseFill}
            stroke={palette.softSeamStroke}
            strokeWidth="0.44"
          />
          {isStriped && <rect x="192.8" y="60" width="14.4" height="294.8" fill={`url(#${uid}_stripe)`} opacity="0.88" />}
          <rect x="192.8" y="60" width="14.4" height="294.8" fill={`url(#${uid}_tex)`} opacity="0.72" />
          <rect
            x="192.8"
            y="60"
            width="14.4"
            height="294.8"
            fill={`url(#${uid}_placketBevel)`}
            style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
          />
          <line x1="193.6" y1="61" x2="193.6" y2="353.8" stroke={palette.rimCatchlight} strokeWidth="0.65" opacity="0.62" />
          <line
            x1="205.6"
            y1="61.5"
            x2="205.6"
            y2="352"
            stroke={palette.microStitchStroke}
            strokeWidth="0.36"
            strokeDasharray="1.15 0.85"
          />
        </g>
      );
    }

    // Standard Classic Raised Bespoke Placket
    return (
      <g>
        {/* Crisp directional cast shadow along right edge of raised placket */}
        <rect x="207.2" y="60" width="4.2" height="294.8" fill={`url(#${uid}_placketCast)`} />
        <rect
          x="192.8"
          y="60"
          width="14.4"
          height="294.8"
          fill={palette.baseFill}
          stroke={palette.softSeamStroke}
          strokeWidth="0.44"
        />
        {isStriped && <rect x="192.8" y="60" width="14.4" height="294.8" fill={`url(#${uid}_stripe)`} opacity="0.88" />}
        <rect x="192.8" y="60" width="14.4" height="294.8" fill={`url(#${uid}_tex)`} opacity="0.72" />
        {/* Subtle raised dimension bevel matching top-left key light */}
        <rect
          x="192.8"
          y="60"
          width="14.4"
          height="294.8"
          fill={`url(#${uid}_placketBevel)`}
          style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
        />
        {/* Crisp soft key-light catchlight on left raised edge */}
        <line x1="193.6" y1="61" x2="193.6" y2="353.8" stroke={palette.rimCatchlight} strokeWidth="0.68" opacity="0.66" />

        {/* Ultra-fine 22-SPI twin micro-topstitching */}
        <line
          x1="194.6"
          y1="61.5"
          x2="194.6"
          y2="352.2"
          stroke={palette.microStitchStroke}
          strokeWidth="0.36"
          strokeDasharray="1.15 0.85"
        />
        <line
          x1="205.4"
          y1="61.5"
          x2="205.4"
          y2="352.2"
          stroke={palette.microStitchStroke}
          strokeWidth="0.36"
          strokeDasharray="1.15 0.85"
        />

        {/* Delicate couture gold top & bottom bar-tacks (cleanly above hem stitch) */}
        <line x1="196.4" y1="66.5" x2="203.6" y2="66.5" stroke={palette.goldAccent} strokeWidth="0.54" strokeLinecap="round" opacity="0.64" />
        <line x1="196.4" y1="347.5" x2="203.6" y2="347.5" stroke={palette.goldAccent} strokeWidth="0.54" strokeLinecap="round" opacity="0.64" />

        {buttonYs.map((y, idx) => (
          <g key={y}>
            {renderButtonhole(200, y, idx !== buttonYs.length - 1, idx === buttonYs.length - 1)}
            {renderButton(200, y, 2.65, `sp-btn-${y}`)}
          </g>
        ))}
      </g>
    );
  };

  // ============================================================================
  // Fine Tactile Woven Fabric Micro-Texture & Pinstripe Patterns
  // ============================================================================
  const renderFabricPatterns = () => {
    const weave = palette.weaveStroke;
    const stripe = palette.stripeStroke;

    return (
      <>
        {d.fabricType === 'oxford_weave' ? (
          <pattern id={`${uid}_tex`} width="4.8" height="4.8" patternUnits="userSpaceOnUse">
            <rect width="2.4" height="2.4" fill={weave} opacity="0.68" />
            <rect x="2.4" y="2.4" width="2.4" height="2.4" fill={weave} opacity="0.52" />
            <line x1="0" y1="2.4" x2="4.8" y2="2.4" stroke={weave} strokeWidth="0.32" />
            <line x1="2.4" y1="0" x2="2.4" y2="4.8" stroke={weave} strokeWidth="0.32" />
          </pattern>
        ) : d.fabricType === 'twill_herringbone' ? (
          <pattern id={`${uid}_tex`} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M 0 6 L 6 0 M -2 2 L 2 -2 M 4 8 L 8 4" stroke={weave} strokeWidth="0.58" />
            <path d="M 0 3 L 3 0 M 3 6 L 6 3" stroke={weave} strokeWidth="0.3" opacity="0.58" />
          </pattern>
        ) : d.fabricType === 'linen_breeze' ? (
          <pattern id={`${uid}_tex`} width="14" height="12" patternUnits="userSpaceOnUse">
            <line x1="0" y1="3" x2="14" y2="3" stroke={weave} strokeWidth="0.38" strokeDasharray="5 2.5 2 2" />
            <line x1="0" y1="9" x2="14" y2="9" stroke={weave} strokeWidth="0.34" strokeDasharray="3 3 6 2" />
            <line x1="4" y1="0" x2="4" y2="12" stroke={weave} strokeWidth="0.34" strokeDasharray="4 3 3 2" />
            <line x1="10.5" y1="0" x2="10.5" y2="12" stroke={weave} strokeWidth="0.36" strokeDasharray="2 2.5 5 2.5" />
          </pattern>
        ) : d.fabricType === 'poplin_crisp' ? (
          <pattern id={`${uid}_tex`} width="3.8" height="3.8" patternUnits="userSpaceOnUse">
            <line x1="0" y1="1.9" x2="3.8" y2="1.9" stroke={weave} strokeWidth="0.28" opacity="0.65" />
            <line x1="1.9" y1="0" x2="1.9" y2="3.8" stroke={weave} strokeWidth="0.22" opacity="0.42" />
          </pattern>
        ) : (
          /* Refined Italian fine-twill / poplin cotton micro-grain */
          <pattern id={`${uid}_tex`} width="5" height="5" patternUnits="userSpaceOnUse">
            <path d="M 0 5 L 5 0 M -1.5 1.5 L 1.5 -1.5 M 3.5 6.5 L 6.5 3.5" stroke={weave} strokeWidth="0.28" opacity="0.58" />
            <line x1="0" y1="2.5" x2="5" y2="2.5" stroke={weave} strokeWidth="0.18" opacity="0.36" />
          </pattern>
        )}

        <pattern id={`${uid}_stripe`} width="7.2" height="10" patternUnits="userSpaceOnUse">
          <line x1="2.0" y1="0" x2="2.0" y2="10" stroke={stripe} strokeWidth="1.08" />
          <line x1="3.6" y1="0" x2="3.6" y2="10" stroke={stripe} strokeWidth="0.34" opacity="0.56" />
        </pattern>
      </>
    );
  };

  const renderBtnGradStops = () => {
    switch (d.buttonType) {
      case 'charcoal_dark':
        return (
          <>
            <stop offset="0%" stopColor="#606874" />
            <stop offset="50%" stopColor="#2A2F36" />
            <stop offset="100%" stopColor="#121519" />
          </>
        );
      case 'horn_wood':
        return (
          <>
            <stop offset="0%" stopColor="#BE8956" />
            <stop offset="52%" stopColor="#7C4B28" />
            <stop offset="100%" stopColor="#422410" />
          </>
        );
      case 'navy_matte':
        return (
          <>
            <stop offset="0%" stopColor="#4870A2" />
            <stop offset="54%" stopColor="#1E3A5F" />
            <stop offset="100%" stopColor="#0E1D33" />
          </>
        );
      case 'metal_silver':
        return (
          <>
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="46%" stopColor="#CBD5E1" />
            <stop offset="86%" stopColor="#7C8A9A" />
            <stop offset="100%" stopColor="#475569" />
          </>
        );
      case 'pearl_white':
      default:
        return (
          <>
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="56%" stopColor="#F3F6F9" />
            <stop offset="86%" stopColor="#DCE3EA" />
            <stop offset="100%" stopColor="#BEC7D1" />
          </>
        );
    }
  };

  // Gentle interactive tilt on desktop mouse hover only
  const flushTiltDom = useCallback(() => {
    tiltRafRef.current = null;
    const { rx, ry, active } = tiltTargetRef.current;
    if (tiltWrapperRef.current) {
      tiltWrapperRef.current.style.transform = active
        ? `perspective(960px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
        : 'perspective(960px) rotateX(0deg) rotateY(0deg)';
    }
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (compact || zoom !== 'fit' || e.pointerType !== 'mouse' || !stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      tiltTargetRef.current = {
        rx: -ny * 2.4,
        ry: nx * 3.0,
        active: true,
      };
      if (tiltRafRef.current === null) {
        tiltRafRef.current = window.requestAnimationFrame(flushTiltDom);
      }
    },
    [compact, zoom, flushTiltDom]
  );

  const handlePointerLeave = useCallback(() => {
    if (!tiltTargetRef.current.active) return;
    tiltTargetRef.current = { rx: 0, ry: 0, active: false };
    if (tiltRafRef.current === null) {
      tiltRafRef.current = window.requestAnimationFrame(flushTiltDom);
    }
  }, [flushTiltDom]);

  useEffect(() => {
    if (zoom !== 'fit' && tiltTargetRef.current.active) {
      tiltTargetRef.current = { rx: 0, ry: 0, active: false };
      flushTiltDom();
    }
  }, [zoom, flushTiltDom]);

  const activeZoomSpec = useMemo(
    () => ZOOM_PRESETS.find((z) => z.id === zoom) || ZOOM_PRESETS[0],
    [zoom]
  );

  const torsoPath = viewSide === 'front' ? FRONT_TORSO_PATH : BACK_TORSO_PATH;

  // ============================================================================
  // Refined Italian Luxury Fashion Illustration SVG
  // ============================================================================
  const svgElement = (
    <svg
      ref={svgRef}
      viewBox="0 0 400 390"
      xmlns="http://www.w3.org/2000/svg"
      className={
        compact
          ? 'w-full h-full max-h-[340px] object-contain mx-auto block'
          : 'w-full h-auto max-h-[285px] sm:max-h-[355px] mx-auto block'
      }
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`معاينة القميص (${viewSide === 'front' ? 'أمامي' : 'خلفي'}) - ${d.collarName} - ${d.fabricColorName}`}
    >
      <defs>
        {renderFabricPatterns()}

        {/* Crisp micro-feathered shadow filters (no heavy blurry clouds) */}
        <filter id={`${uid}_crispShadow`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.8" />
        </filter>
        <filter id={`${uid}_drapeSoft`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="1.5" />
        </filter>
        <filter id={`${uid}_studioDrop`} x="-22%" y="-22%" width="144%" height="144%">
          <feGaussianBlur stdDeviation="8.5" />
        </filter>

        {/* Precision Panel Clips */}
        <clipPath id={`${uid}_torsoClip`}>
          <path d={torsoPath} />
        </clipPath>
        <clipPath id={`${uid}_leftSleeveClip`}>
          <path d={LEFT_SLEEVE_PATH} />
        </clipPath>
        <clipPath id={`${uid}_rightSleeveClip`}>
          <path d={RIGHT_SLEEVE_PATH} />
        </clipPath>

        {/* === ASYMMETRICAL DIRECTIONAL STUDIO LIGHTING (TOP-LEFT KEY -> RIGHT DEPTH) === */}
        {/* Torso Directional Lighting */}
        <linearGradient id={`${uid}_torsoDirLight`} gradientUnits="userSpaceOnUse" x1="114" y1="54" x2="286" y2="280">
          {palette.isDark ? (
            <>
              <stop offset="0%" stopColor={palette.darkKeyLight} stopOpacity="0.22" />
              <stop offset="32%" stopColor={palette.baseFill} stopOpacity="0" />
              <stop offset="72%" stopColor={palette.darkShadowSoft} stopOpacity="0.34" />
              <stop offset="100%" stopColor={palette.darkShadowDeep} stopOpacity="0.58" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor={palette.mulSoft} stopOpacity="0.24" />
              <stop offset="12%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="76%" stopColor={palette.mulSoft} stopOpacity="0.62" />
              <stop offset="92%" stopColor={palette.mulMid} stopOpacity="0.78" />
              <stop offset="100%" stopColor={palette.mulDeep} stopOpacity="0.88" />
            </>
          )}
        </linearGradient>

        {/* Subtle Bottom Hem Falloff */}
        <linearGradient id={`${uid}_torsoBottomFalloff`} gradientUnits="userSpaceOnUse" x1="0" y1="260" x2="0" y2="360">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop
            offset="100%"
            stopColor={palette.isDark ? palette.darkShadowDeep : palette.mulMid}
            stopOpacity={palette.isDark ? '0.32' : '0.46'}
          />
        </linearGradient>

        {/* Left Sleeve (Key-Light Side: luminous outer left, gentle shadow facing torso) */}
        <linearGradient id={`${uid}_sleeveLeftLight`} x1="0%" y1="10%" x2="100%" y2="24%">
          {palette.isDark ? (
            <>
              <stop offset="0%" stopColor={palette.darkKeyLight} stopOpacity="0.24" />
              <stop offset="38%" stopColor={palette.baseFill} stopOpacity="0" />
              <stop offset="78%" stopColor={palette.darkShadowSoft} stopOpacity="0.36" />
              <stop offset="100%" stopColor={palette.darkShadowDeep} stopOpacity="0.56" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="44%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="78%" stopColor={palette.mulSoft} stopOpacity="0.66" />
              <stop offset="100%" stopColor={palette.mulMid} stopOpacity="0.84" />
            </>
          )}
        </linearGradient>

        {/* Right Sleeve (Shadow Side: soft front fill, richer directional shadow toward outer right) */}
        <linearGradient id={`${uid}_sleeveRightLight`} x1="0%" y1="18%" x2="100%" y2="28%">
          {palette.isDark ? (
            <>
              <stop offset="0%" stopColor={palette.darkShadowSoft} stopOpacity="0.26" />
              <stop offset="34%" stopColor={palette.baseFill} stopOpacity="0" />
              <stop offset="74%" stopColor={palette.darkShadowSoft} stopOpacity="0.44" />
              <stop offset="100%" stopColor={palette.darkShadowDeep} stopOpacity="0.68" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor={palette.mulMid} stopOpacity="0.62" />
              <stop offset="28%" stopColor={palette.mulSoft} stopOpacity="0.36" />
              <stop offset="66%" stopColor={palette.mulMid} stopOpacity="0.72" />
              <stop offset="100%" stopColor={palette.mulDeep} stopOpacity="0.92" />
            </>
          )}
        </linearGradient>

        {/* Collar Directional Lighting (Top-Left Key -> Right Shadow Depth) */}
        <linearGradient id={`${uid}_standDirLight`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.isDark ? palette.darkKeyLight : '#FFFFFF'} stopOpacity={palette.isDark ? '0.18' : '0'} />
          <stop offset="46%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="82%" stopColor={palette.isDark ? palette.darkShadowSoft : palette.mulMid} stopOpacity={palette.isDark ? '0.36' : '0.68'} />
          <stop offset="100%" stopColor={palette.isDark ? palette.darkShadowDeep : palette.mulDeep} stopOpacity={palette.isDark ? '0.58' : '0.88'} />
        </linearGradient>

        <linearGradient id={`${uid}_collarLeftLight`} x1="15%" y1="10%" x2="90%" y2="92%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="62%" stopColor={palette.isDark ? palette.darkShadowSoft : palette.mulSoft} stopOpacity={palette.isDark ? '0.24' : '0.42'} />
          <stop offset="100%" stopColor={palette.isDark ? palette.darkShadowDeep : palette.mulMid} stopOpacity={palette.isDark ? '0.46' : '0.72'} />
        </linearGradient>

        <linearGradient id={`${uid}_collarRightLight`} x1="10%" y1="10%" x2="92%" y2="92%">
          <stop offset="0%" stopColor={palette.isDark ? palette.darkShadowSoft : palette.mulSoft} stopOpacity={palette.isDark ? '0.22' : '0.36'} />
          <stop offset="56%" stopColor={palette.isDark ? palette.darkShadowSoft : palette.mulMid} stopOpacity={palette.isDark ? '0.40' : '0.66'} />
          <stop offset="100%" stopColor={palette.isDark ? palette.darkShadowDeep : palette.mulDeep} stopOpacity={palette.isDark ? '0.62' : '0.88'} />
        </linearGradient>

        {/* Clean Inner Neck Cavity & Back Shirttail Gradients */}
        <linearGradient id={`${uid}_innerNeck`} x1="0%" y1="0%" x2="25%" y2="100%">
          <stop offset="0%" stopColor={palette.neckInteriorTop} />
          <stop offset="68%" stopColor={palette.neckInteriorDeep} />
          <stop offset="100%" stopColor={palette.neckInteriorTop} />
        </linearGradient>
        <linearGradient id={`${uid}_innerHemGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.innerHemTop} />
          <stop offset="100%" stopColor={palette.innerHemBottom} />
        </linearGradient>

        {/* Raised Placket Bevel & Crisp Right Cast Shadow */}
        <linearGradient id={`${uid}_placketBevel`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="64%" stopColor={palette.isDark ? palette.darkShadowSoft : palette.mulSoft} stopOpacity={palette.isDark ? '0.22' : '0.36'} />
          <stop offset="100%" stopColor={palette.isDark ? palette.darkShadowDeep : palette.mulMid} stopOpacity={palette.isDark ? '0.46' : '0.72'} />
        </linearGradient>
        <linearGradient id={`${uid}_placketCast`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.castColor} stopOpacity={palette.castAlphaCollar} />
          <stop offset="55%" stopColor={palette.castColor} stopOpacity={palette.castAlphaLayer * 0.48} />
          <stop offset="100%" stopColor={palette.castColor} stopOpacity="0" />
        </linearGradient>

        {/* Back Pleat Subtle Directional Drape Gradients */}
        <linearGradient id={`${uid}_pleatCastL`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.castColor} stopOpacity={palette.castAlphaLayer * 0.85} />
          <stop offset="100%" stopColor={palette.castColor} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}_pleatCastR`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.castColor} stopOpacity={palette.castAlphaCollar * 0.92} />
          <stop offset="100%" stopColor={palette.castColor} stopOpacity="0" />
        </linearGradient>

        {/* Glossy Mother-of-Pearl Sheen, 4-Hole Button & Gold Cufflink Hardware */}
        <linearGradient id={`${uid}_mopSheen`} x1="12%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#F5FAFD" stopOpacity="0.86" />
          <stop offset="46%" stopColor="#FCF3EC" stopOpacity="0.54" />
          <stop offset="100%" stopColor="#DAE3EC" stopOpacity="0.30" />
        </linearGradient>
        <radialGradient id={`${uid}_btnGrad`} cx="32%" cy="28%" r="72%">
          {renderBtnGradStops()}
        </radialGradient>
        <linearGradient id={`${uid}_cuffGold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5E2B8" />
          <stop offset="42%" stopColor="#C9A25B" />
          <stop offset="82%" stopColor="#946F32" />
          <stop offset="100%" stopColor="#65491C" />
        </linearGradient>
        <radialGradient id={`${uid}_cuffInlay`} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="52%" stopColor="#EFECE4" />
          <stop offset="100%" stopColor="#C8C0B2" />
        </radialGradient>
      </defs>

      {/* Soft Directional Studio Backdrop Drop Shadow (offset bottom-right from top-left key light) */}
      <g opacity="0.42" transform="translate(7, 11)" filter={`url(#${uid}_studioDrop)`}>
        <path d={FULL_SHADOW_SILHOUETTE} fill="#040A09" />
      </g>

      <g>
        {/* 1. SUBTLE INNER BACK SHIRTTAIL PEEK (Front View) */}
        {viewSide === 'front' && (
          <path
            d={INNER_BACK_HEM_PEEK}
            fill={`url(#${uid}_innerHemGrad)`}
            stroke={palette.softEdgeStroke}
            strokeWidth="0.44"
            strokeLinejoin="round"
          />
        )}

        {/* 2. ANATOMICAL SET-IN SLEEVES WITH DIRECTIONAL STUDIO LIGHTING & DELICATE INNER-ELBOW FOLDS */}
        {/* Left Sleeve (Key-Light Side) */}
        <g>
          <path
            d={LEFT_SLEEVE_PATH}
            fill={palette.baseFill}
            stroke={palette.softEdgeStroke}
            strokeWidth="0.46"
            strokeLinejoin="round"
          />
          {isStriped && <path d={LEFT_SLEEVE_PATH} fill={`url(#${uid}_stripe)`} opacity="0.88" />}
          <path d={LEFT_SLEEVE_PATH} fill={`url(#${uid}_tex)`} opacity="0.72" />
          <g clipPath={`url(#${uid}_leftSleeveClip)`}>
            <path
              d={LEFT_SLEEVE_PATH}
              fill={`url(#${uid}_sleeveLeftLight)`}
              style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
            />
            {/* Key-light outer upper-arm catchlight */}
            <path
              d="M 97 64 C 87 74, 82 94, 79 124"
              fill="none"
              stroke={palette.rimCatchlight}
              strokeWidth="2.4"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeSoft)`}
              opacity={palette.isDark ? '0.18' : '0.45'}
            />
            {/* Graceful subtle diagonal tension creases near inner elbow */}
            <g style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}>
              <path
                d="M 102 203 C 95 210, 88 216, 80 220"
                fill="none"
                stroke={palette.isDark ? palette.darkShadowDeep : palette.mulFold}
                strokeWidth="2.0"
                strokeLinecap="round"
                filter={`url(#${uid}_drapeSoft)`}
                opacity={palette.isDark ? '0.42' : '0.52'}
              />
              <path
                d="M 99.5 219 C 93.5 224.5, 87.5 229, 81 232.5"
                fill="none"
                stroke={palette.isDark ? palette.darkShadowSoft : palette.mulFold}
                strokeWidth="1.5"
                strokeLinecap="round"
                filter={`url(#${uid}_drapeSoft)`}
                opacity={palette.isDark ? '0.30' : '0.38'}
              />
            </g>
          </g>
        </g>

        {/* Right Sleeve (Shadow Side) */}
        <g>
          <path
            d={RIGHT_SLEEVE_PATH}
            fill={palette.baseFill}
            stroke={palette.softEdgeStroke}
            strokeWidth="0.46"
            strokeLinejoin="round"
          />
          {isStriped && <path d={RIGHT_SLEEVE_PATH} fill={`url(#${uid}_stripe)`} opacity="0.88" />}
          <path d={RIGHT_SLEEVE_PATH} fill={`url(#${uid}_tex)`} opacity="0.72" />
          <g clipPath={`url(#${uid}_rightSleeveClip)`}>
            <path
              d={RIGHT_SLEEVE_PATH}
              fill={`url(#${uid}_sleeveRightLight)`}
              style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
            />
            {/* Graceful subtle diagonal tension creases near inner elbow (slightly richer on shadow side) */}
            <g style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}>
              <path
                d="M 298 203 C 305 210, 312 216, 320 220"
                fill="none"
                stroke={palette.isDark ? palette.darkShadowDeep : palette.mulFold}
                strokeWidth="2.1"
                strokeLinecap="round"
                filter={`url(#${uid}_drapeSoft)`}
                opacity={palette.isDark ? '0.48' : '0.62'}
              />
              <path
                d="M 300.5 219 C 306.5 224.5, 312.5 229, 319 232.5"
                fill="none"
                stroke={palette.isDark ? palette.darkShadowSoft : palette.mulFold}
                strokeWidth="1.6"
                strokeLinecap="round"
                filter={`url(#${uid}_drapeSoft)`}
                opacity={palette.isDark ? '0.36' : '0.46'}
              />
            </g>
          </g>
        </g>

        {/* 3. TAILORED SLIM-FIT TORSO PANEL WITH ASYMMETRICAL DIRECTIONAL STUDIO LIGHTING */}
        <path
          d={torsoPath}
          fill={palette.baseFill}
          stroke={palette.softEdgeStroke}
          strokeWidth="0.46"
          strokeLinejoin="round"
        />
        {isStriped && <path d={torsoPath} fill={`url(#${uid}_stripe)`} opacity="0.90" />}
        <path d={torsoPath} fill={`url(#${uid}_tex)`} opacity="0.72" />

        <g clipPath={`url(#${uid}_torsoClip)`}>
          {/* Top-Left Key Light -> Gentle Right Depth */}
          <path
            d={torsoPath}
            fill={`url(#${uid}_torsoDirLight)`}
            style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
          />
          <path
            d={torsoPath}
            fill={`url(#${uid}_torsoBottomFalloff)`}
            style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}
          />

          {/* Soft shoulder top-left key catchlight */}
          <path
            d="M 105 58.5 C 126 52.5, 146 48.5, 166 45.5"
            fill="none"
            stroke={palette.rimCatchlight}
            strokeWidth="2.4"
            strokeLinecap="round"
            filter={`url(#${uid}_drapeSoft)`}
            opacity={palette.isDark ? '0.18' : '0.48'}
          />

          {/* Very subtle graceful fabric drape shadows (underarms & slim-fit lower waist taper) */}
          <g style={{ mixBlendMode: palette.isDark ? 'normal' : 'multiply' }}>
            {/* Delicate underarm ease folds */}
            <path
              d="M 118.5 135 C 125 144, 131 153, 136 164"
              fill="none"
              stroke={palette.isDark ? palette.darkShadowDeep : palette.mulFold}
              strokeWidth="2.2"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeSoft)`}
              opacity={palette.isDark ? '0.32' : '0.42'}
            />
            <path
              d="M 281.5 135 C 275 144, 269 153, 264 164"
              fill="none"
              stroke={palette.isDark ? palette.darkShadowDeep : palette.mulFold}
              strokeWidth="2.4"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeSoft)`}
              opacity={palette.isDark ? '0.44' : '0.56'}
            />

            {/* Graceful slim-fit lower waist side drape folds */}
            <path
              d="M 131 224 C 132 252, 130 282, 127 316"
              fill="none"
              stroke={palette.isDark ? palette.darkShadowSoft : palette.mulFold}
              strokeWidth="2.4"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeSoft)`}
              opacity={palette.isDark ? '0.26' : '0.34'}
            />
            <path
              d="M 269 224 C 268 252, 270 282, 273 316"
              fill="none"
              stroke={palette.isDark ? palette.darkShadowDeep : palette.mulFold}
              strokeWidth="2.8"
              strokeLinecap="round"
              filter={`url(#${uid}_drapeSoft)`}
              opacity={palette.isDark ? '0.38' : '0.50'}
            />
          </g>
        </g>

        {/* 4. SOFT TONAL ARMHOLE SEAMS (SCYE) + ULTRA-FINE MICRO-TOPSTITCHING */}
        <g>
          {/* Left armhole seam + delicate felled-seam stitching */}
          <path
            d="M 102 57.5 C 107.5 82, 113.5 109, 118 134"
            fill="none"
            stroke={palette.softSeamStroke}
            strokeWidth="0.54"
            strokeLinecap="round"
          />
          <path
            d="M 104.5 58.6 C 109.8 82.8, 115.6 109, 120 133.2"
            fill="none"
            stroke={palette.microStitchStroke}
            strokeWidth="0.34"
            strokeDasharray="1.15 0.85"
            strokeLinecap="round"
          />
          {/* Right armhole seam + subtle shadow edge + delicate felled-seam stitching */}
          <path
            d="M 298 57.5 C 292.5 82, 286.5 109, 282 134"
            fill="none"
            stroke={palette.softSeamStroke}
            strokeWidth="0.58"
            strokeLinecap="round"
          />
          <path
            d="M 295.5 58.6 C 290.2 82.8, 284.4 109, 280 133.2"
            fill="none"
            stroke={palette.microStitchStroke}
            strokeWidth="0.34"
            strokeDasharray="1.15 0.85"
            strokeLinecap="round"
          />
        </g>

        {/* 5. TAILORED HEM CURVE MICRO-TOPSTITCHING & BESPOKE SIDE GUSSETS */}
        <path
          d={
            viewSide === 'front'
              ? 'M 123 334.5 C 125.5 343.5, 139.5 349.5, 162.5 351.2 Q 200 353, 237.5 351.2 C 260.5 349.5, 274.5 343.5, 277 334.5'
              : 'M 123 334.5 C 125.5 345.8, 140.5 352.2, 163.5 354.4 Q 200 356.4, 236.5 354.4 C 259.5 352.2, 274.5 345.8, 277 334.5'
          }
          fill="none"
          stroke={palette.microStitchStroke}
          strokeWidth="0.36"
          strokeDasharray="1.15 0.85"
          strokeLinecap="round"
        />

        {/* Delicate side-seam triangular gussets */}
        <g>
          <path
            d="M 121 328.5 L 126.4 334 L 121.5 338.8 Z"
            fill={palette.baseFill}
            stroke={palette.softSeamStroke}
            strokeWidth="0.44"
            strokeLinejoin="round"
          />
          <path
            d="M 279 328.5 L 273.6 334 L 278.5 338.8 Z"
            fill={palette.baseFill}
            stroke={palette.softSeamStroke}
            strokeWidth="0.44"
            strokeLinejoin="round"
          />
        </g>

        {/* 6. SLEEVE WRIST PLEATS & BACK GAUNTLET PLACKETS */}
        {renderSleeveDetails('left')}
        {renderSleeveDetails('right')}

        {/* 7. FRONT OR BACK ITALIAN TAILORING DETAILS */}
        {viewSide === 'front' ? (
          <>
            {/* Soft forward shoulder yoke seam & ultra-fine topstitching */}
            <path
              d="M 103.5 61.2 C 125 55.2, 146 51.2, 166.5 48.2"
              fill="none"
              stroke={palette.softSeamStroke}
              strokeWidth="0.44"
              opacity="0.72"
            />
            <path
              d="M 104.2 63.2 C 125.5 57.2, 146.5 53.2, 166.5 50.2"
              fill="none"
              stroke={palette.microStitchStroke}
              strokeWidth="0.34"
              strokeDasharray="1.15 0.85"
              strokeLinecap="round"
            />
            <path
              d="M 296.5 61.2 C 275 55.2, 254 51.2, 233.5 48.2"
              fill="none"
              stroke={palette.softSeamStroke}
              strokeWidth="0.44"
              opacity="0.72"
            />
            <path
              d="M 295.8 63.2 C 274.5 57.2, 253.5 53.2, 233.5 50.2"
              fill="none"
              stroke={palette.microStitchStroke}
              strokeWidth="0.34"
              strokeDasharray="1.15 0.85"
              strokeLinecap="round"
            />
            {renderFrontPlacket()}
            {renderPocket()}
          </>
        ) : (
          /* BACK VIEW: Sculpted Split Shoulder Yoke, Locker Loop & Graceful Side Pleats */
          <g>
            {/* Soft directional shadow directly beneath split shoulder yoke */}
            <path
              d="M 108.5 87.2 Q 154 84, 200 90.2 Q 246 84, 291.5 87.2"
              fill="none"
              stroke={palette.castColor}
              strokeWidth="2.0"
              opacity={palette.castAlphaLayer}
              filter={`url(#${uid}_crispShadow)`}
            />
            <path
              d="M 108.5 85.8 Q 154 82.6, 200 88.8 Q 246 82.6, 291.5 85.8"
              fill="none"
              stroke={palette.softSeamStroke}
              strokeWidth="0.54"
              strokeLinejoin="round"
            />
            <path
              d="M 109.2 83.6 Q 154 80.5, 200 86.6 Q 246 80.5, 290.8 83.6"
              fill="none"
              stroke={palette.microStitchStroke}
              strokeWidth="0.36"
              strokeDasharray="1.15 0.85"
              strokeLinecap="round"
            />
            {/* Split-yoke center seam */}
            <line x1="200" y1="54" x2="200" y2="88.8" stroke={palette.softSeamStroke} strokeWidth="0.46" />
            {/* Locker loop */}
            <path
              d="M 196.6 88.6 C 196.6 83.4, 203.4 83.4, 203.4 88.6"
              fill="none"
              stroke={palette.softSeamStroke}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 196.6 88.6 C 196.6 83.4, 203.4 83.4, 203.4 88.6"
              fill="none"
              stroke={palette.rimCatchlight}
              strokeWidth="0.55"
              strokeLinecap="round"
            />
            {/* Twin tailored side back pleats with graceful directional drape */}
            <rect x="148.5" y="86.5" width="3.4" height="78" fill={`url(#${uid}_pleatCastL)`} />
            <path d="M 148.5 86.5 C 148 112, 147.6 138, 147.2 162" fill="none" stroke={palette.softSeamStroke} strokeWidth="0.5" strokeLinecap="round" />

            <rect x="251.5" y="86.5" width="4.0" height="82" fill={`url(#${uid}_pleatCastR)`} />
            <path d="M 251.5 86.5 C 252 112, 252.4 138, 252.8 162" fill="none" stroke={palette.softSeamStroke} strokeWidth="0.52" strokeLinecap="round" />
          </g>
        )}

        {/* 8. CRISP WELL-FITTED SLEEVE CUFFS */}
        {renderCuff('left')}
        {renderCuff('right')}

        {/* 9. SCULPTED ITALIAN COLLAR */}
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

  // ============================================================================
  // Preserved Luxury Studio Backdrop, Card Layout, Toggle, Zoom Bar & Summary Strip
  // ============================================================================
  const studioBackdropClass =
    lighting === 'warm'
      ? 'bg-[radial-gradient(ellipse_74%_66%_at_50%_40%,_#434B45_0%,_#27312E_52%,_#151D1B_100%)]'
      : lighting === 'bright'
      ? 'bg-[radial-gradient(ellipse_74%_66%_at_50%_40%,_#4A5E5B_0%,_#2A3C3A_52%,_#162322_100%)]'
      : 'bg-[radial-gradient(ellipse_74%_66%_at_50%_40%,_#384E4B_0%,_#213432_54%,_#121F1E_100%)]';

  const shouldShowSummary = showSummaryStrip ?? showStudioControls;

  return (
    <div className={`w-full select-none ${className}`}>
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`relative w-full overflow-hidden rounded-[20px] border border-[#C9A25B]/35 shadow-[0_14px_34px_-16px_rgba(8,16,15,0.68),inset_0_1px_0_rgba(244,224,182,0.14)] transition-colors duration-300 ${studioBackdropClass}`}
      >
        {/* Subtle Overhead Softbox Studio Ambient Light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_62%_80%_at_50%_-10%,rgba(255,248,234,0.16)_0%,transparent_76%)]"
        />

        {/* Soft Studio Edge Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(8,15,14,0.46)_100%)]"
        />

        {/* Gentle Backlight Halo Behind Dark Fabrics */}
        {palette.isDark && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(236,222,190,0.20)_0%,rgba(236,222,190,0.05)_46%,transparent_72%)]"
          />
        )}

        {/* MINIMAL COMPACT TOP-RIGHT FLOATING GLASSMORPHISM FRONT/BACK TOGGLE */}
        {showStudioControls && (
          <div className="relative z-20 flex items-center justify-start px-3.5 pt-4 pb-2">
            <div
              className="inline-flex items-center rounded-full bg-black/32 backdrop-blur-md p-1 border border-white/18 shadow-sm"
              role="group"
              aria-label="زاوية معاينة القميص"
            >
              <button
                type="button"
                onClick={() => setViewSide('front')}
                className={`px-3 py-1 rounded-full text-[11.5px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  viewSide === 'front'
                    ? 'bg-[#D6B46E] text-[#11201E] shadow-xs'
                    : 'text-white/85 hover:text-white'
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
                className={`px-3 py-1 rounded-full text-[11.5px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  viewSide === 'back'
                    ? 'bg-[#D6B46E] text-[#11201E] shadow-xs'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                خلفي
              </button>
            </div>
          </div>
        )}

        {/* GARMENT STAGE — Full Shirt Always Fits Cleanly With Generous Breathing Room */}
        <div className="relative z-10 w-full flex items-center justify-center overflow-hidden px-2.5 pt-1 pb-2.5 sm:py-2.5">
          <div
            ref={tiltWrapperRef}
            className="w-full flex items-center justify-center transition-transform duration-200 ease-out will-change-transform"
            style={{ transform: 'perspective(960px) rotateX(0deg) rotateY(0deg)' }}
          >
            <div
              className="w-full flex items-center justify-center will-change-transform"
              style={{
                transform: `scale(${activeZoomSpec.scale}) translate(${activeZoomSpec.txPercent}%, ${activeZoomSpec.tyPercent}%)`,
                transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {svgElement}
            </div>
          </div>
        </div>

        {/* SLIM FLOATING GLASS BOTTOM BAR: Zoom Presets + Compact Live Specs */}
        {showStudioControls && (
          <div className="relative z-20 px-2.5 pb-2.5 space-y-1.5">
            <div className="flex items-center justify-center">
              <div
                className="inline-flex items-center gap-0.5 rounded-full bg-black/32 backdrop-blur-md p-0.5 border border-white/15 shadow-sm"
                role="group"
                aria-label="تكبير أجزاء القميص"
              >
                {ZOOM_PRESETS.map((z) => {
                  const disabled = z.id === 'pocket' && viewSide === 'back';
                  const active = zoom === z.id;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setZoom(z.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                        active
                          ? 'bg-[#D6B46E] text-[#11201E] shadow-xs cursor-pointer'
                          : disabled
                          ? 'text-white/30 cursor-not-allowed'
                          : 'text-white/85 hover:text-white cursor-pointer'
                      }`}
                    >
                      {z.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {shouldShowSummary && (
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-2 pt-0.5 text-[10.5px] font-semibold text-[#ECE4D3]/90">
                <span className="whitespace-nowrap">
                  <span className="text-[#DFBF7A]">الياقة:</span> {summaryLabels.collarShort}
                </span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="whitespace-nowrap">
                  <span className="text-[#DFBF7A]">الكم:</span> {summaryLabels.cuffShort}
                </span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="whitespace-nowrap">
                  <span className="text-[#DFBF7A]">الجيب:</span> {summaryLabels.pocketShort}
                </span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/45 shrink-0"
                    style={{ backgroundColor: d.fabricColor }}
                    aria-hidden="true"
                  />
                  <span>{summaryLabels.fabricShort}</span>
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const ShirtPreviewSVG = React.memo(ShirtPreviewSVGComponent);
