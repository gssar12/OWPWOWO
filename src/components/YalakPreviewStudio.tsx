import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Layers,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Ruler,
  Shirt,
  Sun,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ThobeDesignOptions,
  ThobeLightingMode,
  YalakDesignDetails,
  YalakMeasurements,
} from '../types';
import {
  GarmentLandmarks,
  getSleeveCurveParams,
  getThobeLandmarks,
  normalizeThobeDesign,
} from '../utils/thobeGeometry';
import {
  computeFabricShadeTokens,
  computeYalakProportions,
  FabricShadeTokens,
  generateTailoredUnderThobePath,
  generateYalakPaths,
  normalizeYalakDesign,
  YalakProportions,
  YalakSvgPaths,
} from '../utils/yalakGeometry';

export type YalakLayerMode = 'over_thobe' | 'yalak_only';
export type YalakZoomLevel = 'fit' | 'collar' | 'chest' | 'hem';

const UNDER_THOBE_PRESETS = [
  { id: '#FFFFFF', label: 'ثوب أبيض' },
  { id: '#F5EFE2', label: 'ثوب سكري' },
  { id: '#D8CFC0', label: 'ثوب بيج' },
  { id: '#CBD5E1', label: 'ثوب رمادي' },
];

const LIGHTING_OPTIONS: Array<{
  id: ThobeLightingMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'natural', label: 'طبيعية', icon: Sun },
  { id: 'warm', label: 'دافئة', icon: Flame },
  { id: 'bright', label: 'ساطعة', icon: Zap },
  { id: 'dim', label: 'خافتة', icon: Moon },
];

const ZOOM_PRESET_TRANSFORMS: Record<
  YalakZoomLevel,
  { scale: number; tx: number; ty: number; label: string }
> = {
  fit: { scale: 1, tx: 0, ty: 0, label: 'كامل' },
  collar: { scale: 1.78, tx: 0, ty: 30, label: 'الفتحة' },
  chest: { scale: 1.62, tx: 0, ty: 10, label: 'الأزرار والجيوب' },
  hem: { scale: 1.72, tx: 0, ty: -14, label: 'الحافة' },
};

/* -------------------------------------------------------------------------- */
/* Memoized SVG Layer 0: Realistic Fabric Weaves, Gradients & Soft Fold Blur  */
/* -------------------------------------------------------------------------- */

interface YalakDefsProps {
  uid: string;
  yalakShade: FabricShadeTokens;
  thobeShade: FabricShadeTokens;
  oppositeFaceColor: string;
  isReversible: boolean;
  vestSilhouettePath: string;
  underThobeTorsoPath: string;
  underCollarClipPath: string;
  buttonType: string;
  buttonFill: string;
  buttonGleam: string;
  buttonRim: string;
  patternId: string;
}

