import React, { useId, useMemo, useState } from 'react';
import { Flame, Shirt, Sparkles, Sun, ZoomIn } from 'lucide-react';
import { NecktiePattern, NecktieType } from '../types';
import {
  getNecktieCategoryMeta,
  getNecktiePatternLabel,
  normalizeNecktieStudioDesign,
} from '../data/necktieOptions';

export type NecktiePreviewZoom = 'fit' | 'knot' | 'blade';
export type NecktiePreviewLighting = 'natural' | 'warm' | 'bright';

export interface NecktiePreviewInput {
  tieType?: NecktieType | string;
  tieTypeLabel?: string;
  colorHex?: string;
  colorName?: string;
  color?: string;
  pattern?: NecktiePattern | string;
  patternName?: string;
  material?: string;
}

export interface NecktiePreviewSVGProps {
  design?: NecktiePreviewInput | null;
  compact?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  showStudioControls?: boolean;
  initialZoom?: NecktiePreviewZoom;
  initialLighting?: NecktiePreviewLighting;
  initialShowCollar?: boolean;
}

const VIEWBOX_PRESETS: Record<
  NecktiePreviewZoom,
  { box: [number, number, number, number]; label: string }
> = {
  fit: { box: [0, 0, 280, 380], label: 'كامل' },
  knot: { box: [45, 30, 190, 145], label: 'العقدة' },
  blade: { box: [55, 165, 170, 200], label: 'الشفرة' },
};

const LIGHTING_OPTIONS: Array<{
  id: NecktiePreviewLighting;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'natural', label: 'طبيعية', icon: Sun },
  { id: 'warm', label: 'دافئة', icon: Flame },
  { id: 'bright', label: 'ساطعة', icon: Sparkles },
];

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#18345E').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '1').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 24, g: 52, b: 94 };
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

