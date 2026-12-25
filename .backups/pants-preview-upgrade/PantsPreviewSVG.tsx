import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Flame, Footprints, RotateCw, Ruler, Shirt, Sparkles, Sun, ZoomIn } from 'lucide-react';
import { PantsDesignDetails, PantsMeasurements } from '../types';
import {
  PANTS_BELT_STYLES,
  getPantsCutOption,
  normalizePantsDesign,
  resolveCanonicalPantsCutId,
} from '../data/pantsOptions';

export type PantsPreviewViewSide = 'front' | 'back';
export type PantsPreviewZoom = 'fit' | 'waist' | 'legs' | 'hem';
export type PantsPreviewLighting = 'natural' | 'warm' | 'bright' | 'dim';

export interface PantsPreviewSVGProps {
  design?: Partial<PantsDesignDetails> | null;
  measurements?: Partial<PantsMeasurements> | null;
  compact?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  showStudioControls?: boolean;
  initialViewSide?: PantsPreviewViewSide;
  initialZoom?: PantsPreviewZoom;
  initialLighting?: PantsPreviewLighting;
  showHanger?: boolean;
  showShoes?: boolean;
  fitStage?: boolean;
}

const VIEWBOX_PRESETS: Record<
  PantsPreviewZoom,
  { box: [number, number, number, number]; label: string }
> = {
  fit: { box: [0, 0, 280, 420], label: 'كامل' },
  waist: { box: [28, 18, 224, 174], label: 'الخصر والجيوب' },
  legs: { box: [26, 134, 228, 194], label: 'الفخذ والساق' },
  hem: { box: [32, 272, 216, 144], label: 'الحافة السفلية' },
};

function getZoomViewBox(
  zoom: PantsPreviewZoom,
  pocketStyle?: string
): [number, number, number, number] {
  if (zoom === 'waist' && pocketStyle === 'side_cargo') {
    return [20, 20, 240, 226];
  }
  return VIEWBOX_PRESETS[zoom].box;
}

const LIGHTING_OPTIONS: Array<{
  id: Exclude<PantsPreviewLighting, 'dim'>;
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
  const clampVal = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clampVal(r), clampVal(g), clampVal(b)]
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function toCm(value: number | undefined, unit?: string): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return unit === 'inch' ? value * 2.54 : value;
}