const YalakDefs = React.memo<YalakDefsProps>(
  ({
    uid,
    yalakShade,
    thobeShade,
    oppositeFaceColor,
    isReversible,
    vestSilhouettePath,
    underThobeTorsoPath,
    underCollarClipPath,
    buttonType,
    buttonFill,
    buttonGleam,
    buttonRim,
    patternId,
  }) => {
    const fiberDark = yalakShade.isDark ? '#ffffff' : '#000000';
    const fiberAlt = yalakShade.isDark ? '#000000' : '#ffffff';
    const thobeFiber = thobeShade.isDark ? '#ffffff' : '#0f172a';

    const btnGradStops =
      buttonType === 'gold_metal' ? (
        <>
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="28%" stopColor="#fde047" />
          <stop offset="68%" stopColor="#ca8a04" />
          <stop offset="100%" stopColor="#713f12" />
        </>
      ) : buttonType === 'silver_metal' ? (
        <>
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="30%" stopColor="#f1f5f9" />
          <stop offset="70%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </>
      ) : buttonType === 'pearl' ? (
        <>
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="42%" stopColor="#fdf8f6" />
          <stop offset="76%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </>
      ) : buttonType === 'wood_horn' ? (
        <>
          <stop offset="0%" stopColor="#b08258" />
          <stop offset="42%" stopColor="#6f4a2d" />
          <stop offset="82%" stopColor="#432815" />
          <stop offset="100%" stopColor="#261408" />
        </>
      ) : (
        <>
          <stop offset="0%" stopColor={buttonGleam} />
          <stop offset="54%" stopColor={buttonFill} />
          <stop offset="100%" stopColor={buttonRim} />
        </>
      );

    return (
      <defs>
        {/* Yalak Cylindrical Volume Gradient */}
        <linearGradient id={`yalak-cyl-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={yalakShade.deepShadeHex} />
          <stop offset="13%" stopColor={yalakShade.midDarkHex} />
          <stop offset="44%" stopColor={yalakShade.lightHex} />
          <stop offset="53%" stopColor={yalakShade.highlightHex} />
          <stop offset="87%" stopColor={yalakShade.midDarkHex} />
          <stop offset="100%" stopColor={yalakShade.deepShadeHex} />
        </linearGradient>

        {/* Natural Studio Vertical Illumination & Lower Hem Depth */}
        <linearGradient id={`yalak-vert-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop
            offset="0%"
            stopColor={yalakShade.sheenColor}
            stopOpacity={yalakShade.sheenOpacity}
          />
          <stop offset="40%" stopColor="#ffffff" stopOpacity="0.025" />
          <stop
            offset="100%"
            stopColor="#000000"
            stopOpacity={yalakShade.isDark ? '0.32' : '0.13'}
          />
        </linearGradient>

        {/* Soft Studio Chest Softbox Radial Modeling */}
        <radialGradient id={`chest-studio-${uid}`} cx="50%" cy="27%" r="56%">
          <stop offset="0%" stopColor={yalakShade.sheenColor} stopOpacity={yalakShade.isDark ? '0.2' : '0.28'} />
          <stop offset="64%" stopColor={yalakShade.sheenColor} stopOpacity="0.045" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        {/* Soft Specular Chest & Shoulder Contours */}
        <linearGradient id={`chest-glow-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={yalakShade.sheenColor} stopOpacity="0.3" />
          <stop offset="65%" stopColor={yalakShade.sheenColor} stopOpacity="0.1" />
          <stop offset="100%" stopColor={yalakShade.sheenColor} stopOpacity="0" />
        </linearGradient>

        {/* Metallic Heritage Gold Braid Gradient & Twisted Cord Pattern */}
        <linearGradient id={`gold-braid-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="32%" stopColor="#d4af37" />
          <stop offset="65%" stopColor="#fae7a5" />
          <stop offset="100%" stopColor="#946e18" />
        </linearGradient>
        <pattern
          id={`pat-gold-braid-${uid}`}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect width="4" height="4" fill="#c79b2e" />
          <line x1="0" y1="0" x2="0" y2="4" stroke="#fef9c3" strokeOpacity="0.72" strokeWidth="1.2" />
          <line x1="2" y1="0" x2="2" y2="4" stroke="#78530d" strokeOpacity="0.65" strokeWidth="1" />
        </pattern>

        {/* Bespoke Atelier Walnut & Brass Finial Gradients */}
        <linearGradient id={`walnut-neck-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#2e1d11" />
          <stop offset="32%" stopColor="#5c3d28" />
          <stop offset="56%" stopColor="#754f34" />
          <stop offset="100%" stopColor="#2c1b10" />
        </linearGradient>
        <linearGradient id={`brass-finial-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7a5e30" />
          <stop offset="38%" stopColor="#f0d48a" />
          <stop offset="72%" stopColor="#c29a4f" />
          <stop offset="100%" stopColor="#664b21" />
        </linearGradient>

        {/* Thobe Underlying Torso Cylindrical + Vertical Depth Gradients */}
        <linearGradient id={`thobe-cyl-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={thobeShade.deepShadeHex} />
          <stop offset="10%" stopColor={thobeShade.midDarkHex} />
          <stop offset="32%" stopColor={thobeShade.baseHex} />
          <stop offset="50%" stopColor={thobeShade.lightHex} />
          <stop offset="68%" stopColor={thobeShade.baseHex} />
          <stop offset="90%" stopColor={thobeShade.midDarkHex} />
          <stop offset="100%" stopColor={thobeShade.deepShadeHex} />
        </linearGradient>
        <linearGradient id={`thobe-vert-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={thobeShade.isDark ? '0.08' : '0.18'} />
          <stop offset="48%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.28' : '0.1'} />
        </linearGradient>
        <radialGradient id={`thobe-studio-key-${uid}`} cx="50%" cy="22%" r="55%">
          <stop offset="0%" stopColor={thobeShade.sheenColor} stopOpacity={thobeShade.isDark ? '0.16' : '0.32'} />
          <stop offset="55%" stopColor={thobeShade.sheenColor} stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`thobe-flute-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.28' : '0.09'} />
          <stop offset="48%" stopColor={thobeShade.sheenColor} stopOpacity={thobeShade.isDark ? '0.1' : '0.22'} />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.22' : '0.07'} />
        </linearGradient>
        <linearGradient id={`thobe-flute-r-${uid}`} x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.28' : '0.09'} />
          <stop offset="48%" stopColor={thobeShade.sheenColor} stopOpacity={thobeShade.isDark ? '0.1' : '0.22'} />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.22' : '0.07'} />
        </linearGradient>
        <linearGradient id={`thobe-center-fold-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0f172a" stopOpacity="0" />
          <stop offset="32%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.16' : '0.05'} />
          <stop offset="50%" stopColor={thobeShade.sheenColor} stopOpacity={thobeShade.isDark ? '0.08' : '0.2'} />
          <stop offset="68%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.16' : '0.05'} />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`thobe-hem-shade-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0f172a" stopOpacity="0" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.32' : '0.11'} />
        </linearGradient>
        <linearGradient id={`thobe-sleeve-vol-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={thobeShade.sheenColor} stopOpacity={thobeShade.isDark ? '0.16' : '0.38'} />
          <stop offset="52%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.26' : '0.1'} />
        </linearGradient>
        <linearGradient id={`thobe-sleeve-vol-r-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={thobeShade.sheenColor} stopOpacity={thobeShade.isDark ? '0.16' : '0.38'} />
          <stop offset="52%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={thobeShade.isDark ? '0.26' : '0.1'} />
        </linearGradient>
        <linearGradient id={`thobe-collar-stand-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={thobeShade.deepShadeHex} />
          <stop offset="100%" stopColor={thobeShade.midDarkHex} />
        </linearGradient>
        <linearGradient id={`thobe-collar-vol-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={thobeShade.midDarkHex} />
          <stop offset="35%" stopColor={thobeShade.lightHex} />
          <stop offset="50%" stopColor={thobeShade.highlightHex} />
          <stop offset="65%" stopColor={thobeShade.lightHex} />
          <stop offset="100%" stopColor={thobeShade.midDarkHex} />
        </linearGradient>
        <linearGradient id={`thobe-cuff-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={thobeShade.midDarkHex} />
          <stop offset="45%" stopColor={thobeShade.lightHex} />
          <stop offset="100%" stopColor={thobeShade.deepShadeHex} />
        </linearGradient>
        <linearGradient id={`thobe-cuff-r-${uid}`} x1="100%" y1="0%" x2="0%" y2="0%">
          <stop offset="0%" stopColor={thobeShade.midDarkHex} />
          <stop offset="45%" stopColor={thobeShade.lightHex} />
          <stop offset="100%" stopColor={thobeShade.deepShadeHex} />
        </linearGradient>
        <radialGradient id={`thobe-cuff-gem-${uid}`} cx="34%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#64748b" />
        </radialGradient>
        <pattern id={`thobe-micro-weave-${uid}`} width="3.6" height="3.6" patternUnits="userSpaceOnUse">
          <path
            d="M0 1.2H3.6 M1.2 0V3.6"
            stroke={thobeFiber}
            strokeOpacity={thobeShade.isDark ? '0.022' : '0.016'}
            strokeWidth="0.38"
          />
        </pattern>

        {/* Inner Neck / Reversible Silk Lining Gradient */}
        <linearGradient id={`yalak-lining-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop
            offset="0%"
            stopColor={isReversible ? oppositeFaceColor : yalakShade.deepShadeHex}
          />
          <stop
            offset="100%"
            stopColor={isReversible ? oppositeFaceColor : '#090e1a'}
            stopOpacity="0.96"
          />
        </linearGradient>

        {/* Deeper Interior Cavity Gradient for Armhole Inner View */}
        <linearGradient id={`yalak-cavity-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop
            offset="0%"
            stopColor={isReversible ? oppositeFaceColor : yalakShade.deepShadeHex}
            stopOpacity="0.92"
          />
          <stop offset="100%" stopColor="#050811" stopOpacity="0.95" />
        </linearGradient>

        {/* Subtle Satin Diamond Lining Micro-Pattern */}
        <pattern id={`pat-lining-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <path
            d="M 5 0 L 10 5 L 5 10 L 0 5 Z"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.075"
            strokeWidth="0.6"
          />
          <circle cx="5" cy="5" r="0.45" fill="#ffffff" fillOpacity="0.08" />
        </pattern>

        {/* 3D Material-Specific Radial Button Shader */}
        <radialGradient id={`btn-3d-${uid}`} cx="33%" cy="27%" r="74%">
          {btnGradStops}
        </radialGradient>

        {/* Fabric-covered button weave pattern */}
        <pattern id={`btn-cover-${uid}`} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill={`url(#btn-3d-${uid})`} />
          <rect width="4" height="4" fill={`url(#${patternId})`} opacity="0.85" />
        </pattern>

        {/* Realistic Multi-Layer Fabric Micro-Weaves (refined, non-noisy atelier finish) */}
        {/* 1. Joookh (Dense Brushed Melton Wool) */}
        <pattern id={`pat-joookh-${uid}`} width="5" height="5" patternUnits="userSpaceOnUse">
          <path
            d="M0 1.5H5 M0 4H5 M1.5 0V5 M4 0V5"
            stroke={fiberDark}
            strokeOpacity={yalakShade.isDark ? '0.022' : '0.028'}
            strokeWidth="0.4"
          />
          <line
            x1="0"
            y1="5"
            x2="5"
            y2="0"
            stroke={fiberAlt}
            strokeOpacity={yalakShade.isDark ? '0.026' : '0.02'}
            strokeWidth="0.35"
          />
        </pattern>

        {/* 2. Cashmere (Fine 2/2 Diagonal Herringbone Twill) */}
        <pattern
          id={`pat-cashmere-${uid}`}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 0 3.5 L 3.5 0 L 7 3.5 M 0 7 L 3.5 3.5 L 7 7"
            fill="none"
            stroke={fiberDark}
            strokeOpacity={yalakShade.isDark ? '0.03' : '0.038'}
            strokeWidth="0.5"
          />
          <path
            d="M 0 5.25 L 3.5 1.75 L 7 5.25"
            fill="none"
            stroke={fiberAlt}
            strokeOpacity="0.025"
            strokeWidth="0.4"
          />
        </pattern>

        {/* 3. Suede / Velvet (Matte Plush Nap) */}
        <pattern id={`pat-suede-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="1.8" cy="1.8" r="0.7" fill={fiberDark} fillOpacity="0.028" />
          <circle cx="5.6" cy="4.4" r="0.75" fill={fiberAlt} fillOpacity="0.032" />
          <circle cx="3.2" cy="6.8" r="0.55" fill={fiberDark} fillOpacity="0.024" />
        </pattern>

        {/* 4. Linen Summer (Natural Slub Basket Crossweave) */}
        <pattern id={`pat-linen-${uid}`} width="5" height="5" patternUnits="userSpaceOnUse">
          <path
            d="M0 1.3H5 M1.3 0V5"
            stroke={fiberDark}
            strokeOpacity={yalakShade.isDark ? '0.048' : '0.06'}
            strokeWidth="0.48"
          />
          <path
            d="M0 3.8H5 M3.8 0V5"
            stroke={fiberAlt}
            strokeOpacity="0.036"
            strokeWidth="0.38"
          />
        </pattern>

        {/* 5. Jacquard Twill (Crisp Woven Heritage Rib) */}
        <pattern
          id={`pat-twill-${uid}`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke={fiberDark} strokeOpacity={yalakShade.isDark ? '0.05' : '0.065'} strokeWidth="0.9" />
          <line x1="3" y1="0" x2="3" y2="6" stroke={fiberAlt} strokeOpacity="0.035" strokeWidth="0.65" />
        </pattern>

        {/* Soft Floor Radial Shadow (zero SVG filter rasterization overhead) */}
        <radialGradient id={`floor-shadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#000000" stopOpacity="1" />
          <stop offset="55%" stopColor="#000000" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        {/* Clip to Vest, Under-Thobe & Under-Collar Silhouettes */}
        <clipPath id={`clip-vest-${uid}`}>
          <path d={vestSilhouettePath} />
        </clipPath>
        <clipPath id={`clip-under-thobe-${uid}`}>
          <path d={underThobeTorsoPath} />
        </clipPath>
        <clipPath id={`clip-under-collar-${uid}`}>
          <path d={underCollarClipPath} />
        </clipPath>
      </defs>
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Memoized SVG Layer 1: Mannequin Stand OR Tailored Under-Thobe              */
/* -------------------------------------------------------------------------- */

interface YalakUnderLayerProps {
  uid: string;
  layerMode: YalakLayerMode;
  yalakCollarStyle: string;
  localLighting: ThobeLightingMode;
  proportions: YalakProportions;
  paths: YalakSvgPaths;
  isReversible: boolean;
  oppositeFaceColor: string;
  yalakDeepShadeHex: string;
  yalakStitchStroke: string;
  thobeShade: FabricShadeTokens;
  thobeLandmarks: GarmentLandmarks;
  underThobeTorsoPath: string;
  effectiveThobe: ThobeDesignOptions;
}

const YalakUnderLayer = React.memo<YalakUnderLayerProps>(
  ({
    uid,
    layerMode,
    yalakCollarStyle,
    localLighting,
    proportions,
    paths,
    isReversible,
    oppositeFaceColor,
    yalakDeepShadeHex,
    yalakStitchStroke,
    thobeShade,
    thobeLandmarks,
    underThobeTorsoPath,
    effectiveThobe,
  }) => {
    return (
      <>
        {/* Studio Floor Shadow */}
        <ellipse
          cx="200"
          cy={layerMode === 'yalak_only' ? proportions.hemPeakY + 20 : 546}
          rx={layerMode === 'yalak_only' ? 78 : 118}
          ry={layerMode === 'yalak_only' ? 9 : 10}
          fill={`url(#floor-shadow-${uid})`}
          fillOpacity={localLighting === 'bright' ? '0.16' : '0.28'}
        />

        {layerMode === 'yalak_only' ? (
          <g aria-label="عرض السديري">
            {/* Refined Brass & Walnut Atelier Collar Finial */}
            <rect x="197.5" y="13" width="5" height="9" rx="1.5" fill={`url(#brass-finial-${uid})`} />
            <circle cx="200" cy="12" r="3.4" fill={`url(#brass-finial-${uid})`} stroke="#5c4627" strokeWidth="0.6" />
            <path
              d="M 185.5 22 Q 200 18.2, 214.5 22 L 218.5 44 Q 200 48, 181.5 44 Z"
              fill={`url(#walnut-neck-${uid})`}
              stroke="#2c1d13"
              strokeWidth="0.85"
            />
            <ellipse cx="200" cy="22" rx="14.5" ry="3.3" fill="#8b6242" stroke="#3d2718" strokeWidth="0.7" />
            <ellipse cx="200" cy="22" rx="10" ry="1.8" fill="#a87c56" fillOpacity="0.45" />

            {/* Inner Back Panel & Quilted Satin Lining */}
            <path
              d={paths.backNeckLiningPath}
              fill={`url(#yalak-lining-${uid})`}
              stroke={yalakStitchStroke}
              strokeWidth="0.7"
            />
            <path d={paths.backNeckLiningPath} fill={`url(#pat-lining-${uid})`} />
            <path
              d={paths.backYokeLiningPath}
              fill={isReversible ? oppositeFaceColor : yalakDeepShadeHex}
              fillOpacity="0.72"
            />

            {/* Full Inner Back Panel revealed inside open_drape front gap */}
            {paths.openDrapeBackPanelPath && (
              <g>
                <path
                  d={paths.openDrapeBackPanelPath}
                  fill={`url(#yalak-lining-${uid})`}
                />
                <path d={paths.openDrapeBackPanelPath} fill={`url(#pat-lining-${uid})`} />
                <line
                  x1="200"
                  y1={proportions.closureStartY + 12}
                  x2="200"
                  y2={proportions.hemSideY + 5}
                  stroke="#ffffff"
                  strokeOpacity="0.1"
                  strokeWidth="0.75"
                  strokeDasharray="2 2"
                />
              </g>
            )}

            {/* Inner Back-Body Depth Crescents Inside Sleeveless Armholes */}
            <path
              d={paths.leftArmholeBackCavityPath}
              fill={`url(#yalak-cavity-${uid})`}
              stroke={yalakStitchStroke}
              strokeOpacity="0.32"
              strokeWidth="0.6"
            />
            <path
              d={paths.rightArmholeBackCavityPath}
              fill={`url(#yalak-cavity-${uid})`}
              stroke={yalakStitchStroke}
              strokeOpacity="0.32"
              strokeWidth="0.6"
            />

            {/* Woven Bespoke Atelier Label inside Neck Yoke */}
            <g transform="translate(184, 51)">
              <rect
                x="0.4"
                y="0.8"
                width="31.2"
                height="12"
                rx="1.8"
                fill="#000000"
                fillOpacity="0.22"
              />
              <rect
                x="0"
                y="0"
                width="32"
                height="12"
                rx="1.8"
                fill="#11161d"
                fillOpacity="0.88"
                stroke="#c8a96e"
                strokeOpacity="0.5"
                strokeWidth="0.55"
              />
              <line x1="2.4" y1="2.1" x2="4.2" y2="2.1" stroke="#c8a96e" strokeOpacity="0.6" strokeWidth="0.55" />
              <line x1="27.8" y1="2.1" x2="29.6" y2="2.1" stroke="#c8a96e" strokeOpacity="0.6" strokeWidth="0.55" />
              <line x1="2.4" y1="9.9" x2="4.2" y2="9.9" stroke="#c8a96e" strokeOpacity="0.6" strokeWidth="0.55" />
              <line x1="27.8" y1="9.9" x2="29.6" y2="9.9" stroke="#c8a96e" strokeOpacity="0.6" strokeWidth="0.55" />
              <text
                x="16"
                y="8.1"
                textAnchor="middle"
                fontSize="5.1"
                fontWeight="700"
                fill="#ecd59a"
                fillOpacity="0.9"
              >
                خياطة فاخرة
              </text>
            </g>
          </g>
        ) : (
          <g aria-label="طبقة الثوب أسفل اليلق">
            {/* Refined Brass & Walnut Atelier Collar Finial (sits cleanly behind collar stand) */}
            <rect x="197.5" y="13" width="5" height="9" rx="1.5" fill={`url(#brass-finial-${uid})`} />
            <circle cx="200" cy="12" r="3.4" fill={`url(#brass-finial-${uid})`} stroke="#5c4627" strokeWidth="0.6" />
            <path
              d="M 185.5 22 Q 200 18.2, 214.5 22 L 217.5 41 Q 200 44, 182.5 41 Z"
              fill={`url(#walnut-neck-${uid})`}
              stroke="#2c1d13"
              strokeWidth="0.85"
            />
            <ellipse cx="200" cy="22" rx="14.5" ry="3.3" fill="#8b6242" stroke="#3d2718" strokeWidth="0.7" />
            <ellipse cx="200" cy="22" rx="10" ry="1.8" fill="#a87c56" fillOpacity="0.45" />

            {/* Under-Thobe Base Torso + Sleeves */}
            <path
              d={underThobeTorsoPath}
              fill={`url(#thobe-cyl-${uid})`}
              stroke={thobeShade.mainStroke}
              strokeWidth="0.92"
              strokeOpacity="0.88"
              strokeLinejoin="round"
            />

            {/* Clipped Realistic Thobe Lighting, Skirt Flutes, Gather Creases & Clipped Yalak Cast Shadow */}
            <g clipPath={`url(#clip-under-thobe-${uid})`} pointerEvents="none">
              <rect x="0" y="0" width="400" height="560" fill={`url(#thobe-vert-${uid})`} />
              <ellipse cx="200" cy="115" rx="148" ry="130" fill={`url(#thobe-studio-key-${uid})`} />

              {/* Vertical Silky Skirt Flutes & Hem Release Folds */}
              <g fill="none" strokeLinecap="round" opacity="0.9">
                <path
                  d={`M ${proportions.hemLeftX + 18} ${proportions.hemSideY - 6} C ${proportions.hemLeftX + 10} 372, ${thobeLandmarks.hemBottom.leftX + 36} 455, ${thobeLandmarks.hemBottom.leftX + 20} 536`}
                  stroke={`url(#thobe-flute-l-${uid})`}
                  strokeWidth="26"
                />
                <path
                  d={`M ${proportions.hemRightX - 18} ${proportions.hemSideY - 6} C ${proportions.hemRightX - 10} 372, ${thobeLandmarks.hemBottom.rightX - 36} 455, ${thobeLandmarks.hemBottom.rightX - 20} 536`}
                  stroke={`url(#thobe-flute-r-${uid})`}
                  strokeWidth="26"
                />
                <path
                  d={`M 176 ${proportions.hemSideY - 4} Q 174 420, 166 538`}
                  stroke={`url(#thobe-flute-l-${uid})`}
                  strokeWidth="15"
                />
                <path
                  d={`M 224 ${proportions.hemSideY - 4} Q 226 420, 234 538`}
                  stroke={`url(#thobe-flute-r-${uid})`}
                  strokeWidth="15"
                />
                <path
                  d={`M 200 ${proportions.hemSideY - 10} L 200 538`}
                  stroke={`url(#thobe-center-fold-${uid})`}
                  strokeWidth="26"
                />
                {/* Soft Skirt Gather Creases directly under Yalak Hem */}
                <path
                  d={`M 175 ${proportions.hemSideY + 12} Q 168 455, 160 536`}
                  stroke={thobeShade.foldShadow}
                  strokeWidth="7.5"
                />
                <path
                  d={`M 225 ${proportions.hemSideY + 12} Q 232 455, 240 536`}
                  stroke={thobeShade.foldShadow}
                  strokeWidth="7.5"
                />
              </g>

              {/* Lower Hem Weight Shading */}
              <rect
                x="70"
                y={thobeLandmarks.hemBottom.leftY - 58}
                width="260"
                height="72"
                fill={`url(#thobe-hem-shade-${uid})`}
              />

              {/* Cylindrical Sleeve Volume & Soft Deltoid Drape (aligned to canonical sleeve Beziers) */}
              {(() => {
                const sp = getSleeveCurveParams(false, effectiveThobe.sleeveStyle || 'classic_straight');
                return (
                  <>
                    <path
                      d={`M ${thobeLandmarks.shoulderLeft.x} ${thobeLandmarks.shoulderLeft.y} C ${sp.capCp1X} ${sp.capCp1Y}, ${sp.capCp2X} ${sp.capCp2Y}, ${sp.capEndX} ${sp.capEndY} C ${sp.sleeveCp1X} ${sp.sleeveCp1Y}, ${sp.sleeveCp2X} ${sp.sleeveCp2Y}, ${thobeLandmarks.wristLeft.x1} ${thobeLandmarks.wristLeft.y1} L ${thobeLandmarks.wristLeft.centerX} ${thobeLandmarks.wristLeft.centerY} C ${thobeLandmarks.elbowLeft.centerX} ${thobeLandmarks.elbowLeft.centerY}, ${sp.capEndX + 18} ${sp.capEndY + 12}, ${thobeLandmarks.shoulderLeft.x} ${thobeLandmarks.shoulderLeft.y} Z`}
                      fill={`url(#thobe-sleeve-vol-l-${uid})`}
                      opacity="0.58"
                    />
                    <path
                      d={`M ${thobeLandmarks.shoulderRight.x} ${thobeLandmarks.shoulderRight.y} C ${400 - sp.capCp1X} ${sp.capCp1Y}, ${400 - sp.capCp2X} ${sp.capCp2Y}, ${400 - sp.capEndX} ${sp.capEndY} C ${400 - sp.sleeveCp1X} ${sp.sleeveCp1Y}, ${400 - sp.sleeveCp2X} ${sp.sleeveCp2Y}, ${thobeLandmarks.wristRight.x2} ${thobeLandmarks.wristRight.y2} L ${thobeLandmarks.wristRight.centerX} ${thobeLandmarks.wristRight.centerY} C ${thobeLandmarks.elbowRight.centerX} ${thobeLandmarks.elbowRight.centerY}, ${400 - (sp.capEndX + 18)} ${sp.capEndY + 12}, ${thobeLandmarks.shoulderRight.x} ${thobeLandmarks.shoulderRight.y} Z`}
                      fill={`url(#thobe-sleeve-vol-r-${uid})`}
                      opacity="0.58"
                    />
                  </>
                );
              })()}

              {/* Crisp Thobe Cotton Micro-Weave */}
              <rect x="0" y="0" width="400" height="560" fill={`url(#thobe-micro-weave-${uid})`} />

              {/* Soft Skirt Highlight Crests (no harsh rim highlight on shoulder cap) */}
              <path
                d={`M ${proportions.hemLeftX + 19} ${proportions.hemSideY} C 164 385, 152 455, 129 522 M ${proportions.hemRightX - 19} ${proportions.hemSideY} C 236 385, 248 455, 271 522`}
                fill="none"
                stroke={thobeShade.sheenColor}
                strokeWidth="0.85"
                strokeLinecap="round"
                opacity={thobeShade.isDark ? '0.14' : '0.4'}
              />

              {/* Bottom Hem Double Tailoring Stitch + Side Hem Vents */}
              <path
                d={`M ${thobeLandmarks.hemBottom.leftX + 1} ${thobeLandmarks.hemBottom.leftY - 7} Q ${thobeLandmarks.hemBottom.centerX} ${thobeLandmarks.hemBottom.centerY - 7}, ${thobeLandmarks.hemBottom.rightX - 1} ${thobeLandmarks.hemBottom.rightY - 7}`}
                fill="none"
                stroke={thobeShade.stitchStroke}
                strokeWidth="0.72"
                strokeDasharray="2.5 2"
                opacity="0.7"
              />
              <path
                d={`M ${thobeLandmarks.hemBottom.leftX + 1} ${thobeLandmarks.hemBottom.leftY - 12} L ${thobeLandmarks.hemBottom.leftX + 5} ${thobeLandmarks.hemBottom.leftY} M ${thobeLandmarks.hemBottom.rightX - 1} ${thobeLandmarks.hemBottom.rightY - 12} L ${thobeLandmarks.hemBottom.rightX - 5} ${thobeLandmarks.hemBottom.rightY}`}
                fill="none"
                stroke={thobeShade.stitchStroke}
                strokeWidth="0.72"
                opacity="0.65"
              />

              {/* Clipped Soft Yalak Drop Shadow + Contact Ambient Occlusion Directly onto Thobe */}
              <path
                d={paths.vestSilhouettePath}
                transform="translate(0, 3.6)"
                fill="#000000"
                fillOpacity={thobeShade.isDark ? '0.32' : '0.12'}
              />
              <g fill="none" strokeLinecap="round">
                <path
                  d={paths.leftArmholeSleeveShadow}
                  stroke="#000000"
                  strokeOpacity={thobeShade.isDark ? '0.28' : '0.12'}
                  strokeWidth="4.8"
                />
                <path
                  d={paths.rightArmholeSleeveShadow}
                  stroke="#000000"
                  strokeOpacity={thobeShade.isDark ? '0.28' : '0.12'}
                  strokeWidth="4.8"
                />
                <path
                  d={paths.hemUnderShadowPath}
                  stroke="#000000"
                  strokeOpacity={thobeShade.isDark ? '0.18' : '0.075'}
                  strokeWidth="8.5"
                />
                <path
                  d={paths.hemUnderShadowPath}
                  stroke="#000000"
                  strokeOpacity={thobeShade.isDark ? '0.28' : '0.125'}
                  strokeWidth="3.2"
                />
              </g>
            </g>

            {/* Thobe Inner Sleeve Seam & Soft Natural Sleeve Fold (aligned to canonical Beziers) */}
            {(() => {
              const sp = getSleeveCurveParams(false, effectiveThobe.sleeveStyle || 'classic_straight');
              return (
                <g fill="none" pointerEvents="none">
                  <path
                    d={`M ${thobeLandmarks.wristLeft.x2} ${thobeLandmarks.wristLeft.y2} C ${sp.innerCp1X} ${sp.innerCp1Y}, ${sp.innerCp2X} ${sp.innerCp2Y}, ${thobeLandmarks.armpitLeft.x} ${thobeLandmarks.armpitLeft.y}`}
                    stroke={thobeShade.stitchStroke}
                    strokeWidth="0.6"
                    strokeDasharray="2.5 2.5"
                    opacity="0.26"
                  />
                  <path
                    d={`M ${thobeLandmarks.armpitRight.x} ${thobeLandmarks.armpitRight.y} C ${400 - sp.innerCp2X} ${sp.innerCp2Y}, ${400 - sp.innerCp1X} ${sp.innerCp1Y}, ${thobeLandmarks.wristRight.x1} ${thobeLandmarks.wristRight.y1}`}
                    stroke={thobeShade.stitchStroke}
                    strokeWidth="0.6"
                    strokeDasharray="2.5 2.5"
                    opacity="0.26"
                  />
                  <path
                    d={`M ${sp.capEndX + 13} ${sp.capEndY + 14} C ${thobeLandmarks.elbowLeft.centerX - 3} ${thobeLandmarks.elbowLeft.centerY}, ${thobeLandmarks.wristLeft.centerX - 3} ${thobeLandmarks.wristLeft.centerY - 30}, ${thobeLandmarks.wristLeft.centerX - 1} ${thobeLandmarks.wristLeft.centerY - 6}`}
                    stroke={thobeShade.foldShadow}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    opacity="0.48"
                  />
                  <path
                    d={`M ${400 - (sp.capEndX + 13)} ${sp.capEndY + 14} C ${thobeLandmarks.elbowRight.centerX + 3} ${thobeLandmarks.elbowRight.centerY}, ${thobeLandmarks.wristRight.centerX + 3} ${thobeLandmarks.wristRight.centerY - 30}, ${thobeLandmarks.wristRight.centerX + 1} ${thobeLandmarks.wristRight.centerY - 6}`}
                    stroke={thobeShade.foldShadow}
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    opacity="0.48"
                  />
                </g>
              );
            })()}

            {/* Full Thobe Sleeve Cuffs, Gathering Pleats, Gauntlets & Cufflinks */}
            {(() => {
              const cuffStyle = effectiveThobe.cuffStyle || 'plain';
              const isStructuredCuff =
                cuffStyle === 'french_square' ||
                cuffStyle === 'french_round' ||
                cuffStyle === 'pointed_cut';
              const cuffH = isStructuredCuff ? 16 : 12.5;
              const dxOut = 3.4;
              const dxIn = 5.0;

              const lx1 = thobeLandmarks.wristLeft.x1;
              const ly1 = thobeLandmarks.wristLeft.y1;
              const lx2 = thobeLandmarks.wristLeft.x2;
              const ly2 = thobeLandmarks.wristLeft.y2;
              const ltx1 = lx1 + dxOut;
              const lty1 = ly1 - cuffH;
              const ltx2 = lx2 + dxIn;
              const lty2 = ly2 - cuffH;
              const ltcx = (ltx1 + ltx2) / 2;
              const ltcy = (lty1 + lty2) / 2;
              const lbcx = thobeLandmarks.wristLeft.centerX;
              const lbcy = thobeLandmarks.wristLeft.centerY;
              const lMidX = (ltcx + lbcx) / 2;
              const lMidY = (ltcy + lbcy) / 2 + 1;

              const rx1 = thobeLandmarks.wristRight.x1;
              const ry1 = thobeLandmarks.wristRight.y1;
              const rx2 = thobeLandmarks.wristRight.x2;
              const ry2 = thobeLandmarks.wristRight.y2;
              const rtx1 = rx1 - dxIn;
              const rty1 = ry1 - cuffH;
              const rtx2 = rx2 - dxOut;
              const rty2 = ry2 - cuffH;
              const rtcx = (rtx1 + rtx2) / 2;
              const rtcy = (rty1 + rty2) / 2;
              const rbcx = thobeLandmarks.wristRight.centerX;
              const rbcy = thobeLandmarks.wristRight.centerY;
              const rMidX = (rtcx + rbcx) / 2;
              const rMidY = (rtcy + rbcy) / 2 + 1;

              const btnBorder = thobeShade.isDark ? '#64748b' : '#94a3b8';

              const renderCufflink = (cx: number, cy: number, rBase: number) => (
                <g>
                  <ellipse cx={cx} cy={cy + 0.8} rx={rBase + 0.25} ry={rBase} fill="rgba(15,23,42,0.22)" />
                  <circle cx={cx} cy={cy} r={rBase} fill={btnBorder} />
                  <circle cx={cx} cy={cy} r={rBase * 0.78} fill={`url(#thobe-cuff-gem-${uid})`} stroke={btnBorder} strokeWidth="0.5" />
                  <circle cx={cx - rBase * 0.25} cy={cy - rBase * 0.25} r="0.8" fill="#FFFFFF" opacity="0.9" />
                </g>
              );

              return (
                <g pointerEvents="none">
                  {/* Sleeve Wrist Gathering Pleats */}
                  <g fill="none" stroke={thobeShade.foldShadow} strokeLinecap="round">
                    <path d={`M ${ltcx - 2} ${ltcy + 1.2} Q ${ltcx + 1} ${ltcy - 9}, ${ltcx + 3.5} ${ltcy - 18}`} strokeWidth="1.35" />
                    <path d={`M ${ltcx + 5.5} ${ltcy + 1.7} Q ${ltcx + 8} ${ltcy - 7}, ${ltcx + 10} ${ltcy - 14}`} strokeWidth="1.15" />
                    <path d={`M ${rtcx + 2} ${rtcy + 1.2} Q ${rtcx - 1} ${rtcy - 9}, ${rtcx - 3.5} ${rtcy - 18}`} strokeWidth="1.35" />
                    <path d={`M ${rtcx - 5.5} ${rtcy + 1.7} Q ${rtcx - 8} ${rtcy - 7}, ${rtcx - 10} ${rtcy - 14}`} strokeWidth="1.15" />
                  </g>

                  {isStructuredCuff && (
                    <g>
                      {(() => {
                        const gxBaseL = ltx1 + 5.5;
                        const gyBaseL = lty1 + 0.8;
                        const gxTopL = gxBaseL + 5.4;
                        const gyTopL = gyBaseL - 25;
                        const w = 5.2;
                        const leftGauntletPath = `M ${gxBaseL} ${gyBaseL} L ${gxTopL} ${gyTopL + 4} L ${gxTopL + w * 0.65} ${gyTopL} L ${gxTopL + w} ${gyTopL + 4.5} L ${gxBaseL + w} ${gyBaseL + 0.5} Z`;

                        const gxBaseR = rtx2 - 5.5;
                        const gyBaseR = rty2 + 0.8;
                        const gxTopR = gxBaseR - 5.4;
                        const gyTopR = gyBaseR - 25;
                        const rightGauntletPath = `M ${gxBaseR} ${gyBaseR} L ${gxTopR} ${gyTopR + 4} L ${gxTopR - w * 0.65} ${gyTopR} L ${gxTopR - w} ${gyTopR + 4.5} L ${gxBaseR - w} ${gyBaseR + 0.5} Z`;
                        return (
                          <>
                            <path d={leftGauntletPath} fill={`url(#thobe-cuff-l-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" strokeLinejoin="round" />
                            <circle cx={(gxBaseL + gxTopL) / 2 + w * 0.52} cy={(gyBaseL + gyTopL) / 2 + 2.5} r="1.5" fill="#f8fafc" stroke={btnBorder} strokeWidth="0.5" />
                            <path d={rightGauntletPath} fill={`url(#thobe-cuff-r-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" strokeLinejoin="round" />
                            <circle cx={(gxBaseR + gxTopR) / 2 - w * 0.52} cy={(gyBaseR + gyTopR) / 2 + 2.5} r="1.5" fill="#f8fafc" stroke={btnBorder} strokeWidth="0.5" />
                          </>
                        );
                      })()}
                    </g>
                  )}

                  {cuffStyle === 'elastic' ? (
                    (() => {
                      const cinch = 1.4;
                      const leftElasticPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.2}, ${ltx2} ${lty2} L ${lx2 - cinch} ${ly2 + 0.5} Q ${lbcx} ${lbcy + 3.2}, ${lx1 + cinch} ${ly1 + 0.5} Z`;
                      const rightElasticPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.2}, ${rtx2} ${rty2} L ${rx2 - cinch} ${ry2 + 0.5} Q ${rbcx} ${rbcy + 3.2}, ${rx1 + cinch} ${ry1 + 0.5} Z`;
                      return (
                        <>
                          <path d={`M ${lx1 + cinch} ${ly1 + 0.5} Q ${lbcx} ${lbcy + 3.2}, ${lx2 - cinch} ${ly2 + 0.5} Q ${lbcx} ${lbcy + 5.8}, ${lx1 + cinch} ${ly1 + 0.5} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.9" />
                          <path d={leftElasticPath} fill={`url(#thobe-cuff-l-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.1" strokeLinejoin="round" />
                          <path d={`M ${rx1 + cinch} ${ry1 + 0.5} Q ${rbcx} ${rbcy + 3.2}, ${rx2 - cinch} ${ry2 + 0.5} Q ${rbcx} ${rbcy + 5.8}, ${rx1 + cinch} ${ry1 + 0.5} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.9" />
                          <path d={rightElasticPath} fill={`url(#thobe-cuff-r-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.1" strokeLinejoin="round" />
                        </>
                      );
                    })()
                  ) : cuffStyle === 'french_square' ? (
                    (() => {
                      const leftSquarePath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.4}, ${ltx2} ${lty2} L ${lx2 - 0.6} ${ly2 + 2} Q ${lbcx} ${lbcy + 5.2}, ${lx1 - 0.6} ${ly1 + 2} Z`;
                      const rightSquarePath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.4}, ${rtx2} ${rty2} L ${rx2 + 0.6} ${ry2 + 2} Q ${rbcx} ${rbcy + 5.2}, ${rx1 + 0.6} ${ry1 + 2} Z`;
                      return (
                        <>
                          <path d={`M ${lx1 - 0.6} ${ly1 + 2} Q ${lbcx} ${lbcy + 5.2}, ${lx2 - 0.6} ${ly2 + 2} Q ${lbcx} ${lbcy + 8.5}, ${lx1 - 0.6} ${ly1 + 2} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" />
                          <path d={leftSquarePath} fill={`url(#thobe-cuff-l-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                          <line x1={lMidX - 5} y1={lMidY - 0.5} x2={lMidX + 5} y2={lMidY + 0.7} stroke={thobeShade.stitchStroke} strokeWidth="1.1" strokeLinecap="round" />
                          {renderCufflink(lMidX, lMidY, 3.8)}
                          <path d={`M ${rx1 + 0.6} ${ry1 + 2} Q ${rbcx} ${rbcy + 5.2}, ${rx2 + 0.6} ${ry2 + 2} Q ${rbcx} ${rbcy + 8.5}, ${rx1 + 0.6} ${ry1 + 2} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" />
                          <path d={rightSquarePath} fill={`url(#thobe-cuff-r-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                          <line x1={rMidX - 5} y1={rMidY + 0.7} x2={rMidX + 5} y2={rMidY - 0.5} stroke={thobeShade.stitchStroke} strokeWidth="1.1" strokeLinecap="round" />
                          {renderCufflink(rMidX, rMidY, 3.8)}
                        </>
                      );
                    })()
                  ) : cuffStyle === 'french_round' ? (
                    (() => {
                      const leftRoundPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.4}, ${ltx2} ${lty2} L ${lx2} ${ly2 - 3.5} Q ${lx2 - 1} ${ly2 + 3.5}, ${lx2 - 7} ${ly2 + 3.8} Q ${lbcx} ${lbcy + 5.2}, ${lx1 + 6} ${ly1 + 3.6} Q ${lx1} ${ly1 + 3.2}, ${lx1 + 0.5} ${ly1 - 3.5} Z`;
                      const rightRoundPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.4}, ${rtx2} ${rty2} L ${rx2 - 0.5} ${ry2 - 3.5} Q ${rx2} ${ry2 + 3.2}, ${rx2 - 6} ${ry2 + 3.6} Q ${rbcx} ${rbcy + 5.2}, ${rx1 + 7} ${ry1 + 3.8} Q ${rx1 + 1} ${ry1 + 3.5}, ${rx1} ${ry1 - 3.5} Z`;
                      return (
                        <>
                          <path d={`M ${lx1 + 4} ${ly1 + 2.8} Q ${lbcx} ${lbcy + 5.2}, ${lx2 - 5} ${ly2 + 3} Q ${lbcx} ${lbcy + 8}, ${lx1 + 4} ${ly1 + 2.8} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" />
                          <path d={leftRoundPath} fill={`url(#thobe-cuff-l-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                          {renderCufflink(lMidX, lMidY, 3.7)}
                          <path d={`M ${rx1 + 5} ${ry1 + 3} Q ${rbcx} ${rbcy + 5.2}, ${rx2 - 4} ${ry2 + 2.8} Q ${rbcx} ${rbcy + 8}, ${rx1 + 5} ${ry1 + 3} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" />
                          <path d={rightRoundPath} fill={`url(#thobe-cuff-r-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                          {renderCufflink(rMidX, rMidY, 3.7)}
                        </>
                      );
                    })()
                  ) : cuffStyle === 'pointed_cut' ? (
                    (() => {
                      const lTipX = lbcx - 1;
                      const lTipY = lbcy + 9.5;
                      const rTipX = rbcx + 1;
                      const rTipY = rbcy + 9.5;
                      const leftPointedPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.4}, ${ltx2} ${lty2} L ${lx2} ${ly2 + 0.5} L ${lTipX} ${lTipY} L ${lx1} ${ly1 + 0.5} Z`;
                      const rightPointedPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.4}, ${rtx2} ${rty2} L ${rx2} ${ry2 + 0.5} L ${rTipX} ${rTipY} L ${rx1} ${ry1 + 0.5} Z`;
                      return (
                        <>
                          <path d={`M ${lx1 + 1} ${ly1 + 0.5} L ${lTipX} ${lTipY} L ${lx2 - 1} ${ly2 + 0.5} Q ${lbcx} ${lTipY + 2.5}, ${lx1 + 1} ${ly1 + 0.5} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" />
                          <path d={leftPointedPath} fill={`url(#thobe-cuff-l-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                          {renderCufflink(lMidX, lMidY + 0.4, 3.5)}
                          <path d={`M ${rx1 + 1} ${ry1 + 0.5} L ${rTipX} ${rTipY} L ${rx2 - 1} ${ry2 + 0.5} Q ${rbcx} ${rTipY + 2.5}, ${rx1 + 1} ${ry1 + 0.5} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.95" />
                          <path d={rightPointedPath} fill={`url(#thobe-cuff-r-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                          {renderCufflink(rMidX, rMidY + 0.4, 3.5)}
                        </>
                      );
                    })()
                  ) : (
                    (() => {
                      const leftPlainPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2}, ${ltx2} ${lty2} L ${lx2} ${ly2} Q ${lbcx} ${lbcy + 3.2}, ${lx1} ${ly1} Z`;
                      const rightPlainPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2}, ${rtx2} ${rty2} L ${rx2} ${ry2} Q ${rbcx} ${rbcy + 3.2}, ${rx1} ${ry1} Z`;
                      const rimDepth = effectiveThobe.sleeveStyle === 'loose_wide' ? 5.6 : 3.6;
                      return (
                        <>
                          <path d={`M ${lx1} ${ly1} Q ${lbcx} ${lbcy + 2.8}, ${lx2} ${ly2} Q ${lbcx} ${lbcy + rimDepth}, ${lx1} ${ly1} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.72" strokeOpacity="0.82" />
                          <path d={leftPlainPath} fill={`url(#thobe-cuff-l-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.78" strokeOpacity="0.86" strokeLinejoin="round" />
                          <path d={`M ${lx1 + 1.4} ${ly1 - 4.4} Q ${lbcx + 0.8} ${lbcy - 1.8}, ${lx2 - 1.4} ${ly2 - 4.4}`} fill="none" stroke={thobeShade.stitchStroke} strokeWidth="0.58" strokeDasharray="2 1.8" strokeOpacity="0.58" />
                          <path d={`M ${rx1} ${ry1} Q ${rbcx} ${rbcy + 2.8}, ${rx2} ${ry2} Q ${rbcx} ${rbcy + rimDepth}, ${rx1} ${ry1} Z`} fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.72" strokeOpacity="0.82" />
                          <path d={rightPlainPath} fill={`url(#thobe-cuff-r-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="0.78" strokeOpacity="0.86" strokeLinejoin="round" />
                          <path d={`M ${rx1 + 1.4} ${ry1 - 4.4} Q ${rbcx - 0.8} ${rbcy - 1.8}, ${rx2 - 1.4} ${ry2 - 4.4}`} fill="none" stroke={thobeShade.stitchStroke} strokeWidth="0.58" strokeDasharray="2 1.8" strokeOpacity="0.58" />
                        </>
                      );
                    })()
                  )}
                </g>
              );
            })()}

            {/* Authentic Thobe Placket & Collar Peeking Inside Yalak Neckline */}
            <g>
              {/* Under-Thobe Chest Placket */}
              {(() => {
                const pEnd = Math.min(205, Math.max(proportions.closureStartY + 28, 165));
                const pStyle = effectiveThobe.placketStyle || 'hidden_zip';
                const pShadow = thobeShade.isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,23,42,0.12)';
                return (
                  <g>
                    <path
                      d={`M 192.5 52 L 207.5 52 L 207.5 ${pEnd} L 200 ${pEnd + 9} L 192.5 ${pEnd} Z`}
                      fill={pShadow}
                      transform="translate(0.6, 1.4)"
                    />
                    <path
                      d={`M 192.5 52 L 207.5 52 L 207.5 ${pEnd} L 200 ${pEnd + 9} L 192.5 ${pEnd} Z`}
                      fill={`url(#thobe-collar-vol-${uid})`}
                      stroke={thobeShade.mainStroke}
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                    />
                    {pStyle === 'fly_front' && (
                      <line x1="201" y1="56" x2="201" y2={pEnd + 2} stroke={thobeShade.stitchStroke} strokeWidth="0.72" strokeDasharray="2.2 1.8" />
                    )}
                    {pStyle === 'hidden_zip' && (
                      <line x1="200" y1="57" x2="200" y2={pEnd + 1} stroke={thobeShade.mainStroke} strokeWidth="0.85" opacity="0.6" />
                    )}
                    {pStyle === 'exposed_buttons' &&
                      [71, 93, 115].filter((by) => by < pEnd - 4).map((by) => (
                        <g key={`tb-${by}`}>
                          <circle cx="200" cy={by + 0.7} r="2.2" fill={pShadow} />
                          <circle cx="200" cy={by} r="2.15" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.75" />
                        </g>
                      ))}
                  </g>
                );
              })()}

              {/* Authentic Gulf Thobe Collar Styles (scaled & clipped cleanly inside Yalak collar) */}
              {(() => {
                const collar = effectiveThobe.collarStyle || 'collar_double_button';
                const cut = effectiveThobe.cutStyle;
                const cShadow = thobeShade.isDark ? 'rgba(0,0,0,0.48)' : 'rgba(15,23,42,0.14)';
                const btnFill = '#f8fafc';
                const btnStroke = '#94a3b8';

                const isMandarinYalak = yalakCollarStyle === 'mandarin_stand';
                const availHalfW = 200 - proportions.neckLeftX;
                const rawHalfW =
                  collar === 'collar_kuwaiti'
                    ? 35.5
                    : collar === 'collar_turn_down'
                    ? 33.5
                    : 30.5;
                const margin = isMandarinYalak ? 6.5 : 4.2;
                const maxScaleX = isMandarinYalak ? 0.84 : 0.92;
                const collarScaleX = Math.min(
                  maxScaleX,
                  Math.max(0.64, (availHalfW - margin) / rawHalfW)
                );
                const collarScaleY = isMandarinYalak
                  ? 0.82
                  : Math.min(0.95, 0.86 + collarScaleX * 0.09);
                const collarShiftY = isMandarinYalak ? 3.2 : 1.6;
                const collarTransform = `translate(200, ${48 + collarShiftY}) scale(${collarScaleX.toFixed(3)}, ${collarScaleY.toFixed(3)}) translate(-200, -48)`;

                const renderThobeBtn = (bx: number, by: number, r = 2.05) => (
                  <g>
                    <circle cx={bx} cy={by + 0.6} r={r} fill={cShadow} />
                    <circle cx={bx} cy={by} r={r} fill={btnFill} stroke={btnStroke} strokeWidth="0.7" />
                  </g>
                );

                let collarNode: React.ReactNode;
                if (cut === 'emirati_clean' || collar === 'collar_emirati_round') {
                  collarNode = (
                    <g>
                      <path d="M 172 44 Q 200 32, 228 44 Q 200 62, 172 44 Z" fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 171 44 Q 200 63, 229 44" fill="none" stroke={thobeShade.mainStroke} strokeWidth="1.25" strokeLinecap="round" />
                      <path d="M 173 46 Q 200 65, 227 46" fill="none" stroke="#B87542" strokeWidth="1.05" strokeDasharray="2.2 1.4" />
                      <circle cx="200" cy="63" r="1.8" fill="#B87542" />
                      <path d="M 200 63 C 191 94, 209 136, 202 170" fill="none" stroke="#C27D38" strokeWidth="2.1" strokeLinecap="round" />
                      <path d="M 200 63 C 191 94, 209 136, 202 170" fill="none" stroke="#FDE68A" strokeWidth="0.95" strokeDasharray="2 2.5" strokeLinecap="round" />
                    </g>
                  );
                } else if (collar === 'collar_turn_down') {
                  collarNode = (
                    <g>
                      <path d="M 170 43 Q 200 29, 230 43 L 227 55 Q 200 60, 173 55 Z" fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.1" strokeLinejoin="round" />
                      <path d="M 170 43 Q 200 51, 230 43 L 226 60 Q 200 67, 174 60 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.05" strokeLinejoin="round" />
                      <path d="M 168 47.5 Q 175 62, 183 77.5 L 200 55.5 L 217 77.5 Q 225 62, 232 47.5" fill="none" stroke={cShadow} strokeWidth="3.2" strokeLinejoin="round" />
                      <path d="M 169 42 C 172 36, 184 43, 200 51 L 183 74 Q 173 61, 167 46 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 231 42 C 228 36, 216 43, 200 51 L 217 74 Q 227 61, 233 46 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 170 46 Q 175 59, 183 71 L 197 52 M 230 46 Q 225 59, 217 71 L 203 52" fill="none" stroke={thobeShade.stitchStroke} strokeWidth="0.7" strokeDasharray="2 1.5" />
                      {renderThobeBtn(200, 55)}
                      {renderThobeBtn(200, 62)}
                    </g>
                  );
                } else if (collar === 'collar_mandarin' || collar === 'collar_kids_soft') {
                  collarNode = (
                    <g>
                      <path d="M 171 43 Q 200 30, 229 43 L 227 53 Q 200 58, 173 53 Z" fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.1" strokeLinejoin="round" />
                      <path d="M 171 43.5 Q 200 51.5, 229 43.5 L 227 57.5 Q 200 66.5, 173 57.5 Z" fill={cShadow} />
                      <path d="M 171 42 Q 200 50, 229 42 L 227 56 Q 200 65, 173 56 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 173 44 Q 200 52, 227 44 M 174 54 Q 200 63, 226 54" fill="none" stroke={thobeShade.stitchStroke} strokeWidth="0.7" strokeDasharray="2 1.5" />
                      <path d="M 197 46 Q 200 47, 200 61" fill="none" stroke={thobeShade.mainStroke} strokeWidth="1" />
                      {renderThobeBtn(200, 54, 2.1)}
                    </g>
                  );
                } else if (collar === 'collar_kuwaiti') {
                  collarNode = (
                    <g>
                      <path d="M 171 44 Q 200 28, 229 44 Q 214 60, 200 78 Q 186 60, 171 44 Z" fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.05" strokeLinejoin="round" />
                      <path d="M 171 43.5 Q 200 28.5, 229 43.5 L 226.5 51 Q 200 38, 173.5 51 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.05" strokeLinejoin="round" />
                      <path d="M 169 44 C 164.5 50, 167 60, 178 71 Q 190 79, 200 81.5 Q 210 79, 222 71 C 233 60, 235.5 50, 231 44" fill="none" stroke={cShadow} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M 171 42.5 C 166 47.5, 168 58, 178 69 Q 189 77, 199.4 78.5 L 200 75.5 Q 187 60, 175 43.5 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 229 42.5 C 234 47.5, 232 58, 222 69 Q 211 77, 200.6 78.5 L 200 75.5 Q 213 60, 225 43.5 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 175 43.5 Q 187 60, 200 75.5 Q 213 60, 225 43.5" fill="none" stroke={thobeShade.mainStroke} strokeWidth="1.2" strokeLinecap="round" />
                    </g>
                  );
                } else if (collar === 'collar_qatari') {
                  collarNode = (
                    <g>
                      <path d="M 170 41 Q 200 27, 230 41 L 228 53 Q 200 58, 172 53 Z" fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.1" strokeLinejoin="round" />
                      <path d="M 170 40.5 L 194 47.5 L 200 52.5 L 206 47.5 L 230 40.5 L 228 58.5 Q 200 67.5, 172 58.5 Z" fill={cShadow} />
                      <path d="M 170 39 L 194 46 L 200 51 L 206 46 L 230 39 L 228 57 Q 200 66, 172 57 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <line x1="200" y1="51" x2="200" y2="62" stroke={thobeShade.mainStroke} strokeWidth="1" />
                      {renderThobeBtn(200, 52)}
                      {renderThobeBtn(200, 58.5)}
                    </g>
                  );
                } else if (collar === 'collar_royal') {
                  collarNode = (
                    <g>
                      <path d="M 170 38 Q 200 24, 230 38 L 228 53 Q 200 58, 172 53 Z" fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.1" strokeLinejoin="round" />
                      <path d="M 170 38.5 Q 200 46.5, 230 38.5 L 228 58.5 Q 200 68.5, 172 58.5 Z" fill={cShadow} />
                      <path d="M 170 37 Q 200 45, 230 37 L 228 57 Q 200 67, 172 57 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 172 39.5 Q 200 47.5, 228 39.5" fill="none" stroke="#B87542" strokeWidth="1.35" strokeDasharray="3 1.8" />
                      <path d="M 172 42 Q 200 50, 228 42" fill="none" stroke="#F59E0B" strokeWidth="0.8" strokeDasharray="2 1.8" />
                      {renderThobeBtn(200, 49.5)}
                      {renderThobeBtn(200, 57)}
                    </g>
                  );
                } else {
                  collarNode = (
                    <g>
                      <path d="M 170 39 Q 200 25, 230 39 L 228 53 Q 200 58, 172 53 Z" fill={`url(#thobe-collar-stand-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.1" strokeLinejoin="round" />
                      <path d="M 170 39.5 Q 200 47.5, 230 39.5 L 228 58.5 Q 200 68.5, 172 58.5 Z" fill={cShadow} />
                      <path d="M 170 38 Q 200 46, 230 38 L 228 57 Q 200 67, 172 57 Z" fill={`url(#thobe-collar-vol-${uid})`} stroke={thobeShade.mainStroke} strokeWidth="1.15" strokeLinejoin="round" />
                      <path d="M 172 40 Q 200 48, 228 40 M 174 55 Q 200 65, 226 55" fill="none" stroke={thobeShade.stitchStroke} strokeWidth="0.7" strokeDasharray="2 1.5" />
                      {renderThobeBtn(200, 49.5)}
                      {renderThobeBtn(200, 57)}
                    </g>
                  );
                }

                return (
                  <g clipPath={`url(#clip-under-collar-${uid})`}>
                    <g transform={collarTransform}>{collarNode}</g>
                  </g>
                );
              })()}
            </g>
          </g>
        )}
      </>
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Memoized SVG Layer 2: Tailored Sleeveless Yalak (Sudairi) Garment          */
/* -------------------------------------------------------------------------- */

interface YalakGarmentOverlayProps {
  uid: string;
  layerMode: YalakLayerMode;
  design: YalakDesignDetails;
  proportions: YalakProportions;
  paths: YalakSvgPaths;
  yalakShade: FabricShadeTokens;
  oppositeFaceColor: string;
  patternId: string;
  trimStroke: string;
  hasHoleThread: boolean;
  buttonHoleColor: string | null;
}

const YalakGarmentOverlayLayer = React.memo<YalakGarmentOverlayProps>(
  ({
    uid,
    layerMode,
    design,
    proportions,
    paths,
    yalakShade,
    oppositeFaceColor,
    patternId,
    trimStroke,
    hasHoleThread,
    buttonHoleColor,
  }) => {
    const isGoldTrim = design.edgeTrimStyle === 'gold_braid';
    const pocketStroke = isGoldTrim
      ? `url(#gold-braid-${uid})`
      : trimStroke !== 'none'
      ? trimStroke
      : yalakShade.mainStroke;
    const isCoveredButton = design.buttonType === 'fabric_covered';
    const isWoodButton = design.buttonType === 'wood_horn';
    const isMetalButton =
      design.buttonType === 'gold_metal' || design.buttonType === 'silver_metal';

    return (
      <g aria-label="طبقة اليلق السديري">
        {/* Subtle Neck-Opening Contact Shadow onto Under-Thobe Collarbone */}
        {layerMode === 'over_thobe' && (
          <path
            d={paths.neckOpeningPath}
            fill="none"
            stroke="#000000"
            strokeOpacity="0.11"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Base Cylindrical Volume Vest Fill */}
        <path
          d={paths.vestSilhouettePath}
          fill={`url(#yalak-cyl-${uid})`}
          stroke={yalakShade.mainStroke}
          strokeOpacity={yalakShade.isDark ? '0.8' : '0.88'}
          strokeWidth="0.95"
          strokeLinejoin="round"
        />

        {/* Clipped Interior Fabric Weave, Soft Studio Volume, Panel Seams & Darts */}
        <g clipPath={`url(#clip-vest-${uid})`}>
          {/* Tactile Fabric Micro-Weave Texture */}
          <rect x="80" y="20" width="240" height="390" fill={`url(#${patternId})`} />

          {/* Studio Vertical & Radial Softbox Chest Illumination */}
          <path d={paths.vestSilhouettePath} fill={`url(#yalak-vert-${uid})`} />
          <path d={paths.vestSilhouettePath} fill={`url(#chest-studio-${uid})`} />

          {/* Soft Organic Drape Shadows & Pectoral Fullness Highlights (No SVG filter blur overhead) */}
          <g fill="none" strokeLinecap="round" opacity="0.58">
            <path
              d={paths.leftDrapeFoldPath}
              stroke={yalakShade.foldShadow}
              strokeWidth="4.2"
            />
            <path
              d={paths.rightDrapeFoldPath}
              stroke={yalakShade.foldShadow}
              strokeWidth="4.2"
            />
            <path
              d={paths.leftChestHighlightPath}
              stroke={`url(#chest-glow-${uid})`}
              strokeWidth="8.5"
            />
            <path
              d={paths.rightChestHighlightPath}
              stroke={`url(#chest-glow-${uid})`}
              strokeWidth="8.5"
            />
            <path
              d={paths.leftShoulderHighlight}
              stroke={yalakShade.sheenColor}
              strokeOpacity="0.22"
              strokeWidth="3.6"
            />
            <path
              d={paths.rightShoulderHighlight}
              stroke={yalakShade.sheenColor}
              strokeOpacity="0.22"
              strokeWidth="3.6"
            />
          </g>

          {/* Subtle Open-Drape Inner Facing Turnback (reveals reversible color or satin lining) */}
          {paths.openDrapeLeftFacingPath && paths.openDrapeRightFacingPath && (
            <g>
              <path
                d={paths.openDrapeLeftFacingPath}
                fill={design.isReversible ? oppositeFaceColor : yalakShade.deepShadeHex}
                fillOpacity={design.isReversible ? '0.92' : '0.68'}
                stroke={yalakShade.stitchStroke}
                strokeOpacity="0.38"
                strokeWidth="0.6"
              />
              <path
                d={paths.openDrapeRightFacingPath}
                fill={design.isReversible ? oppositeFaceColor : yalakShade.deepShadeHex}
                fillOpacity={design.isReversible ? '0.92' : '0.68'}
                stroke={yalakShade.stitchStroke}
                strokeOpacity="0.38"
                strokeWidth="0.6"
              />
            </g>
          )}

          {/* Bespoke Tailored Side-Body Panel Seams & Chest Shaping Darts */}
          <g
            fill="none"
            stroke={yalakShade.stitchStroke}
            strokeOpacity={yalakShade.isDark ? '0.2' : '0.24'}
            strokeWidth="0.6"
            strokeDasharray="1.8 2.2"
          >
            <path d={paths.leftSidePanelSeam} />
            <path d={paths.rightSidePanelSeam} />
            <path d={paths.leftDartPath} />
            <path d={paths.rightDartPath} />
          </g>

          {/* Subtle Tailored Edge Topstitching (4px Inset) & Armhole Inner Depth Rim */}
          <path
            d={paths.innerTopstitchPath}
            fill="none"
            stroke={yalakShade.stitchStroke}
            strokeOpacity={yalakShade.isDark ? '0.28' : '0.32'}
            strokeWidth="0.62"
            strokeDasharray="1.8 2"
            strokeLinecap="round"
          />
          <path
            d={paths.leftArmholeInnerRimPath}
            fill="none"
            stroke={yalakShade.stitchStroke}
            strokeOpacity={yalakShade.isDark ? '0.22' : '0.28'}
            strokeWidth="0.58"
            strokeDasharray="1.6 1.8"
            strokeLinecap="round"
          />
          <path
            d={paths.rightArmholeInnerRimPath}
            fill="none"
            stroke={yalakShade.stitchStroke}
            strokeOpacity={yalakShade.isDark ? '0.22' : '0.28'}
            strokeWidth="0.58"
            strokeDasharray="1.6 1.8"
            strokeLinecap="round"
          />

          {/* Shoulder Seam Topstitching */}
          <path
            d={paths.leftShoulderSeam}
            fill="none"
            stroke={yalakShade.stitchStroke}
            strokeOpacity={yalakShade.isDark ? '0.32' : '0.38'}
            strokeWidth="0.65"
            strokeDasharray="1.8 2"
            strokeLinecap="round"
          />
          <path
            d={paths.rightShoulderSeam}
            fill="none"
            stroke={yalakShade.stitchStroke}
            strokeOpacity={yalakShade.isDark ? '0.32' : '0.38'}
            strokeWidth="0.65"
            strokeDasharray="1.8 2"
            strokeLinecap="round"
          />
        </g>

        {/* Sculpted 3D Mandarin Stand Collar Band with Inner Neck Depth */}
        {paths.mandarinCollarPath && (
          <g>
            {paths.mandarinBackRimPath && (
              <path
                d={paths.mandarinBackRimPath}
                fill={design.isReversible ? oppositeFaceColor : yalakShade.deepShadeHex}
                stroke={yalakShade.mainStroke}
                strokeWidth="0.9"
              />
            )}
            <path
              d={paths.mandarinCollarPath}
              fill={`url(#yalak-cyl-${uid})`}
              stroke={yalakShade.mainStroke}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            {paths.mandarinInnerSeamPath && (
              <path
                d={paths.mandarinInnerSeamPath}
                fill="none"
                stroke={yalakShade.stitchStroke}
                strokeOpacity="0.48"
                strokeWidth="0.75"
                strokeDasharray="2 2"
              />
            )}
            {/* Subtle collar hook/top closure detail */}
            <circle
              cx="200"
              cy={proportions.closureStartY - 3}
              r="1.65"
              fill={`url(#btn-3d-${uid})`}
              stroke={yalakShade.mainStroke}
              strokeWidth="0.5"
            />
          </g>
        )}

        {/* Single Clean Left-Over-Right Front Edge Shadow, Edge Specular Highlight + Crisp Stitch */}
        {design.frontOpeningStyle !== 'open_drape' && (
          <>
            <path
              d={paths.frontOverlapShadowPath}
              fill="none"
              stroke="#000000"
              strokeOpacity={yalakShade.isDark ? '0.48' : '0.18'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={paths.frontOverlapHighlightPath}
              fill="none"
              stroke={yalakShade.sheenColor}
              strokeOpacity={yalakShade.isDark ? '0.18' : '0.35'}
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          </>
        )}
        <path
          d={paths.frontOverlapEdgePath}
          fill="none"
          stroke={yalakShade.mainStroke}
          strokeOpacity="0.74"
          strokeWidth="0.95"
          strokeLinecap="round"
        />

        {/* Concealed Fly Placket Strip (hidden_placket) */}
        {paths.concealedPlacketPath && (
          <g aria-label="مرد مخفي للأزرار">
            <path
              d={paths.concealedPlacketPath}
              fill={`url(#yalak-cyl-${uid})`}
              stroke={yalakShade.mainStroke}
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            <line
              x1="194.5"
              y1={proportions.closureStartY + 5}
              x2="194.5"
              y2={proportions.closureEndY - 3}
              stroke={yalakShade.stitchStroke}
              strokeOpacity="0.45"
              strokeWidth="0.7"
              strokeDasharray="2 2"
            />
          </g>
        )}

        {/* Continuous 3D Corded Edge Trim / Piping / Twisted Heritage Gold Braid */}
        {design.edgeTrimStyle !== 'plain_clean' && trimStroke !== 'none' && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            {/* Subtle recessed seam groove underneath corded trim */}
            <path
              d={paths.frontTrimPath}
              stroke="#000000"
              strokeOpacity={yalakShade.isDark ? '0.34' : '0.13'}
              strokeWidth={isGoldTrim ? '2.85' : '2.15'}
            />
            <path
              d={paths.leftArmholeTrimPath}
              stroke="#000000"
              strokeOpacity={yalakShade.isDark ? '0.32' : '0.12'}
              strokeWidth={isGoldTrim ? '2.35' : '1.75'}
            />
            <path
              d={paths.rightArmholeTrimPath}
              stroke="#000000"
              strokeOpacity={yalakShade.isDark ? '0.32' : '0.12'}
              strokeWidth={isGoldTrim ? '2.35' : '1.75'}
            />

            {/* Main 3D Corded Trim / Twisted Gold Braid */}
            <path
              d={paths.frontTrimPath}
              stroke={isGoldTrim ? `url(#pat-gold-braid-${uid})` : trimStroke}
              strokeWidth={isGoldTrim ? '2.35' : '1.6'}
              strokeOpacity="0.96"
            />
            <path
              d={paths.leftArmholeTrimPath}
              stroke={isGoldTrim ? `url(#pat-gold-braid-${uid})` : trimStroke}
              strokeWidth={isGoldTrim ? '1.85' : '1.3'}
              strokeOpacity="0.94"
            />
            <path
              d={paths.rightArmholeTrimPath}
              stroke={isGoldTrim ? `url(#pat-gold-braid-${uid})` : trimStroke}
              strokeWidth={isGoldTrim ? '1.85' : '1.3'}
              strokeOpacity="0.94"
            />

            {/* Delicate Specular Edge Glint Along Piping / Braid */}
            <path
              d={paths.frontTrimPath}
              stroke={isGoldTrim ? '#fefce8' : '#ffffff'}
              strokeOpacity={isGoldTrim ? '0.38' : '0.18'}
              strokeWidth={isGoldTrim ? '0.7' : '0.45'}
              strokeDasharray={isGoldTrim ? '1.8 2.1' : undefined}
            />
          </g>
        )}

        {/* Tailored Bespoke Pockets (Double-Welt Slits, Shield Patch, Breast Welt) */}
        {design.pocketStyle !== 'hidden' && (() => {
          const innerClearance =
            design.frontOpeningStyle === 'open_drape' ||
            design.frontOpeningStyle === 'hidden_placket'
              ? 11
              : 8.5;
          const outerMargin = 7.5;
          const availPanelW = Math.max(
            18,
            200 - proportions.waistLeftX - innerClearance - outerMargin
          );
          const weltW = Math.max(19, Math.min(26, availPanelW));
          const leftWeltX = proportions.waistLeftX + outerMargin;
          const rightWeltX = proportions.waistRightX - outerMargin - weltW;
          const weltY = proportions.hemSideY - 46;

          const patchW = Math.max(19, Math.min(25, availPanelW));
          const leftPatchX = proportions.waistLeftX + outerMargin;
          const rightPatchX = proportions.waistRightX - outerMargin - patchW;
          const patchHalf = patchW / 2;

          const chestAvailRight = Math.min(
            proportions.armpitRightX - 9,
            Math.max(236, proportions.armholeInwardRightX - 6)
          );
          const chestLeftBound = Math.max(212, 200 + innerClearance + 2);
          const chestW = Math.max(17, Math.min(23, chestAvailRight - chestLeftBound));
          const chestX = chestLeftBound + Math.max(0, (chestAvailRight - chestLeftBound - chestW) * 0.45);

          return (
            <g aria-label="جيوب اليلق">
              {(design.pocketStyle === 'welt_slit' ||
                design.pocketStyle === 'chest_and_lower') && (
                <>
                  {/* Left Lower Slanted Double-Welt Pocket */}
                  <g transform={`translate(${leftWeltX}, ${weltY}) rotate(-6 ${weltW / 2} 2.5)`}>
                    <line x1="-2" y1="-2" x2="1" y2="1" stroke={yalakShade.foldShadow} strokeWidth="0.65" />
                    <line x1={weltW + 2} y1="-2" x2={weltW - 1} y2="1" stroke={yalakShade.foldShadow} strokeWidth="0.65" />
                    <rect x="0.7" y="-0.9" width={weltW - 1.4} height="2.2" rx="0.8" fill="#000000" fillOpacity="0.42" />
                    <rect
                      x="0"
                      y="0.8"
                      width={weltW}
                      height="4.4"
                      rx="1.1"
                      fill={yalakShade.midDarkHex}
                      stroke={pocketStroke}
                      strokeWidth="0.9"
                    />
                    <line
                      x1="1.3"
                      y1="1.5"
                      x2={weltW - 1.3}
                      y2="1.5"
                      stroke={yalakShade.sheenColor}
                      strokeOpacity="0.36"
                      strokeWidth="0.55"
                    />
                    <line
                      x1="1.8"
                      y1="3.9"
                      x2={weltW - 1.8}
                      y2="3.9"
                      stroke={yalakShade.stitchStroke}
                      strokeOpacity="0.4"
                      strokeWidth="0.48"
                      strokeDasharray="1.4 1.4"
                    />
                    <line x1="0.9" y1="-0.5" x2="0.9" y2="5.1" stroke={yalakShade.stitchStroke} strokeWidth="0.95" />
                    <line x1={weltW - 0.9} y1="-0.5" x2={weltW - 0.9} y2="5.1" stroke={yalakShade.stitchStroke} strokeWidth="0.95" />
                  </g>

                  {/* Right Lower Slanted Double-Welt Pocket */}
                  <g transform={`translate(${rightWeltX}, ${weltY}) rotate(6 ${weltW / 2} 2.5)`}>
                    <line x1="-2" y1="-2" x2="1" y2="1" stroke={yalakShade.foldShadow} strokeWidth="0.65" />
                    <line x1={weltW + 2} y1="-2" x2={weltW - 1} y2="1" stroke={yalakShade.foldShadow} strokeWidth="0.65" />
                    <rect x="0.7" y="-0.9" width={weltW - 1.4} height="2.2" rx="0.8" fill="#000000" fillOpacity="0.42" />
                    <rect
                      x="0"
                      y="0.8"
                      width={weltW}
                      height="4.4"
                      rx="1.1"
                      fill={yalakShade.midDarkHex}
                      stroke={pocketStroke}
                      strokeWidth="0.9"
                    />
                    <line
                      x1="1.3"
                      y1="1.5"
                      x2={weltW - 1.3}
                      y2="1.5"
                      stroke={yalakShade.sheenColor}
                      strokeOpacity="0.36"
                      strokeWidth="0.55"
                    />
                    <line
                      x1="1.8"
                      y1="3.9"
                      x2={weltW - 1.8}
                      y2="3.9"
                      stroke={yalakShade.stitchStroke}
                      strokeOpacity="0.4"
                      strokeWidth="0.48"
                      strokeDasharray="1.4 1.4"
                    />
                    <line x1="0.9" y1="-0.5" x2="0.9" y2="5.1" stroke={yalakShade.stitchStroke} strokeWidth="0.95" />
                    <line x1={weltW - 0.9} y1="-0.5" x2={weltW - 0.9} y2="5.1" stroke={yalakShade.stitchStroke} strokeWidth="0.95" />
                  </g>
                </>
              )}

              {design.pocketStyle === 'patch_pointed' && (
                <>
                  {/* Left Bespoke Shield Patch Pocket */}
                  <g>
                    <path
                      d={`M ${leftPatchX} ${proportions.hemSideY - 54} h ${patchW} v 20 q 0 3 -${patchHalf} 7.5 q -${patchHalf} -4.5 -${patchHalf} -7.5 Z`}
                      fill="#000000"
                      fillOpacity="0.18"
                      transform="translate(0, 1.8)"
                    />
                    <path
                      d={`M ${leftPatchX} ${proportions.hemSideY - 54} h ${patchW} v 20 q 0 3 -${patchHalf} 7.5 q -${patchHalf} -4.5 -${patchHalf} -7.5 Z`}
                      fill={yalakShade.midDarkHex}
                      fillOpacity="0.82"
                      stroke={pocketStroke}
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                    />
                    <line
                      x1={leftPatchX + 1.2}
                      y1={proportions.hemSideY - 49}
                      x2={leftPatchX + patchW - 1.2}
                      y2={proportions.hemSideY - 49}
                      stroke={yalakShade.stitchStroke}
                      strokeOpacity="0.48"
                      strokeWidth="0.7"
                      strokeDasharray="1.7 1.5"
                    />
                    <path
                      d={`M ${leftPatchX + 2.2} ${proportions.hemSideY - 51.6} h ${patchW - 4.4} v 16.8 q 0 2.2 -${patchHalf - 2.2} 5.8 q -${patchHalf - 2.2} -3.6 -${patchHalf - 2.2} -5.8 Z`}
                      fill="none"
                      stroke={yalakShade.stitchStroke}
                      strokeOpacity="0.45"
                      strokeWidth="0.65"
                      strokeDasharray="1.6 1.7"
                    />
                  </g>
                  {/* Right Bespoke Shield Patch Pocket */}
                  <g>
                    <path
                      d={`M ${rightPatchX} ${proportions.hemSideY - 54} h ${patchW} v 20 q 0 3 -${patchHalf} 7.5 q -${patchHalf} -4.5 -${patchHalf} -7.5 Z`}
                      fill="#000000"
                      fillOpacity="0.18"
                      transform="translate(0, 1.8)"
                    />
                    <path
                      d={`M ${rightPatchX} ${proportions.hemSideY - 54} h ${patchW} v 20 q 0 3 -${patchHalf} 7.5 q -${patchHalf} -4.5 -${patchHalf} -7.5 Z`}
                      fill={yalakShade.midDarkHex}
                      fillOpacity="0.82"
                      stroke={pocketStroke}
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                    />
                    <line
                      x1={rightPatchX + 1.2}
                      y1={proportions.hemSideY - 49}
                      x2={rightPatchX + patchW - 1.2}
                      y2={proportions.hemSideY - 49}
                      stroke={yalakShade.stitchStroke}
                      strokeOpacity="0.48"
                      strokeWidth="0.7"
                      strokeDasharray="1.7 1.5"
                    />
                    <path
                      d={`M ${rightPatchX + 2.2} ${proportions.hemSideY - 51.6} h ${patchW - 4.4} v 16.8 q 0 2.2 -${patchHalf - 2.2} 5.8 q -${patchHalf - 2.2} -3.6 -${patchHalf - 2.2} -5.8 Z`}
                      fill="none"
                      stroke={yalakShade.stitchStroke}
                      strokeOpacity="0.45"
                      strokeWidth="0.65"
                      strokeDasharray="1.6 1.7"
                    />
                  </g>
                </>
              )}

              {design.pocketStyle === 'chest_and_lower' && (
                <g transform={`translate(${chestX}, ${proportions.armpitY + 6}) rotate(5.5 ${chestW / 2} 2.2)`}>
                  <rect x="0.7" y="-0.9" width={chestW - 1.4} height="2.1" rx="0.8" fill="#000000" fillOpacity="0.4" />
                  <rect
                    x="0"
                    y="0.7"
                    width={chestW}
                    height="4.2"
                    rx="1"
                    fill={yalakShade.midDarkHex}
                    stroke={pocketStroke}
                    strokeWidth="0.88"
                  />
                  <line
                    x1="1.3"
                    y1="1.4"
                    x2={chestW - 1.3}
                    y2="1.4"
                    stroke={yalakShade.sheenColor}
                    strokeOpacity="0.38"
                    strokeWidth="0.52"
                  />
                  <line x1="0.8" y1="-0.5" x2="0.8" y2="4.9" stroke={yalakShade.stitchStroke} strokeWidth="0.88" />
                  <line x1={chestW - 0.8} y1="-0.5" x2={chestW - 0.8} y2="4.9" stroke={yalakShade.stitchStroke} strokeWidth="0.88" />
                </g>
              )}
            </g>
          );
        })()}

        {/* Front 3D Sculpted Buttons & Worked Keyhole Buttonholes */}
        {design.frontOpeningStyle !== 'open_drape' &&
          design.frontOpeningStyle !== 'hidden_placket' && (
            <g aria-label="الأزرار الأمامية">
              {proportions.buttonPositionsY.map((by, idx) => (
                <g key={`btn-${idx}`}>
                  {/* Keyhole Worked Buttonhole + Tapered Eyelet + Bar-Tack */}
                  <line
                    x1="195.8"
                    y1={by}
                    x2="205.2"
                    y2={by}
                    stroke={yalakShade.stitchStroke}
                    strokeOpacity={yalakShade.isDark ? '0.46' : '0.52'}
                    strokeWidth="1.05"
                    strokeLinecap="round"
                  />
                  <circle cx="195.9" cy={by} r="0.78" fill="#000000" fillOpacity="0.36" />
                  <line
                    x1="205.2"
                    y1={by - 1.4}
                    x2="205.2"
                    y2={by + 1.4}
                    stroke={yalakShade.stitchStroke}
                    strokeOpacity={yalakShade.isDark ? '0.46' : '0.52'}
                    strokeWidth="0.78"
                  />
                  {/* Subtle Recessed Cloth Dimple */}
                  <circle
                    cx="200"
                    cy={by + 0.55}
                    r="4.05"
                    fill="#000000"
                    fillOpacity={yalakShade.isDark ? '0.34' : '0.13'}
                  />
                  {/* 3D Material-Specific Button */}
                  <circle
                    cx="200"
                    cy={by}
                    r="3.55"
                    fill={isCoveredButton ? `url(#btn-cover-${uid})` : `url(#btn-3d-${uid})`}
                    stroke={
                      isMetalButton
                        ? '#78350f'
                        : yalakShade.isDark
                        ? '#52525b'
                        : 'rgba(15,23,42,0.28)'
                    }
                    strokeWidth="0.6"
                  />
                  {/* Beveled Inner Dish / Wrapped Rim Ring */}
                  <circle
                    cx="200"
                    cy={by}
                    r={isCoveredButton ? '2.8' : '2.45'}
                    fill="none"
                    stroke={isCoveredButton ? yalakShade.stitchStroke : '#ffffff'}
                    strokeOpacity={isCoveredButton ? '0.36' : isMetalButton ? '0.42' : '0.24'}
                    strokeWidth="0.48"
                  />
                  {/* Organic Wood Grain Rings for wood_horn */}
                  {isWoodButton && (
                    <path
                      d={`M 197.9 ${by - 1.25} Q 200 ${by - 0.25}, 202.1 ${by - 1.1} M 197.7 ${by + 1.1} Q 200 ${by + 1.9}, 202.3 ${by + 0.9}`}
                      fill="none"
                      stroke="#2a1608"
                      strokeOpacity="0.42"
                      strokeWidth="0.46"
                    />
                  )}
                  {/* Specular Glint */}
                  <ellipse
                    cx="198.85"
                    cy={by - 1.15}
                    rx="1.1"
                    ry="0.55"
                    fill="#ffffff"
                    fillOpacity={isMetalButton ? '0.6' : isCoveredButton ? '0.22' : '0.4'}
                    transform={`rotate(-24 198.85 ${by - 1.15})`}
                  />
                  {/* Cross-Thread Stitching for Non-Covered Buttons */}
                  {hasHoleThread && buttonHoleColor && (
                    <>
                      <circle cx="198.9" cy={by - 0.8} r="0.5" fill={buttonHoleColor} />
                      <circle cx="201.1" cy={by - 0.8} r="0.5" fill={buttonHoleColor} />
                      <circle cx="198.9" cy={by + 0.8} r="0.5" fill={buttonHoleColor} />
                      <circle cx="201.1" cy={by + 0.8} r="0.5" fill={buttonHoleColor} />
                      <line
                        x1="198.9"
                        y1={by - 0.8}
                        x2="201.1"
                        y2={by + 0.8}
                        stroke={yalakShade.stitchStroke}
                        strokeWidth="0.48"
                      />
                      <line
                        x1="201.1"
                        y1={by - 0.8}
                        x2="198.9"
                        y2={by + 0.8}
                        stroke={yalakShade.stitchStroke}
                        strokeWidth="0.48"
                      />
                    </>
                  )}
                </g>
              ))}
            </g>
          )}
      </g>
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Memoized SVG Layer 3: Architectural Measurements Overlay                   */
/* -------------------------------------------------------------------------- */

interface YalakMeasurementsOverlayProps {
  proportions: YalakProportions;
  unitSuffix: string;
}

const YalakMeasurementsOverlay = React.memo<YalakMeasurementsOverlayProps>(
  ({ proportions, unitSuffix }) => {
    const isInch = unitSuffix === 'إنش';
    const formatUnitVal = (cmVal: number) =>
      isInch ? (cmVal / 2.54).toFixed(1) : cmVal.toFixed(1).replace(/\.0$/, '');

    const primaryLine = '#C8A96E';
    const secondaryLine = '#89B6B0';
    const pillFill = '#143C42';
    const pillText = '#FBF6EB';
    const pillAccent = '#E5CE9A';

    return (
      <g
        aria-label="أبعاد ومقاسات اليلق"
        fontSize="8.6"
        fontWeight="700"
        textAnchor="middle"
      >
        {/* Shoulder Width Callout */}
        <g>
          <line
            x1={proportions.shoulderLeftX}
            y1="26"
            x2={proportions.shoulderRightX}
            y2="26"
            stroke={primaryLine}
            strokeWidth="1.05"
            strokeDasharray="3 2"
          />
          <line
            x1={proportions.shoulderLeftX}
            y1="21"
            x2={proportions.shoulderLeftX}
            y2="58"
            stroke={primaryLine}
            strokeOpacity="0.42"
            strokeWidth="0.7"
          />
          <line
            x1={proportions.shoulderRightX}
            y1="21"
            x2={proportions.shoulderRightX}
            y2="58"
            stroke={primaryLine}
            strokeOpacity="0.42"
            strokeWidth="0.7"
          />
          <circle cx={proportions.shoulderLeftX} cy="26" r="1.8" fill={primaryLine} />
          <circle cx={proportions.shoulderRightX} cy="26" r="1.8" fill={primaryLine} />
          <rect
            x="164"
            y="16"
            width="72"
            height="17"
            rx="5"
            fill={pillFill}
            fillOpacity="0.94"
            stroke={primaryLine}
            strokeWidth="0.8"
          />
          <text x="200" y="27.5" fill={pillText}>
            الكتف: <tspan fill={pillAccent}>{formatUnitVal(proportions.resolvedCm.shoulder)}</tspan> {unitSuffix}
          </text>
        </g>

        {/* Chest Width Callout */}
        <g>
          <line
            x1={proportions.armpitLeftX}
            y1={proportions.armpitY + 12}
            x2={proportions.armpitRightX}
            y2={proportions.armpitY + 12}
            stroke={primaryLine}
            strokeWidth="1.05"
          />
          <circle cx={proportions.armpitLeftX} cy={proportions.armpitY + 12} r="1.8" fill={primaryLine} />
          <circle cx={proportions.armpitRightX} cy={proportions.armpitY + 12} r="1.8" fill={primaryLine} />
          <rect
            x="161"
            y={proportions.armpitY + 3.5}
            width="78"
            height="17"
            rx="5"
            fill={pillFill}
            fillOpacity="0.94"
            stroke={primaryLine}
            strokeWidth="0.8"
          />
          <text x="200" y={proportions.armpitY + 15} fill={pillText}>
            الصدر: <tspan fill={pillAccent}>{formatUnitVal(proportions.resolvedCm.chest)}</tspan> {unitSuffix}
          </text>
        </g>

        {/* Waist Width Callout */}
        <g>
          <line
            x1={proportions.waistLeftX}
            y1={proportions.waistY}
            x2={proportions.waistRightX}
            y2={proportions.waistY}
            stroke={secondaryLine}
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          <circle cx={proportions.waistLeftX} cy={proportions.waistY} r="1.7" fill={secondaryLine} />
          <circle cx={proportions.waistRightX} cy={proportions.waistY} r="1.7" fill={secondaryLine} />
          <rect
            x="161"
            y={proportions.waistY - 8.5}
            width="78"
            height="17"
            rx="5"
            fill={pillFill}
            fillOpacity="0.94"
            stroke={secondaryLine}
            strokeWidth="0.8"
          />
          <text x="200" y={proportions.waistY + 3} fill={pillText}>
            الخصر: <tspan fill={pillAccent}>{formatUnitVal(proportions.resolvedCm.waist)}</tspan> {unitSuffix}
          </text>
        </g>

        {/* Total Vest Length Callout (Right Side) */}
        <g>
          <line
            x1={proportions.hemRightX + 24}
            y1={proportions.neckTopY}
            x2={proportions.hemRightX + 24}
            y2={proportions.hemPeakY}
            stroke={primaryLine}
            strokeWidth="1.05"
          />
          <line
            x1={proportions.neckRightX}
            y1={proportions.neckTopY}
            x2={proportions.hemRightX + 29}
            y2={proportions.neckTopY}
            stroke={primaryLine}
            strokeOpacity="0.45"
            strokeWidth="0.7"
          />
          <line
            x1={proportions.hemRightX}
            y1={proportions.hemPeakY}
            x2={proportions.hemRightX + 29}
            y2={proportions.hemPeakY}
            stroke={primaryLine}
            strokeOpacity="0.45"
            strokeWidth="0.7"
          />
          <circle cx={proportions.hemRightX + 24} cy={proportions.neckTopY} r="1.8" fill={primaryLine} />
          <circle cx={proportions.hemRightX + 24} cy={proportions.hemPeakY} r="1.8" fill={primaryLine} />
          <rect
            x={Math.min(284, proportions.hemRightX + 6)}
            y={proportions.waistY - 22}
            width="66"
            height="27"
            rx="5"
            fill={pillFill}
            fillOpacity="0.94"
            stroke={primaryLine}
            strokeWidth="0.8"
          />
          <text x={Math.min(284, proportions.hemRightX + 6) + 33} y={proportions.waistY - 10.5} fill={pillAccent} fontSize="7.6">
            الطول
          </text>
          <text x={Math.min(284, proportions.hemRightX + 6) + 33} y={proportions.waistY - 0.5} fill={pillText} fontSize="8.3">
            {formatUnitVal(proportions.resolvedCm.length)} {unitSuffix}
          </text>
        </g>

        {/* Armhole Curve Depth (Left Side) */}
        <g>
          <line
            x1={proportions.shoulderLeftX - 18}
            y1={proportions.shoulderY}
            x2={proportions.shoulderLeftX - 18}
            y2={proportions.armpitY}
            stroke={secondaryLine}
            strokeWidth="1.05"
          />
          <circle cx={proportions.shoulderLeftX - 18} cy={proportions.shoulderY} r="1.6" fill={secondaryLine} />
          <circle cx={proportions.shoulderLeftX - 18} cy={proportions.armpitY} r="1.6" fill={secondaryLine} />
          <rect
            x={Math.max(46, proportions.shoulderLeftX - 72)}
            y={(proportions.shoulderY + proportions.armpitY) / 2 - 13}
            width="62"
            height="26"
            rx="5"
            fill={pillFill}
            fillOpacity="0.94"
            stroke={secondaryLine}
            strokeWidth="0.8"
          />
          <text
            x={Math.max(46, proportions.shoulderLeftX - 72) + 31}
            y={(proportions.shoulderY + proportions.armpitY) / 2 - 2}
            fill={pillText}
            fontSize="7.6"
          >
            الإبط
          </text>
          <text
            x={Math.max(46, proportions.shoulderLeftX - 72) + 31}
            y={(proportions.shoulderY + proportions.armpitY) / 2 + 8.5}
            fill={pillAccent}
            fontSize="8"
          >
            {formatUnitVal(proportions.resolvedCm.armhole)} {unitSuffix}
          </text>
        </g>
      </g>
    );
  }
);

/* -------------------------------------------------------------------------- */
/* Main Studio Component                                                      */
/* -------------------------------------------------------------------------- */

export interface YalakPreviewStudioProps {
  yalakDesign?: Partial<YalakDesignDetails> | null;
  measurements?: Partial<YalakMeasurements> | null;
  /** Optional under-thobe options (e.g. from Combined Order Step 2) */
  underThobeOptions?: Partial<ThobeDesignOptions> | null;
  /** Initial / controlled active face for reversible models */
  activeFace?: 1 | 2;
  onActiveFaceChange?: (face: 1 | 2) => void;
  /** Compact thumbnail mode (zero toolbars, fast render) */
  compact?: boolean;
  showControls?: boolean;
  showSummary?: boolean;
  initialLayerMode?: YalakLayerMode;
  initialShowMeasurements?: boolean;
  title?: string;
  subtitle?: string;
  className?: string;
  onLightingChange?: (mode: ThobeLightingMode) => void;
}

const YalakPreviewStudioComponent: React.FC<YalakPreviewStudioProps> = ({
  yalakDesign,
  measurements = null,
  underThobeOptions = null,
  activeFace: controlledFace,
  onActiveFaceChange,
  compact = false,
  showControls = true,
  showSummary = true,
  initialLayerMode = 'over_thobe',
  initialShowMeasurements = false,
  title,
  subtitle,
  className = '',
  onLightingChange,
}) => {
  const uid = useId().replace(/:/g, '');
  const design = useMemo(() => normalizeYalakDesign(yalakDesign), [yalakDesign]);

  const [internalFace, setInternalFace] = useState<1 | 2>(1);
  const activeFace: 1 | 2 =
    design.isReversible ? controlledFace ?? internalFace : 1;

  const [isFlipping, setIsFlipping] = useState(false);
  const flipTimerRef = useRef<number | null>(null);

  const setActiveFace = useCallback(
    (next: 1 | 2) => {
      if (next !== activeFace) {
        setIsFlipping(true);
        if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = window.setTimeout(() => setIsFlipping(false), 180);
      }
      setInternalFace(next);
      onActiveFaceChange?.(next);
    },
    [activeFace, onActiveFaceChange]
  );

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  const [layerMode, setLayerMode] = useState<YalakLayerMode>(initialLayerMode);
  const [zoomLevel, setZoomLevel] = useState<YalakZoomLevel>('fit');
  const [fineZoomOffset, setFineZoomOffset] = useState<number>(0);
  const [showMeasurements, setShowMeasurements] = useState<boolean>(initialShowMeasurements);
  const [localLighting, setLocalLighting] = useState<ThobeLightingMode>(
    design.lighting || 'natural'
  );
  const [customUnderColor, setCustomUnderColor] = useState<string>(
    underThobeOptions?.thobeColor || '#FFFFFF'
  );

  // Zero-re-render pointer tilt + glare refs driven via requestAnimationFrame
  const stageTransformRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const tiltTargetRef = useRef<{ rx: number; ry: number; gx: number; gy: number; active: boolean }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 30,
    active: false,
  });

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (design.lighting) setLocalLighting(design.lighting);
  }, [design.lighting]);

  useEffect(() => {
    if (underThobeOptions?.thobeColor) {
      setCustomUnderColor(underThobeOptions.thobeColor);
    }
  }, [underThobeOptions?.thobeColor]);

  const activeColorHex =
    activeFace === 2 && design.isReversible
      ? design.faceTwoColor || '#c8b294'
      : design.faceOneColor || '#18181b';

  const activeColorName =
    activeFace === 2 && design.isReversible
      ? design.faceTwoColorName || 'الوجه الثاني'
      : design.faceOneColorName || 'الوجه الأول';

  const oppositeFaceColor =
    activeFace === 2 && design.isReversible
      ? design.faceOneColor || '#18181b'
      : design.faceTwoColor || '#c8b294';

  const yalakShade = useMemo(
    () => computeFabricShadeTokens(activeColorHex, localLighting),
    [activeColorHex, localLighting]
  );

  // Under-thobe configuration
  const effectiveThobe = useMemo(() => {
    const base = normalizeThobeDesign(underThobeOptions || undefined);
    return {
      ...base,
      thobeColor: underThobeOptions?.thobeColor || customUnderColor || '#FFFFFF',
    };
  }, [underThobeOptions, customUnderColor]);

  const thobeShade = useMemo(
    () => computeFabricShadeTokens(effectiveThobe.thobeColor || '#FFFFFF', localLighting),
    [effectiveThobe.thobeColor, localLighting]
  );

  const thobeLandmarks = useMemo(
    () =>
      getThobeLandmarks(
        false,
        effectiveThobe.sleeveStyle || 'classic_straight',
        effectiveThobe.cutStyle || 'saudi_classic'
      ),
    [effectiveThobe.sleeveStyle, effectiveThobe.cutStyle]
  );

  // Yalak geometry
  const proportions = useMemo(
    () =>
      computeYalakProportions(
        measurements,
        design.collarStyle || 'v_neck_classic',
        design.buttonCount || 5
      ),
    [measurements, design.collarStyle, design.buttonCount]
  );

  const paths = useMemo(
    () =>
      generateYalakPaths(
        proportions,
        design.collarStyle || 'v_neck_classic',
        design.frontOpeningStyle || 'standard_buttons'
      ),
    [proportions, design.collarStyle, design.frontOpeningStyle]
  );

  // Fitted under-Thobe contour tailored seamlessly inside Yalak waist & shoulder
  const underThobeTorsoPath = useMemo(
    () =>
      generateTailoredUnderThobePath(
        thobeLandmarks,
        proportions,
        effectiveThobe.sleeveStyle || 'classic_straight'
      ),
    [thobeLandmarks, proportions, effectiveThobe.sleeveStyle]
  );

  // Clean boundary clipping the under-Thobe collar strictly inside the Yalak neckline / Mandarin stand
  const underCollarClipPath = useMemo(() => {
    if (design.collarStyle === 'mandarin_stand') {
      return `M ${proportions.neckLeftX + 1.5} ${proportions.neckTopY - 8} Q 200 ${proportions.backNeckY - 11}, ${proportions.neckRightX - 1.5} ${proportions.neckTopY - 8} L ${proportions.neckRightX - 1.5} ${proportions.neckTopY + 4} L 245 215 H 155 L ${proportions.neckLeftX + 1.5} ${proportions.neckTopY + 4} Z`;
    }
    return `M ${proportions.neckLeftX + 1.2} 0 H ${proportions.neckRightX - 1.2} V ${proportions.neckTopY + 2} L 245 95 V 215 H 155 V 95 L ${proportions.neckLeftX + 1.2} ${proportions.neckTopY + 2} Z`;
  }, [design.collarStyle, proportions]);

  // Fixed SVG viewBox per layerMode; zoom/pan animates via GPU transform!
  const baseViewBox = useMemo(() => {
    if (compact) {
      return layerMode === 'yalak_only' ? '72 6 256 368' : '46 10 308 360';
    }
    return layerMode === 'yalak_only' ? '48 4 304 374' : '16 10 368 542';
  }, [compact, layerMode]);

  const zoomTransform = useMemo(() => {
    if (compact) return { scale: 1, tx: 0, ty: 0 };
    const base = ZOOM_PRESET_TRANSFORMS[zoomLevel];
    const scale = Math.max(0.92, Math.min(2.25, base.scale + fineZoomOffset));
    return {
      scale,
      tx: base.tx,
      ty: base.ty,
    };
  }, [compact, zoomLevel, fineZoomOffset]);

  // Flush compositor tilt/glare CSS variables cleanly on RAF
  const applyTiltDom = useCallback(() => {
    rafRef.current = null;
    const { rx, ry, gx, gy, active } = tiltTargetRef.current;
    if (stageTransformRef.current) {
      stageTransformRef.current.style.setProperty('--yalak-rx', `${rx.toFixed(2)}deg`);
      stageTransformRef.current.style.setProperty('--yalak-ry', `${ry.toFixed(2)}deg`);
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = active ? '1' : '0';
      glareRef.current.style.background = `radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.13), transparent 55%)`;
    }
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (compact || e.pointerType === 'touch') return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const nx = (px / rect.width) * 2 - 1;
      const ny = (py / rect.height) * 2 - 1;

      tiltTargetRef.current = {
        rx: Math.max(-3, Math.min(3, -ny * 3)),
        ry: Math.max(-3, Math.min(3, nx * 3)),
        gx: (px / rect.width) * 100,
        gy: (py / rect.height) * 100,
        active: true,
      };
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(applyTiltDom);
      }
    },
    [compact, applyTiltDom]
  );

  const handlePointerLeave = useCallback(() => {
    tiltTargetRef.current = { rx: 0, ry: 0, gx: 50, gy: 30, active: false };
    if (!rafRef.current) {
      rafRef.current = window.requestAnimationFrame(applyTiltDom);
    }
  }, [applyTiltDom]);

  // Button fill styling
  const buttonVisual = useMemo(() => {
    switch (design.buttonType) {
      case 'gold_metal':
        return {
          fill: '#eab308',
          rim: '#854d0e',
          gleam: '#fef08a',
          hole: '#713f12',
        };
      case 'silver_metal':
        return {
          fill: '#e2e8f0',
          rim: '#64748b',
          gleam: '#ffffff',
          hole: '#475569',
        };
      case 'wood_horn':
        return {
          fill: '#6f4a2d',
          rim: '#3b2413',
          gleam: '#a97b53',
          hole: '#271509',
        };
      case 'pearl':
        return {
          fill: '#f8fafc',
          rim: '#cbd5e1',
          gleam: '#ffffff',
          hole: '#94a3b8',
        };
      case 'fabric_covered':
      default:
        return {
          fill: yalakShade.baseHex,
          rim: yalakShade.isDark ? '#52525b' : yalakShade.deepShadeHex,
          gleam: yalakShade.highlightHex,
          hole: null,
        };
    }
  }, [design.buttonType, yalakShade]);

  // Trim/piping color
  const trimStroke = useMemo(() => {
    switch (design.edgeTrimStyle) {
      case 'gold_braid':
        return '#d4af37';
      case 'contrast_piping':
        return design.isReversible
          ? oppositeFaceColor
          : design.edgeTrimColor || '#c8a96e';
      case 'self_piping':
        return yalakShade.isDark ? yalakShade.mainStroke : yalakShade.deepShadeHex;
      case 'plain_clean':
      default:
        return 'none';
    }
  }, [design.edgeTrimStyle, design.edgeTrimColor, design.isReversible, oppositeFaceColor, yalakShade]);

  // Fabric texture pattern ID selector
  const patternId = useMemo(() => {
    switch (design.fabricType) {
      case 'cashmere':
        return `pat-cashmere-${uid}`;
      case 'suede_velvet':
        return `pat-suede-${uid}`;
      case 'linen_summer':
        return `pat-linen-${uid}`;
      case 'jacquard_twill':
        return `pat-twill-${uid}`;
      case 'wool_joookh':
      default:
        return `pat-joookh-${uid}`;
    }
  }, [design.fabricType, uid]);

  const backdropStyle = useMemo(() => {
    if (localLighting === 'warm') {
      return 'from-[#2d2218] via-[#211912] to-[#140f0b]';
    }
    if (localLighting === 'bright') {
      return 'from-[#FAF7F1] via-[#FFFFFF] to-[#ECE4D6] dark:from-[#203436] dark:via-[#162729] dark:to-[#0E1A1C]';
    }
    if (localLighting === 'dim') {
      return 'from-[#102022] via-[#0B1719] to-[#060E10]';
    }
    return 'from-[#F5EFE3] via-[#FCF9F3] to-[#E6DCCB]/85 dark:from-[#1A2B2D] dark:via-[#132224] dark:to-[#0C1718]';
  }, [localLighting]);

  const unitSuffix = measurements?.unit === 'inch' ? 'إنش' : 'سم';

  const backdropSpotlight = useMemo(() => {
    if (localLighting === 'warm') {
      return 'radial-gradient(circle at 50% 34%, rgba(217, 165, 92, 0.24) 0%, rgba(180, 122, 58, 0.08) 44%, transparent 74%)';
    }
    if (localLighting === 'bright') {
      return 'radial-gradient(circle at 50% 34%, rgba(255, 255, 255, 0.8) 0%, rgba(235, 224, 202, 0.22) 48%, transparent 76%)';
    }
    if (localLighting === 'dim') {
      return 'radial-gradient(circle at 50% 34%, rgba(200, 169, 110, 0.14) 0%, rgba(20, 60, 66, 0.18) 46%, transparent 74%)';
    }
    return 'radial-gradient(circle at 50% 34%, rgba(255, 252, 245, 0.65) 0%, rgba(200, 169, 110, 0.07) 48%, transparent 76%)';
  }, [localLighting]);

  const svgContent = (
    <svg
      viewBox={baseViewBox}
      className={`w-full ${compact ? 'h-full max-h-[210px]' : 'h-[260px] sm:h-[420px]'} select-none`}
      role="img"
      aria-label={`معاينة اليلق: ${design.modelName} - ${activeColorName}`}
    >
      <YalakDefs
        uid={uid}
        yalakShade={yalakShade}
        thobeShade={thobeShade}
        oppositeFaceColor={oppositeFaceColor}
        isReversible={Boolean(design.isReversible)}
        vestSilhouettePath={paths.vestSilhouettePath}
        underThobeTorsoPath={underThobeTorsoPath}
        underCollarClipPath={underCollarClipPath}
        buttonType={design.buttonType || 'fabric_covered'}
        buttonFill={buttonVisual.fill}
        buttonGleam={buttonVisual.gleam}
        buttonRim={buttonVisual.rim}
        patternId={patternId}
      />

      <YalakUnderLayer
        uid={uid}
        layerMode={layerMode}
        yalakCollarStyle={design.collarStyle || 'v_neck_classic'}
        localLighting={localLighting}
        proportions={proportions}
        paths={paths}
        isReversible={Boolean(design.isReversible)}
        oppositeFaceColor={oppositeFaceColor}
        yalakDeepShadeHex={yalakShade.deepShadeHex}
        yalakStitchStroke={yalakShade.stitchStroke}
        thobeShade={thobeShade}
        thobeLandmarks={thobeLandmarks}
        underThobeTorsoPath={underThobeTorsoPath}
        effectiveThobe={effectiveThobe}
      />

      <YalakGarmentOverlayLayer
        uid={uid}
        layerMode={layerMode}
        design={design}
        proportions={proportions}
        paths={paths}
        yalakShade={yalakShade}
        oppositeFaceColor={oppositeFaceColor}
        patternId={patternId}
        trimStroke={trimStroke}
        hasHoleThread={Boolean(buttonVisual.hole)}
        buttonHoleColor={buttonVisual.hole}
      />

      {!compact && showMeasurements && (
        <YalakMeasurementsOverlay proportions={proportions} unitSuffix={unitSuffix} />
      )}
    </svg>
  );

  if (compact) {
    return (
      <div
        className={`relative rounded-2xl bg-gradient-to-b ${backdropStyle} border border-[#E0D2B8] dark:border-[#2F494B]/90 p-1 flex items-center justify-center overflow-hidden ${className}`}
      >
        <div className="pointer-events-none absolute inset-0" style={{ background: backdropSpotlight }} />
        {svgContent}
      </div>
    );
  }

  return (
    <div
      className={`bg-[#FDFBF6] dark:bg-[#132224] rounded-2xl border border-[#DFD2BA] dark:border-[#2C4547] shadow-[0_8px_28px_rgba(20,60,66,0.06)] overflow-hidden flex flex-col ${className}`}
    >
      {/* Header Bar */}
      <div className="px-4 py-3 bg-[#F4EDE0]/85 dark:bg-[#0D191B] border-b border-[#E3D7C1] dark:border-[#2A4244] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-xs sm:text-sm font-black text-[#122628] dark:text-[#FBF6EB] truncate">
              {title || 'معاينة اليلق الرجالي (السديري)'}
            </h3>
            <span className="text-[11px] font-bold text-[#8C6830] dark:text-[#DFC48C] whitespace-nowrap">
              · {design.isReversible ? (activeFace === 2 ? 'الوجه الثاني' : 'الوجه الأول') : 'وجه واحد'}
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] text-[#6A6050] dark:text-[#B9C5C2] mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>

        {/* Layer Mode Switcher: Over Thobe vs Yalak Only */}
        {showControls && (
          <div className="flex items-center gap-1 bg-[#EAE0CE]/80 dark:bg-[#091315] p-1 rounded-xl border border-[#DACBA8] dark:border-[#2C4547] shrink-0">
            <button
              type="button"
              onClick={() => setLayerMode('over_thobe')}
              className={`px-2.5 min-h-[38px] sm:min-h-[34px] rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                layerMode === 'over_thobe'
                  ? 'bg-[#143C42] dark:bg-[#1E535A] text-[#FBF6EB] shadow-xs'
                  : 'text-[#5C5345] dark:text-[#B9C5C2] hover:text-[#122628] dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>فوق الثوب</span>
            </button>
            <button
              type="button"
              onClick={() => setLayerMode('yalak_only')}
              className={`px-2.5 min-h-[38px] sm:min-h-[34px] rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                layerMode === 'yalak_only'
                  ? 'bg-[#143C42] dark:bg-[#1E535A] text-[#FBF6EB] shadow-xs'
                  : 'text-[#5C5345] dark:text-[#B9C5C2] hover:text-[#122628] dark:hover:text-white'
              }`}
            >
              <Shirt className="w-3.5 h-3.5 shrink-0" />
              <span>اليلق فقط</span>
            </button>
          </div>
        )}
      </div>

      {/* Dedicated Reversible Face Switcher Bar (never overlaps collar/finial) */}
      {showControls && design.isReversible && (
        <div className="px-3.5 py-2 bg-[#F8F2E6] dark:bg-[#101F21] border-b border-[#E3D7C1] dark:border-[#263E40] flex items-center justify-center">
          <div className="inline-flex items-center gap-1 bg-[#FDFBF6] dark:bg-[#162729] p-1 rounded-xl border border-[#DFD2BA] dark:border-[#2F494B] shadow-2xs max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveFace(1)}
              className={`px-3 min-h-[34px] sm:min-h-[30px] rounded-lg text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                activeFace === 1
                  ? 'bg-[#143C42] text-[#FBF6EB]'
                  : 'text-[#5C5345] dark:text-[#B9C5C2] hover:bg-[#F3EBD9] dark:hover:bg-[#1E3538]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-white/70 shrink-0 shadow-2xs"
                style={{ backgroundColor: design.faceOneColor }}
              />
              <span>الوجه 1 ({design.faceOneColorName})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFace(2)}
              className={`px-3 min-h-[34px] sm:min-h-[30px] rounded-lg text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                activeFace === 2
                  ? 'bg-[#9E6E36] text-[#FBF6EB]'
                  : 'text-[#5C5345] dark:text-[#B9C5C2] hover:bg-[#F3EBD9] dark:hover:bg-[#1E3538]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-white/70 shrink-0 shadow-2xs"
                style={{ backgroundColor: design.faceTwoColor || '#c8b294' }}
              />
              <span>الوجه 2 ({design.faceTwoColorName || 'البديل'})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFace(activeFace === 1 ? 2 : 1)}
              className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] p-1.5 rounded-lg text-[#5C5345] dark:text-[#B9C5C2] hover:bg-[#F3EBD9] dark:hover:bg-[#1E3538] cursor-pointer shrink-0 flex items-center justify-center"
              title="قلب السديري بين الوجهين"
              aria-label="قلب السديري بين الوجهين"
            >
              <RefreshCw className={`w-3.5 h-3.5 transition-transform duration-200 ${isFlipping ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* Interactive SVG Viewport */}
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={`relative bg-gradient-to-b ${backdropStyle} px-3 py-4 flex flex-col items-center justify-center overflow-hidden`}
      >
        {/* Subtle Atelier Studio Softbox Spotlight */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: backdropSpotlight }}
        />

        {/* Dynamic radial glare overlay (zero React re-render via ref) */}
        <div
          ref={glareRef}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{ opacity: 0 }}
        />

        {/* Hardware-Accelerated Zoom / Tilt / Flip Garment Stage */}
        <div
          ref={stageTransformRef}
          className="w-full flex items-center justify-center will-change-transform motion-reduce:transition-none"
          style={
            {
              '--yalak-rx': '0deg',
              '--yalak-ry': '0deg',
              transform: `perspective(900px) rotateX(var(--yalak-rx)) rotateY(var(--yalak-ry)) translate3d(${zoomTransform.tx}%, ${zoomTransform.ty}%, 0) scale(${zoomTransform.scale}) scaleX(${isFlipping ? 0.94 : 1})`,
              transition:
                'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
              opacity: isFlipping ? 0.92 : 1,
            } as React.CSSProperties
          }
        >
          {svgContent}
        </div>

        {/* Under-Thobe Quick Contrast Swatch */}
        {showControls && layerMode === 'over_thobe' && !underThobeOptions && (
          <div className="z-10 mt-2 inline-flex items-center gap-2 bg-[#FDFBF6]/[0.96] dark:bg-[#162729]/[0.96] px-3 py-1.5 rounded-xl border border-[#DFD2BA] dark:border-[#2F494B] shadow-2xs">
            <span className="text-[10px] font-bold text-[#6A6050] dark:text-[#B1BFBC]">
              الثوب تحته:
            </span>
            <div className="flex items-center gap-1.5">
              {UNDER_THOBE_PRESETS.map((preset) => {
                const selected =
                  customUnderColor.toLowerCase() === preset.id.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCustomUnderColor(preset.id)}
                    title={preset.label}
                    aria-label={preset.label}
                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                      selected
                        ? 'scale-110 ring-2 ring-[#B8894A] ring-offset-1 dark:ring-offset-[#162729] border-[#B8894A]'
                        : 'border-[#D5C5A8] dark:border-[#395557] hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.id }}
                  />
                );
              })}
            </div>
            <span className="text-[10px] font-black text-[#122628] dark:text-[#E5DBCA] hidden sm:inline">
              {UNDER_THOBE_PRESETS.find((p) => p.id.toLowerCase() === customUnderColor.toLowerCase())?.label || ''}
            </span>
          </div>
        )}
      </div>

      {/* Organized Two-Row Controls Toolbar */}
      {showControls && (
        <div className="px-3.5 py-2.5 border-t border-[#E3D7C1] dark:border-[#2A4244] bg-[#F4EDE0]/75 dark:bg-[#0D191B]/90 space-y-2">
          {/* Row 1: Zoom Focus Presets + Measurements Overlay */}
          <div className="flex items-center gap-2">
            <div className="flex-1 grid grid-cols-4 gap-1 bg-[#FDFBF6] dark:bg-[#17292B] p-1 rounded-xl border border-[#DFD2BA] dark:border-[#2F494B]">
              {(['fit', 'collar', 'chest', 'hem'] as const).map((zKey) => {
                const active = zoomLevel === zKey && fineZoomOffset === 0;
                return (
                  <button
                    key={zKey}
                    type="button"
                    onClick={() => {
                      setZoomLevel(zKey);
                      setFineZoomOffset(0);
                    }}
                    className={`px-1.5 min-h-[36px] rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#143C42] dark:bg-[#B8894A] text-[#FBF6EB]'
                        : 'text-[#5C5345] dark:text-[#B9C5C2] hover:text-[#122628] dark:hover:text-white'
                    }`}
                  >
                    {zKey === 'fit' ? (
                      <ZoomOut className="w-3 h-3 shrink-0 hidden sm:inline" />
                    ) : (
                      <ZoomIn className="w-3 h-3 shrink-0 hidden sm:inline" />
                    )}
                    <span>{ZOOM_PRESET_TRANSFORMS[zKey].label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowMeasurements((v) => !v)}
              className={`px-2.5 min-h-[42px] rounded-xl text-[11px] font-black flex items-center gap-1 cursor-pointer border transition-colors whitespace-nowrap shrink-0 ${
                showMeasurements
                  ? 'bg-[#143C42] dark:bg-[#1E535A] border-[#143C42] dark:border-[#1E535A] text-[#FBF6EB]'
                  : 'bg-[#FDFBF6] dark:bg-[#17292B] border-[#DFD2BA] dark:border-[#2F494B] text-[#122628] dark:text-[#E5DBCA] hover:border-[#B8894A]/70'
              }`}
            >
              <Ruler className="w-3.5 h-3.5 shrink-0" />
              <span>المقاسات</span>
            </button>
          </div>

          {/* Row 2: Fine Zoom Stepper (Left/Start) & Studio Lighting (End) */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-xl border border-[#DFD2BA] dark:border-[#2F494B] bg-[#FDFBF6] dark:bg-[#17292B] overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setFineZoomOffset((z) => Math.max(-0.2, z - 0.15))}
                aria-label="تصغير"
                className="px-2.5 min-h-[36px] text-[#5C5345] dark:text-[#B9C5C2] hover:bg-[#EFE6D6] dark:hover:bg-[#1F3639] cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="px-2 text-[11px] font-bold tabular-nums text-[#122628] dark:text-[#E5DBCA]">
                {Math.round(zoomTransform.scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setFineZoomOffset((z) => Math.min(0.45, z + 0.15))}
                aria-label="تكبير"
                className="px-2.5 min-h-[36px] text-[#5C5345] dark:text-[#B9C5C2] hover:bg-[#EFE6D6] dark:hover:bg-[#1F3639] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>

            <div className="inline-flex items-center gap-0.5 bg-[#FDFBF6] dark:bg-[#17292B] p-0.5 rounded-xl border border-[#DFD2BA] dark:border-[#2F494B]">
              {LIGHTING_OPTIONS.map((lm) => {
                const Icon = lm.icon;
                const active = localLighting === lm.id;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      setLocalLighting(lm.id);
                      onLightingChange?.(lm.id);
                    }}
                    title={`إضاءة ${lm.label}`}
                    className={`px-2.5 min-h-[34px] rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#B8894A]/18 dark:bg-[#C8A96E]/22 text-[#7C5623] dark:text-[#E8CE95]'
                        : 'text-[#6A6050] dark:text-[#A4B5B2] hover:text-[#122628] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    {active && <span>{lm.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Compact Spec Summary Footer */}
      {showSummary && (
        <div className="px-4 py-2.5 border-t border-[#E3D7C1] dark:border-[#2A4244] bg-[#FBF6EB]/75 dark:bg-[#101E20] grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
          <div className="min-w-0">
            <span className="text-[#7A6F5E] dark:text-[#96ABA8] block text-[10px]">القماش</span>
            <strong className="text-[#122628] dark:text-[#FBF6EB] font-bold truncate block">
              {design.fabricTypeName}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[#7A6F5E] dark:text-[#96ABA8] block text-[10px]">فتحة الصدر والأمام</span>
            <strong className="text-[#122628] dark:text-[#FBF6EB] font-bold truncate block">
              {design.collarName} · {design.frontOpeningName}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[#7A6F5E] dark:text-[#96ABA8] block text-[10px]">
              {design.frontOpeningStyle === 'open_drape' ? 'الإغلاق' : `الأزرار (${design.buttonCount})`}
            </span>
            <strong className="text-[#122628] dark:text-[#FBF6EB] font-bold truncate block">
              {design.frontOpeningStyle === 'open_drape' ? 'مفتوح بدون أزرار' : design.buttonTypeName}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[#7A6F5E] dark:text-[#96ABA8] block text-[10px]">الحواف والجيوب</span>
            <strong className="text-[#122628] dark:text-[#FBF6EB] font-bold truncate block">
              {design.edgeTrimName} · {design.pocketName}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
};

export const YalakPreviewStudio = React.memo(YalakPreviewStudioComponent);