const NecktiePreviewSVGComponent: React.FC<NecktiePreviewSVGProps> = ({
  design,
  compact = false,
  className = '',
  svgRef,
  showStudioControls = false,
  initialZoom = 'fit',
  initialLighting = 'natural',
  initialShowCollar = true,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `tie_${rawUid || 'svg'}`;

  const [zoom, setZoom] = useState<NecktiePreviewZoom>(initialZoom);
  const [lighting, setLighting] = useState<NecktiePreviewLighting>(initialLighting);
  const [showCollar, setShowCollar] = useState<boolean>(initialShowCollar);

  const normalized = useMemo(
    () =>
      normalizeNecktieStudioDesign({
        tieType: design?.tieType as NecktieType,
        colorName: design?.colorName || design?.color,
        colorHex: design?.colorHex,
        pattern: design?.pattern as NecktiePattern,
        material: design?.material,
      }),
    [design]
  );

  const tieType = normalized.tieType;
  const pattern = normalized.pattern;
  const baseColor = normalized.colorHex;
  const isSilkLike =
    normalized.material.includes('حرير') || normalized.material.includes('بوليستر');
  const isKnittedMaterial =
    tieType === 'knitted' ||
    pattern === 'knitted_weave' ||
    normalized.material.includes('صوف');

  const palette = useMemo(() => {
    const lum = getRelativeLuminance(baseColor);
    const isLight = lum > 0.62;
    const isVeryDark = lum < 0.16;

    const highlight = isLight
      ? mixColors(baseColor, '#FFFFFF', 0.42)
      : mixColors(baseColor, '#FFFFFF', isSilkLike ? 0.28 : 0.16);
    const mid = baseColor;
    const shadow = isLight
      ? mixColors(baseColor, '#5C5040', 0.22)
      : mixColors(baseColor, '#060A10', 0.34);
    const deep = isVeryDark
      ? mixColors(baseColor, '#000000', 0.55)
      : mixColors(baseColor, '#05090E', 0.52);

    const patternLight = isLight
      ? mixColors(baseColor, '#3C3227', 0.32)
      : 'rgba(247,241,229,0.45)';
    const patternGold = isLight
      ? mixColors(baseColor, '#9A5B25', 0.55)
      : 'rgba(229,148,77,0.58)';
    const outline = isVeryDark ? '#32424E' : mixColors(baseColor, '#0B131B', 0.55);

    const lightTint =
      lighting === 'warm'
        ? 'rgba(245,194,128,0.14)'
        : lighting === 'bright'
          ? 'rgba(255,255,255,0.16)'
          : 'rgba(255,255,255,0)';

    return {
      highlight,
      mid,
      shadow,
      deep,
      patternLight,
      patternGold,
      outline,
      lightTint,
    };
  }, [baseColor, isSilkLike, lighting]);

  // Blade geometry per necktie type (centered at x = 140)
  const geometry = useMemo(() => {
    if (tieType === 'slim') {
      return {
        knotTopW: 24,
        knotBottomW: 16,
        knotY0: 84,
        knotY1: 118,
        bladeTopW: 16,
        bladeMaxW: 34,
        bladeBottomY: 326,
        tipY: 346,
        tailXOffset: 8,
        isFlatEnd: false,
      };
    }
    if (tieType === 'wide') {
      return {
        knotTopW: 34,
        knotBottomW: 23,
        knotY0: 82,
        knotY1: 122,
        bladeTopW: 23,
        bladeMaxW: 66,
        bladeBottomY: 324,
        tipY: 354,
        tailXOffset: 13,
        isFlatEnd: false,
      };
    }
    if (tieType === 'knitted') {
      return {
        knotTopW: 27,
        knotBottomW: 19,
        knotY0: 84,
        knotY1: 120,
        bladeTopW: 19,
        bladeMaxW: 40,
        bladeBottomY: 340,
        tipY: 340,
        tailXOffset: 9,
        isFlatEnd: true,
      };
    }
    // classic
    return {
      knotTopW: 28,
      knotBottomW: 19,
      knotY0: 83,
      knotY1: 120,
      bladeTopW: 19,
      bladeMaxW: 50,
      bladeBottomY: 324,
      tipY: 350,
      tailXOffset: 11,
      isFlatEnd: false,
    };
  }, [tieType]);

  const activeZoom = compact ? 'fit' : zoom;
  const viewBox = VIEWBOX_PRESETS[activeZoom].box.join(' ');
  const cx = 140;

  const bladePath = useMemo(() => {
    if (tieType === 'bow_tie') return '';
    const {
      knotY1,
      bladeTopW,
      bladeMaxW,
      bladeBottomY,
      tipY,
      isFlatEnd,
    } = geometry;
    const topHalf = bladeTopW / 2;
    const maxHalf = bladeMaxW / 2;
    if (isFlatEnd) {
      return `M ${cx - topHalf} ${knotY1 - 2}
              L ${cx - maxHalf} ${bladeBottomY}
              L ${cx + maxHalf} ${bladeBottomY}
              L ${cx + topHalf} ${knotY1 - 2} Z`;
    }
    return `M ${cx - topHalf} ${knotY1 - 2}
            L ${cx - maxHalf} ${bladeBottomY}
            L ${cx} ${tipY}
            L ${cx + maxHalf} ${bladeBottomY}
            L ${cx + topHalf} ${knotY1 - 2} Z`;
  }, [tieType, geometry]);

  const knotPath = useMemo(() => {
    if (tieType === 'bow_tie') return '';
    const { knotTopW, knotBottomW, knotY0, knotY1 } = geometry;
    const tH = knotTopW / 2;
    const bH = knotBottomW / 2;
    return `M ${cx - tH} ${knotY0}
            Q ${cx} ${knotY0 - 6} ${cx + tH} ${knotY0}
            Q ${cx + tH + 2} ${(knotY0 + knotY1) / 2} ${cx + bH} ${knotY1}
            Q ${cx} ${knotY1 + 4} ${cx - bH} ${knotY1}
            Q ${cx - tH - 2} ${(knotY0 + knotY1) / 2} ${cx - tH} ${knotY0} Z`;
  }, [tieType, geometry]);

  const tailPath = useMemo(() => {
    if (tieType === 'bow_tie') return '';
    const { bladeMaxW, bladeBottomY, tipY, tailXOffset, isFlatEnd } = geometry;
    const shift = tailXOffset;
    const half = Math.max(10, bladeMaxW * 0.34);
    const yStart = 205;
    const yBottom = bladeBottomY - 14;
    const yTip = isFlatEnd ? yBottom : tipY - 12;
    return `M ${cx + shift - 6} ${yStart}
            L ${cx + shift - half} ${yBottom}
            L ${cx + shift} ${yTip}
            L ${cx + shift + half} ${yBottom}
            L ${cx + shift + 8} ${yStart} Z`;
  }, [tieType, geometry]);

  const collarCenterY = tieType === 'bow_tie' ? 115 : 88;
  const catMeta = getNecktieCategoryMeta(tieType);
  const patternLabel = getNecktiePatternLabel(pattern);

  return (
    <div className={`flex flex-col items-center w-full select-none ${className}`}>
      {showStudioControls && !compact && (
        <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-[#C9B99B]/65 dark:border-[#345E67]">
          {/* Zoom Controls */}
          <div className="flex items-center gap-1 bg-[#E6DBC7]/85 dark:bg-[#141E26] p-1 rounded-xl border border-[#C9B99B] dark:border-[#345E67]">
            <ZoomIn className="w-3.5 h-3.5 text-[#666B6E] dark:text-[#A6B6C0] mr-1" />
            {(Object.keys(VIEWBOX_PRESETS) as NecktiePreviewZoom[]).map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  zoom === z
                    ? 'bg-[#1E2B33] text-white'
                    : 'text-[#4F565B] dark:text-[#F2F4F5] hover:bg-[#DDD0B8] dark:hover:bg-[#1B2B34]'
                }`}
              >
                {VIEWBOX_PRESETS[z].label}
              </button>
            ))}
          </div>

          {/* Lighting + Shirt Collar Toggle */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowCollar((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                showCollar
                  ? 'bg-[#1E2B33] text-white border-[#1E2B33]'
                  : 'bg-[#F9F3E6] dark:bg-[#141E26] text-[#4F565B] dark:text-[#F2F4F5] border-[#C9B99B] dark:border-[#345E67]'
              }`}
              title="إظهار أو إخفاء ياقة القميص"
            >
              <Shirt className="w-3.5 h-3.5" />
              <span>ياقة القميص</span>
            </button>

            <div className="flex items-center gap-0.5 bg-[#E6DBC7]/85 dark:bg-[#141E26] p-1 rounded-xl border border-[#C9B99B] dark:border-[#345E67]">
              {LIGHTING_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLighting(opt.id)}
                    title={`إضاءة ${opt.label}`}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      lighting === opt.id
                        ? 'bg-[#806237] text-white'
                        : 'text-[#4F565B] dark:text-[#A6B6C0] hover:bg-[#DDD0B8] dark:hover:bg-[#1B2B34]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="relative w-full flex items-center justify-center">
        <svg
          ref={svgRef}
          viewBox={viewBox}
          className={`w-full h-auto drop-shadow-[0_12px_22px_rgba(15,27,35,0.16)] transition-all duration-300 ${
            compact ? 'max-h-[210px]' : 'max-h-[340px]'
          }`}
          role="img"
          aria-label={`معاينة ${catMeta.label} — ${normalized.colorName} — ${patternLabel}`}
        >
          <defs>
            {/* Base gradient with 3D cylindrical volume */}
            <linearGradient id={`${uid}-body`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={palette.shadow} />
              <stop offset="28%" stopColor={palette.mid} />
              <stop offset="52%" stopColor={palette.highlight} />
              <stop offset="76%" stopColor={palette.mid} />
              <stop offset="100%" stopColor={palette.deep} />
            </linearGradient>

            {/* Knot depth gradient */}
            <linearGradient id={`${uid}-knot`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.highlight} />
              <stop offset="45%" stopColor={palette.mid} />
              <stop offset="100%" stopColor={palette.deep} />
            </linearGradient>

            {/* Silk satin specular sheen */}
            <linearGradient id={`${uid}-sheen`} x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isSilkLike ? '0.26' : '0.09'} />
              <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="68%" stopColor="#FFFFFF" stopOpacity={isSilkLike ? '0.14' : '0.04'} />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
            </linearGradient>

            {/* Micro Silk Twill Rib Weave (gives even solid silk ties tactile depth) */}
            <pattern id={`${uid}-twill`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="5" stroke="rgba(255,255,255,0.085)" strokeWidth="0.7" />
              <line x1="2.5" y1="0" x2="2.5" y2="5" stroke="rgba(0,0,0,0.075)" strokeWidth="0.6" />
            </pattern>

            {/* Pattern overlay: Striped (Regimental woven reppe) */}
            <pattern
              id={`${uid}-pat-striped`}
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(38)"
            >
              <line x1="0" y1="0" x2="0" y2="20" stroke={palette.patternLight} strokeWidth="5.2" />
              <line x1="3.4" y1="0" x2="3.4" y2="20" stroke="rgba(255,255,255,0.16)" strokeWidth="0.65" />
              <line x1="9" y1="0" x2="9" y2="20" stroke={palette.patternGold} strokeWidth="1.7" />
              <line x1="12.5" y1="0" x2="12.5" y2="20" stroke={palette.patternLight} strokeWidth="0.85" opacity="0.75" />
            </pattern>

            {/* Pattern overlay: Dotted */}
            <pattern id={`${uid}-pat-dotted`} width="14" height="14" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="1.45" fill={palette.patternLight} />
              <circle cx="3.6" cy="3.6" r="0.45" fill="rgba(255,255,255,0.45)" />
              <circle cx="11" cy="11" r="1.45" fill={palette.patternLight} />
              <circle cx="10.6" cy="10.6" r="0.45" fill="rgba(255,255,255,0.45)" />
            </pattern>

            {/* Pattern overlay: Plaid */}
            <pattern
              id={`${uid}-pat-plaid`}
              width="22"
              height="22"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="6" x2="22" y2="6" stroke={palette.patternLight} strokeWidth="2.4" />
              <line x1="6" y1="0" x2="6" y2="22" stroke={palette.patternLight} strokeWidth="2.4" />
              <line x1="16" y1="0" x2="16" y2="22" stroke={palette.patternGold} strokeWidth="1.25" />
              <line x1="0" y1="16" x2="22" y2="16" stroke={palette.patternGold} strokeWidth="1.25" />
              <circle cx="16" cy="16" r="0.9" fill="rgba(255,255,255,0.22)" />
            </pattern>

            {/* Pattern overlay: Paisley / Jacquard Filigree */}
            <pattern id={`${uid}-pat-paisley`} width="22" height="22" patternUnits="userSpaceOnUse">
              <path
                d="M11 3 C14.5 3, 16.5 6.2, 14.8 10 C13.3 13, 9 14, 7.2 11.2 C5.8 9, 7.2 5.6, 9.6 4.4 C11 3.7, 12.6 4.4, 12.8 6"
                fill="none"
                stroke={palette.patternGold}
                strokeWidth="1.25"
                strokeLinecap="round"
              />
              <path
                d="M10.2 6.8 C11.8 6.8, 12.5 8.2, 11.6 9.6 C10.8 10.8, 9.2 10.8, 8.8 9.4"
                fill="none"
                stroke={palette.patternLight}
                strokeWidth="0.85"
                strokeLinecap="round"
              />
              <circle cx="10.4" cy="8.5" r="1.15" fill={palette.patternLight} />
              <circle cx="3.2" cy="17.5" r="0.95" fill={palette.patternGold} />
              <circle cx="18.2" cy="18.2" r="0.7" fill={palette.patternLight} />
            </pattern>

            {/* Pattern overlay: Knitted weave */}
            <pattern id={`${uid}-pat-knitted`} width="8" height="6" patternUnits="userSpaceOnUse">
              <path
                d="M0 3 L4 0 L8 3 M0 6 L4 3 L8 6"
                fill="none"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="0.95"
              />
              <path
                d="M0 3 L4 6 L8 3"
                fill="none"
                stroke="rgba(0,0,0,0.24)"
                strokeWidth="0.85"
              />
            </pattern>

            {/* Crisp shirt collar drop shadow */}
            <filter id={`${uid}-soft-shadow`} x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#1E2B33" floodOpacity="0.18" />
            </filter>
          </defs>

          {/* Subtle atelier backdrop aura */}
          <ellipse cx={cx} cy={tieType === 'bow_tie' ? 145 : 210} rx="92" ry={tieType === 'bow_tie' ? 58 : 138} fill="rgba(204,114,51,0.06)" />

          {/* Optional Crisp Dress Shirt Collar Frame */}
          {showCollar && (
            <g filter={`url(#${uid}-soft-shadow)`}>
              {/* Shirt V-chest backdrop */}
              <path
                d={`M 42 ${collarCenterY + 6} Q 86 ${collarCenterY - 22} ${cx} ${collarCenterY - 26} Q 194 ${collarCenterY - 22} 238 ${collarCenterY + 6} L 244 260 Q 140 278 36 260 Z`}
                fill="#FAF8F3"
                stroke="#DFD8CA"
                strokeWidth="1.2"
              />
              {/* Shirt front placket with twin-needle topstitching & 4-hole pearl buttons */}
              <rect x={cx - 8} y={collarCenterY + 18} width="16" height="236" fill="#F2EDE2" stroke="#E2DACB" strokeWidth="0.8" />
              <line x1={cx - 6} y1={collarCenterY + 20} x2={cx - 6} y2={collarCenterY + 250} stroke="#D8CEBC" strokeWidth="0.55" strokeDasharray="1.8 1.5" />
              <line x1={cx + 6} y1={collarCenterY + 20} x2={cx + 6} y2={collarCenterY + 250} stroke="#D8CEBC" strokeWidth="0.55" strokeDasharray="1.8 1.5" />
              {[125, 178, 230].map((offsetY) => (
                <g key={offsetY}>
                  <circle cx={cx} cy={collarCenterY + offsetY + 0.5} r="3" fill="rgba(30,43,51,0.12)" />
                  <circle cx={cx} cy={collarCenterY + offsetY} r="2.9" fill="#FAF6EC" stroke="#C5BBA5" strokeWidth="0.8" />
                  <circle cx={cx} cy={collarCenterY + offsetY} r="1.9" fill="none" stroke="#E5DEC9" strokeWidth="0.45" />
                  <line x1={cx - 0.75} y1={collarCenterY + offsetY - 0.75} x2={cx + 0.75} y2={collarCenterY + offsetY + 0.75} stroke="#A89D86" strokeWidth="0.45" />
                  <line x1={cx + 0.75} y1={collarCenterY + offsetY - 0.75} x2={cx - 0.75} y2={collarCenterY + offsetY + 0.75} stroke="#A89D86" strokeWidth="0.45" />
                </g>
              ))}

              {/* Shirt collar band under tie */}
              <path
                d={`M 88 ${collarCenterY - 12} Q ${cx} ${collarCenterY - 34} 192 ${collarCenterY - 12} L 184 ${collarCenterY + 10} Q ${cx} ${collarCenterY - 6} 96 ${collarCenterY + 10} Z`}
                fill="#EAE4D7"
                stroke="#D4CBB8"
                strokeWidth="1"
              />

              {/* Soft cast shadow underneath spread collar leaves */}
              <path
                d={`M 90 ${collarCenterY - 11} L ${cx - 12} ${collarCenterY + 7} L 84 ${collarCenterY + 47} L 62 ${collarCenterY + 15} Z`}
                fill="rgba(30,43,51,0.09)"
              />
              <path
                d={`M 190 ${collarCenterY - 11} L ${cx + 12} ${collarCenterY + 7} L 196 ${collarCenterY + 47} L 218 ${collarCenterY + 15} Z`}
                fill="rgba(30,43,51,0.09)"
              />

              {/* Left & Right Collar Leaves */}
              <path
                d={`M 90 ${collarCenterY - 14} L ${cx - 12} ${collarCenterY + 4} L 84 ${collarCenterY + 44} L 62 ${collarCenterY + 12} Z`}
                fill="#FFFFFF"
                stroke="#D7CFC0"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path
                d={`M 190 ${collarCenterY - 14} L ${cx + 12} ${collarCenterY + 4} L 196 ${collarCenterY + 44} L 218 ${collarCenterY + 12} Z`}
                fill="#FFFFFF"
                stroke="#D7CFC0"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Subtle top-stitch along collar points */}
              <path
                d={`M 90 ${collarCenterY - 8} L 85 ${collarCenterY + 39} L 67 ${collarCenterY + 12}`}
                fill="none"
                stroke="#CFC6B5"
                strokeWidth="0.7"
                strokeDasharray="2 1.8"
              />
              <path
                d={`M 190 ${collarCenterY - 8} L 195 ${collarCenterY + 39} L 213 ${collarCenterY + 12}`}
                fill="none"
                stroke="#CFC6B5"
                strokeWidth="0.7"
                strokeDasharray="2 1.8"
              />
            </g>
          )}

          {/* Necktie Rendering */}
          {tieType === 'bow_tie' ? (
            <g filter={`url(#${uid}-soft-shadow)`}>
              {/* Neck strap loop */}
              <path
                d="M 88 118 Q 140 100 192 118 L 190 128 Q 140 112 90 128 Z"
                fill={palette.deep}
                stroke={palette.outline}
                strokeWidth="1"
              />

              {/* Back wing shadow layer */}
              <path
                d="M 129 138 C 108 112, 74 108, 66 122 C 62 135, 62 159, 68 172 C 76 184, 108 180, 129 156 Z"
                fill={palette.deep}
                transform="translate(2, 4)"
                opacity="0.45"
              />
              <path
                d="M 151 138 C 172 112, 206 108, 214 122 C 218 135, 218 159, 212 172 C 204 184, 172 180, 151 156 Z"
                fill={palette.deep}
                transform="translate(-2, 4)"
                opacity="0.45"
              />

              {/* Left Butterfly Wing */}
              <path
                id={`${uid}-bow-left`}
                d="M 131 139 C 109 112, 73 108, 66 123 C 61 135, 61 159, 67 172 C 75 186, 109 180, 131 155 Z"
                fill={`url(#${uid}-body)`}
                stroke={palette.outline}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Right Butterfly Wing */}
              <path
                id={`${uid}-bow-right`}
                d="M 149 139 C 171 112, 207 108, 214 123 C 219 135, 219 159, 213 172 C 205 186, 171 180, 149 155 Z"
                fill={`url(#${uid}-body)`}
                stroke={palette.outline}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />

              {/* Pattern overlays on Bow Tie wings */}
              {pattern !== 'solid' && (
                <>
                  <path
                    d="M 131 139 C 109 112, 73 108, 66 123 C 61 135, 61 159, 67 172 C 75 186, 109 180, 131 155 Z"
                    fill={`url(#${uid}-pat-${pattern === 'knitted_weave' ? 'knitted' : pattern})`}
                  />
                  <path
                    d="M 149 139 C 171 112, 207 108, 214 123 C 219 135, 219 159, 213 172 C 205 186, 171 180, 149 155 Z"
                    fill={`url(#${uid}-pat-${pattern === 'knitted_weave' ? 'knitted' : pattern})`}
                  />
                </>
              )}

              {/* Wing pleats / folds */}
              <path
                d="M 127 143 Q 104 140 84 134 M 127 151 Q 104 154 84 160"
                fill="none"
                stroke="rgba(0,0,0,0.28)"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
              <path
                d="M 153 143 Q 176 140 196 134 M 153 151 Q 176 154 196 160"
                fill="none"
                stroke="rgba(0,0,0,0.28)"
                strokeWidth="1.35"
                strokeLinecap="round"
              />

              {/* Center Knot Wrap */}
              <rect
                x="128"
                y="133"
                width="24"
                height="28"
                rx="6"
                fill={`url(#${uid}-knot)`}
                stroke={palette.outline}
                strokeWidth="1.3"
              />
              {pattern !== 'solid' && (
                <rect
                  x="128"
                  y="133"
                  width="24"
                  height="28"
                  rx="6"
                  fill={`url(#${uid}-pat-${pattern === 'knitted_weave' ? 'knitted' : pattern})`}
                />
              )}
              <rect
                x="128"
                y="133"
                width="24"
                height="28"
                rx="6"
                fill={`url(#${uid}-sheen)`}
              />
            </g>
          ) : (
            <g filter={`url(#${uid}-soft-shadow)`}>
              {/* Back Narrow Tail (subtle offset behind main blade) */}
              <path
                d={tailPath}
                fill={palette.deep}
                stroke={palette.outline}
                strokeWidth="1"
                opacity="0.92"
              />
              {pattern !== 'solid' && (
                <path
                  d={tailPath}
                  fill={`url(#${uid}-pat-${pattern === 'knitted_weave' ? 'knitted' : pattern})`}
                  opacity="0.65"
                />
              )}

              {/* Main Necktie Blade */}
              <path
                d={bladePath}
                fill={`url(#${uid}-body)`}
                stroke={palette.outline}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />

              {/* Pattern overlay on Main Blade */}
              {(pattern !== 'solid' || isKnittedMaterial) && (
                <path
                  d={bladePath}
                  fill={`url(#${uid}-pat-${
                    pattern === 'knitted_weave' || (pattern === 'solid' && isKnittedMaterial)
                      ? 'knitted'
                      : pattern
                  })`}
                />
              )}

              {/* Fine Silk Twill Micro-Weave on Main Blade */}
              {!isKnittedMaterial && (
                <path d={bladePath} fill={`url(#${uid}-twill)`} opacity="0.85" />
              )}

              {/* Satin / Material Specular Overlay */}
              <path d={bladePath} fill={`url(#${uid}-sheen)`} />

              {/* Hand-Rolled Edge Piping Catchlight + Center Fold Highlight */}
              <path
                d={`M ${cx - geometry.bladeTopW / 2 + 1.6} ${geometry.knotY1 + 4} L ${cx - geometry.bladeMaxW / 2 + 1.8} ${geometry.bladeBottomY - 2}`}
                fill="none"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="0.85"
                strokeLinecap="round"
              />
              <path
                d={`M ${cx + geometry.bladeTopW / 2 - 1.6} ${geometry.knotY1 + 4} L ${cx + geometry.bladeMaxW / 2 - 1.8} ${geometry.bladeBottomY - 2}`}
                fill="none"
                stroke="rgba(0,0,0,0.2)"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
              <path
                d={`M ${cx} ${geometry.knotY1 + 14} L ${cx} ${geometry.bladeBottomY - 8}`}
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />

              {/* Shadow directly under the knot onto the blade */}
              <path
                d={`M ${cx - geometry.knotBottomW / 2 - 1} ${geometry.knotY1}
                    L ${cx + geometry.knotBottomW / 2 + 1} ${geometry.knotY1}
                    L ${cx + geometry.knotBottomW / 2 + 3.5} ${geometry.knotY1 + 11}
                    Q ${cx} ${geometry.knotY1 + 16} ${cx - geometry.knotBottomW / 2 - 3.5} ${geometry.knotY1 + 11} Z`}
                fill="rgba(0,0,0,0.28)"
              />

              {/* Neck Strap passing under collar */}
              <path
                d={`M ${cx - 32} ${geometry.knotY0 + 1} Q ${cx} ${geometry.knotY0 - 11} ${cx + 32} ${geometry.knotY0 + 1}`}
                fill="none"
                stroke={palette.deep}
                strokeWidth="6.5"
                strokeLinecap="round"
              />

              {/* Sculpted Tie Knot */}
              <path
                d={knotPath}
                fill={`url(#${uid}-knot)`}
                stroke={palette.outline}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {(pattern !== 'solid' || isKnittedMaterial) && (
                <path
                  d={knotPath}
                  fill={`url(#${uid}-pat-${
                    pattern === 'knitted_weave' || (pattern === 'solid' && isKnittedMaterial)
                      ? 'knitted'
                      : pattern
                  })`}
                />
              )}
              {!isKnittedMaterial && (
                <path d={knotPath} fill={`url(#${uid}-twill)`} opacity="0.85" />
              )}
              <path d={knotPath} fill={`url(#${uid}-sheen)`} />
              {/* Subtle Windsor Knot Horizontal Pinch Highlight */}
              <path
                d={`M ${cx - geometry.knotTopW / 2 + 3} ${geometry.knotY0 + 4.5} Q ${cx} ${geometry.knotY0 + 1.5} ${cx + geometry.knotTopW / 2 - 3} ${geometry.knotY0 + 4.5}`}
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="0.95"
                strokeLinecap="round"
              />

              {/* Signature Sculpted 3D Dimple & Flanking Silk Ridges below Knot */}
              <path
                d={`M ${cx} ${geometry.knotY1 - 2.5} C ${cx - 0.6} ${geometry.knotY1 + 5}, ${cx} ${geometry.knotY1 + 12}, ${cx} ${geometry.knotY1 + 19}`}
                fill="none"
                stroke="rgba(0,0,0,0.48)"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d={`M ${cx - 3.2} ${geometry.knotY1 + 1.5} Q ${cx - 2.2} ${geometry.knotY1 + 9}, ${cx - 1.6} ${geometry.knotY1 + 18}`}
                fill="none"
                stroke="rgba(255,255,255,0.32)"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
              <path
                d={`M ${cx + 3.2} ${geometry.knotY1 + 1.5} Q ${cx + 2.2} ${geometry.knotY1 + 9}, ${cx + 1.6} ${geometry.knotY1 + 18}`}
                fill="none"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Ambient Studio Lighting Tint Overlay */}
          {lighting !== 'natural' && (
            <rect
              x="0"
              y="0"
              width="280"
              height="380"
              fill={palette.lightTint}
              pointerEvents="none"
            />
          )}
        </svg>
      </div>
    </div>
  );
};

export const NecktiePreviewSVG = React.memo(NecktiePreviewSVGComponent);