const PantsPreviewSVGComponent: React.FC<PantsPreviewSVGProps> = ({
  design,
  measurements,
  compact = false,
  className = '',
  svgRef,
  showStudioControls = false,
  initialViewSide = 'front',
  initialZoom = 'fit',
  initialLighting = 'natural',
  showHanger: showHangerProp,
  showShoes: showShoesProp,
  fitStage = false,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `pants_${rawUid || 'svg'}`;

  const [viewSide, setViewSide] = useState<PantsPreviewViewSide>(initialViewSide);
  const [zoom, setZoom] = useState<PantsPreviewZoom>(initialZoom);
  const [lighting, setLighting] = useState<PantsPreviewLighting>(initialLighting);
  const [hangerVisible, setHangerVisible] = useState<boolean>(
    showHangerProp !== undefined ? showHangerProp : !compact
  );
  const [shoesVisible, setShoesVisible] = useState<boolean>(
    showShoesProp !== undefined ? showShoesProp : false
  );
  const [showMeasurements, setShowMeasurements] = useState<boolean>(false);

  const d = useMemo(() => normalizePantsDesign(design), [design]);
  const activeCutMeta = useMemo(() => getPantsCutOption(d.cutStyle), [d.cutStyle]);

  const [animatedBox, setAnimatedBox] = useState<[number, number, number, number]>(() =>
    getZoomViewBox(initialZoom, d.pocketStyle)
  );
  const animBoxRef = useRef<[number, number, number, number]>(
    getZoomViewBox(initialZoom, d.pocketStyle)
  );
  const zoomRafRef = useRef<number | null>(null);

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
      if (zoomRafRef.current !== null) {
        window.cancelAnimationFrame(zoomRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (showHangerProp !== undefined) {
      setHangerVisible(showHangerProp);
    }
  }, [showHangerProp]);

  useEffect(() => {
    if (showShoesProp !== undefined) {
      setShoesVisible(showShoesProp);
    }
  }, [showShoesProp]);

  useEffect(() => {
    const target = getZoomViewBox(zoom, d.pocketStyle);
    const start = animBoxRef.current;

    if (zoomRafRef.current !== null) {
      window.cancelAnimationFrame(zoomRafRef.current);
      zoomRafRef.current = null;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSame = start.every((v, i) => Math.abs(v - target[i]) < 0.05);
    if (compact || prefersReducedMotion || isSame) {
      animBoxRef.current = target;
      setAnimatedBox(target);
      return;
    }

    const duration = 240;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next: [number, number, number, number] = [
        start[0] + (target[0] - start[0]) * eased,
        start[1] + (target[1] - start[1]) * eased,
        start[2] + (target[2] - start[2]) * eased,
        start[3] + (target[3] - start[3]) * eased,
      ];
      animBoxRef.current = next;
      setAnimatedBox(next);
      if (progress < 1) {
        zoomRafRef.current = window.requestAnimationFrame(step);
      } else {
        zoomRafRef.current = null;
      }
    };

    zoomRafRef.current = window.requestAnimationFrame(step);
  }, [zoom, d.pocketStyle, compact]);

  // Auto-flip to back when choosing rear-pocket styles and to front for front-tailoring details
  const prevPocketRef = useRef(d.pocketStyle);
  const prevFrontDetailRef = useRef(`${d.pleatStyle}|${d.creaseStyle}|${d.closureStyle}|${d.waistStyle}`);
  useEffect(() => {
    if (showHangerProp !== undefined || compact) {
      prevPocketRef.current = d.pocketStyle;
      prevFrontDetailRef.current = `${d.pleatStyle}|${d.creaseStyle}|${d.closureStyle}|${d.waistStyle}`;
      return;
    }
    if (prevPocketRef.current !== d.pocketStyle) {
      prevPocketRef.current = d.pocketStyle;
      if (d.pocketStyle === 'back_plain' || d.pocketStyle === 'back_buttoned') {
        setViewSide('back');
      } else {
        setViewSide('front');
      }
    }
    const frontKey = `${d.pleatStyle}|${d.creaseStyle}|${d.closureStyle}|${d.waistStyle}`;
    if (prevFrontDetailRef.current !== frontKey) {
      prevFrontDetailRef.current = frontKey;
      setViewSide('front');
    }
  }, [d.pocketStyle, d.pleatStyle, d.creaseStyle, d.closureStyle, d.waistStyle, showHangerProp, compact]);

  const handleZoneZoom = useCallback(
    (target: PantsPreviewZoom) => {
      if (!showStudioControls) return;
      setZoom((prev) => (prev === target ? 'fit' : target));
    },
    [showStudioControls]
  );

  // Exact SuitJacketPreviewSVG & SuitVestPreviewSVG fabric palette so Jacket + Vest + Trousers match as ONE bolt of cloth
  const palette = useMemo(() => {
    const rawColor = d.fabricColor;
    const litBase =
      lighting === 'warm'
        ? mixColors(rawColor, '#FFF4E0', 0.08)
        : lighting === 'bright'
        ? mixColors(rawColor, '#FFFFFF', 0.06)
        : lighting === 'dim'
        ? mixColors(rawColor, '#0B1220', 0.14)
        : rawColor;

    const lum = getRelativeLuminance(litBase);
    const isDark = lum < 0.38;
    const isVeryDark = lum < 0.14;
    const isVeryLight = lum > 0.85;

    const coolShadowTarget = lighting === 'warm' ? '#241811' : '#0B1220';
    const highlightTarget = lighting === 'warm' ? '#FFF6E6' : '#FFFFFF';

    const shadeColor = isDark
      ? mixColors(litBase, '#020617', 0.42)
      : mixColors(litBase, coolShadowTarget, isVeryLight ? 0.14 : 0.22);

    const deepShadeColor = isDark
      ? mixColors(litBase, '#000000', 0.64)
      : mixColors(litBase, coolShadowTarget, isVeryLight ? 0.28 : 0.38);

    const cavityColor = isDark
      ? mixColors(litBase, '#000000', 0.78)
      : mixColors(litBase, '#09111E', isVeryLight ? 0.3 : 0.52);

    const highlightColor = isDark
      ? mixColors(litBase, highlightTarget, isVeryDark ? 0.22 : 0.18)
      : mixColors(litBase, highlightTarget, lighting === 'bright' ? 0.56 : 0.44);

    // Refined seam stroke — identical tone to SuitJacketPreviewSVG, never chalky wireframe
    const seamStroke = isDark
      ? mixColors(litBase, '#E2E8F0', isVeryDark ? 0.24 : 0.28)
      : mixColors(litBase, '#0F172A', isVeryLight ? 0.34 : 0.45);

    const subtleSeam = isDark
      ? mixColors(litBase, '#E2E8F0', 0.15)
      : mixColors(litBase, '#0F172A', isVeryLight ? 0.16 : 0.24);

    // Subtle bespoke pick-stitching (quiet & luxurious, never bright dashed lines)
    const stitchStroke = isDark
      ? 'rgba(226, 232, 240, 0.24)'
      : isVeryLight
      ? 'rgba(51, 65, 85, 0.32)'
      : 'rgba(15, 23, 42, 0.26)';

    const foldShadow = isDark
      ? 'rgba(0, 0, 0, 0.46)'
      : isVeryLight
      ? 'rgba(15, 23, 42, 0.1)'
      : 'rgba(15, 23, 42, 0.19)';

    const foldHighlight = isDark
      ? 'rgba(255, 255, 255, 0.1)'
      : 'rgba(255, 255, 255, 0.42)';

    const textureStroke = isDark
      ? 'rgba(255, 255, 255, 0.065)'
      : 'rgba(15, 23, 42, 0.055)';

    const liningLight = isDark
      ? mixColors(litBase, '#E2E8F0', 0.24)
      : mixColors(litBase, '#FAF6EE', 0.78);

    // Exact SuitJacketPreviewSVG horn buttons
    const buttonFill = isDark ? '#1E293B' : '#3E3228';
    const buttonHighlight = isDark ? '#94A3B8' : '#856F5B';
    const buttonRim = isDark ? '#64748B' : '#241B14';

    const sheenIntensity =
      lighting === 'bright'
        ? isDark
          ? 0.26
          : 0.3
        : lighting === 'warm'
        ? isDark
          ? 0.19
          : 0.23
        : lighting === 'dim'
        ? isDark
          ? 0.14
          : 0.17
        : isDark
        ? 0.21
        : 0.25;

    const innerHemEdge = isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(255, 255, 255, 0.5)';

    const rimHighlight = isDark
      ? 'rgba(226, 232, 240, 0.14)'
      : 'rgba(255, 255, 255, 0.28)';

    return {
      litBase,
      isDark,
      isVeryDark,
      isVeryLight,
      shadeColor,
      deepShadeColor,
      cavityColor,
      highlightColor,
      seamStroke,
      subtleSeam,
      stitchStroke,
      foldShadow,
      foldHighlight,
      textureStroke,
      liningLight,
      buttonFill,
      buttonHighlight,
      buttonRim,
      sheenIntensity,
      innerHemEdge,
      rimHighlight,
    };
  }, [d.fabricColor, lighting]);

  // Bold, Statuesque Savile-Row Formal Suit Trouser Proportions in 280x420 (Center X = 140)
  // Generously fills the canvas just like SuitJacketPreviewSVG & SuitVestPreviewSVG
  const dims = useMemo(() => {
    const canonicalCut = resolveCanonicalPantsCutId(d.cutStyle);
    const baseFit = (() => {
      switch (canonicalCut) {
        case 'slim_fit':
          return {
            waistHalf: 65,
            hipHalf: 74,
            thighOuterX: 72.5,
            kneeOuterX: 57,
            calfOuterX: 51.5,
            hemOuterX: 47,
            kneeInnerX: 10,
            calfInnerX: 11.5,
            hemInnerX: 13,
            crotchInnerHalf: 2.6,
            hemY: 386,
            breakType: 'none' as const,
            isStraight: false,
          };
        case 'straight_fit':
          return {
            waistHalf: 68,
            hipHalf: 79,
            thighOuterX: 78,
            kneeOuterX: 69.5,
            calfOuterX: 68.5,
            hemOuterX: 67.5,
            kneeInnerX: 8,
            calfInnerX: 8.5,
            hemInnerX: 9,
            crotchInnerHalf: 2.6,
            hemY: 388,
            breakType: 'half' as const,
            isStraight: true,
          };
        case 'tapered_fit':
          return {
            waistHalf: 68,
            hipHalf: 83,
            thighOuterX: 82,
            kneeOuterX: 64.5,
            calfOuterX: 55.5,
            hemOuterX: 48.5,
            kneeInnerX: 9.5,
            calfInnerX: 11,
            hemInnerX: 12.5,
            crotchInnerHalf: 2.5,
            hemY: 386,
            breakType: 'none' as const,
            isStraight: false,
          };
        case 'wide_fit':
          return {
            waistHalf: 71,
            hipHalf: 86,
            thighOuterX: 85.5,
            kneeOuterX: 78,
            calfOuterX: 76.5,
            hemOuterX: 75,
            kneeInnerX: 6.5,
            calfInnerX: 7,
            hemInnerX: 7.5,
            crotchInnerHalf: 2.4,
            hemY: 390,
            breakType: 'full' as const,
            isStraight: true,
          };
        case 'regular_fit':
        default:
          return {
            waistHalf: 68,
            hipHalf: 79,
            thighOuterX: 78,
            kneeOuterX: 66,
            calfOuterX: 61.5,
            hemOuterX: 57.5,
            kneeInnerX: 8.5,
            calfInnerX: 10,
            hemInnerX: 11,
            crotchInnerHalf: 2.6,
            hemY: 388,
            breakType: 'half' as const,
            isStraight: false,
          };
      }
    })();

    const unit = measurements?.unit;
    const waistCm = toCm(measurements?.waist, unit);
    const hipCm = toCm(measurements?.hips, unit);
    const thighCm = toCm(measurements?.thigh, unit);
    const kneeCm = toCm(measurements?.knee, unit);
    const hemCm = toCm(measurements?.hemWidth, unit);
    const lengthCm = toCm(measurements?.length, unit);

    const waistDelta = waistCm ? clamp((waistCm - 88) * 0.22, -6, 7) : 0;
    const hipDelta = hipCm ? clamp((hipCm - 102) * 0.22, -6, 7) : 0;
    const thighDelta = thighCm ? clamp((thighCm - 60) * 0.26, -5, 6) : 0;
    const kneeDelta = kneeCm ? clamp((kneeCm - 44) * 0.24, -4, 5) : 0;
    const hemDelta = hemCm ? clamp((hemCm - 20.5) * 0.9, -6, 7) : 0;
    const lengthDelta = lengthCm ? clamp((lengthCm - 103) * 0.7, -14, 7) : 0;

    const frontRiseShift =
      d.riseStyle === 'high_rise' ? -7 : d.riseStyle === 'low_rise' ? 8 : 0;

    const pleatCount =
      d.pleatStyle === 'double_pleats' ? 2 : d.pleatStyle === 'single_pleat' ? 1 : 0;

    const waistHalf = clamp(baseFit.waistHalf + waistDelta, 58, 78);
    const hipHalf = clamp(
      Math.max(waistHalf + 6, baseFit.hipHalf + hipDelta + (pleatCount > 0 ? 1.8 : 0)),
      66,
      92
    );
    const thighOuterX = clamp(
      Math.max(hipHalf - 1.5, baseFit.thighOuterX + thighDelta + (pleatCount > 0 ? 2 : 0)),
      65,
      91
    );
    const kneeOuterX = clamp(baseFit.kneeOuterX + kneeDelta, 50, 84);
    const calfOuterX = clamp(baseFit.calfOuterX + (kneeDelta + hemDelta) * 0.45, 45, 82);
    let hemOuterX = clamp(baseFit.hemOuterX + hemDelta, 42, 80);
    let hemInnerX = baseFit.hemInnerX;
    let hemY = clamp(baseFit.hemY + lengthDelta, 354, 394);
    let breakType: 'none' | 'half' | 'full' = baseFit.breakType;

    if (d.hemStyle === 'cropped_hem') {
      hemY = 362;
      breakType = 'none';
    } else if (d.hemStyle === 'elastic_hem') {
      hemY = 382;
      hemOuterX = Math.max(41, hemOuterX - 8);
      hemInnerX = Math.min(16, hemInnerX + 2.5);
      breakType = 'none';
    }

    return {
      ...baseFit,
      waistHalf,
      hipHalf,
      thighOuterX,
      kneeOuterX,
      calfOuterX,
      hemOuterX,
      hemInnerX,
      hemY,
      breakType,
      frontRiseShift,
      pleatCount,
    };
  }, [
    d.cutStyle,
    d.riseStyle,
    d.pleatStyle,
    d.hemStyle,
    measurements?.unit,
    measurements?.waist,
    measurements?.hips,
    measurements?.thigh,
    measurements?.knee,
    measurements?.hemWidth,
    measurements?.length,
  ]);

  const cx = 140;
  const waistTop = (viewSide === 'back' ? 42 : 45) + dims.frontRiseShift;
  const waistBottom = waistTop + 22;
  const hipY = 136 + dims.frontRiseShift * 0.35;
  const crotchY = 166 + dims.frontRiseShift * 0.35;
  const kneeY = 278;
  const calfY = 336;
  const hemY = dims.hemY;

  const wL = cx - dims.waistHalf;
  const wR = cx + dims.waistHalf;
  const hL = cx - dims.hipHalf;
  const hR = cx + dims.hipHalf;

  // Natural anatomical menswear contour curves
  const outerKneeCtl = dims.isStraight ? 0.6 : 2.6;
  const outerCalfCtl = dims.isStraight ? 0.4 : 1.3;
  const innerLegCtl = dims.isStraight ? 0.3 : 1.0;
  const breakFlare = dims.breakType === 'full' ? 2.6 : dims.breakType === 'half' ? 1.2 : 0;
  const hemDip = dims.breakType === 'full' ? 4.4 : dims.breakType === 'half' ? 3.0 : 2.2;
  const elasticBlouse = d.hemStyle === 'elastic_hem' ? 4.8 : 0;

  const leftLegMidBot = cx - (dims.hemOuterX + dims.hemInnerX) / 2;
  const rightLegMidBot = cx + (dims.hemOuterX + dims.hemInnerX) / 2;
  const leftCreaseXTop = cx - dims.hipHalf * 0.44;
  const leftCreaseXMid = cx - (dims.kneeOuterX + dims.kneeInnerX) / 2;
  const leftCreaseXBot = leftLegMidBot;
  const rightCreaseXTop = cx + dims.hipHalf * 0.44;
  const rightCreaseXMid = cx + (dims.kneeOuterX + dims.kneeInnerX) / 2;
  const rightCreaseXBot = rightLegMidBot;

  const pantsBodyPath = `
    M ${wL} ${waistBottom}
    C ${wL - 3.5} ${waistBottom + 22}, ${hL - 0.6} ${hipY - 26}, ${hL} ${hipY}
    C ${cx - dims.thighOuterX} ${hipY + 34}, ${cx - dims.kneeOuterX - outerKneeCtl} ${kneeY - 40}, ${cx - dims.kneeOuterX} ${kneeY}
    C ${cx - dims.kneeOuterX + outerCalfCtl * 0.5} ${kneeY + 24}, ${cx - dims.calfOuterX - outerCalfCtl} ${calfY - 18}, ${cx - dims.calfOuterX} ${calfY}
    C ${cx - dims.calfOuterX - elasticBlouse * 0.4} ${calfY + 20}, ${cx - dims.hemOuterX - breakFlare - elasticBlouse} ${hemY - 16}, ${cx - dims.hemOuterX - breakFlare * 0.5} ${hemY}
    Q ${leftLegMidBot} ${hemY + hemDip}, ${cx - dims.hemInnerX} ${hemY - 0.8}
    C ${cx - dims.hemInnerX} ${hemY - 18}, ${cx - dims.calfInnerX + innerLegCtl * 0.5} ${calfY + 20}, ${cx - dims.calfInnerX} ${calfY}
    C ${cx - dims.calfInnerX} ${calfY - 18}, ${cx - dims.kneeInnerX + innerLegCtl} ${kneeY + 24}, ${cx - dims.kneeInnerX} ${kneeY}
    C ${cx - dims.kneeInnerX - 1.2} ${kneeY - 38}, ${cx - dims.crotchInnerHalf - 2.6} ${crotchY + 32}, ${cx - dims.crotchInnerHalf} ${crotchY + 6}
    Q ${cx} ${crotchY - 1.5}, ${cx + dims.crotchInnerHalf} ${crotchY + 6}
    C ${cx + dims.crotchInnerHalf + 2.6} ${crotchY + 32}, ${cx + dims.kneeInnerX + 1.2} ${kneeY - 38}, ${cx + dims.kneeInnerX} ${kneeY}
    C ${cx + dims.kneeInnerX - innerLegCtl} ${kneeY + 24}, ${cx + dims.calfInnerX} ${calfY - 18}, ${cx + dims.calfInnerX} ${calfY}
    C ${cx + dims.calfInnerX - innerLegCtl * 0.5} ${calfY + 20}, ${cx + dims.hemInnerX} ${hemY - 18}, ${cx + dims.hemInnerX} ${hemY - 0.8}
    Q ${rightLegMidBot} ${hemY + hemDip}, ${cx + dims.hemOuterX + breakFlare * 0.5} ${hemY}
    C ${cx + dims.hemOuterX + breakFlare + elasticBlouse} ${hemY - 16}, ${cx + dims.calfOuterX + elasticBlouse * 0.4} ${calfY + 20}, ${cx + dims.calfOuterX} ${calfY}
    C ${cx + dims.calfOuterX + outerCalfCtl} ${calfY - 18}, ${cx + dims.kneeOuterX - outerCalfCtl * 0.5} ${kneeY + 24}, ${cx + dims.kneeOuterX} ${kneeY}
    C ${cx + dims.kneeOuterX + outerKneeCtl} ${kneeY - 40}, ${cx + dims.thighOuterX} ${hipY + 34}, ${hR} ${hipY}
    C ${hR + 0.6} ${hipY - 26}, ${wR + 3.5} ${waistBottom + 22}, ${wR} ${waistBottom}
    Z
  `;

  // Contoured Savile-Row Waistband (with traditional rear V-split notch in back view)
  const waistbandPath =
    viewSide === 'back'
      ? `
        M ${wL + 1} ${waistTop + 2.6}
        Q ${cx - dims.waistHalf * 0.45} ${waistTop + 1.2}, ${cx - 5.2} ${waistTop}
        L ${cx} ${waistTop + 8}
        L ${cx + 5.2} ${waistTop}
        Q ${cx + dims.waistHalf * 0.45} ${waistTop + 1.2}, ${wR - 1} ${waistTop + 2.6}
        L ${wR} ${waistBottom}
        Q ${cx} ${waistBottom + 3.2}, ${wL} ${waistBottom}
        Z
      `
      : `
        M ${wL + 1} ${waistTop}
        Q ${cx} ${waistTop + 4.4}, ${wR - 1} ${waistTop}
        L ${wR} ${waistBottom}
        Q ${cx} ${waistBottom + 4}, ${wL} ${waistBottom}
        Z
      `;

  const leftLegMinX = cx - Math.max(dims.thighOuterX, dims.hemOuterX) - 2;
  const leftLegMaxX = cx - dims.crotchInnerHalf + 1;
  const rightLegMinX = cx + dims.crotchInnerHalf - 1;
  const rightLegMaxX = cx + Math.max(dims.thighOuterX, dims.hemOuterX) + 2;

  // Exact SuitJacketPreviewSVG Horn Button
  const renderHornButton = (cxBtn: number, cyBtn: number, r = 3.8, key?: React.Key) => (
    <g key={key ?? `pbtn-${cxBtn}-${cyBtn}`}>
      <ellipse cx={cxBtn + 0.6} cy={cyBtn + 1.1} rx={r + 0.4} ry={r + 0.2} fill="rgba(0,0,0,0.28)" />
      <circle
        cx={cxBtn}
        cy={cyBtn}
        r={r}
        fill={`url(#${uid}_btnGrad)`}
        stroke={palette.buttonRim}
        strokeWidth="0.72"
      />
      <circle
        cx={cxBtn}
        cy={cyBtn}
        r={r * 0.68}
        fill="none"
        stroke={palette.buttonHighlight}
        strokeWidth="0.48"
        opacity="0.58"
      />
      <ellipse
        cx={cxBtn - r * 0.28}
        cy={cyBtn - r * 0.28}
        rx={r * 0.26}
        ry={r * 0.14}
        transform={`rotate(-26 ${cxBtn - r * 0.28} ${cyBtn - r * 0.28})`}
        fill="#FFFFFF"
        opacity="0.48"
      />
      <circle cx={cxBtn - r * 0.22} cy={cyBtn - r * 0.22} r={Math.max(0.36, r * 0.11)} fill={palette.buttonRim} />
      <circle cx={cxBtn + r * 0.22} cy={cyBtn - r * 0.22} r={Math.max(0.36, r * 0.11)} fill={palette.buttonRim} />
      <circle cx={cxBtn - r * 0.22} cy={cyBtn + r * 0.22} r={Math.max(0.36, r * 0.11)} fill={palette.buttonRim} />
      <circle cx={cxBtn + r * 0.22} cy={cyBtn + r * 0.22} r={Math.max(0.36, r * 0.11)} fill={palette.buttonRim} />
      <line
        x1={cxBtn - r * 0.22}
        y1={cyBtn - r * 0.22}
        x2={cxBtn + r * 0.22}
        y2={cyBtn + r * 0.22}
        stroke={palette.isDark ? '#E2E8F0' : '#D6CFC2'}
        strokeWidth="0.48"
        opacity="0.82"
      />
      <line
        x1={cxBtn + r * 0.22}
        y1={cyBtn - r * 0.22}
        x2={cxBtn - r * 0.22}
        y2={cyBtn + r * 0.22}
        stroke={palette.isDark ? '#E2E8F0' : '#D6CFC2'}
        strokeWidth="0.48"
        opacity="0.82"
      />
    </g>
  );

  // Material-accurate luxury textile weaves (Super 130s Worsted, Chino Twill, Slub Linen, Steep Gabardine, Tropical Hopsack)
  const renderFabricPattern = () => {
    const subtleHighlight = palette.isDark
      ? 'rgba(255, 255, 255, 0.04)'
      : 'rgba(255, 255, 255, 0.22)';

    switch (d.fabricType) {
      case 'cotton_twill':
        return (
          <pattern id={`${uid}_weave`} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M -1 6 L 6 -1 M 2 7 L 7 2" stroke={palette.textureStroke} strokeWidth="0.9" />
            <path d="M 0 6 L 6 0" stroke={subtleHighlight} strokeWidth="0.45" />
          </pattern>
        );
      case 'linen_summer':
        return (
          <pattern id={`${uid}_weave`} width="10" height="10" patternUnits="userSpaceOnUse">
            <line x1="0" y1="2.5" x2="10" y2="2.5" stroke={palette.textureStroke} strokeWidth="0.62" />
            <line x1="0" y1="7.5" x2="10" y2="7.5" stroke={palette.textureStroke} strokeWidth="0.48" />
            <line x1="2" y1="2.5" x2="6.5" y2="2.5" stroke={palette.textureStroke} strokeWidth="1.05" opacity="0.65" />
            <line x1="5" y1="7.5" x2="9" y2="7.5" stroke={subtleHighlight} strokeWidth="0.9" opacity="0.7" />
            <line x1="3" y1="0" x2="3" y2="10" stroke={palette.textureStroke} strokeWidth="0.52" />
            <line x1="8" y1="0" x2="8" y2="10" stroke={palette.textureStroke} strokeWidth="0.42" />
          </pattern>
        );
      case 'gabardine_stretch':
        return (
          <pattern id={`${uid}_weave`} width="4.5" height="9" patternUnits="userSpaceOnUse">
            <path d="M 0 9 L 4.5 0" stroke={palette.textureStroke} strokeWidth="0.62" />
            <path d="M 1.2 9 L 5.7 0" stroke={subtleHighlight} strokeWidth="0.38" />
          </pattern>
        );
      case 'tropical_light':
        return (
          <pattern id={`${uid}_weave`} width="6" height="6" patternUnits="userSpaceOnUse">
            <line x1="0" y1="3" x2="6" y2="3" stroke={palette.textureStroke} strokeWidth="0.42" />
            <line x1="3" y1="0" x2="3" y2="6" stroke={palette.textureStroke} strokeWidth="0.42" />
            <circle cx="1.5" cy="1.5" r="0.45" fill={palette.textureStroke} opacity="0.75" />
            <circle cx="4.5" cy="4.5" r="0.45" fill={subtleHighlight} opacity="0.8" />
          </pattern>
        );
      case 'wool_suiting':
      default:
        return (
          <pattern id={`${uid}_weave`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 4 L 4 0 L 8 4" fill="none" stroke={palette.textureStroke} strokeWidth="0.58" />
            <path d="M 0 8 L 4 4 L 8 8" fill="none" stroke={palette.textureStroke} strokeWidth="0.58" />
            <path d="M 0 5 L 4 1 L 8 5" fill="none" stroke={subtleHighlight} strokeWidth="0.32" />
          </pattern>
        );
    }
  };

  // Matching Savile-Row Walnut & Brushed Brass Trouser Clamp Hanger (Harmonized with SuitJacketPreviewSVG)
  const renderHanger = () => {
    if (!hangerVisible) return null;
    const barLeft = wL - 10;
    const barRight = wR + 10;
    const barY = waistTop - 13;
    const leftClipX = wL + 22;
    const rightClipX = wR - 22;
    return (
      <g>
        {/* Brushed Brass Swivel Hook */}
        <path
          d={`M ${cx} ${barY - 1} L ${cx} 20 C ${cx} 15.5, ${cx - 6.5} 14, ${cx - 6.5} 9.8 C ${cx - 6.5} 6, ${cx - 2.6} 4, ${cx + 1.2} 4 C ${cx + 5.5} 4, ${cx + 8.2} 6.8, ${cx + 7.4} 10.4 C ${cx + 7} 12, ${cx + 5.4} 12.8, ${cx + 4} 12.3`}
          fill="none"
          stroke={`url(#${uid}_brassHook)`}
          strokeWidth="2.9"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - 5} 9.6 C ${cx - 4.8} 7, ${cx - 2.2} 5.4, ${cx + 1} 5.3`}
          fill="none"
          stroke="#FFFBEB"
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.72"
        />
        {/* Brass Collar Ferrule */}
        <rect
          x={cx - 4.5}
          y={barY - 5.2}
          width="9"
          height="5.5"
          rx="1.6"
          fill={`url(#${uid}_brassHook)`}
          stroke="#78350F"
          strokeWidth="0.55"
        />
        {/* Sculpted Walnut Horizontal Trouser Bar */}
        <rect
          x={barLeft}
          y={barY}
          width={barRight - barLeft}
          height="9"
          rx="3.4"
          fill={`url(#${uid}_walnutWood)`}
          stroke="#27160C"
          strokeWidth="0.85"
        />
        {/* Subtle walnut wood-grain striations */}
        <path
          d={`M ${barLeft + 10} ${barY + 4.4} Q ${cx - 24} ${barY + 3.2}, ${cx} ${barY + 4.8} T ${barRight - 10} ${barY + 4.2}`}
          fill="none"
          stroke="#1D0E06"
          strokeWidth="0.55"
          opacity="0.38"
        />
        <path
          d={`M ${barLeft + 16} ${barY + 6.7} Q ${cx + 18} ${barY + 5.8}, ${barRight - 14} ${barY + 6.9}`}
          fill="none"
          stroke="#1D0E06"
          strokeWidth="0.45"
          opacity="0.3"
        />
        {/* Top walnut bevel sheen */}
        <line
          x1={barLeft + 8}
          y1={barY + 2.2}
          x2={barRight - 8}
          y2={barY + 2.2}
          stroke="rgba(255, 235, 210, 0.38)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        {/* Brushed Brass End-Caps */}
        <rect x={barLeft} y={barY + 0.6} width="3.2" height="7.8" rx="1.2" fill={`url(#${uid}_brassHook)`} />
        <rect x={barRight - 3.2} y={barY + 0.6} width="3.2" height="7.8" rx="1.2" fill={`url(#${uid}_brassHook)`} />
        {/* Dual Felt-Lined Brass Clamps gripping the waistband */}
        {[leftClipX, rightClipX].map((clipX, idx) => (
          <g key={idx}>
            <ellipse
              cx={clipX}
              cy={waistTop + 7.2}
              rx="8.8"
              ry="2.6"
              fill={palette.foldShadow}
              opacity="0.48"
            />
            <rect
              x={clipX - 5.2}
              y={barY - 1.2}
              width="10.4"
              height="19.5"
              rx="1.8"
              fill={`url(#${uid}_brassHook)`}
              stroke="#78350F"
              strokeWidth="0.65"
            />
            {/* Brushed brass inner chamfer & top pin */}
            <rect
              x={clipX - 4.2}
              y={barY - 0.1}
              width="8.4"
              height="17.2"
              rx="1.2"
              fill="none"
              stroke="rgba(255, 251, 235, 0.35)"
              strokeWidth="0.45"
            />
            <circle cx={clipX} cy={barY + 1.4} r="0.9" fill="#78350F" opacity="0.65" />
            {/* Inner felt grip pad */}
            <rect x={clipX - 4} y={waistTop + 1.5} width="8" height="3.2" rx="0.8" fill="#1E293B" />
            <line
              x1={clipX - 3.2}
              y1={barY + 3.5}
              x2={clipX + 3.2}
              y2={barY + 3.5}
              stroke="#FFFBEB"
              strokeWidth="0.65"
              opacity="0.62"
            />
          </g>
        ))}
      </g>
    );
  };

  // Front Pockets — Refined Savile-Row Tailoring (Recessed pocket-bag depth, crisp facing lip, subtle tension drape & clickable zoom)
  const renderFrontPockets = () => {
    const pocketClickProps = showStudioControls
      ? {
          onClick: (e: React.MouseEvent<SVGGElement>) => {
            e.stopPropagation();
            handleZoneZoom('waist');
          },
          className: 'cursor-pointer',
        }
      : {};

    if (d.pocketStyle === 'minimal_hidden') {
      return (
        <g {...pocketClickProps} opacity="0.72">
          {/* Concealed side-seam pocket recess with subtle blind bartacks */}
          <path
            d={`M ${wL + 1.4} ${waistBottom + 9} C ${wL - 0.8} ${waistBottom + 27}, ${hL + 1.4} ${hipY - 21}, ${hL + 1.9} ${hipY - 6}`}
            fill="none"
            stroke={palette.foldShadow}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.45"
          />
          <path
            d={`M ${wL + 2.4} ${waistBottom + 9.5} C ${wL + 0.2} ${waistBottom + 27}, ${hL + 2.4} ${hipY - 21}, ${hL + 2.9} ${hipY - 6}`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.68"
            strokeDasharray="1.8 2"
          />
          <line x1={wL + 0.6} y1={waistBottom + 9} x2={wL + 3.2} y2={waistBottom + 9} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinecap="round" />
          <line x1={hL + 1.0} y1={hipY - 6} x2={hL + 3.6} y2={hipY - 6} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinecap="round" />

          <path
            d={`M ${wR - 1.4} ${waistBottom + 9} C ${wR + 0.8} ${waistBottom + 27}, ${hR - 1.4} ${hipY - 21}, ${hR - 1.9} ${hipY - 6}`}
            fill="none"
            stroke={palette.foldShadow}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.45"
          />
          <path
            d={`M ${wR - 2.4} ${waistBottom + 9.5} C ${wR - 0.2} ${waistBottom + 27}, ${hR - 2.4} ${hipY - 21}, ${hR - 2.9} ${hipY - 6}`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.68"
            strokeDasharray="1.8 2"
          />
          <line x1={wR - 3.2} y1={waistBottom + 9} x2={wR - 0.6} y2={waistBottom + 9} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinecap="round" />
          <line x1={hR - 3.6} y1={hipY - 6} x2={hR - 1.0} y2={hipY - 6} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinecap="round" />
        </g>
      );
    }

    if (d.pocketStyle === 'straight_besom') {
      const lTopX = wL + 6.4;
      const lMidX = wL + 4.8;
      const lBotX = hL + 8.0;
      const rTopX = wR - 6.4;
      const rMidX = wR - 4.8;
      const rBotX = hR - 8.0;
      const pTopY = waistBottom + 10.5;
      const pMidY = waistBottom + 36;
      const pBotY = hipY - 5;

      return (
        <g {...pocketClickProps}>
          {/* Left vertical double-welt besom pocket */}
          <path
            d={`M ${lTopX + 2} ${pTopY - 1} Q ${lMidX + 16} ${pMidY + 8}, ${lBotX + 8} ${pBotY + 12}`}
            fill="none"
            stroke={palette.foldHighlight}
            strokeWidth="1.2"
            opacity="0.22"
            strokeLinecap="round"
          />
          <path
            d={`M ${lTopX - 1.3} ${pTopY} Q ${lMidX - 1.3} ${pMidY}, ${lBotX - 1.3} ${pBotY} L ${lBotX + 1.8} ${pBotY} Q ${lMidX + 1.8} ${pMidY}, ${lTopX + 1.8} ${pTopY} Z`}
            fill={mixColors(palette.litBase, palette.shadeColor, 0.14)}
            stroke={palette.seamStroke}
            strokeWidth="0.82"
            strokeLinejoin="round"
          />
          <path
            d={`M ${lTopX} ${pTopY + 0.5} Q ${lMidX} ${pMidY}, ${lBotX} ${pBotY - 0.5}`}
            fill="none"
            stroke={palette.foldShadow}
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.5"
          />
          <path
            d={`M ${lTopX} ${pTopY + 0.5} Q ${lMidX} ${pMidY}, ${lBotX} ${pBotY - 0.5}`}
            fill="none"
            stroke={palette.cavityColor}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d={`M ${lTopX + 2.3} ${pTopY + 1} Q ${lMidX + 2.3} ${pMidY}, ${lBotX + 2.3} ${pBotY - 1}`}
            fill="none"
            stroke={palette.foldHighlight}
            strokeWidth="0.82"
            opacity="0.72"
          />
          <path
            d={`M ${lTopX + 4.2} ${pTopY + 1.5} Q ${lMidX + 4.2} ${pMidY}, ${lBotX + 4.2} ${pBotY - 1.5}`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.65"
            strokeDasharray="1.7 1.7"
          />
          <line x1={lTopX - 2.6} y1={pTopY} x2={lTopX + 3.2} y2={pTopY} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />
          <line x1={lBotX - 2.6} y1={pBotY} x2={lBotX + 3.2} y2={pBotY} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />

          {/* Right vertical double-welt besom pocket */}
          <path
            d={`M ${rTopX - 2} ${pTopY - 1} Q ${rMidX - 16} ${pMidY + 8}, ${rBotX - 8} ${pBotY + 12}`}
            fill="none"
            stroke={palette.foldHighlight}
            strokeWidth="1.2"
            opacity="0.22"
            strokeLinecap="round"
          />
          <path
            d={`M ${rTopX + 1.3} ${pTopY} Q ${rMidX + 1.3} ${pMidY}, ${rBotX + 1.3} ${pBotY} L ${rBotX - 1.8} ${pBotY} Q ${rMidX - 1.8} ${pMidY}, ${rTopX - 1.8} ${pTopY} Z`}
            fill={mixColors(palette.litBase, palette.shadeColor, 0.14)}
            stroke={palette.seamStroke}
            strokeWidth="0.82"
            strokeLinejoin="round"
          />
          <path
            d={`M ${rTopX} ${pTopY + 0.5} Q ${rMidX} ${pMidY}, ${rBotX} ${pBotY - 0.5}`}
            fill="none"
            stroke={palette.foldShadow}
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.5"
          />
          <path
            d={`M ${rTopX} ${pTopY + 0.5} Q ${rMidX} ${pMidY}, ${rBotX} ${pBotY - 0.5}`}
            fill="none"
            stroke={palette.cavityColor}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d={`M ${rTopX - 2.3} ${pTopY + 1} Q ${rMidX - 2.3} ${pMidY}, ${rBotX - 2.3} ${pBotY - 1}`}
            fill="none"
            stroke={palette.foldHighlight}
            strokeWidth="0.82"
            opacity="0.72"
          />
          <path
            d={`M ${rTopX - 4.2} ${pTopY + 1.5} Q ${rMidX - 4.2} ${pMidY}, ${rBotX - 4.2} ${pBotY - 1.5}`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.65"
            strokeDasharray="1.7 1.7"
          />
          <line x1={rTopX - 3.2} y1={pTopY} x2={rTopX + 2.6} y2={pTopY} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />
          <line x1={rBotX - 3.2} y1={pBotY} x2={rBotX + 2.6} y2={pBotY} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />
        </g>
      );
    }

    const isCoin = d.pocketStyle === 'flap_coin';
    return (
      <g {...pocketClickProps}>
        {/* Left Bespoke Quarter-Top Diagonal Slant Pocket */}
        {/* Subtle internal pocket-bag press contour */}
        <path
          d={`M ${wL + 22} ${waistBottom + 4} Q ${wL + 33} ${waistBottom + 38}, ${hL + 14} ${hipY + 12}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="1.25"
          opacity="0.22"
          strokeLinecap="round"
        />
        {/* Folded facing lip strip */}
        <path
          d={`M ${wL + 15} ${waistBottom + 2} Q ${wL + 6.5} ${waistBottom + 30}, ${hL + 2} ${hipY - 8} L ${hL + 5.2} ${hipY - 7.4} Q ${wL + 9.8} ${waistBottom + 30.8}, ${wL + 18.2} ${waistBottom + 2.8} Z`}
          fill={mixColors(palette.litBase, palette.highlightColor, 0.14)}
          opacity="0.82"
        />
        <path
          d={`M ${wL + 14.8} ${waistBottom + 2} Q ${wL + 6.3} ${waistBottom + 30}, ${hL + 1.8} ${hipY - 8}`}
          fill="none"
          stroke={palette.foldShadow}
          strokeWidth="3.8"
          strokeLinecap="round"
          opacity="0.52"
        />
        <path
          d={`M ${wL + 15} ${waistBottom + 2} Q ${wL + 6.5} ${waistBottom + 30}, ${hL + 1.8} ${hipY - 8}`}
          fill="none"
          stroke={palette.cavityColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d={`M ${wL + 17} ${waistBottom + 2.8} Q ${wL + 8.5} ${waistBottom + 30.8}, ${hL + 3.8} ${hipY - 7.2}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="0.85"
          strokeLinecap="round"
          opacity="0.76"
        />
        <path
          d={`M ${wL + 19.6} ${waistBottom + 3.8} Q ${wL + 11.2} ${waistBottom + 31.2}, ${hL + 6.4} ${hipY - 6.6}`}
          fill="none"
          stroke={palette.stitchStroke}
          strokeWidth="0.68"
          strokeDasharray="1.7 1.7"
        />
        {/* Subtle fabric drape dimple below lower bartack */}
        <path
          d={`M ${hL + 3.2} ${hipY - 6} Q ${hL + 6.8} ${hipY + 2}, ${hL + 10.5} ${hipY + 7}`}
          fill="none"
          stroke={palette.foldShadow}
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.3"
        />
        {/* Reinforced bartacks */}
        <line x1={wL + 12.6} y1={waistBottom + 2.2} x2={wL + 17.6} y2={waistBottom + 2.2} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />
        <line x1={hL + 0.4} y1={hipY - 8} x2={hL + 5.2} y2={hipY - 8} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />

        {/* Right Bespoke Quarter-Top Diagonal Slant Pocket */}
        <path
          d={`M ${wR - 22} ${waistBottom + 4} Q ${wR - 33} ${waistBottom + 38}, ${hR - 14} ${hipY + 12}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="1.25"
          opacity="0.22"
          strokeLinecap="round"
        />
        <path
          d={`M ${wR - 15} ${waistBottom + 2} Q ${wR - 6.5} ${waistBottom + 30}, ${hR - 2} ${hipY - 8} L ${hR - 5.2} ${hipY - 7.4} Q ${wR - 9.8} ${waistBottom + 30.8}, ${wR - 18.2} ${waistBottom + 2.8} Z`}
          fill={mixColors(palette.litBase, palette.highlightColor, 0.14)}
          opacity="0.82"
        />
        <path
          d={`M ${wR - 14.8} ${waistBottom + 2} Q ${wR - 6.3} ${waistBottom + 30}, ${hR - 1.8} ${hipY - 8}`}
          fill="none"
          stroke={palette.foldShadow}
          strokeWidth="3.8"
          strokeLinecap="round"
          opacity="0.52"
        />
        <path
          d={`M ${wR - 15} ${waistBottom + 2} Q ${wR - 6.5} ${waistBottom + 30}, ${hR - 1.8} ${hipY - 8}`}
          fill="none"
          stroke={palette.cavityColor}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d={`M ${wR - 17} ${waistBottom + 2.8} Q ${wR - 8.5} ${waistBottom + 30.8}, ${hR - 3.8} ${hipY - 7.2}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="0.85"
          strokeLinecap="round"
          opacity="0.76"
        />
        <path
          d={`M ${wR - 19.6} ${waistBottom + 3.8} Q ${wR - 11.2} ${waistBottom + 31.2}, ${hR - 6.4} ${hipY - 6.6}`}
          fill="none"
          stroke={palette.stitchStroke}
          strokeWidth="0.68"
          strokeDasharray="1.7 1.7"
        />
        <path
          d={`M ${hR - 3.2} ${hipY - 6} Q ${hR - 6.8} ${hipY + 2}, ${hR - 10.5} ${hipY + 7}`}
          fill="none"
          stroke={palette.foldShadow}
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.3"
        />
        <line x1={wR - 17.6} y1={waistBottom + 2.2} x2={wR - 12.6} y2={waistBottom + 2.2} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />
        <line x1={hR - 5.2} y1={hipY - 8} x2={hR - 0.4} y2={hipY - 8} stroke={palette.seamStroke} strokeWidth="1.35" strokeLinecap="round" />

        {/* Classic Bespoke Watch / Coin Flap Pocket */}
        {isCoin && (
          <g>
            {/* Recessed welt slot beneath the coin flap */}
            <rect
              x={wL + 23.5}
              y={waistBottom + 5.2}
              width="19"
              height="3.2"
              rx="0.8"
              fill={palette.cavityColor}
              stroke={palette.seamStroke}
              strokeWidth="0.7"
            />
            <path
              d={`M ${wL + 23} ${waistBottom + 8.6} L ${wL + 43} ${waistBottom + 8.6} L ${wL + 43} ${waistBottom + 16.6} L ${wL + 33} ${waistBottom + 20.8} L ${wL + 23} ${waistBottom + 16.6} Z`}
              fill={palette.foldShadow}
              opacity="0.52"
            />
            <path
              d={`M ${wL + 23} ${waistBottom + 6.5} L ${wL + 43} ${waistBottom + 6.5} L ${wL + 43} ${waistBottom + 14.5} L ${wL + 33} ${waistBottom + 18.6} L ${wL + 23} ${waistBottom + 14.5} Z`}
              fill={mixColors(palette.litBase, palette.highlightColor, 0.16)}
              stroke={palette.seamStroke}
              strokeWidth="1.02"
              strokeLinejoin="round"
            />
            <line
              x1={wL + 24.5}
              y1={waistBottom + 7.6}
              x2={wL + 41.5}
              y2={waistBottom + 7.6}
              stroke={palette.foldHighlight}
              strokeWidth="0.72"
              opacity="0.65"
            />
            <path
              d={`M ${wL + 24.8} ${waistBottom + 8.4} L ${wL + 41.2} ${waistBottom + 8.4} L ${wL + 41.2} ${waistBottom + 13.6} L ${wL + 33} ${waistBottom + 17} L ${wL + 24.8} ${waistBottom + 13.6} Z`}
              fill="none"
              stroke={palette.stitchStroke}
              strokeWidth="0.55"
              strokeDasharray="1.4 1.4"
            />
            {renderHornButton(wL + 33, waistBottom + 12.8, 2.2, 'coin-btn')}
          </g>
        )}
      </g>
    );
  };

  // Architectural 3D Bellows Side Cargo Pockets contoured along the actual thigh taper
  const renderSideCargoPockets = () => {
    if (d.pocketStyle !== 'side_cargo') return null;

    const yTop = hipY + 38;
    const pktH = 52;
    const pktW = 16.5;
    const yBot = yTop + pktH;

    // Sample the actual outer leg X at yTop and yBot between thigh peak (hipY+34) and knee (kneeY)
    const spanY = Math.max(1, kneeY - (hipY + 34));
    const tTop = clamp((yTop - (hipY + 34)) / spanY, 0, 1);
    const tBot = clamp((yBot - (hipY + 34)) / spanY, 0, 1);
    const outerOffsetAt = (t: number) =>
      dims.thighOuterX + (dims.kneeOuterX - dims.thighOuterX) * Math.pow(t, 1.15);

    const outerTopDist = outerOffsetAt(tTop);
    const outerBotDist = outerOffsetAt(tBot);
    const midOuterDist = (outerTopDist + outerBotDist) / 2;
    const slopeRad = Math.atan2(outerTopDist - outerBotDist, pktH);
    const slopeDeg = (slopeRad * 180) / Math.PI;

    const pocketClickProps = showStudioControls
      ? {
          onClick: (e: React.MouseEvent<SVGGElement>) => {
            e.stopPropagation();
            handleZoneZoom('waist');
          },
          className: 'cursor-pointer',
        }
      : {};

    const renderCargoSide = (isLeft: boolean) => {
      const sideSign = isLeft ? -1 : 1;
      // Position the pocket anchored cleanly to the thigh contour wrapping slightly over the outer seam
      const x = isLeft
        ? cx - midOuterDist + 0.5
        : cx + midOuterDist - pktW - 0.5;
      const pivotX = isLeft ? x : x + pktW;
      const pivotY = yTop + pktH / 2;
      const angle = isLeft ? -slopeDeg : slopeDeg;
      const gussetW = 3.6;
      const gussetX = isLeft ? x - gussetW + 0.8 : x + pktW - 0.8;
      const flapDepth = 13.5;

      return (
        <g
          key={isLeft ? 'cargo-l' : 'cargo-r'}
          transform={`rotate(${angle.toFixed(2)} ${pivotX.toFixed(1)} ${pivotY.toFixed(1)})`}
        >
          {/* Cast drop shadow onto thigh */}
          <rect
            x={x + sideSign * -1.4}
            y={yTop + 2.2}
            width={pktW + 2.4}
            height={pktH + 1}
            rx="2.6"
            fill={palette.foldShadow}
            opacity="0.46"
          />

          {/* 3D Side Bellow / Expansion Gusset wrapping the outer thigh profile */}
          <path
            d={
              isLeft
                ? `M ${gussetX + gussetW} ${yTop + 1.5} L ${gussetX} ${yTop + 3.5} L ${gussetX} ${yBot - 2.5} L ${gussetX + gussetW} ${yBot - 0.5} Z`
                : `M ${gussetX} ${yTop + 1.5} L ${gussetX + gussetW} ${yTop + 3.5} L ${gussetX + gussetW} ${yBot - 2.5} L ${gussetX} ${yBot - 0.5} Z`
            }
            fill={mixColors(palette.litBase, palette.deepShadeColor, 0.34)}
            stroke={palette.seamStroke}
            strokeWidth="0.9"
            strokeLinejoin="round"
          />

          {/* Main Cargo Patch Body */}
          <rect
            x={x}
            y={yTop}
            width={pktW}
            height={pktH}
            rx="2.4"
            fill={mixColors(palette.litBase, palette.highlightColor, viewSide === 'back' ? 0.04 : 0.09)}
            stroke={palette.seamStroke}
            strokeWidth="1.08"
          />
          <rect x={x} y={yTop} width={pktW} height={pktH} rx="2.4" fill={`url(#${uid}_weave)`} opacity="0.72" />

          {/* Center Accordion Box-Pleat */}
          <line
            x1={x + pktW / 2}
            y1={yTop + flapDepth}
            x2={x + pktW / 2}
            y2={yBot - 2}
            stroke={palette.foldShadow}
            strokeWidth="2.8"
            opacity="0.46"
          />
          <line
            x1={x + pktW / 2 - 1.5}
            y1={yTop + flapDepth + 1}
            x2={x + pktW / 2 - 1.5}
            y2={yBot - 2.5}
            stroke={palette.foldHighlight}
            strokeWidth="0.75"
            opacity="0.65"
          />
          <line
            x1={x + pktW / 2 + 1.5}
            y1={yTop + flapDepth + 1}
            x2={x + pktW / 2 + 1.5}
            y2={yBot - 2.5}
            stroke={palette.foldHighlight}
            strokeWidth="0.75"
            opacity="0.5"
          />

          {/* Double-Needle Perimeter Topstitching */}
          <rect
            x={x + 1.8}
            y={yTop + 2}
            width={pktW - 3.6}
            height={pktH - 4}
            rx="1.4"
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.58"
            strokeDasharray="1.6 1.5"
          />

          {/* Flap Cast Shadow */}
          <path
            d={`M ${x - 0.8} ${yTop + 1.8} L ${x + pktW + 0.8} ${yTop + 1.8} L ${x + pktW + 0.8} ${yTop + flapDepth} L ${x + pktW / 2} ${yTop + flapDepth + 4.4} L ${x - 0.8} ${yTop + flapDepth} Z`}
            fill={palette.foldShadow}
            opacity="0.52"
          />
          {/* Beveled Cargo Pocket Flap */}
          <path
            d={`M ${x - 0.8} ${yTop - 0.6} L ${x + pktW + 0.8} ${yTop - 0.6} L ${x + pktW + 0.8} ${yTop + flapDepth - 1.8} L ${x + pktW / 2} ${yTop + flapDepth + 2.6} L ${x - 0.8} ${yTop + flapDepth - 1.8} Z`}
            fill={mixColors(palette.litBase, palette.highlightColor, 0.16)}
            stroke={palette.seamStroke}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Flap Top Highlight Rim & Pick-Stitch */}
          <line
            x1={x + 0.8}
            y1={yTop + 0.6}
            x2={x + pktW - 0.8}
            y2={yTop + 0.6}
            stroke={palette.foldHighlight}
            strokeWidth="0.72"
            opacity="0.65"
          />
          <path
            d={`M ${x + 0.8} ${yTop + 1.1} L ${x + pktW - 0.8} ${yTop + 1.1} L ${x + pktW - 0.8} ${yTop + flapDepth - 2.6} L ${x + pktW / 2} ${yTop + flapDepth + 1.2} L ${x + 0.8} ${yTop + flapDepth - 2.6} Z`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.55"
            strokeDasharray="1.4 1.3"
          />
          {/* Corner Bartacks */}
          <line x1={x - 0.6} y1={yTop + 0.8} x2={x + 2.2} y2={yTop + 0.8} stroke={palette.seamStroke} strokeWidth="1.2" strokeLinecap="round" />
          <line x1={x + pktW - 2.2} y1={yTop + 0.8} x2={x + pktW + 0.6} y2={yTop + 0.8} stroke={palette.seamStroke} strokeWidth="1.2" strokeLinecap="round" />
          {renderHornButton(x + pktW / 2, yTop + flapDepth - 3.6, 2.0, `cargo-btn-${isLeft ? 'l' : 'r'}`)}
        </g>
      );
    };

    return (
      <g {...pocketClickProps}>
        {renderCargoSide(true)}
        {renderCargoSide(false)}
      </g>
    );
  };

  // Sculpted Rear Seat View: Savile-Row Center Seat Seam, Waist Darts, Double-Welt Jetted Pockets & Back-of-Knee Drape
  const renderBackDetails = () => {
    const pW = Math.min(44, dims.hipHalf * 0.54);
    const leftPocketX = cx - dims.hipHalf * 0.5;
    const rightPocketX = cx + dims.hipHalf * 0.5;
    const pktY = waistBottom + 34;
    const leftWithBtn = d.pocketStyle === 'back_buttoned' || d.pocketStyle !== 'back_plain';
    const rightWithBtn = d.pocketStyle === 'back_buttoned';

    const pocketClickProps = showStudioControls
      ? {
          onClick: (e: React.MouseEvent<SVGGElement>) => {
            e.stopPropagation();
            handleZoneZoom('waist');
          },
          className: 'cursor-pointer',
        }
      : {};

    const renderWeltSeatPocket = (pkx: number, withButton: boolean) => (
      <g key={`back-pkt-${pkx}`} {...pocketClickProps}>
        {/* Subtle internal pocket-bag press contour under cloth */}
        <path
          d={`M ${pkx - pW / 2 + 2} ${pktY + 7} Q ${pkx - pW / 2 + 4} ${pktY + 34}, ${pkx} ${pktY + 37} Q ${pkx + pW / 2 - 4} ${pktY + 34}, ${pkx + pW / 2 - 2} ${pktY + 7}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="1.05"
          opacity="0.18"
          strokeLinecap="round"
        />

        {/* Tailored rear waist dart with subtle fold highlight + shadow */}
        <path
          d={`M ${pkx + (pkx < cx ? -3.4 : 3.4)} ${waistBottom + 0.5} L ${pkx} ${pktY - 1.5}`}
          fill="none"
          stroke={palette.foldShadow}
          strokeWidth="2.2"
          opacity="0.4"
        />
        <path
          d={`M ${pkx + (pkx < cx ? -4.4 : 4.4)} ${waistBottom + 1.2} L ${pkx + (pkx < cx ? -1 : 1)} ${pktY - 2}`}
          fill="none"
          stroke={palette.foldHighlight}
          strokeWidth="0.78"
          opacity="0.5"
        />
        <path
          d={`M ${pkx + (pkx < cx ? -3.4 : 3.4)} ${waistBottom + 0.5} L ${pkx} ${pktY - 1.5}`}
          fill="none"
          stroke={palette.seamStroke}
          strokeWidth="1.0"
          opacity="0.85"
        />

        {/* Recessed double-welt pocket cast shadow */}
        <rect
          x={pkx - pW / 2}
          y={pktY + 0.8}
          width={pW}
          height="7.2"
          rx="1.3"
          fill={palette.foldShadow}
          opacity="0.52"
        />
        {/* Upper silk-piped welt lip */}
        <rect
          x={pkx - pW / 2}
          y={pktY - 1.1}
          width={pW}
          height="3.2"
          rx="0.9"
          fill={mixColors(palette.litBase, palette.highlightColor, 0.14)}
          stroke={palette.seamStroke}
          strokeWidth="0.78"
        />
        {/* Lower silk-piped welt lip */}
        <rect
          x={pkx - pW / 2}
          y={pktY + 3.4}
          width={pW}
          height="3.2"
          rx="0.9"
          fill={mixColors(palette.litBase, palette.highlightColor, 0.08)}
          stroke={palette.seamStroke}
          strokeWidth="0.78"
        />
        {/* Jetted welt pocket mouth cavity */}
        <rect
          x={pkx - pW / 2 + 0.7}
          y={pktY + 1.5}
          width={pW - 1.4}
          height="2.4"
          rx="0.7"
          fill={palette.cavityColor}
        />
        {/* Crisp welt lip bevel highlights & pick-stitching */}
        <line x1={pkx - pW / 2 + 1.5} y1={pktY - 0.3} x2={pkx + pW / 2 - 1.5} y2={pktY - 0.3} stroke={palette.foldHighlight} strokeWidth="0.65" opacity="0.7" />
        <line x1={pkx - pW / 2 + 2} y1={pktY - 2.3} x2={pkx + pW / 2 - 2} y2={pktY - 2.3} stroke={palette.stitchStroke} strokeWidth="0.55" strokeDasharray="1.6 1.6" />
        <line x1={pkx - pW / 2 + 2} y1={pktY + 7.9} x2={pkx + pW / 2 - 2} y2={pktY + 7.9} stroke={palette.stitchStroke} strokeWidth="0.55" strokeDasharray="1.6 1.6" />
        {/* Corner D-tack reinforcement */}
        <line x1={pkx - pW / 2 + 0.7} y1={pktY - 1.6} x2={pkx - pW / 2 + 0.7} y2={pktY + 7.1} stroke={palette.seamStroke} strokeWidth="1.3" strokeLinecap="round" />
        <line x1={pkx + pW / 2 - 0.7} y1={pktY - 1.6} x2={pkx + pW / 2 - 0.7} y2={pktY + 7.1} stroke={palette.seamStroke} strokeWidth="1.3" strokeLinecap="round" />

        {withButton && (
          <g>
            {/* Tailored triangular button-loop tab & worked keyhole */}
            <path
              d={`M ${pkx - 3.6} ${pktY + 3.8} L ${pkx} ${pktY + 13.8} L ${pkx + 3.6} ${pktY + 3.8}`}
              fill={palette.foldShadow}
              opacity="0.4"
              transform="translate(0, 0.9)"
            />
            <path
              d={`M ${pkx - 3.4} ${pktY + 3.4} L ${pkx} ${pktY + 13.4} L ${pkx + 3.4} ${pktY + 3.4}`}
              fill={mixColors(palette.litBase, palette.highlightColor, 0.14)}
              stroke={palette.seamStroke}
              strokeWidth="0.92"
              strokeLinejoin="round"
            />
            <line x1={pkx} y1={pktY + 5.2} x2={pkx} y2={pktY + 8.8} stroke={palette.cavityColor} strokeWidth="1.0" strokeLinecap="round" />
            {renderHornButton(pkx, pktY + 11.2, 3.2, `back-pkt-btn-${pkx}`)}
          </g>
        )}
      </g>
    );

    return (
      <g>
        {/* Sculpted seat contour highlights */}
        <ellipse
          cx={cx - dims.hipHalf * 0.44}
          cy={waistBottom + 42}
          rx={dims.hipHalf * 0.36}
          ry="28"
          fill={`url(#${uid}_seatHighlight)`}
          opacity="0.52"
        />
        <ellipse
          cx={cx + dims.hipHalf * 0.44}
          cy={waistBottom + 42}
          rx={dims.hipHalf * 0.36}
          ry="28"
          fill={`url(#${uid}_seatHighlight)`}
          opacity="0.46"
        />
        {/* Soft under-seat drapery curves */}
        <g opacity="0.48">
          <path d={`M ${hL + 10} ${crotchY - 4} Q ${cx - dims.hipHalf * 0.44} ${crotchY + 8}, ${cx - 6} ${crotchY + 3}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.2" strokeLinecap="round" />
          <path d={`M ${hR - 10} ${crotchY - 4} Q ${cx + dims.hipHalf * 0.44} ${crotchY + 8}, ${cx + 6} ${crotchY + 3}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.2" strokeLinecap="round" />
        </g>

        {/* Center back rise seam + quiet pick-stitch */}
        <path d={`M ${cx} ${waistTop + 8} L ${cx} ${crotchY + 4}`} fill="none" stroke={palette.seamStroke} strokeWidth="1.22" />
        <path d={`M ${cx - 1.8} ${waistBottom + 4} L ${cx - 1.8} ${crotchY - 4}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.68" strokeDasharray="2 1.8" />

        {renderWeltSeatPocket(leftPocketX, leftWithBtn)}
        {renderWeltSeatPocket(rightPocketX, rightWithBtn)}

        {/* Natural back-of-knee soft drapery folds (matching SuitJacketPreviewSVG elbow folds) */}
        <g opacity="0.45">
          <path d={`M ${cx - dims.kneeOuterX + 9} ${kneeY - 2} Q ${leftCreaseXMid} ${kneeY + 4.5}, ${cx - dims.kneeInnerX - 6} ${kneeY - 2}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.8" strokeLinecap="round" />
          <path d={`M ${cx + dims.kneeInnerX + 6} ${kneeY - 2} Q ${rightCreaseXMid} ${kneeY + 4.5}, ${cx + dims.kneeOuterX - 9} ${kneeY - 2}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.8" strokeLinecap="round" />
          <path d={`M ${cx - dims.kneeOuterX + 11} ${kneeY + 5} Q ${leftCreaseXMid} ${kneeY + 9}, ${cx - dims.kneeInnerX - 8} ${kneeY + 5}`} fill="none" stroke={palette.foldHighlight} strokeWidth="2" strokeLinecap="round" />
          <path d={`M ${cx + dims.kneeInnerX + 8} ${kneeY + 5} Q ${rightCreaseXMid} ${kneeY + 9}, ${cx + dims.kneeOuterX - 11} ${kneeY + 5}`} fill="none" stroke={palette.foldHighlight} strokeWidth="2" strokeLinecap="round" />
        </g>
      </g>
    );
  };

  // Sculpted Waistband, Interior Curtain (cleanly tucked inside), Belt Loops, Side Adjusters & Closure
  const renderWaistbandAndClosure = () => {
    const waistMode = d.waistStyle || 'extended_tab';
    const closureMode = d.closureStyle || 'zip_button';
    const isExtended = waistMode === 'extended_tab';
    const midWaistY = (waistTop + waistBottom) / 2 + 1.2;

    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('waist') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {/* Clean Interior Rear Waistband Cavity when hanger is hidden (tucked naturally inside — never floating above!) */}
        {viewSide === 'front' && !hangerVisible && (
          <g>
            <path
              d={`M ${wL + 1.5} ${waistTop + 0.5} Q ${cx} ${waistTop - 9.5}, ${wR - 1.5} ${waistTop + 0.5} L ${wR - 1.5} ${waistTop + 5.5} Q ${cx} ${waistTop + 9.5}, ${wL + 1.5} ${waistTop + 5.5} Z`}
              fill={`url(#${uid}_innerWaistGrad)`}
              stroke={palette.seamStroke}
              strokeWidth="0.95"
            />
            <path
              d={`M ${wL + 4} ${waistTop + 0.5} Q ${cx} ${waistTop - 7}, ${wR - 4} ${waistTop + 0.5} L ${wR - 4} ${waistTop + 5} Q ${cx} ${waistTop + 8}, ${wL + 4} ${waistTop + 5} Z`}
              fill={`url(#${uid}_curtainStripes)`}
              opacity="0.42"
            />
            {/* Delicate gold satin curtain piping along inner band curve */}
            <path
              d={`M ${wL + 5} ${waistTop + 1.2} Q ${cx} ${waistTop - 6.2}, ${wR - 5} ${waistTop + 1.2}`}
              fill="none"
              stroke="#C5A059"
              strokeWidth="0.65"
              opacity="0.72"
            />
            {/* Refined dark-navy & gold woven label matching SuitJacketPreviewSVG, tucked naturally inside cavity */}
            <rect
              x={cx - 12.5}
              y={waistTop - 4.4}
              width="25"
              height="6.8"
              rx="1.1"
              fill="#0F172A"
              stroke="#C5A059"
              strokeWidth="0.62"
            />
            <rect
              x={cx - 11.1}
              y={waistTop - 3.3}
              width="22.2"
              height="4.6"
              rx="0.6"
              fill="none"
              stroke="#E2D3B0"
              strokeWidth="0.32"
              opacity="0.55"
            />
            <circle cx={cx - 7.8} cy={waistTop - 1} r="0.7" fill="#C5A059" opacity="0.9" />
            <line x1={cx - 5.2} y1={waistTop - 1.7} x2={cx + 7.5} y2={waistTop - 1.7} stroke="#F5E9CE" strokeWidth="0.75" strokeLinecap="round" opacity="0.92" />
            <line x1={cx - 3.2} y1={waistTop + 0.4} x2={cx + 5.5} y2={waistTop + 0.4} stroke="#C5A059" strokeWidth="0.6" strokeLinecap="round" opacity="0.82" />
          </g>
        )}

        {/* Crisp Waistband Overhang Shadow onto Upper Pelvis */}
        <path
          d={`M ${wL} ${waistBottom + 0.4} Q ${cx} ${waistBottom + 4.4}, ${wR} ${waistBottom + 0.4} L ${wR} ${waistBottom + 4.2} Q ${cx} ${waistBottom + 8.2}, ${wL} ${waistBottom + 4.2} Z`}
          fill={palette.foldShadow}
          opacity="0.52"
        />

        {/* Sculpted Waistband Body */}
        <path
          d={waistbandPath}
          fill={mixColors(palette.litBase, palette.highlightColor, 0.12)}
          stroke={palette.seamStroke}
          strokeWidth="1.28"
          strokeLinejoin="round"
        />
        <path d={waistbandPath} fill={`url(#${uid}_weave)`} opacity="0.74" />
        <path d={waistbandPath} fill={`url(#${uid}_waistGrad)`} />

        {/* Subtle Top Waistband Bevel Highlight */}
        {viewSide === 'front' && (
          <path
            d={`M ${wL + 3} ${waistTop + 1.5} Q ${cx} ${waistTop + 5.6}, ${wR - 3} ${waistTop + 1.5}`}
            fill="none"
            stroke={palette.foldHighlight}
            strokeWidth="0.95"
            strokeLinecap="round"
            opacity="0.6"
          />
        )}

        {/* Elastic Gathering Flutes */}
        {waistMode === 'elastic_waist' && (
          <g>
            {[-54, -45, -36, -27, 27, 36, 45, 54].map((dx) => (
              <g key={dx}>
                <line x1={cx + dx} y1={waistTop + 2.6} x2={cx + dx} y2={waistBottom - 2} stroke={palette.foldShadow} strokeWidth="1.7" opacity="0.55" />
                <line x1={cx + dx + 1.6} y1={waistTop + 2.8} x2={cx + dx + 1.6} y2={waistBottom - 2.2} stroke={palette.foldHighlight} strokeWidth="0.9" />
              </g>
            ))}
          </g>
        )}

        {/* Quiet Waistband Lower Pick-Stitching */}
        {waistMode !== 'elastic_waist' && (
          <path
            d={`M ${wL + 3.5} ${waistBottom - 2.4} Q ${cx} ${waistBottom + 1.2}, ${wR - 3.5} ${waistBottom - 2.4}`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.68"
            strokeDasharray="2.2 2"
          />
        )}

        {/* Belt Loops are rendered via renderBeltLoopsOverlay() after the belt so loops physically clasp over the strap */}

        {/* Bespoke Side Adjusters with Brushed Metal Buckles */}
        {waistMode === 'side_adjusters' && (
          <g>
            {/* Left hip side adjuster */}
            <path d={`M ${wL + 1} ${waistTop + 6} L ${wL + 24} ${waistTop + 6} L ${wL + 28} ${midWaistY + 1} L ${wL + 24} ${waistBottom - 3} L ${wL + 1} ${waistBottom - 3} Z`} fill={palette.foldShadow} opacity="0.48" />
            <path d={`M ${wL + 1} ${waistTop + 5} L ${wL + 23.5} ${waistTop + 5} L ${wL + 27.5} ${midWaistY} L ${wL + 23.5} ${waistBottom - 4} L ${wL + 1} ${waistBottom - 4} Z`} fill={mixColors(palette.litBase, palette.highlightColor, 0.16)} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinejoin="round" />
            <path d={`M ${wL + 2.5} ${waistTop + 6.4} L ${wL + 22.8} ${waistTop + 6.4} L ${wL + 25.8} ${midWaistY} L ${wL + 22.8} ${waistBottom - 5.4} L ${wL + 2.5} ${waistBottom - 5.4}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.52" strokeDasharray="1.4 1.4" />
            <rect x={wL + 6} y={waistTop + 4.2} width="3.2" height="12.5" rx="0.8" fill={mixColors(palette.litBase, palette.shadeColor, 0.2)} stroke={palette.seamStroke} strokeWidth="0.7" />
            <rect x={wL + 12.5} y={waistTop + 5.2} width="6.8" height="10.4" rx="1.6" fill="none" stroke={`url(#${uid}_silverMetal)`} strokeWidth="2.1" />
            <line x1={wL + 15.9} y1={midWaistY} x2={wL + 20.6} y2={midWaistY} stroke={`url(#${uid}_silverMetal)`} strokeWidth="1.25" strokeLinecap="round" />

            {/* Right hip side adjuster */}
            <path d={`M ${wR - 1} ${waistTop + 6} L ${wR - 24} ${waistTop + 6} L ${wR - 28} ${midWaistY + 1} L ${wR - 24} ${waistBottom - 3} L ${wR - 1} ${waistBottom - 3} Z`} fill={palette.foldShadow} opacity="0.48" />
            <path d={`M ${wR - 1} ${waistTop + 5} L ${wR - 23.5} ${waistTop + 5} L ${wR - 27.5} ${midWaistY} L ${wR - 23.5} ${waistBottom - 4} L ${wR - 1} ${waistBottom - 4} Z`} fill={mixColors(palette.litBase, palette.highlightColor, 0.16)} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinejoin="round" />
            <path d={`M ${wR - 2.5} ${waistTop + 6.4} L ${wR - 22.8} ${waistTop + 6.4} L ${wR - 25.8} ${midWaistY} L ${wR - 22.8} ${waistBottom - 5.4} L ${wR - 2.5} ${waistBottom - 5.4}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.52" strokeDasharray="1.4 1.4" />
            <rect x={wR - 9.2} y={waistTop + 4.2} width="3.2" height="12.5" rx="0.8" fill={mixColors(palette.litBase, palette.shadeColor, 0.2)} stroke={palette.seamStroke} strokeWidth="0.7" />
            <rect x={wR - 19.3} y={waistTop + 5.2} width="6.8" height="10.4" rx="1.6" fill="none" stroke={`url(#${uid}_silverMetal)`} strokeWidth="2.1" />
            <line x1={wR - 15.9} y1={midWaistY} x2={wR - 20.6} y2={midWaistY} stroke={`url(#${uid}_silverMetal)`} strokeWidth="1.25" strokeLinecap="round" />
          </g>
        )}

        {/* Front Closure Hardware */}
        {viewSide === 'front' && (
          <g>
            {/* Extended Savile-Row Waistband Tongue Tab */}
            {isExtended && (
              <g>
                <path
                  d={`M ${cx - 3} ${waistTop + 4} L ${cx + 27} ${waistTop + 4.4} L ${cx + 33} ${midWaistY + 1.2} L ${cx + 27} ${waistBottom} L ${cx - 3} ${waistBottom} Z`}
                  fill={palette.foldShadow}
                  opacity="0.5"
                />
                <path
                  d={`M ${cx - 3} ${waistTop + 2.6} L ${cx + 26.5} ${waistTop + 3} L ${cx + 32} ${midWaistY} L ${cx + 26.5} ${waistBottom - 1.6} L ${cx - 3} ${waistBottom - 1.6} Z`}
                  fill={mixColors(palette.litBase, palette.highlightColor, 0.2)}
                  stroke={palette.seamStroke}
                  strokeWidth="1.05"
                  strokeLinejoin="round"
                />
                <line
                  x1={cx - 1.5}
                  y1={waistTop + 3.6}
                  x2={cx + 25.8}
                  y2={waistTop + 4}
                  stroke={palette.foldHighlight}
                  strokeWidth="0.7"
                  opacity="0.65"
                />
                <path
                  d={`M ${cx - 1} ${waistTop + 4.4} L ${cx + 25.2} ${waistTop + 4.7} L ${cx + 29.6} ${midWaistY} L ${cx + 25.2} ${waistBottom - 3.2} L ${cx - 1} ${waistBottom - 3.2}`}
                  fill="none"
                  stroke={palette.stitchStroke}
                  strokeWidth="0.6"
                  strokeDasharray="1.8 1.6"
                />
              </g>
            )}

            {/* Braided Drawstring with Metal Grommets & Aglets */}
            {closureMode === 'drawstring_zip' && (() => {
              const leftCordX = isExtended ? cx - 18 : cx - 9;
              const rightCordX = isExtended ? cx - 6 : cx + 9;
              return (
                <g>
                  <circle cx={leftCordX} cy={midWaistY} r="2.2" fill={`url(#${uid}_silverMetal)`} stroke="#475569" strokeWidth="0.65" />
                  <circle cx={rightCordX} cy={midWaistY} r="2.2" fill={`url(#${uid}_silverMetal)`} stroke="#475569" strokeWidth="0.65" />
                  <path d={`M ${leftCordX} ${midWaistY + 1.4} Q ${leftCordX - 6} ${waistBottom + 20}, ${leftCordX + 1.8} ${waistBottom + 40}`} fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" opacity="0.42" />
                  <path d={`M ${rightCordX} ${midWaistY + 1.4} Q ${rightCordX + 6.5} ${waistBottom + 22}, ${rightCordX - 1.2} ${waistBottom + 42}`} fill="none" stroke={palette.foldShadow} strokeWidth="3" strokeLinecap="round" opacity="0.42" />
                  <path d={`M ${leftCordX} ${midWaistY} Q ${leftCordX - 6} ${waistBottom + 20}, ${leftCordX + 1.8} ${waistBottom + 40}`} fill="none" stroke={palette.highlightColor} strokeWidth="2.2" strokeLinecap="round" />
                  <path d={`M ${rightCordX} ${midWaistY} Q ${rightCordX + 6.5} ${waistBottom + 22}, ${rightCordX - 1.2} ${waistBottom + 42}`} fill="none" stroke={palette.highlightColor} strokeWidth="2.2" strokeLinecap="round" />
                  <line x1={leftCordX + 1.2} y1={waistBottom + 36} x2={leftCordX + 2.2} y2={waistBottom + 41} stroke={`url(#${uid}_silverMetal)`} strokeWidth="2.6" strokeLinecap="round" />
                  <line x1={rightCordX - 0.6} y1={waistBottom + 38} x2={rightCordX - 1.6} y2={waistBottom + 43} stroke={`url(#${uid}_silverMetal)`} strokeWidth="2.6" strokeLinecap="round" />
                </g>
              );
            })()}

            {/* Standard Zip + Horn Button with Worked Buttonhole */}
            {closureMode === 'zip_button' && (() => {
              const bx = isExtended ? cx + 22 : cx + 4;
              return (
                <g>
                  <line
                    x1={bx - 5.4}
                    y1={midWaistY}
                    x2={bx + 2.6}
                    y2={midWaistY}
                    stroke={palette.stitchStroke}
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  {renderHornButton(bx, midWaistY, 3.6, 'waist-zip-btn')}
                </g>
              );
            })()}

            {/* Concealed Hook & Bar Formal Finish */}
            {closureMode === 'hook_bar_hidden' && (
              <g>
                <line
                  x1={isExtended ? cx + 21 : cx + 3}
                  y1={midWaistY - 3.2}
                  x2={isExtended ? cx + 21 : cx + 3}
                  y2={midWaistY + 3.2}
                  stroke={palette.stitchStroke}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <circle
                  cx={isExtended ? cx + 21 : cx + 3}
                  cy={midWaistY}
                  r="1"
                  fill={`url(#${uid}_silverMetal)`}
                  opacity="0.72"
                />
              </g>
            )}

            {/* Traditional Button-Fly Placket */}
            {closureMode === 'button_fly' && (() => {
              const bx = isExtended ? cx + 22 : cx + 4;
              return (
                <g>
                  <line
                    x1={bx - 5.4}
                    y1={midWaistY}
                    x2={bx + 2.6}
                    y2={midWaistY}
                    stroke={palette.stitchStroke}
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  {renderHornButton(bx, midWaistY, 3.6, 'waist-bfly-btn')}
                  {[waistBottom + 17, waistBottom + 37, waistBottom + 57].map((by) => (
                    <g key={by}>
                      <circle cx={cx - 5.2} cy={by} r="3.8" fill={palette.foldShadow} opacity="0.24" />
                      <line x1={cx - 9.8} y1={by} x2={cx - 3.2} y2={by} stroke={palette.stitchStroke} strokeWidth="1.25" strokeLinecap="round" />
                    </g>
                  ))}
                </g>
              );
            })()}
          </g>
        )}
      </g>
    );
  };

  // Full 360° Front & Back Textured Belt with Saddle Stitching, Braided Weave & 4 Metallic Buckle Finishes
  const renderBelt = () => {
    const beltId = d.beltStyle || 'none';
    if (beltId === 'none') return null;
    const beltOpt = PANTS_BELT_STYLES.find((b) => b.id === beltId) || PANTS_BELT_STYLES[1];
    const beltColor = beltOpt.colorHex || '#14161B';
    const beltTopY = waistTop + 3.8;
    const beltBotY = waistBottom - 2.6;
    const beltH = beltBotY - beltTopY;
    const beltLeft = wL + 0.8;
    const beltRight = wR - 0.8;
    const curveDip = viewSide === 'back' ? 2.4 : 3.6;

    const strapPath = `
      M ${beltLeft} ${beltTopY}
      Q ${cx} ${beltTopY + curveDip}, ${beltRight} ${beltTopY}
      L ${beltRight} ${beltBotY}
      Q ${cx} ${beltBotY + curveDip}, ${beltLeft} ${beltBotY}
      Z
    `;
    const shadowPath = `
      M ${beltLeft + 0.6} ${beltTopY + 1.8}
      Q ${cx} ${beltTopY + curveDip + 1.8}, ${beltRight - 0.6} ${beltTopY + 1.8}
      L ${beltRight - 0.6} ${beltBotY + 2}
      Q ${cx} ${beltBotY + curveDip + 2}, ${beltLeft + 0.6} ${beltBotY + 2}
      Z
    `;

    const isSuede = beltId === 'suede_tan';
    const isWoven = beltId === 'woven_navy';
    const buckleGradId =
      beltOpt.buckleType === 'brass'
        ? `${uid}_brassHook`
        : beltOpt.buckleType === 'gold'
        ? `${uid}_goldMetal`
        : beltOpt.buckleType === 'gunmetal'
        ? `${uid}_gunmetalMetal`
        : `${uid}_silverMetal`;
    const prongColor =
      beltOpt.buckleType === 'brass' || beltOpt.buckleType === 'gold'
        ? '#78350F'
        : beltOpt.buckleType === 'gunmetal'
        ? '#1E293B'
        : '#475569';
    const pinDotColor =
      beltOpt.buckleType === 'brass' || beltOpt.buckleType === 'gold'
        ? '#FDE68A'
        : beltOpt.buckleType === 'gunmetal'
        ? '#94A3B8'
        : '#F1F5F9';

    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('waist') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {/* Belt cast shadow onto waistband */}
        <path d={shadowPath} fill="rgba(0,0,0,0.38)" />

        {/* Contoured Belt Strap */}
        <path
          d={strapPath}
          fill={beltColor}
          stroke={mixColors(beltColor, '#000000', 0.45)}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />

        {/* Material Texture Overlay */}
        {isWoven ? (
          <path d={strapPath} fill={`url(#${uid}_beltWoven)`} opacity="0.88" />
        ) : isSuede ? (
          <path d={strapPath} fill={`url(#${uid}_beltSuede)`} opacity="0.72" />
        ) : (
          <>
            {/* Calfskin leather specular top sheen & lower contour shade */}
            <path
              d={`M ${beltLeft + 4} ${beltTopY + 2.2} Q ${cx} ${beltTopY + curveDip + 2.2}, ${beltRight - 4} ${beltTopY + 2.2}`}
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d={`M ${beltLeft + 4} ${beltBotY - 1.5} Q ${cx} ${beltBotY + curveDip - 1.5}, ${beltRight - 4} ${beltBotY - 1.5}`}
              fill="none"
              stroke="rgba(0,0,0,0.45)"
              strokeWidth="1.0"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Fine Bespoke Saddle Stitching along Upper & Lower Belt Edges */}
        {!isWoven && (
          <g opacity={isSuede ? 0.42 : 0.34}>
            <path
              d={`M ${beltLeft + 5} ${beltTopY + 1.5} Q ${cx} ${beltTopY + curveDip + 1.5}, ${beltRight - 5} ${beltTopY + 1.5}`}
              fill="none"
              stroke="#F8FAFC"
              strokeWidth="0.5"
              strokeDasharray="1.8 1.8"
            />
            <path
              d={`M ${beltLeft + 5} ${beltBotY - 1.5} Q ${cx} ${beltBotY + curveDip - 1.5}, ${beltRight - 5} ${beltBotY - 1.5}`}
              fill="none"
              stroke="#F8FAFC"
              strokeWidth="0.5"
              strokeDasharray="1.8 1.8"
            />
          </g>
        )}

        {/* Front-Only Buckle, Keeper Loop & Sizing Holes */}
        {viewSide === 'front' && (
          <g>
            {/* Sizing holes along right strap tongue */}
            {!isWoven &&
              [22, 32, 42, 52].map((hx) => (
                <ellipse
                  key={hx}
                  cx={cx + hx}
                  cy={(beltTopY + beltBotY) / 2 + curveDip * 0.42}
                  rx="1.25"
                  ry="0.95"
                  fill="#06080D"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="0.45"
                />
              ))}

            {/* Leather Keeper Loop beside buckle */}
            <rect
              x={cx - 14.5}
              y={beltTopY + curveDip * 0.45 - 1.1}
              width="5.2"
              height={beltH + 2.2}
              rx="1.1"
              fill={mixColors(beltColor, '#FFFFFF', 0.08)}
              stroke={mixColors(beltColor, '#000000', 0.5)}
              strokeWidth="0.85"
            />
            <line
              x1={cx - 12}
              y1={beltTopY + curveDip * 0.45 + 0.3}
              x2={cx - 12}
              y2={beltBotY + curveDip * 0.45 - 0.3}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="0.7"
            />

            {/* Sculpted Metallic Buckle Frame */}
            <g transform={`translate(0, ${curveDip * 0.48})`}>
              <rect
                x={cx - 8.2}
                y={beltTopY - 2.3}
                width="17.2"
                height={beltH + 5.2}
                rx="2.6"
                fill="rgba(0,0,0,0.34)"
              />
              <rect
                x={cx - 9}
                y={beltTopY - 3}
                width="17.2"
                height={beltH + 6}
                rx="2.6"
                fill="none"
                stroke={`url(#${buckleGradId})`}
                strokeWidth="2.6"
              />
              <rect
                x={cx - 7.8}
                y={beltTopY - 1.8}
                width="14.8"
                height={beltH + 3.6}
                rx="1.6"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="0.65"
                opacity="0.55"
              />
              {/* Buckle Prong & Pivot Pin */}
              <line
                x1={cx - 8.8}
                y1={(beltTopY + beltBotY) / 2}
                x2={cx + 0.5}
                y2={(beltTopY + beltBotY) / 2}
                stroke={prongColor}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <line
                x1={cx - 8.2}
                y1={(beltTopY + beltBotY) / 2 - 0.5}
                x2={cx - 0.4}
                y2={(beltTopY + beltBotY) / 2 - 0.5}
                stroke="#FFFFFF"
                strokeWidth="0.45"
                opacity="0.6"
                strokeLinecap="round"
              />
              <circle
                cx={cx - 5.8}
                cy={(beltTopY + beltBotY) / 2}
                r="1.45"
                fill={pinDotColor}
                stroke={prongColor}
                strokeWidth="0.4"
              />
            </g>
          </g>
        )}
      </g>
    );
  };

  // Sculpted Fabric Belt Loops rendered OVER the belt strap so loops physically clasp the belt
  const renderBeltLoopsOverlay = () => {
    const waistMode = d.waistStyle || 'extended_tab';
    const hasBelt = Boolean(d.beltStyle && d.beltStyle !== 'none');
    const shouldRenderLoops = waistMode === 'belt_loops' || (hasBelt && waistMode !== 'elastic_waist');
    if (!shouldRenderLoops) return null;

    const positions = viewSide === 'back' ? [-54, -27, 0, 27, 54] : [-52, -23, 23, 52];
    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('waist') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {positions.map((dx) => {
          const lx = cx + dx - 3;
          const distRatio = Math.abs(dx) / Math.max(1, dims.waistHalf);
          const curveOffset = viewSide === 'back' ? (1 - distRatio * distRatio) * 1.8 : (1 - distRatio * distRatio) * 3.1;
          const topY = viewSide === 'back' && dx === 0 ? waistTop + 7.2 : waistTop - 0.6 + curveOffset * 0.6;
          const loopH = waistBottom + curveOffset * 0.6 - topY + 2;
          return (
            <g key={dx}>
              <rect
                x={lx + 1.1}
                y={topY + 1.4}
                width="6"
                height={loopH}
                rx="1.2"
                fill="rgba(0,0,0,0.36)"
              />
              <rect
                x={lx}
                y={topY}
                width="6"
                height={loopH}
                rx="1.2"
                fill={mixColors(palette.litBase, palette.highlightColor, 0.16)}
                stroke={palette.seamStroke}
                strokeWidth="0.92"
              />
              <line x1={lx + 3} y1={topY + 2.2} x2={lx + 3} y2={topY + loopH - 2.2} stroke={palette.foldHighlight} strokeWidth="0.82" opacity="0.58" />
              <line x1={lx + 0.6} y1={topY + 1.6} x2={lx + 5.4} y2={topY + 1.6} stroke={palette.seamStroke} strokeWidth="0.95" />
              <line x1={lx + 0.6} y1={topY + loopH - 1.6} x2={lx + 5.4} y2={topY + loopH - 1.6} stroke={palette.seamStroke} strokeWidth="0.95" />
            </g>
          );
        })}
      </g>
    );
  };

  // Bespoke Dress Shoes (Oxford Silhouette) to Visualize Trouser Break on Shoe (No Break / Half Break / Full Break / Cropped)
  const renderBespokeShoes = () => {
    if (!shoesVisible || compact) return null;

    const beltId = d.beltStyle || 'none';
    const isBrownLeather = beltId === 'leather_brown';
    const isTanSuede = beltId === 'suede_tan';
    const shoeBase = isTanSuede ? '#7A5636' : isBrownLeather ? '#3C2317' : '#181A20';
    const shoeShade = mixColors(shoeBase, '#050608', 0.52);
    const shoeHighlight = isTanSuede
      ? mixColors(shoeBase, '#EAD5BA', 0.24)
      : mixColors(shoeBase, '#FFFFFF', 0.34);
    const weltColor = isTanSuede || isBrownLeather ? '#5A3720' : '#262932';
    const sockColor = mixColors(palette.litBase, '#0F172A', palette.isDark ? 0.35 : 0.65);

    const isCropped = d.hemStyle === 'cropped_hem';
    // Anchor shoe floor consistently while hemY & breakType determine how much vamp is covered
    const shoeFloorY = Math.min(410, Math.max(hemY + (isCropped ? 30 : 18), 394));
    const shoeTopY = shoeFloorY - 22;
    const isBack = viewSide === 'back';

    const renderSingleShoe = (midX: number, dir: -1 | 1) => {
      const toeShift = dir * 7.5;
      const shoeCenterX = midX + dir * 2;
      const shoeWidth = Math.max(15, (dims.hemOuterX - dims.hemInnerX) * 0.44);
      return (
        <g key={dir}>
          {/* Subtle Tailored Ribbed Dress Sock / Ankle visible for Cropped or No-Break */}
          {(isCropped || dims.breakType === 'none') && (
            <path
              d={`M ${midX - shoeWidth * 0.58} ${hemY - 4} L ${midX + shoeWidth * 0.58} ${hemY - 4} L ${midX + shoeWidth * 0.52} ${shoeTopY + 7} L ${midX - shoeWidth * 0.52} ${shoeTopY + 7} Z`}
              fill={sockColor}
              stroke="rgba(0,0,0,0.35)"
              strokeWidth="0.6"
            />
          )}

          {/* Soft contact shadow under leather sole */}
          <ellipse
            cx={shoeCenterX + toeShift * 0.2}
            cy={shoeFloorY + 1.5}
            rx={shoeWidth * 1.05}
            ry="3.6"
            fill="#090D16"
            opacity="0.32"
          />

          {/* Leather Sole & Goodyear Welt */}
          <path
            d={`M ${shoeCenterX - shoeWidth * 0.82} ${shoeFloorY - 2.2}
                Q ${shoeCenterX + toeShift * 0.35} ${shoeFloorY + 4.2}, ${shoeCenterX + shoeWidth * 0.88 + toeShift * 0.35} ${shoeFloorY - 2.2}
                L ${shoeCenterX + shoeWidth * 0.84 + toeShift * 0.3} ${shoeFloorY - 5}
                Q ${shoeCenterX + toeShift * 0.3} ${shoeFloorY + 0.8}, ${shoeCenterX - shoeWidth * 0.78} ${shoeFloorY - 5} Z`}
            fill={weltColor}
            stroke="#090B0E"
            strokeWidth="0.65"
          />

          {/* Sculpted Calfskin Oxford Upper */}
          <path
            d={`M ${midX - shoeWidth * 0.62} ${shoeTopY}
                C ${midX - shoeWidth * 0.85} ${shoeTopY + 8}, ${shoeCenterX - shoeWidth * 0.88} ${shoeFloorY - 8}, ${shoeCenterX - shoeWidth * 0.78} ${shoeFloorY - 3.6}
                Q ${shoeCenterX + toeShift * 0.35} ${shoeFloorY + 2.4}, ${shoeCenterX + shoeWidth * 0.86 + toeShift * 0.32} ${shoeFloorY - 3.6}
                C ${shoeCenterX + shoeWidth * 0.92 + toeShift * 0.3} ${shoeFloorY - 9}, ${midX + shoeWidth * 0.78} ${shoeTopY + 7}, ${midX + shoeWidth * 0.62} ${shoeTopY}
                Z`}
            fill={shoeBase}
            stroke={shoeShade}
            strokeWidth="0.95"
            strokeLinejoin="round"
          />

          {/* Toe Cap Seam & Specular Leather Polish Shine */}
          {!isBack ? (
            <>
              <path
                d={`M ${shoeCenterX - shoeWidth * 0.66} ${shoeFloorY - 8.2} Q ${shoeCenterX + toeShift * 0.28} ${shoeFloorY - 5.2}, ${shoeCenterX + shoeWidth * 0.72 + toeShift * 0.25} ${shoeFloorY - 8.2}`}
                fill="none"
                stroke={shoeShade}
                strokeWidth="0.85"
                opacity="0.72"
              />
              <ellipse
                cx={shoeCenterX + toeShift * 0.28}
                cy={shoeFloorY - 5.2}
                rx={shoeWidth * 0.42}
                ry="2.2"
                fill={shoeHighlight}
                opacity={isTanSuede ? 0.25 : 0.42}
              />
              {/* Subtle Oxford Laces */}
              {!isCropped && (
                <g opacity="0.55">
                  <line x1={midX - 3.4} y1={shoeTopY + 5} x2={midX + 3.4} y2={shoeTopY + 5} stroke={shoeHighlight} strokeWidth="0.7" strokeLinecap="round" />
                  <line x1={midX - 3.8} y1={shoeTopY + 7.8} x2={midX + 3.8} y2={shoeTopY + 7.8} stroke={shoeHighlight} strokeWidth="0.7" strokeLinecap="round" />
                </g>
              )}
            </>
          ) : (
            /* Back heel counter seam */
            <line
              x1={midX}
              y1={shoeTopY + 2}
              x2={midX}
              y2={shoeFloorY - 4}
              stroke={shoeShade}
              strokeWidth="0.95"
              opacity="0.75"
            />
          )}
        </g>
      );
    };

    return (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('hem') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {renderSingleShoe(leftLegMidBot, -1)}
        {renderSingleShoe(rightLegMidBot, 1)}
      </g>
    );
  };

  // Sculpted 3D Leg Openings, Hollow Back Interior Wall, Turn-Up Cuffs, Elastic Cuffs & Slits
  const renderLegOpenings = () => {
    const hemStyle = d.hemStyle || 'plain_hem';

    const renderHollowOpenings = (
      <g>
        <path
          d={`M ${cx - dims.hemOuterX + 1.4} ${hemY + 0.2} Q ${leftLegMidBot} ${hemY - 2.2}, ${cx - dims.hemInnerX - 1.4} ${hemY - 0.5} Q ${leftLegMidBot} ${hemY + hemDip + 2.8}, ${cx - dims.hemOuterX + 1.4} ${hemY + 0.2} Z`}
          fill={`url(#${uid}_innerHemGrad)`}
          opacity="0.92"
        />
        <path
          d={`M ${cx + dims.hemInnerX + 1.4} ${hemY - 0.5} Q ${rightLegMidBot} ${hemY - 2.2}, ${cx + dims.hemOuterX - 1.4} ${hemY + 0.2} Q ${rightLegMidBot} ${hemY + hemDip + 2.8}, ${cx + dims.hemInnerX + 1.4} ${hemY - 0.5} Z`}
          fill={`url(#${uid}_innerHemGrad)`}
          opacity="0.92"
        />
        {/* Crisp front bottom-lip thickness edge */}
        <path
          d={`M ${cx - dims.hemOuterX + 2.2} ${hemY - 0.4} Q ${leftLegMidBot} ${hemY + hemDip - 0.6}, ${cx - dims.hemInnerX - 2} ${hemY - 0.9}`}
          fill="none"
          stroke={palette.innerHemEdge}
          strokeWidth="0.65"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx + dims.hemInnerX + 2} ${hemY - 0.9} Q ${rightLegMidBot} ${hemY + hemDip - 0.6}, ${cx + dims.hemOuterX - 2.2} ${hemY - 0.4}`}
          fill="none"
          stroke={palette.innerHemEdge}
          strokeWidth="0.65"
          strokeLinecap="round"
        />
      </g>
    );

    const wrapHem = (content: React.ReactNode) => (
      <g
        onClick={showStudioControls ? () => handleZoneZoom('hem') : undefined}
        className={showStudioControls ? 'cursor-pointer' : undefined}
      >
        {content}
      </g>
    );

    if (hemStyle === 'turn_up_cuff') {
      const cuffH = 19;
      const cuffTopY = hemY - cuffH;
      const t = cuffH / Math.max(1, hemY - calfY);
      const lOutTop = cx - (dims.hemOuterX + (dims.calfOuterX - dims.hemOuterX) * t) - 1;
      const lInTop = cx - (dims.hemInnerX + (dims.calfInnerX - dims.hemInnerX) * t) + 1;
      const rInTop = cx + (dims.hemInnerX + (dims.calfInnerX - dims.hemInnerX) * t) - 1;
      const rOutTop = cx + (dims.hemOuterX + (dims.calfOuterX - dims.hemOuterX) * t) + 1;

      const leftCuffPath = `M ${lOutTop} ${cuffTopY} Q ${leftLegMidBot} ${cuffTopY + 2.8}, ${lInTop} ${cuffTopY} L ${cx - dims.hemInnerX + 0.8} ${hemY - 0.6} Q ${leftLegMidBot} ${hemY + hemDip + 0.6}, ${cx - dims.hemOuterX - 0.8} ${hemY} Z`;
      const rightCuffPath = `M ${rInTop} ${cuffTopY} Q ${rightLegMidBot} ${cuffTopY + 2.8}, ${rOutTop} ${cuffTopY} L ${cx + dims.hemOuterX + 0.8} ${hemY} Q ${rightLegMidBot} ${hemY + hemDip + 0.6}, ${cx + dims.hemInnerX - 0.8} ${hemY - 0.6} Z`;

      return wrapHem(
        <>
          {renderHollowOpenings}
          {/* Left sculpted turn-up cuff */}
          <path d={`M ${lOutTop} ${cuffTopY - 2.4} Q ${leftLegMidBot} ${cuffTopY + 0.6}, ${lInTop} ${cuffTopY - 2.4} L ${lInTop} ${cuffTopY + 1.8} Q ${leftLegMidBot} ${cuffTopY + 4.8}, ${lOutTop} ${cuffTopY + 1.8} Z`} fill={palette.foldShadow} opacity="0.52" />
          <path d={leftCuffPath} fill={mixColors(palette.litBase, palette.highlightColor, 0.12)} stroke={palette.seamStroke} strokeWidth="1.22" strokeLinejoin="round" />
          <path d={leftCuffPath} fill={`url(#${uid}_weave)`} opacity="0.72" />
          <path d={leftCuffPath} fill={`url(#${uid}_leftLegCyl)`} />
          <path d={`M ${lOutTop + 2} ${cuffTopY + 1.4} Q ${leftLegMidBot} ${cuffTopY + 4}, ${lInTop - 2} ${cuffTopY + 1.4}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.95" />
          <path d={`M ${cx - dims.hemOuterX + 2} ${hemY - 1.5} Q ${leftLegMidBot} ${hemY + hemDip - 1.2}, ${cx - dims.hemInnerX - 2} ${hemY - 1.9}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.75" opacity="0.55" />
          <line x1={lOutTop + 2.5} y1={cuffTopY + 1.8} x2={lOutTop + 1.8} y2={cuffTopY + 6.4} stroke={palette.seamStroke} strokeWidth="1.05" strokeLinecap="round" />
          <line x1={lInTop - 2.5} y1={cuffTopY + 1.8} x2={lInTop - 1.8} y2={cuffTopY + 6.4} stroke={palette.seamStroke} strokeWidth="1.05" strokeLinecap="round" />

          {/* Right sculpted turn-up cuff */}
          <path d={`M ${rInTop} ${cuffTopY - 2.4} Q ${rightLegMidBot} ${cuffTopY + 0.6}, ${rOutTop} ${cuffTopY - 2.4} L ${rOutTop} ${cuffTopY + 1.8} Q ${rightLegMidBot} ${cuffTopY + 4.8}, ${rInTop} ${cuffTopY + 1.8} Z`} fill={palette.foldShadow} opacity="0.52" />
          <path d={rightCuffPath} fill={mixColors(palette.litBase, palette.highlightColor, 0.12)} stroke={palette.seamStroke} strokeWidth="1.22" strokeLinejoin="round" />
          <path d={rightCuffPath} fill={`url(#${uid}_weave)`} opacity="0.72" />
          <path d={rightCuffPath} fill={`url(#${uid}_rightLegCyl)`} />
          <path d={`M ${rInTop + 2} ${cuffTopY + 1.4} Q ${rightLegMidBot} ${cuffTopY + 4}, ${rOutTop - 2} ${cuffTopY + 1.4}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.95" />
          <path d={`M ${cx + dims.hemInnerX + 2} ${hemY - 1.9} Q ${rightLegMidBot} ${hemY + hemDip - 1.2}, ${cx + dims.hemOuterX - 2} ${hemY - 1.5}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.75" opacity="0.55" />
          <line x1={rInTop + 2.5} y1={cuffTopY + 1.8} x2={rInTop + 1.8} y2={cuffTopY + 6.4} stroke={palette.seamStroke} strokeWidth="1.05" strokeLinecap="round" />
          <line x1={rOutTop - 2.5} y1={cuffTopY + 1.8} x2={rOutTop - 1.8} y2={cuffTopY + 6.4} stroke={palette.seamStroke} strokeWidth="1.05" strokeLinecap="round" />
        </>
      );
    }

    if (hemStyle === 'elastic_hem') {
      const cuffH = 15.5;
      const cuffTopY = hemY - cuffH;
      const lOutTop = cx - dims.hemOuterX - 1;
      const lInTop = cx - dims.hemInnerX + 0.8;
      const rInTop = cx + dims.hemInnerX - 0.8;
      const rOutTop = cx + dims.hemOuterX + 1;

      const renderElasticBand = (xStart: number, xEnd: number, gradId: string, legKey: string) => {
        const w = Math.abs(xEnd - xStart);
        const minX = Math.min(xStart, xEnd);
        const pleats = [0.2, 0.35, 0.5, 0.65, 0.8];
        return (
          <g key={legKey}>
            <path d={`M ${minX - 1} ${cuffTopY - 2} Q ${minX + w / 2} ${cuffTopY + 1}, ${minX + w + 1} ${cuffTopY - 2} L ${minX + w + 1} ${cuffTopY + 1.8} Q ${minX + w / 2} ${cuffTopY + 4.4}, ${minX - 1} ${cuffTopY + 1.8} Z`} fill={palette.foldShadow} opacity="0.48" />
            <rect x={minX} y={cuffTopY} width={w} height={cuffH} rx="2.8" fill={mixColors(palette.litBase, palette.shadeColor, 0.08)} stroke={palette.seamStroke} strokeWidth="1.15" />
            <rect x={minX} y={cuffTopY} width={w} height={cuffH} rx="2.8" fill={`url(#${gradId})`} />
            {pleats.map((ratio, idx) => (
              <g key={idx}>
                <line x1={minX + w * ratio} y1={cuffTopY + 2} x2={minX + w * ratio} y2={hemY - 1.8} stroke={palette.foldShadow} strokeWidth="1.4" opacity="0.48" />
                <line x1={minX + w * ratio + 1.2} y1={cuffTopY + 2} x2={minX + w * ratio + 1.2} y2={hemY - 1.8} stroke={palette.foldHighlight} strokeWidth="0.75" />
              </g>
            ))}
          </g>
        );
      };

      return wrapHem(
        <>
          {renderHollowOpenings}
          {renderElasticBand(lOutTop, lInTop, `${uid}_leftLegCyl`, 'elastic-l')}
          {renderElasticBand(rInTop, rOutTop, `${uid}_rightLegCyl`, 'elastic-r')}
        </>
      );
    }

    if (hemStyle === 'slit_hem') {
      return wrapHem(
        <>
          {renderHollowOpenings}
          <path d={`M ${cx - dims.hemOuterX} ${hemY - 18} L ${cx - dims.hemOuterX + 5.2} ${hemY + 0.4} L ${cx - dims.hemOuterX} ${hemY + 0.4} Z`} fill={palette.cavityColor} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinejoin="round" />
          <path d={`M ${cx + dims.hemOuterX} ${hemY - 18} L ${cx + dims.hemOuterX - 5.2} ${hemY + 0.4} L ${cx + dims.hemOuterX} ${hemY + 0.4} Z`} fill={palette.cavityColor} stroke={palette.seamStroke} strokeWidth="0.95" strokeLinejoin="round" />
        </>
      );
    }

    if (hemStyle === 'blind_hem') {
      return wrapHem(
        <>
          {renderHollowOpenings}
          <path d={`M ${cx - dims.hemOuterX + 3} ${hemY - 8} Q ${leftLegMidBot} ${hemY - 5.2}, ${cx - dims.hemInnerX - 3} ${hemY - 8.5}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.75" opacity="0.48" />
          <path d={`M ${cx + dims.hemInnerX + 3} ${hemY - 8.5} Q ${rightLegMidBot} ${hemY - 5.2}, ${cx + dims.hemOuterX - 3} ${hemY - 8}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.75" opacity="0.48" />
        </>
      );
    }

    return wrapHem(
      <>
        {renderHollowOpenings}
        <path d={`M ${cx - dims.hemOuterX + 3} ${hemY - 8} Q ${leftLegMidBot} ${hemY - 5.2}, ${cx - dims.hemInnerX - 3} ${hemY - 8.5}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.72" strokeDasharray="2.2 2" />
        <path d={`M ${cx + dims.hemInnerX + 3} ${hemY - 8.5} Q ${rightLegMidBot} ${hemY - 5.2}, ${cx + dims.hemOuterX - 3} ${hemY - 8}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.72" strokeDasharray="2.2 2" />
      </>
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
        glareRef.current.style.background = `radial-gradient(circle 200px at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.16), transparent 72%)`;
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
        rx: -ny * 4.8,
        ry: nx * 5.8,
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
  const creaseStartY =
    viewSide === 'back' ? waistBottom + 54 : dims.pleatCount > 0 ? waistBottom + 36 : waistBottom + 52;
  const creaseEndY = d.hemStyle === 'turn_up_cuff' ? hemY - 21 : hemY - 10;

  const svgElement = (
    <svg
      ref={svgRef}
      viewBox={viewBoxStr}
      xmlns="http://www.w3.org/2000/svg"
      className={
        compact
          ? 'w-full h-full max-h-full'
          : fitStage
          ? 'w-full max-w-[265px] sm:max-w-[295px] lg:max-w-full h-auto lg:h-full lg:max-h-full'
          : 'w-full max-w-[265px] sm:max-w-[295px] h-auto'
      }
      role="img"
      aria-label={`معاينة البنطال (${viewSide === 'front' ? 'أمامي' : 'خلفي'}) - ${d.cutName} - ${d.fabricColorName}`}
      data-cut-style={d.cutStyle}
      data-rise-style={d.riseStyle}
      data-pleat-style={d.pleatStyle}
      data-pocket-style={d.pocketStyle}
      data-hem-style={d.hemStyle}
      data-crease-style={d.creaseStyle}
      data-fabric-color={d.fabricColor}
    >
      <defs>
        {renderFabricPattern()}

        {/* Subtle Savile-Row interior curtain stripes */}
        <pattern id={`${uid}_curtainStripes`} width="5" height="8" patternUnits="userSpaceOnUse">
          <line x1="2" y1="0" x2="2" y2="8" stroke={palette.seamStroke} strokeWidth="0.6" opacity="0.45" />
        </pattern>

        <clipPath id={`${uid}_bodyClip`}>
          <path d={pantsBodyPath} />
        </clipPath>
        <clipPath id={`${uid}_leftHalfClip`}>
          <rect x="0" y="0" width={cx} height="420" />
        </clipPath>
        <clipPath id={`${uid}_rightHalfClip`}>
          <rect x={cx} y="0" width={280 - cx} height="420" />
        </clipPath>

        {/* Smooth vertical cross-fade masks eliminate ANY horizontal line between pelvis and leg shading */}
        <linearGradient
          id={`${uid}_pelvisFadeGrad`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={crotchY - 34}
          x2="0"
          y2={crotchY + 26}
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#000000" />
        </linearGradient>
        <mask id={`${uid}_pelvisMask`}>
          <rect x="0" y="0" width="280" height="420" fill={`url(#${uid}_pelvisFadeGrad)`} />
        </mask>

        <linearGradient
          id={`${uid}_legsFadeGrad`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={crotchY - 34}
          x2="0"
          y2={crotchY + 26}
        >
          <stop offset="0%" stopColor="#000000" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <mask id={`${uid}_legsMask`}>
          <rect x="0" y="0" width="280" height="420" fill={`url(#${uid}_legsFadeGrad)`} />
        </mask>

        {/* Continuous Pelvis Cylindrical Wrap (Matches SuitJacketPreviewSVG torsoHoriz) */}
        <linearGradient
          id={`${uid}_pelvisHoriz`}
          gradientUnits="userSpaceOnUse"
          x1={hL - 2}
          y1="0"
          x2={hR + 2}
          y2="0"
        >
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.42" />
          <stop offset="14%" stopColor={palette.shadeColor} stopOpacity="0.2" />
          <stop offset="35%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.92} />
          <stop offset="50%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="65%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.85} />
          <stop offset="86%" stopColor={palette.shadeColor} stopOpacity="0.2" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.42" />
        </linearGradient>

        {/* Smooth Per-Leg Cylindrical Wrap (Matches SuitJacketPreviewSVG sleeveLeftGrad / sleeveRightGrad) */}
        <linearGradient
          id={`${uid}_leftLegCyl`}
          gradientUnits="userSpaceOnUse"
          x1={leftLegMinX}
          y1="0"
          x2={leftLegMaxX}
          y2="0"
        >
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.4" />
          <stop offset="16%" stopColor={palette.shadeColor} stopOpacity="0.16" />
          <stop offset="46%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 1.05} />
          <stop offset="66%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="86%" stopColor={palette.shadeColor} stopOpacity="0.18" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.42" />
        </linearGradient>

        <linearGradient
          id={`${uid}_rightLegCyl`}
          gradientUnits="userSpaceOnUse"
          x1={rightLegMinX}
          y1="0"
          x2={rightLegMaxX}
          y2="0"
        >
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.42" />
          <stop offset="14%" stopColor={palette.shadeColor} stopOpacity="0.18" />
          <stop offset="46%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.98} />
          <stop offset="66%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="84%" stopColor={palette.shadeColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.4" />
        </linearGradient>

        {/* Continuous Vertical Studio Illumination (Exact Match to SuitJacketPreviewSVG torsoVert) */}
        <linearGradient id={`${uid}_bodyVert`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity="0.2" />
          <stop offset="34%" stopColor={palette.litBase} stopOpacity="0" />
          <stop offset="76%" stopColor={palette.shadeColor} stopOpacity="0.15" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.28" />
        </linearGradient>

        {/* Contoured Waistband Cylindrical Gradient */}
        <linearGradient
          id={`${uid}_waistGrad`}
          gradientUnits="userSpaceOnUse"
          x1={wL}
          y1="0"
          x2={wR}
          y2="0"
        >
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.34" />
          <stop offset="18%" stopColor={palette.shadeColor} stopOpacity="0.12" />
          <stop offset="48%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.9} />
          <stop offset="82%" stopColor={palette.shadeColor} stopOpacity="0.12" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.36" />
        </linearGradient>

        {/* Subtle Pressed Crease Gradient (fades cleanly at top and hem) */}
        <linearGradient id={`${uid}_creaseHighlight`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity="0" />
          <stop offset="12%" stopColor={palette.highlightColor} stopOpacity="0.62" />
          <stop offset="88%" stopColor={palette.highlightColor} stopOpacity="0.54" />
          <stop offset="100%" stopColor={palette.highlightColor} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}_creaseShadow`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0" />
          <stop offset="12%" stopColor={palette.deepShadeColor} stopOpacity="0.32" />
          <stop offset="88%" stopColor={palette.deepShadeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`${uid}_innerWaistGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.liningLight} />
          <stop offset="55%" stopColor={palette.shadeColor} />
          <stop offset="100%" stopColor={palette.cavityColor} />
        </linearGradient>

        <linearGradient id={`${uid}_innerHemGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.cavityColor} />
          <stop offset="68%" stopColor={palette.deepShadeColor} />
          <stop offset="100%" stopColor={palette.shadeColor} />
        </linearGradient>

        <radialGradient id={`${uid}_studioGlow`} cx="50%" cy="22%" r="48%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.56} />
          <stop offset="55%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.14} />
          <stop offset="100%" stopColor={palette.litBase} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${uid}_kneeGlow`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.64} />
          <stop offset="100%" stopColor={palette.litBase} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${uid}_crotchShadow`} cx="50%" cy="42%" r="54%">
          <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.4" />
          <stop offset="60%" stopColor={palette.shadeColor} stopOpacity="0.12" />
          <stop offset="100%" stopColor={palette.litBase} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`${uid}_seatHighlight`} cx="50%" cy="40%" r="56%">
          <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={palette.sheenIntensity * 0.9} />
          <stop offset="100%" stopColor={palette.litBase} stopOpacity="0" />
        </radialGradient>

        {/* Exact SuitJacketPreviewSVG Walnut Wood, Brass Hook, Horn Button & Floor Shadow Gradients */}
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
          <stop offset="40%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={`${uid}_goldMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`${uid}_gunmetalMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="45%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <pattern id={`${uid}_beltWoven`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M 0 3 L 3 0 L 6 3 L 3 6 Z" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9" />
          <path d="M 0 0 L 6 6 M 6 0 L 0 6" stroke="rgba(0,0,0,0.34)" strokeWidth="0.7" />
        </pattern>
        <pattern id={`${uid}_beltSuede`} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="1.2" cy="1.4" r="0.55" fill="rgba(255,255,255,0.16)" />
          <circle cx="3.6" cy="3.8" r="0.55" fill="rgba(0,0,0,0.2)" />
        </pattern>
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

      {/* Studio Floor Drop Shadow (Exact Match to SuitJacketPreviewSVG) */}
      {!compact && (
        <ellipse
          cx={cx}
          cy={Math.min(410, shoesVisible ? Math.max(hemY + 26, 398) : hemY + 18)}
          rx={shoesVisible ? '92' : '84'}
          ry="9.5"
          fill={`url(#${uid}_floorShadow)`}
          opacity={palette.isDark ? 0.3 : 0.16}
        />
      )}

      {/* Walnut & Brass Suit Trouser Hanger */}
      {renderHanger()}

      {/* Bespoke Dress Shoes behind hems so trousers drape realistically over the shoe vamp */}
      {renderBespokeShoes()}

      {/* Main Sculpted Suit Trousers */}
      <g>
        {/* Base Cloth Silhouette */}
        <path
          d={pantsBodyPath}
          fill={palette.litBase}
          stroke={palette.seamStroke}
          strokeWidth="1.28"
          strokeLinejoin="round"
        />

        {/* Interior Clipped Seamless Volume Shading, Weave & Tailored Drape */}
        <g
          clipPath={`url(#${uid}_bodyClip)`}
          onClick={showStudioControls ? () => handleZoneZoom('legs') : undefined}
          className={showStudioControls ? 'cursor-pointer' : undefined}
        >
          {/* Matching Suit Wool Weave */}
          <path d={pantsBodyPath} fill={`url(#${uid}_weave)`} opacity="0.74" />

          {/* Cross-Faded Upper Pelvis Cylindrical Wrap (ZERO horizontal seam) */}
          <g mask={`url(#${uid}_pelvisMask)`}>
            <path d={pantsBodyPath} fill={`url(#${uid}_pelvisHoriz)`} />
          </g>

          {/* Cross-Faded Per-Leg Cylindrical Wrap (ZERO horizontal seam) */}
          <g mask={`url(#${uid}_legsMask)`}>
            <g clipPath={`url(#${uid}_leftHalfClip)`}>
              <path d={pantsBodyPath} fill={`url(#${uid}_leftLegCyl)`} />
            </g>
            <g clipPath={`url(#${uid}_rightHalfClip)`}>
              <path d={pantsBodyPath} fill={`url(#${uid}_rightLegCyl)`} />
            </g>
          </g>

          {/* Subtle Fork / Crotch Depth Occlusion */}
          <ellipse cx={cx} cy={crotchY + 4} rx="22" ry="15" fill={`url(#${uid}_crotchShadow)`} />

          {/* Studio Overhead Softbox Luster & Sculpted Knee Sheen */}
          <path d={pantsBodyPath} fill={`url(#${uid}_studioGlow)`} />
          {viewSide === 'front' && (
            <g opacity="0.52">
              <ellipse cx={leftCreaseXMid} cy={kneeY - 8} rx="18" ry="38" fill={`url(#${uid}_kneeGlow)`} />
              <ellipse cx={rightCreaseXMid} cy={kneeY - 8} rx="18" ry="38" fill={`url(#${uid}_kneeGlow)`} />
            </g>
          )}

          {/* Continuous Top-to-Bottom Studio Illumination */}
          <path d={pantsBodyPath} fill={`url(#${uid}_bodyVert)`} />

          {/* Subtle Inner-Leg & Outer-Contour Edge Rim Separation */}
          <path
            d={`M ${cx - dims.crotchInnerHalf - 1.5} ${crotchY + 12} C ${cx - dims.kneeInnerX + 1.5} ${kneeY - 30}, ${cx - dims.kneeInnerX + 1.5} ${kneeY + 10}, ${cx - dims.calfInnerX + 1.5} ${calfY + 18}`}
            fill="none"
            stroke={palette.foldShadow}
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.32"
          />
          <path
            d={`M ${cx + dims.crotchInnerHalf + 1.5} ${crotchY + 12} C ${cx + dims.kneeInnerX - 1.5} ${kneeY - 30}, ${cx + dims.kneeInnerX - 1.5} ${kneeY + 10}, ${cx + dims.calfInnerX - 1.5} ${calfY + 18}`}
            fill="none"
            stroke={palette.foldShadow}
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.32"
          />
          <path
            d={pantsBodyPath}
            fill="none"
            stroke={palette.rimHighlight}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Quiet AMF Hand-Pick Stitching along Outer Hip Seams */}
          <g opacity="0.46">
            <path
              d={`M ${wL + 2.2} ${waistBottom + 4} C ${wL - 1} ${waistBottom + 24}, ${hL + 1.8} ${hipY - 24}, ${hL + 2.2} ${hipY + 8}`}
              fill="none"
              stroke={palette.stitchStroke}
              strokeWidth="0.6"
              strokeDasharray="1.8 2"
            />
            <path
              d={`M ${wR - 2.2} ${waistBottom + 4} C ${wR + 1} ${waistBottom + 24}, ${hR - 1.8} ${hipY - 24}, ${hR - 2.2} ${hipY + 8}`}
              fill="none"
              stroke={palette.stitchStroke}
              strokeWidth="0.6"
              strokeDasharray="1.8 2"
            />
          </g>

          {/* Clean Organic Drapery Curves (Exact SuitJacketPreviewSVG Style) */}
          <g opacity="0.46">
            {/* Subtle fork radial tension folds */}
            <path d={`M ${cx - 6} ${crotchY - 3} Q ${cx - 18} ${crotchY - 8}, ${cx - 28} ${crotchY - 14}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.4" strokeLinecap="round" />
            <path d={`M ${cx + 6} ${crotchY - 3} Q ${cx + 18} ${crotchY - 8}, ${cx + 28} ${crotchY - 14}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.4" strokeLinecap="round" />
            <path d={`M ${cx - 7} ${crotchY + 9} Q ${cx - 17} ${crotchY + 16}, ${cx - 24} ${crotchY + 23}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.1" strokeLinecap="round" />
            <path d={`M ${cx + 7} ${crotchY + 9} Q ${cx + 17} ${crotchY + 16}, ${cx + 24} ${crotchY + 23}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.1" strokeLinecap="round" />

            {/* Subtle sculpted thigh/knee front relief */}
            {viewSide === 'front' && (
              <>
                <path d={`M ${leftCreaseXTop - 10} ${hipY + 24} Q ${leftCreaseXMid - 9} ${kneeY - 24}, ${leftCreaseXBot - 8} ${calfY + 8}`} fill="none" stroke={palette.foldHighlight} strokeWidth="2.1" strokeLinecap="round" opacity="0.55" />
                <path d={`M ${rightCreaseXTop + 10} ${hipY + 24} Q ${rightCreaseXMid + 9} ${kneeY - 24}, ${rightCreaseXBot + 8} ${calfY + 8}`} fill="none" stroke={palette.foldHighlight} strokeWidth="2.1" strokeLinecap="round" opacity="0.55" />
              </>
            )}
          </g>

          {/* Realistic Subtle Hem-Break Ripples (Half / Full Break) */}
          {dims.breakType !== 'none' && (
            <g opacity="0.44">
              <path
                d={`M ${cx - dims.hemOuterX + 5} ${creaseEndY - 11} Q ${leftLegMidBot} ${creaseEndY - (dims.breakType === 'full' ? 2.5 : 5.5)}, ${cx - dims.hemInnerX - 5} ${creaseEndY - 11}`}
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth={dims.breakType === 'full' ? 2.8 : 2}
                strokeLinecap="round"
              />
              <path
                d={`M ${cx + dims.hemInnerX + 5} ${creaseEndY - 11} Q ${rightLegMidBot} ${creaseEndY - (dims.breakType === 'full' ? 2.5 : 5.5)}, ${cx + dims.hemOuterX - 5} ${creaseEndY - 11}`}
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth={dims.breakType === 'full' ? 2.8 : 2}
                strokeLinecap="round"
              />
              <path
                d={`M ${cx - dims.hemOuterX + 7} ${creaseEndY - 15} Q ${leftLegMidBot} ${creaseEndY - (dims.breakType === 'full' ? 8.5 : 10.5)}, ${cx - dims.hemInnerX - 7} ${creaseEndY - 15}`}
                fill="none"
                stroke={palette.foldHighlight}
                strokeWidth={dims.breakType === 'full' ? 1.8 : 1.3}
                strokeLinecap="round"
              />
              <path
                d={`M ${cx + dims.hemInnerX + 7} ${creaseEndY - 15} Q ${rightLegMidBot} ${creaseEndY - (dims.breakType === 'full' ? 8.5 : 10.5)}, ${cx + dims.hemOuterX - 7} ${creaseEndY - 15}`}
                fill="none"
                stroke={palette.foldHighlight}
                strokeWidth={dims.breakType === 'full' ? 1.8 : 1.3}
                strokeLinecap="round"
              />
            </g>
          )}
        </g>

        {/* Refined Tailored Pressed Front/Back Crease (Zero Blocky Stripes!) */}
        {d.creaseStyle !== 'no_crease' && (
          <g opacity={viewSide === 'back' ? 0.55 : 0.92}>
            <path
              d={`M ${leftCreaseXTop + 1.4} ${creaseStartY} Q ${leftCreaseXMid + 1.4} ${kneeY}, ${leftCreaseXBot + 1.4} ${creaseEndY}`}
              fill="none"
              stroke={`url(#${uid}_creaseShadow)`}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d={`M ${rightCreaseXTop - 1.4} ${creaseStartY} Q ${rightCreaseXMid - 1.4} ${kneeY}, ${rightCreaseXBot - 1.4} ${creaseEndY}`}
              fill="none"
              stroke={`url(#${uid}_creaseShadow)`}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d={`M ${leftCreaseXTop} ${creaseStartY} Q ${leftCreaseXMid} ${kneeY}, ${leftCreaseXBot} ${creaseEndY}`}
              fill="none"
              stroke={`url(#${uid}_creaseHighlight)`}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d={`M ${rightCreaseXTop} ${creaseStartY} Q ${rightCreaseXMid} ${kneeY}, ${rightCreaseXBot} ${creaseEndY}`}
              fill="none"
              stroke={`url(#${uid}_creaseHighlight)`}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
          </g>
        )}

        {viewSide === 'front' ? (
          <>
            {/* Center Front Fly Placket Overlap Shadow, Seam & Quiet Bespoke J-Stitching */}
            <path
              d={`M ${cx + 1.5} ${waistBottom} L ${cx + 1.5} ${crotchY + 3}`}
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="2.2"
              opacity="0.48"
            />
            <path
              d={`M ${cx} ${waistBottom} L ${cx} ${crotchY + 3}`}
              fill="none"
              stroke={palette.seamStroke}
              strokeWidth="1.15"
            />
            <path
              d={`M ${cx - 12.5} ${waistBottom + 3} L ${cx - 12.5} ${crotchY - 24} Q ${cx - 12.5} ${crotchY - 6}, ${cx} ${crotchY - 2.5}`}
              fill="none"
              stroke={palette.stitchStroke}
              strokeWidth="0.78"
              strokeDasharray="2.2 2"
            />
            {/* Fly base reinforcement bartack */}
            <line x1={cx - 14.5} y1={crotchY - 12} x2={cx - 10} y2={crotchY - 12} stroke={palette.seamStroke} strokeWidth="1.25" strokeLinecap="round" />

            {/* Sculpted Tapered Single or Double Tailored Pleats */}
            {dims.pleatCount > 0 && (
              <g>
                <path d={`M ${leftCreaseXTop} ${waistBottom + 0.8} L ${leftCreaseXTop + 4.4} ${waistBottom + 1.2} L ${leftCreaseXTop + 0.6} ${waistBottom + 42} Z`} fill={palette.foldShadow} opacity="0.42" />
                <path d={`M ${leftCreaseXTop} ${waistBottom + 0.8} L ${leftCreaseXTop} ${waistBottom + 40}`} fill="none" stroke={palette.seamStroke} strokeWidth="1.05" strokeLinecap="round" />
                <path d={`M ${leftCreaseXTop - 1.4} ${waistBottom + 2} L ${leftCreaseXTop - 1.4} ${waistBottom + 36}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.88" strokeLinecap="round" />

                <path d={`M ${rightCreaseXTop} ${waistBottom + 0.8} L ${rightCreaseXTop - 4.4} ${waistBottom + 1.2} L ${rightCreaseXTop - 0.6} ${waistBottom + 42} Z`} fill={palette.foldShadow} opacity="0.42" />
                <path d={`M ${rightCreaseXTop} ${waistBottom + 0.8} L ${rightCreaseXTop} ${waistBottom + 40}`} fill="none" stroke={palette.seamStroke} strokeWidth="1.05" strokeLinecap="round" />
                <path d={`M ${rightCreaseXTop + 1.4} ${waistBottom + 2} L ${rightCreaseXTop + 1.4} ${waistBottom + 36}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.88" strokeLinecap="round" />

                {dims.pleatCount >= 2 && (
                  <>
                    <path d={`M ${leftCreaseXTop - 12} ${waistBottom + 0.8} L ${leftCreaseXTop - 8.4} ${waistBottom + 1.2} L ${leftCreaseXTop - 14.5} ${waistBottom + 30} Z`} fill={palette.foldShadow} opacity="0.34" />
                    <path d={`M ${leftCreaseXTop - 12} ${waistBottom + 0.8} L ${leftCreaseXTop - 14.5} ${waistBottom + 29}`} fill="none" stroke={palette.seamStroke} strokeWidth="0.95" strokeLinecap="round" />
                    <path d={`M ${leftCreaseXTop - 13.4} ${waistBottom + 2} L ${leftCreaseXTop - 15.6} ${waistBottom + 26}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.78" strokeLinecap="round" />

                    <path d={`M ${rightCreaseXTop + 12} ${waistBottom + 0.8} L ${rightCreaseXTop + 8.4} ${waistBottom + 1.2} L ${rightCreaseXTop + 14.5} ${waistBottom + 30} Z`} fill={palette.foldShadow} opacity="0.34" />
                    <path d={`M ${rightCreaseXTop + 12} ${waistBottom + 0.8} L ${rightCreaseXTop + 14.5} ${waistBottom + 29}`} fill="none" stroke={palette.seamStroke} strokeWidth="0.95" strokeLinecap="round" />
                    <path d={`M ${rightCreaseXTop + 13.4} ${waistBottom + 2} L ${rightCreaseXTop + 15.6} ${waistBottom + 26}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.78" strokeLinecap="round" />
                  </>
                )}
              </g>
            )}

            {renderFrontPockets()}
          </>
        ) : (
          renderBackDetails()
        )}

        {renderSideCargoPockets()}
        {renderLegOpenings()}
        {renderWaistbandAndClosure()}
        {renderBelt()}
        {renderBeltLoopsOverlay()}
      </g>

      {/* Optional Measurement Guide Overlay */}
      {showMeasurements && !compact && (() => {
        const unitSuffix = measurements?.unit === 'inch' ? '"' : '';
        const fmt = (v?: number) => (typeof v === 'number' && v > 0 ? `${v}${unitSuffix}` : '—');
        const thighGuideY = crotchY + 38;
        const leftThighOuter = cx - dims.thighOuterX + 3;
        const leftThighInner = cx - dims.crotchInnerHalf - 3;
        const leftThighMid = (leftThighOuter + leftThighInner) / 2;
        return (
          <g pointerEvents="none" fontFamily="Cairo, Tajawal, sans-serif">
            {/* Waist */}
            <line x1={wL} y1={waistTop - 11} x2={wR} y2={waistTop - 11} stroke="#CC7233" strokeWidth="1" strokeDasharray="3 2" />
            <line x1={wL} y1={waistTop - 14} x2={wL} y2={waistTop - 8} stroke="#CC7233" strokeWidth="1" />
            <line x1={wR} y1={waistTop - 14} x2={wR} y2={waistTop - 8} stroke="#CC7233" strokeWidth="1" />
            <rect x={cx - 28} y={waistTop - 20} width="56" height="13.5" rx="4" fill="#F8FAFB" stroke="#CC7233" strokeWidth="0.8" />
            <text x={cx} y={waistTop - 11} textAnchor="middle" fill="#8B5128" fontSize="7.3" fontWeight="800">
              الخصر {fmt(measurements?.waist)}
            </text>

            {/* Hips */}
            <line x1={hL} y1={hipY} x2={hR} y2={hipY} stroke="#CC7233" strokeWidth="0.95" strokeDasharray="3 2" opacity="0.88" />
            <rect x={cx - 28} y={hipY - 6.8} width="56" height="13.5" rx="4" fill="#F8FAFB" stroke="#CC7233" strokeWidth="0.75" />
            <text x={cx} y={hipY + 2.4} textAnchor="middle" fill="#8B5128" fontSize="7.1" fontWeight="800">
              الأرداف {fmt(measurements?.hips)}
            </text>

            {/* Thigh */}
            <line x1={leftThighOuter} y1={thighGuideY} x2={leftThighInner} y2={thighGuideY} stroke="#CC7233" strokeWidth="0.9" strokeDasharray="2.5 2" opacity="0.88" />
            <rect x={leftThighMid - 23} y={thighGuideY - 6.5} width="46" height="12.5" rx="4" fill="#F8FAFB" stroke="#CC7233" strokeWidth="0.75" />
            <text x={leftThighMid} y={thighGuideY + 2.2} textAnchor="middle" fill="#8B5128" fontSize="6.8" fontWeight="800">
              الفخذ {fmt(measurements?.thigh)}
            </text>

            {/* Length */}
            <line x1={Math.min(266, hR + 18)} y1={waistTop} x2={Math.min(266, hR + 18)} y2={hemY} stroke="#CC7233" strokeWidth="1" strokeDasharray="3 2" />
            <line x1={Math.min(263, hR + 15)} y1={waistTop} x2={Math.min(269, hR + 21)} y2={waistTop} stroke="#CC7233" strokeWidth="1" />
            <line x1={Math.min(263, hR + 15)} y1={hemY} x2={Math.min(269, hR + 21)} y2={hemY} stroke="#CC7233" strokeWidth="1" />
            <rect x={Math.min(236, hR + 2)} y={(waistTop + hemY) / 2 - 7.5} width="40" height="15" rx="4" fill="#F8FAFB" stroke="#CC7233" strokeWidth="0.8" />
            <text x={Math.min(256, hR + 22)} y={(waistTop + hemY) / 2 + 2.4} textAnchor="middle" fill="#8B5128" fontSize="7.1" fontWeight="800">
              طول {fmt(measurements?.length)}
            </text>

            {/* Hem Opening */}
            <line x1={cx - dims.hemOuterX} y1={hemY + 12} x2={cx - dims.hemInnerX} y2={hemY + 12} stroke="#CC7233" strokeWidth="1" strokeDasharray="2.5 2" />
            <rect x={leftLegMidBot - 25} y={hemY + 15} width="50" height="12.5" rx="4" fill="#F8FAFB" stroke="#CC7233" strokeWidth="0.75" />
            <text x={leftLegMidBot} y={hemY + 23.6} textAnchor="middle" fill="#8B5128" fontSize="6.8" fontWeight="800">
              الفتحة {fmt(measurements?.hemWidth)}
            </text>
          </g>
        );
      })()}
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
    <div
      className={`w-full select-none ${
        fitStage
          ? 'space-y-2.5 lg:space-y-2 lg:h-full lg:min-h-0 lg:flex lg:flex-col'
          : 'space-y-2.5'
      } ${className}`}
    >
      {/* Clean Seamless Stage Identical to SuitJacketPreviewSVG & SuitVestPreviewSVG */}
      <div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`relative w-full flex items-center justify-center overflow-hidden rounded-2xl ${
          fitStage ? 'py-2 lg:py-1 lg:flex-1 lg:min-h-0' : 'py-2'
        }`}
      >
        <div
          ref={glareRef}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{ opacity: 0 }}
        />
        <div
          ref={tiltWrapperRef}
          className={`w-full flex items-center justify-center transition-transform duration-200 ease-out will-change-transform ${
            fitStage ? 'lg:h-full lg:min-h-0' : ''
          }`}
          style={{ transform: 'perspective(900px) rotateX(0deg) rotateY(0deg)' }}
        >
          {svgElement}
        </div>
      </div>

      {/* Quiet Editorial Spec Line & Unified Studio Controls */}
      {showStudioControls && (
        <div
          className={`${
            fitStage ? 'space-y-1.5 pt-1.5' : 'space-y-2 pt-1.5'
          } border-t border-stone-200/75 dark:border-[#2E4249] shrink-0`}
        >
          {!fitStage && (
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-stone-500 dark:text-[#93A1AA] px-0.5">
              <span className="font-bold text-stone-700 dark:text-stone-200 truncate">
                {activeCutMeta.englishName} · {d.fabricTypeName} · {d.pocketName}
              </span>
              <span className="truncate">
                {shoesVisible
                  ? d.hemStyle === 'cropped_hem'
                    ? 'نهاية قصيرة فوق الكاحل'
                    : activeCutMeta.fitProfile.breakOnShoe
                  : 'انقر أي جزء من البنطال للتكبير'}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              className="inline-flex items-center rounded-xl bg-stone-200/70 dark:bg-[#0D1820] p-0.5 border border-stone-300/60 dark:border-[#2A3F47]"
              role="group"
              aria-label="زاوية معاينة البنطال"
            >
              <button
                type="button"
                onClick={() => setViewSide('front')}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  viewSide === 'front'
                    ? 'bg-white dark:bg-[#1E333C] text-[#154A52] dark:text-[#78D3DC] shadow-sm'
                    : 'text-stone-600 dark:text-[#93A1AA] hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                أمامي
              </button>
              <button
                type="button"
                onClick={() => setViewSide('back')}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  viewSide === 'back'
                    ? 'bg-white dark:bg-[#1E333C] text-[#154A52] dark:text-[#78D3DC] shadow-sm'
                    : 'text-stone-600 dark:text-[#93A1AA] hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                خلفي
              </button>
            </div>

            <div
              className="inline-flex items-center gap-0.5 rounded-xl bg-stone-200/70 dark:bg-[#0D1820] p-0.5 border border-stone-300/60 dark:border-[#2A3F47] overflow-x-auto no-scrollbar"
              role="group"
              aria-label="تكبير أجزاء البنطال"
            >
              <ZoomIn className="w-3.5 h-3.5 text-stone-400 dark:text-[#7E909A] mx-1 shrink-0" />
              {(['fit', 'waist', 'legs', 'hem'] as PantsPreviewZoom[]).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  className={`px-1.5 py-0.5 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    zoom === z
                      ? 'bg-white dark:bg-[#1E333C] text-[#154A52] dark:text-[#78D3DC] shadow-sm'
                      : 'text-stone-600 dark:text-[#93A1AA] hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {VIEWBOX_PRESETS[z].label}
                </button>
              ))}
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
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      lighting === opt.id
                        ? 'bg-white dark:bg-[#1E333C] text-[#154A52] dark:text-[#78D3DC] shadow-sm'
                        : 'text-stone-600 dark:text-[#93A1AA] hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setShoesVisible((v) => !v)}
                aria-pressed={shoesVisible}
                title="معاينة سقوط القماش ووقفة البنطال على الحذاء"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  shoesVisible
                    ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300/80 dark:border-amber-700/60 text-amber-800 dark:text-amber-200'
                    : 'bg-stone-100 dark:bg-[#0D1820] border-stone-300/60 dark:border-[#2A3F47] text-stone-600 dark:text-[#93A1AA]'
                }`}
              >
                <Footprints className="w-3 h-3 shrink-0" />
                <span>الوقفة</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMeasurements((v) => !v)}
                aria-pressed={showMeasurements}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  showMeasurements
                    ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300/80 dark:border-amber-700/60 text-amber-800 dark:text-amber-200'
                    : 'bg-stone-100 dark:bg-[#0D1820] border-stone-300/60 dark:border-[#2A3F47] text-stone-600 dark:text-[#93A1AA]'
                }`}
              >
                <Ruler className="w-3 h-3 shrink-0" />
                <span>المقاسات</span>
              </button>
              <button
                type="button"
                onClick={() => setHangerVisible((v) => !v)}
                aria-pressed={hangerVisible}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  hangerVisible
                    ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300/80 dark:border-amber-700/60 text-amber-800 dark:text-amber-200'
                    : 'bg-stone-100 dark:bg-[#0D1820] border-stone-300/60 dark:border-[#2A3F47] text-stone-600 dark:text-[#93A1AA]'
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
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-stone-300/60 dark:border-[#2A3F47] bg-white/80 dark:bg-[#0D1820] text-[10.5px] font-bold text-stone-600 dark:text-[#93A1AA] hover:text-stone-900 dark:hover:text-white whitespace-nowrap transition-colors cursor-pointer"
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

export const PantsPreviewSVG = React.memo(PantsPreviewSVGComponent);
