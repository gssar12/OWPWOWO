import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  Download,
  Flame,
  Footprints,
  GitCompareArrows,
  Layers,
  MapPin,
  Moon,
  RotateCw,
  Ruler,
  ScanSearch,
  Shirt,
  Sparkles,
  Sun,
  ZoomIn,
} from 'lucide-react';
import { PantsDesignDetails, PantsMeasurements } from '../types';
import {
  PANTS_BELT_STYLES,
  normalizePantsDesign,
} from '../data/pantsOptions';
import {
  PANTS_CANVAS_HEIGHT,
  PANTS_CANVAS_WIDTH,
  PANTS_CENTER_X,
  PantsDimensions,
  PantsFabricPhysics,
  PantsPalette,
  PantsPreviewLighting,
  PantsPreviewViewSide,
  PantsPreviewZoom,
  VIEWBOX_PRESETS,
  buildInteriorLiningGeometry,
  buildPantsBodyPath,
  buildPantsPalette,
  buildSideProfileGeometry,
  buildWaistbandPath,
  computeLoupeViewBox,
  computePantsDimensions,
  getFabricPhysicsProfile,
  getHotspotPins,
  getPantsLightingBackdropClass,
  getPantsSpecSummary,
  getZoomViewBox,
  mixColors,
} from '../utils/pantsPreviewGeometry';

export type { PantsPreviewViewSide, PantsPreviewZoom, PantsPreviewLighting };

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

const LIGHTING_OPTIONS: Array<{
  id: PantsPreviewLighting;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'natural', label: 'طبيعية', icon: Sun },
  { id: 'warm', label: 'دافئة', icon: Flame },
  { id: 'bright', label: 'ساطعة', icon: Sparkles },
  { id: 'dim', label: 'خافتة', icon: Moon },
];

const VIEW_MODE_OPTIONS: Array<{
  id: PantsPreviewViewSide | 'dual';
  label: string;
}> = [
  { id: 'front', label: 'أمامي' },
  { id: 'side', label: 'جانبي' },
  { id: 'back', label: 'خلفي' },
  { id: 'dual', label: 'مزدوج' },
];

interface WeaveAndDefsProps {
  uid: string;
  palette: PantsPalette;
  fabricPhysics: PantsFabricPhysics;
  fabricType: string;
  dims: PantsDimensions;
  viewSide: 'front' | 'back' | 'side';
  pantsBodyPath: string;
  leftLegMinX: number;
  rightLegMaxX: number;
  crotchY: number;
  hemY: number;
  cx: number;
}

const PantsSvgDefs: React.FC<WeaveAndDefsProps> = ({
  uid,
  palette,
  fabricPhysics,
  fabricType,
  viewSide,
  pantsBodyPath,
  leftLegMinX,
  rightLegMaxX,
  crotchY,
  hemY,
  cx,
}) => {
  const effectiveSheen = Math.min(0.46, palette.sheenIntensity * fabricPhysics.sheenMultiplier);
  const grainAlpha = (
    fabricPhysics.grainSlope * (palette.isDark ? 1.08 : palette.isVeryLight ? 0.85 : 1)
  ).toFixed(3);
  const renderWeavePattern = () => {
    switch (fabricType) {
      case 'cotton_twill':
        // Crisp 2x2 brushed chino twill with dual-tone warp sheen
        return (
          <pattern id={`${uid}_weave`} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M -1 5 L 5 -1 M 1 7 L 7 1" stroke={palette.textureStroke} strokeWidth="1.05" />
            <path d="M 0 6 L 6 0" stroke={palette.textureHighlight} strokeWidth="0.52" opacity="0.72" />
            <path d="M -1 2 L 2 -1 M 4 7 L 7 4" stroke={palette.textureStroke} strokeWidth="0.55" opacity="0.6" />
          </pattern>
        );
      case 'linen_summer':
        // Authentic organic Irish linen cross-slub with irregular thickened yarn flecks
        return (
          <pattern id={`${uid}_weave`} width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M 0 2.5 H 18 M 0 7.5 H 18 M 0 12.5 H 18 M 0 16 H 18" stroke={palette.textureStroke} strokeWidth="0.58" strokeDasharray="5 2 3 1.5" />
            <path d="M 2.5 0 V 18 M 8.5 0 V 18 M 14.5 0 V 18" stroke={palette.textureHighlight} strokeWidth="0.52" strokeDasharray="4 2 6 1" opacity="0.82" />
            <line x1="4" y1="5" x2="10" y2="5" stroke={palette.textureStroke} strokeWidth="1.05" opacity="0.62" />
            <line x1="11" y1="10.2" x2="16" y2="10.2" stroke={palette.textureStroke} strokeWidth="0.92" opacity="0.5" />
            <line x1="1" y1="14.2" x2="6.5" y2="14.2" stroke={palette.textureHighlight} strokeWidth="0.85" opacity="0.68" />
            <line x1="11.5" y1="2" x2="11.5" y2="6.5" stroke={palette.textureStroke} strokeWidth="0.8" opacity="0.46" />
          </pattern>
        );
      case 'gabardine_stretch':
        // Steep 63° silky cavalry twill with liquid diagonal highlight
        return (
          <pattern id={`${uid}_weave`} width="5" height="9" patternUnits="userSpaceOnUse">
            <path d="M -2 9 L 3.5 -1 M 2 10 L 7.5 0" stroke={palette.textureStroke} strokeWidth="0.72" />
            <path d="M -0.2 9 L 4.8 0" stroke={palette.textureHighlight} strokeWidth="0.45" opacity="0.92" />
          </pattern>
        );
      case 'tropical_light':
        // Breathable open hopsack weave with delicate woven pores
        return (
          <pattern id={`${uid}_weave`} width="5" height="5" patternUnits="userSpaceOnUse">
            <rect x="0.8" y="0.8" width="1.1" height="1.1" rx="0.2" fill={palette.textureStroke} opacity="0.7" />
            <rect x="3.2" y="3.2" width="1.1" height="1.1" rx="0.2" fill={palette.textureStroke} opacity="0.55" />
            <rect x="3.1" y="0.8" width="1.1" height="1.1" rx="0.2" fill={palette.textureHighlight} opacity="0.65" />
            <path d="M 0 2.5 H 5 M 2.5 0 V 5" stroke={palette.textureStroke} strokeWidth="0.28" opacity="0.45" />
          </pattern>
        );
      case 'wool_suiting':
      default:
        // Fine Super 130s worsted micro-herringbone twill with alternating light/shadow sheen
        return (
          <pattern id={`${uid}_weave`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 4 L 4 0 L 8 4 M 0 8 L 4 4 L 8 8" fill="none" stroke={palette.textureStroke} strokeWidth="0.62" />
            <path d="M 0 6 L 4 2 L 8 6" fill="none" stroke={palette.textureHighlight} strokeWidth="0.38" opacity="0.76" />
            <line x1="4" y1="0" x2="4" y2="8" stroke={palette.textureStroke} strokeWidth="0.24" opacity="0.4" />
          </pattern>
        );
    }
  };

  return (
    <defs>
      {/* Soft Gaussian Blur Filters for Natural Draped Cloth Shadows */}
      <filter id={`${uid}_blurXs`} x="-15%" y="-15%" width="130%" height="130%">
        <feGaussianBlur stdDeviation="1.35" />
      </filter>
      <filter id={`${uid}_blurSm`} x="-25%" y="-25%" width="150%" height="150%">
        <feGaussianBlur stdDeviation="2.6" />
      </filter>
      <filter id={`${uid}_blurMd`} x="-35%" y="-35%" width="170%" height="170%">
        <feGaussianBlur stdDeviation="4.4" />
      </filter>
      {/* Procedural Organic Micro-Grain modulated by fabric material physics */}
      <filter id={`${uid}_clothGrain`} x="0%" y="0%" width="100%" height="100%">
        <feTurbulence
          type="fractalNoise"
          baseFrequency={fabricType === 'linen_summer' ? '0.68 0.96' : '0.92'}
          numOctaves="2"
          stitchTiles="stitch"
          result="noise"
        />
        <feColorMatrix type="saturate" values="0" in="noise" result="gray" />
        <feComponentTransfer in="gray" result="soft">
          <feFuncA type="linear" slope={grainAlpha} />
        </feComponentTransfer>
      </filter>

      {renderWeavePattern()}

      {/* Savile-Row Bemberg Cupro Silk diagonal twill pattern (used in Interior Cutaway) */}
      <pattern id={`${uid}_bembergSilk`} width="7" height="7" patternUnits="userSpaceOnUse">
        <rect width="7" height="7" fill={palette.silkLining} fillOpacity="0.34" />
        <path
          d="M -1 6 L 6 -1 M 1 8 L 8 1"
          stroke={palette.silkLiningAccent}
          strokeWidth="0.65"
          opacity="0.36"
        />
        <path
          d="M 0 7 L 7 0"
          stroke="#FFFFFF"
          strokeWidth="0.45"
          opacity="0.32"
        />
      </pattern>

      <linearGradient id={`${uid}_bembergSheen`} x1="12%" y1="0%" x2="88%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
        <stop offset="38%" stopColor={palette.silkLining} stopOpacity="0.16" />
        <stop offset="72%" stopColor={palette.silkLiningAccent} stopOpacity="0.12" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
      </linearGradient>

      {/* Interior curtain striped satin lining */}
      <pattern id={`${uid}_curtainStripes`} width="5" height="8" patternUnits="userSpaceOnUse">
        <line
          x1="2"
          y1="0"
          x2="2"
          y2="8"
          stroke={palette.liningDark}
          strokeWidth="1.15"
          opacity="0.55"
        />
      </pattern>

      {/* Ribbed dress sock texture for cropped hem */}
      <pattern id={`${uid}_sockRib`} width="3" height="6" patternUnits="userSpaceOnUse">
        <line x1="1.2" y1="0" x2="1.2" y2="6" stroke="rgba(255,255,255,0.12)" strokeWidth="0.7" />
      </pattern>

      <clipPath id={`${uid}_bodyClip`}>
        <path d={pantsBodyPath} />
      </clipPath>
      <clipPath id={`${uid}_leftHalfClip`}>
        <rect x="0" y="0" width={cx} height={PANTS_CANVAS_HEIGHT} />
      </clipPath>
      <clipPath id={`${uid}_rightHalfClip`}>
        <rect x={cx} y="0" width={PANTS_CANVAS_WIDTH - cx} height={PANTS_CANVAS_HEIGHT} />
      </clipPath>

      {/* Seamless cross-fade masks eliminate ANY horizontal line between pelvis and legs */}
      <linearGradient
        id={`${uid}_pelvisFadeGrad`}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1={crotchY - 36}
        x2="0"
        y2={crotchY + 28}
      >
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#000000" />
      </linearGradient>
      <mask id={`${uid}_pelvisMask`}>
        <rect x="0" y="0" width={PANTS_CANVAS_WIDTH} height={PANTS_CANVAS_HEIGHT} fill={`url(#${uid}_pelvisFadeGrad)`} />
      </mask>

      <linearGradient
        id={`${uid}_legsFadeGrad`}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1={crotchY - 36}
        x2="0"
        y2={crotchY + 28}
      >
        <stop offset="0%" stopColor="#000000" />
        <stop offset="100%" stopColor="#FFFFFF" />
      </linearGradient>
      <mask id={`${uid}_legsMask`}>
        <rect x="0" y="0" width={PANTS_CANVAS_WIDTH} height={PANTS_CANVAS_HEIGHT} fill={`url(#${uid}_legsFadeGrad)`} />
      </mask>

      {/* Upper Pelvis Asymmetric 35° Key-Light Cylindrical Wrap + Warm Bounce Fill */}
      <linearGradient
        id={`${uid}_pelvisHoriz`}
        gradientUnits="userSpaceOnUse"
        x1={leftLegMinX - 4}
        y1="0"
        x2={rightLegMaxX + 4}
        y2="0"
      >
        <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.44" />
        <stop offset="12%" stopColor={palette.shadeColor} stopOpacity="0.18" />
        <stop offset="31%" stopColor={palette.highlightColor} stopOpacity={effectiveSheen * 1.12} />
        <stop offset="49%" stopColor={palette.litBase} stopOpacity="0" />
        <stop offset="65%" stopColor={palette.highlightColor} stopOpacity={effectiveSheen * 0.84} />
        <stop offset="86%" stopColor={palette.shadeColor} stopOpacity="0.24" />
        <stop offset="95%" stopColor={palette.bounceFill} stopOpacity="0.18" />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.46" />
      </linearGradient>

      {/* Per-Leg Directional 35° Sculpted Cylindrical Wraps (Key-light left-front, warm bounce right-flank) */}
      <linearGradient
        id={`${uid}_leftLegCyl`}
        gradientUnits="userSpaceOnUse"
        x1={leftLegMinX}
        y1="0"
        x2={cx}
        y2="0"
      >
        <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.42" />
        <stop offset="14%" stopColor={palette.shadeColor} stopOpacity="0.14" />
        <stop offset="41%" stopColor={palette.highlightColor} stopOpacity={effectiveSheen * 1.16} />
        <stop offset="64%" stopColor={palette.litBase} stopOpacity="0" />
        <stop offset="82%" stopColor={palette.shadeColor} stopOpacity="0.24" />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.54" />
      </linearGradient>

      <linearGradient
        id={`${uid}_rightLegCyl`}
        gradientUnits="userSpaceOnUse"
        x1={cx}
        y1="0"
        x2={rightLegMaxX}
        y2="0"
      >
        <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.52" />
        <stop offset="20%" stopColor={palette.shadeColor} stopOpacity="0.2" />
        <stop offset="46%" stopColor={palette.highlightColor} stopOpacity={effectiveSheen * 1.02} />
        <stop offset="72%" stopColor={palette.litBase} stopOpacity="0" />
        <stop offset="88%" stopColor={palette.bounceFill} stopOpacity="0.2" />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.44" />
      </linearGradient>

      {/* Side-profile directional studio wrap */}
      <linearGradient
        id={`${uid}_sideCyl`}
        gradientUnits="userSpaceOnUse"
        x1="84"
        y1="0"
        x2="196"
        y2="0"
      >
        <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0.48" />
        <stop offset="22%" stopColor={palette.shadeColor} stopOpacity="0.18" />
        <stop offset="56%" stopColor={palette.highlightColor} stopOpacity={effectiveSheen * 1.12} />
        <stop offset="82%" stopColor={palette.bounceFill} stopOpacity="0.18" />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.34" />
      </linearGradient>

      {/* Overhead 35° Softbox Studio Key-Glow */}
      <linearGradient id={`${uid}_studioGlow`} x1="14%" y1="0%" x2="86%" y2="100%">
        <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={effectiveSheen * 0.68} />
        <stop offset="44%" stopColor={palette.litBase} stopOpacity="0" />
        <stop offset="84%" stopColor={palette.shadeColor} stopOpacity="0.12" />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.24" />
      </linearGradient>

      {/* Vertical ambient gravity weight fade toward hem */}
      <linearGradient
        id={`${uid}_hemWeightGrad`}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1={hemY - 64}
        x2="0"
        y2={hemY + 4}
      >
        <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity="0" />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.24" />
      </linearGradient>

      {/* Knee specular sheen modulated by fabric physics */}
      <radialGradient id={`${uid}_kneeGlow`} cx="46%" cy="44%" r="54%">
        <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={Math.min(0.42, (palette.isDark ? 0.25 : 0.32) * fabricPhysics.sheenMultiplier)} />
        <stop offset="100%" stopColor={palette.highlightColor} stopOpacity="0" />
      </radialGradient>

      {/* Anatomical Back-View Seat Volume Glow */}
      <radialGradient id={`${uid}_seatVolumeGlow`} cx="48%" cy="42%" r="54%">
        <stop offset="0%" stopColor={palette.highlightColor} stopOpacity={Math.min(0.36, (palette.isDark ? 0.22 : 0.28) * fabricPhysics.sheenMultiplier)} />
        <stop offset="68%" stopColor={palette.litBase} stopOpacity="0" />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0.18" />
      </radialGradient>

      {/* Fork/crotch depth occlusion */}
      <radialGradient id={`${uid}_crotchShadow`} cx="50%" cy="32%" r="60%">
        <stop offset="0%" stopColor={palette.deepShadeColor} stopOpacity={palette.isDark ? 0.62 : 0.34} />
        <stop offset="100%" stopColor={palette.deepShadeColor} stopOpacity="0" />
      </radialGradient>

      {/* Interior hollow waistband curtain shading */}
      <linearGradient id={`${uid}_curtainGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor={palette.liningDark} />
        <stop offset="35%" stopColor={palette.liningLight} />
        <stop offset="100%" stopColor={palette.liningDark} />
      </linearGradient>

      {/* Walnut wood hanger gradient */}
      <linearGradient id={`${uid}_walnut`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#8E5A36" />
        <stop offset="35%" stopColor="#633C22" />
        <stop offset="72%" stopColor="#462814" />
        <stop offset="100%" stopColor="#2C170B" />
      </linearGradient>

      {/* Brushed brass hardware gradient */}
      <linearGradient id={`${uid}_brassMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F5E1A4" />
        <stop offset="36%" stopColor="#C59846" />
        <stop offset="72%" stopColor="#8B6323" />
        <stop offset="100%" stopColor="#E6C87A" />
      </linearGradient>
      <linearGradient id={`${uid}_silverMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F8FAFC" />
        <stop offset="38%" stopColor="#CBD5E1" />
        <stop offset="72%" stopColor="#64748B" />
        <stop offset="100%" stopColor="#E2E8F0" />
      </linearGradient>
      <linearGradient id={`${uid}_goldMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="40%" stopColor="#D4A646" />
        <stop offset="78%" stopColor="#92681F" />
        <stop offset="100%" stopColor="#FDE68A" />
      </linearGradient>
      <linearGradient id={`${uid}_gunmetalMetal`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#94A3B8" />
        <stop offset="48%" stopColor="#334155" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>

      {/* Chrome hook */}
      <linearGradient id={`${uid}_chromeHook`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#64748B" />
        <stop offset="40%" stopColor="#F8FAFC" />
        <stop offset="75%" stopColor="#94A3B8" />
        <stop offset="100%" stopColor="#334155" />
      </linearGradient>

      {/* Belt textures */}
      <pattern id={`${uid}_beltWoven`} width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M 0 3 L 3 0 L 6 3 L 3 6 Z" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.9" />
        <path d="M 0 0 L 6 6 M 6 0 L 0 6" stroke="rgba(0,0,0,0.34)" strokeWidth="0.7" />
      </pattern>
      <pattern id={`${uid}_beltSuede`} width="5" height="5" patternUnits="userSpaceOnUse">
        <circle cx="1.2" cy="1.4" r="0.55" fill="rgba(255,255,255,0.16)" />
        <circle cx="3.6" cy="3.8" r="0.55" fill="rgba(0,0,0,0.22)" />
      </pattern>

      {/* Marbled horn button radial gradient */}
      <radialGradient id={`${uid}_btnGrad`} cx="35%" cy="28%" r="72%">
        <stop offset="0%" stopColor={palette.buttonHighlight} />
        <stop offset="56%" stopColor={palette.buttonFill} />
        <stop offset="100%" stopColor={palette.buttonRim} />
      </radialGradient>

      {/* Museum-calf burnished Oxford shoe leather */}
      <linearGradient id={`${uid}_shoeLeather`} x1="10%" y1="0%" x2="90%" y2="100%">
        <stop offset="0%" stopColor={viewSide === 'side' ? '#583A26' : '#4C3120'} />
        <stop offset="32%" stopColor="#342015" />
        <stop offset="72%" stopColor="#1C110B" />
        <stop offset="100%" stopColor="#0A0604" />
      </linearGradient>
      <linearGradient id={`${uid}_shoeShine`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF7EA" stopOpacity="0.42" />
        <stop offset="42%" stopColor="#FFF7EA" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>

      {/* Studio Floor Drop Shadow */}
      <radialGradient id={`${uid}_floorShadow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#0F172A" stopOpacity="0.95" />
        <stop offset="56%" stopColor="#0F172A" stopOpacity="0.36" />
        <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
      </radialGradient>

      {/* Bespoke Atelier Spotlight Halo (lifts dark/navy cloth cleanly from backdrop) */}
      <radialGradient id={`${uid}_atelierHalo`} cx="50%" cy="40%" r="48%">
        <stop offset="0%" stopColor="#E6CFA3" stopOpacity={palette.isDark ? '0.20' : '0.13'} />
        <stop offset="46%" stopColor="#C4A265" stopOpacity={palette.isDark ? '0.07' : '0.04'} />
        <stop offset="82%" stopColor="#C4A265" stopOpacity="0" />
        <stop offset="100%" stopColor="#C4A265" stopOpacity="0" />
      </radialGradient>

      {/* Delicate Studio Horizon & Pedestal Shimmer */}
      <linearGradient id={`${uid}_pedestalLine`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#C4A265" stopOpacity="0" />
        <stop offset="22%" stopColor="#C4A265" stopOpacity="0.36" />
        <stop offset="50%" stopColor="#D9BE89" stopOpacity="0.58" />
        <stop offset="78%" stopColor="#C4A265" stopOpacity="0.36" />
        <stop offset="100%" stopColor="#C4A265" stopOpacity="0" />
      </linearGradient>

      {/* Couture Hang-Tag Royal Petrol Cardstock */}
      <linearGradient id={`${uid}_hangTagGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1B5660" />
        <stop offset="65%" stopColor="#123D45" />
        <stop offset="100%" stopColor="#0B292F" />
      </linearGradient>
    </defs>
  );
};

/**
 * Shared render core for a single trouser SVG (used by main view AND dual front+back mode)
 */
interface SinglePantsCanvasProps {
  uid: string;
  viewSide: PantsPreviewViewSide;
  d: ReturnType<typeof normalizePantsDesign>;
  measurements?: Partial<PantsMeasurements> | null;
  palette: PantsPalette;
  fabricPhysics: PantsFabricPhysics;
  dims: PantsDimensions;
  refDims: PantsDimensions;
  viewBox: [number, number, number, number];
  compact?: boolean;
  isLoupeClone?: boolean;
  showHanger: boolean;
  showShoes: boolean;
  showMeasurements: boolean;
  showCutCompare: boolean;
  showHotspots: boolean;
  showLining: boolean;
  showStudioControls: boolean;
  zoom: PantsPreviewZoom;
  svgRef?: React.Ref<SVGSVGElement>;
  onZoneZoom?: (target: PantsPreviewZoom) => void;
  includeDataAttrs?: boolean;
  className?: string;
}

const SinglePantsCanvas: React.FC<SinglePantsCanvasProps> = ({
  uid,
  viewSide,
  d,
  measurements,
  palette,
  fabricPhysics,
  dims,
  refDims,
  viewBox,
  compact = false,
  isLoupeClone = false,
  showHanger,
  showShoes,
  showMeasurements,
  showCutCompare,
  showHotspots,
  showLining,
  showStudioControls,
  zoom,
  svgRef,
  onZoneZoom,
  includeDataAttrs = true,
  className,
}) => {
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const cx = PANTS_CENTER_X;
  const waistTop = viewSide === 'back' ? dims.waistTopBack : dims.waistTopFront;
  const waistBottom = waistTop + dims.waistHeight;
  const { hipY, crotchY, kneeY, calfY, hemY } = dims;
  const wL = cx - dims.waistHalf;
  const wR = cx + dims.waistHalf;
  const hL = cx - dims.hipHalf;
  const hR = cx + dims.hipHalf;

  const pantsBodyPath = useMemo(
    () => (viewSide === 'side' ? '' : buildPantsBodyPath(dims, viewSide, cx)),
    [dims, viewSide, cx]
  );

  const waistbandPath = useMemo(
    () => (viewSide === 'side' ? '' : buildWaistbandPath(dims, viewSide, cx)),
    [dims, viewSide, cx]
  );

  const sideGeo = useMemo(
    () => buildSideProfileGeometry(dims, d),
    [dims, d.hemStyle, d.pocketStyle, d.pleatStyle]
  );

  const liningGeo = useMemo(
    () => (showLining && !compact ? buildInteriorLiningGeometry(dims, viewSide, sideGeo, cx) : null),
    [showLining, compact, dims, viewSide, sideGeo, cx]
  );

  const ghostPath = useMemo(() => {
    if (!showCutCompare || viewSide === 'side' || dims.canonicalCut === 'regular_fit') {
      return '';
    }
    return buildPantsBodyPath(refDims, viewSide, cx);
  }, [showCutCompare, viewSide, dims.canonicalCut, refDims, cx]);

  const leftLegMinX = cx - Math.max(dims.hipHalf, dims.thighOuterX, dims.hemOuterX) - 4;
  const rightLegMaxX = cx + Math.max(dims.hipHalf, dims.thighOuterX, dims.hemOuterX) + 4;
  const leftLegMidBot = cx - (dims.hemOuterX + dims.hemInnerX) / 2;
  const rightLegMidBot = cx + (dims.hemOuterX + dims.hemInnerX) / 2;

  const leftCreaseXTop = cx - dims.hipHalf * 0.44;
  const leftCreaseXMid = cx - (dims.kneeOuterX + dims.kneeInnerX) / 2;
  const leftCreaseXBot = leftLegMidBot;
  const rightCreaseXTop = cx + dims.hipHalf * 0.44;
  const rightCreaseXMid = cx + (dims.kneeOuterX + dims.kneeInnerX) / 2;
  const rightCreaseXBot = rightLegMidBot;

  const activeBelt = useMemo(
    () => PANTS_BELT_STYLES.find((b) => b.id === d.beltStyle) || PANTS_BELT_STYLES[0],
    [d.beltStyle]
  );
  const buckleGradId =
    activeBelt.buckleType === 'gold'
      ? `${uid}_goldMetal`
      : activeBelt.buckleType === 'brass'
      ? `${uid}_brassMetal`
      : activeBelt.buckleType === 'gunmetal'
      ? `${uid}_gunmetalMetal`
      : `${uid}_silverMetal`;

  const resolvedWaistStyle =
    d.waistStyle ||
    (d.waistClosureStyle === 'side_adjusters'
      ? 'side_adjusters'
      : d.waistClosureStyle === 'elastic_drawstring'
      ? 'elastic_waist'
      : d.waistClosureStyle === 'belt_loops_zip'
      ? 'belt_loops'
      : 'extended_tab');

  const hasBeltLoops =
    resolvedWaistStyle === 'belt_loops' ||
    (resolvedWaistStyle === 'extended_tab' && activeBelt.id !== 'none');
  const showBelt = activeBelt.id !== 'none' && resolvedWaistStyle !== 'elastic_waist';

  const unitLabel = measurements?.unit === 'inch' ? '"' : 'سم';
  const fmt = (val?: number) => (val ? `${val} ${unitLabel}` : '');

  const hotspots = useMemo(
    () => getHotspotPins(viewSide, dims, d, sideGeo, cx),
    [viewSide, dims, d.pocketStyle, sideGeo, cx]
  );

  // Reusable 4-hole marbled horn button with beveled double rim, lathe groove & pearl glint
  const renderHornButton = (x: number, y: number, r = 3.2) => (
    <g>
      <circle cx={x + 0.55} cy={y + 0.9} r={r + 0.45} fill="rgba(0,0,0,0.38)" filter={`url(#${uid}_blurXs)`} opacity="0.6" />
      <circle cx={x} cy={y} r={r} fill={`url(#${uid}_btnGrad)`} stroke={palette.buttonRim} strokeWidth="0.68" />
      <circle cx={x} cy={y} r={r * 0.72} fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth="0.45" />
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke="rgba(255,255,255,0.26)" strokeWidth="0.38" />
      {/* Subtle natural buffalo-horn marbling swirl */}
      <path
        d={`M ${x - r * 0.55} ${y + r * 0.15} Q ${x - r * 0.08} ${y - r * 0.42}, ${x + r * 0.48} ${y - r * 0.18}`}
        fill="none"
        stroke="rgba(255,244,224,0.24)"
        strokeWidth="0.52"
        strokeLinecap="round"
      />
      {/* 4 micro pinholes & cross-thread */}
      {[
        [-0.28, -0.28],
        [0.28, -0.28],
        [-0.28, 0.28],
        [0.28, 0.28],
      ].map(([ox, oy], idx) => (
        <circle key={idx} cx={x + r * ox} cy={y + r * oy} r={Math.max(0.32, r * 0.1)} fill="rgba(0,0,0,0.58)" />
      ))}
      <path
        d={`M ${x - r * 0.28} ${y - r * 0.28} L ${x + r * 0.28} ${y + r * 0.28} M ${x + r * 0.28} ${y - r * 0.28} L ${x - r * 0.28} ${y + r * 0.28}`}
        stroke={palette.buttonThread}
        strokeWidth="0.52"
        strokeLinecap="round"
        opacity="0.82"
      />
      <circle cx={x - r * 0.34} cy={y - r * 0.34} r={r * 0.18} fill="#FFFFFF" opacity="0.52" />
    </g>
  );

  // Turned Walnut & Brushed-Brass Clamp Hanger (with single centered clamp on side view)
  const renderHanger = (targetWaistTop: number, leftX: number, rightX: number) => {
    if (!showHanger || compact) return null;
    const isSide = viewSide === 'side';
    const barHalf = isSide
      ? Math.max(36, Math.min(46, (rightX - leftX) * 0.56))
      : Math.max(46, Math.min(84, (rightX - leftX) * 0.56 + 10));
    const barY = targetWaistTop - 12;
    const clampPositions = isSide
      ? [cx]
      : [
          leftX + Math.min(20, (rightX - leftX) * 0.2),
          rightX - Math.min(20, (rightX - leftX) * 0.2),
        ];

    return (
      <g>
        {/* Brushed-chrome swivel hook & brass collar nut */}
        <path
          d={`M ${cx} ${barY - 2} L ${cx} ${barY - 9} C ${cx} ${barY - 13.5}, ${cx + 7.5} ${barY - 16}, ${cx + 7} ${barY - 21.5} C ${cx + 6.4} ${barY - 26.2}, ${cx - 5.2} ${barY - 26.2}, ${cx - 4.8} ${barY - 20.4}`}
          fill="none"
          stroke={`url(#${uid}_chromeHook)`}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <rect x={cx - 4.4} y={barY - 4.2} width="8.8" height="2.6" rx="1" fill={`url(#${uid}_brassMetal)`} />
        <ellipse cx={cx} cy={barY - 1.8} rx="5" ry="1.8" fill="#5A371E" opacity="0.7" />

        {/* Soft ambient shadow under walnut bar */}
        <rect x={cx - barHalf} y={barY + 3.2} width={barHalf * 2} height="7" rx="3" fill="rgba(0,0,0,0.22)" filter={`url(#${uid}_blurXs)`} />

        {/* Turned walnut bar */}
        <rect x={cx - barHalf} y={barY - 2.5} width={barHalf * 2} height="8" rx="3.2" fill={`url(#${uid}_walnut)`} stroke="#2A160B" strokeWidth="0.65" />
        {/* Delicate diagonal wood grain & specular ridge */}
        <path d={`M ${cx - barHalf + 6} ${barY - 0.5} H ${cx + barHalf - 6}`} stroke="rgba(255,224,188,0.28)" strokeWidth="0.85" strokeLinecap="round" />
        <path d={`M ${cx - barHalf + 14} ${barY + 2} Q ${cx - barHalf * 0.35} ${barY + 0.8}, ${cx + 8} ${barY + 2.4} T ${cx + barHalf - 16} ${barY + 1.8}`} stroke="rgba(25,12,5,0.26)" strokeWidth="0.55" fill="none" />
        <path d={`M ${cx - barHalf + 10} ${barY + 3.5} Q ${cx} ${barY + 2.6}, ${cx + barHalf - 12} ${barY + 3.6}`} stroke="rgba(0,0,0,0.32)" strokeWidth="0.65" fill="none" />
        {/* Brass end-ferrule caps */}
        <rect x={cx - barHalf} y={barY - 2.2} width="3.8" height="7.4" rx="1.6" fill={`url(#${uid}_brassMetal)`} opacity="0.92" />
        <rect x={cx + barHalf - 3.8} y={barY - 2.2} width="3.8" height="7.4" rx="1.6" fill={`url(#${uid}_brassMetal)`} opacity="0.92" />
        {/* Engraved miniature gold maison nameplate on turned walnut bar */}
        {!isSide && (
          <g opacity="0.88">
            <rect
              x={cx - 12}
              y={barY - 0.6}
              width="24"
              height="4.4"
              rx="1.1"
              fill="#2B160B"
              stroke="#C4A265"
              strokeWidth="0.38"
            />
            <text
              x={cx}
              y={barY + 2.75}
              textAnchor="middle"
              fill="#E8CFA0"
              fontSize="3.4"
              fontWeight="700"
              letterSpacing="0.4"
            >
              GHURZA
            </text>
          </g>
        )}

        {/* Brass wire stems & felt-lined chamfered clamps */}
        {clampPositions.map((clx, idx) => (
          <g key={idx}>
            <rect x={clx - 7.8} y={targetWaistTop - 0.4} width="15.6" height="10.4" rx="2.4" fill="rgba(0,0,0,0.3)" filter={`url(#${uid}_blurXs)`} />
            <line x1={clx} y1={barY + 5} x2={clx} y2={targetWaistTop - 0.6} stroke={`url(#${uid}_brassMetal)`} strokeWidth="2.1" />
            <rect x={clx - 6.8} y={targetWaistTop - 1.8} width="13.6" height="9.4" rx="2.2" fill={`url(#${uid}_walnut)`} stroke="#241309" strokeWidth="0.6" />
            {/* Thin dark felt lining peeking below wood jaw */}
            <rect x={clx - 6.4} y={targetWaistTop + 6.4} width="12.8" height="1.4" rx="0.6" fill="#1C1917" />
            <rect x={clx - 5.2} y={targetWaistTop - 0.3} width="10.4" height="3.1" rx="1" fill={`url(#${uid}_brassMetal)`} />
            <circle cx={clx} cy={targetWaistTop + 4.4} r="1.2" fill={`url(#${uid}_brassMetal)`} />
            <line x1={clx - 0.8} y1={targetWaistTop + 4.4} x2={clx + 0.8} y2={targetWaistTop + 4.4} stroke="#5B3D12" strokeWidth="0.45" />
          </g>
        ))}

        {/* Signature Bespoke Maison Hang-Tag dangling gracefully on gold silk cord (left tip for asymmetric RTL balance) */}
        {!isSide && !isLoupeClone && (() => {
          const anchorX = cx - barHalf + 2;
          const anchorY = barY + 5.2;
          return (
            <g transform={`translate(${anchorX}, ${anchorY}) rotate(-11)`}>
              {/* Gold silk braided cord */}
              <path
                d="M 0 0 Q -2.2 6, 1.5 13"
                fill="none"
                stroke="#C4A265"
                strokeWidth="0.65"
                strokeLinecap="round"
              />
              {/* Soft cast shadow */}
              <rect
                x="-6.6"
                y="13.2"
                width="16.2"
                height="24.2"
                rx="2"
                fill="rgba(0,0,0,0.22)"
                filter={`url(#${uid}_blurXs)`}
              />
              {/* Chamfered royal-petrol hang-tag card */}
              <path
                d="M -4 12 L 7 12 L 9.5 15 L 9.5 35.2 Q 9.5 36.8, 7.9 36.8 L -4.9 36.8 Q -6.5 36.8, -6.5 35.2 L -6.5 15 Z"
                fill={`url(#${uid}_hangTagGrad)`}
                stroke="#C4A265"
                strokeWidth="0.6"
              />
              {/* Inner antique-gold hairline border */}
              <rect
                x="-4.6"
                y="15.8"
                width="12.2"
                height="19"
                rx="1"
                fill="none"
                stroke="#D9BE89"
                strokeWidth="0.32"
                opacity="0.72"
              />
              {/* Brass eyelet grommet */}
              <circle cx="1.5" cy="14" r="1.25" fill="#0B292F" stroke="#E6C87A" strokeWidth="0.55" />
              {/* Embossed Ghorzah signature */}
              <text
                x="1.5"
                y="25.2"
                textAnchor="middle"
                fill="#F7EEDB"
                fontSize="4.6"
                fontWeight="700"
              >
                غُرزة
              </text>
              <line x1="-2.2" y1="27.8" x2="5.2" y2="27.8" stroke="#C4A265" strokeWidth="0.35" opacity="0.75" />
              <text
                x="1.5"
                y="32"
                textAnchor="middle"
                fill="#D9BE89"
                fontSize="2.55"
                fontWeight="600"
                letterSpacing="0.3"
              >
                ATELIER
              </text>
            </g>
          );
        })()}
      </g>
    );
  };

  // Bespoke Oxford Shoes (Front/Back View)
  const renderFrontBackShoes = () => {
    if (!showShoes || compact || viewSide === 'side') return null;
    const isCropped = d.hemStyle === 'cropped_hem';
    const shoeBaseY = isCropped ? Math.min(402, hemY + 34) : Math.min(402, hemY + 20);
    const leftX = leftLegMidBot;
    const rightX = rightLegMidBot;
    const shoeW = Math.max(20, (dims.hemOuterX - dims.hemInnerX) * 0.44);

    return (
      <g>
        {[{ x: leftX, dir: -1 }, { x: rightX, dir: 1 }].map((leg, i) => {
          const sx = leg.x;
          const sockTop = hemY - 6;
          return (
            <g key={i}>
              {/* Ribbed dress sock visible on cropped hem */}
              {isCropped && (
                <g>
                  <path
                    d={`M ${sx - shoeW * 0.56} ${sockTop} L ${sx + shoeW * 0.56} ${sockTop} L ${sx + shoeW * 0.52} ${shoeBaseY - 8} L ${sx - shoeW * 0.52} ${shoeBaseY - 8} Z`}
                    fill="#1C2430"
                  />
                  <path
                    d={`M ${sx - shoeW * 0.56} ${sockTop} L ${sx + shoeW * 0.56} ${sockTop} L ${sx + shoeW * 0.52} ${shoeBaseY - 8} L ${sx - shoeW * 0.52} ${shoeBaseY - 8} Z`}
                    fill={`url(#${uid}_sockRib)`}
                  />
                </g>
              )}

              {/* Ground contact shadow */}
              <ellipse
                cx={sx + leg.dir * 3}
                cy={shoeBaseY + 2}
                rx={shoeW * 0.96}
                ry="4.2"
                fill="rgba(0,0,0,0.34)"
                filter={`url(#${uid}_blurSm)`}
              />

              {/* Oxford shoe silhouette */}
              <path
                d={`
                  M ${sx - shoeW * 0.62} ${shoeBaseY - 14}
                  C ${sx - shoeW * 0.72} ${shoeBaseY - 4}, ${sx - shoeW * 0.88 + leg.dir * 2} ${shoeBaseY - 1}, ${sx - shoeW * 0.72 + leg.dir * 3} ${shoeBaseY + 1.5}
                  Q ${sx + leg.dir * 4} ${shoeBaseY + 4.4}, ${sx + shoeW * 0.76 + leg.dir * 5} ${shoeBaseY + 1.2}
                  C ${sx + shoeW * 0.92 + leg.dir * 4} ${shoeBaseY - 2.4}, ${sx + shoeW * 0.68} ${shoeBaseY - 8.5}, ${sx + shoeW * 0.6} ${shoeBaseY - 14}
                  Z
                `}
                fill={`url(#${uid}_shoeLeather)`}
                stroke="#0F0906"
                strokeWidth="0.65"
              />
              {/* Goodyear welt stitching rim */}
              <path
                d={`M ${sx - shoeW * 0.66 + leg.dir * 2.5} ${shoeBaseY - 0.8} Q ${sx + leg.dir * 4} ${shoeBaseY + 2.2}, ${sx + shoeW * 0.72 + leg.dir * 4.5} ${shoeBaseY - 0.8}`}
                fill="none"
                stroke="#9C7A54"
                strokeWidth="0.65"
                strokeDasharray="1.8 1.4"
                opacity="0.72"
              />
              {/* Delicate Oxford cap-toe stitch line */}
              <path
                d={`M ${sx - shoeW * 0.56 + leg.dir * 2.5} ${shoeBaseY - 7.8} Q ${sx + leg.dir * 4} ${shoeBaseY - 9.8}, ${sx + shoeW * 0.62 + leg.dir * 4} ${shoeBaseY - 7.8}`}
                fill="none"
                stroke="#8D6E4C"
                strokeWidth="0.48"
                strokeDasharray="1.1 1.1"
                opacity="0.58"
              />
              {/* Subtle lace eyelets */}
              {[-2.2, 0.2, 2.6].map((oy, oIdx) => (
                <circle
                  key={oIdx}
                  cx={sx + leg.dir * 1.5 + (oIdx - 1) * 1.8}
                  cy={shoeBaseY - 12.2 + oy * 0.35}
                  r="0.55"
                  fill="#6E553C"
                  opacity="0.6"
                />
              ))}
              {/* Toe cap polish sheen */}
              <ellipse
                cx={sx + leg.dir * 5}
                cy={shoeBaseY - 6.2}
                rx={shoeW * 0.42}
                ry="3.4"
                fill={`url(#${uid}_shoeShine)`}
              />
            </g>
          );
        })}
      </g>
    );
  };

  // Bespoke Oxford Shoe (Side Profile View)
  const renderSideShoe = () => {
    if (!showShoes || compact) return null;
    const isCropped = d.hemStyle === 'cropped_hem';
    const baseY = sideGeo.shoeBaseY;
    const heelX = sideGeo.backHemX - 4;
    const toeX = sideGeo.shoeToeX;
    const instepX = sideGeo.frontHemX + 3;

    return (
      <g>
        {/* Ribbed sock on cropped hem */}
        {isCropped && (
          <g>
            <path
              d={`M ${sideGeo.backHemX + 3} ${hemY - 4} L ${sideGeo.frontHemX - 3} ${hemY - 4} L ${sideGeo.frontHemX - 1} ${baseY - 14} L ${sideGeo.backHemX + 4} ${baseY - 14} Z`}
              fill="#1C2430"
            />
            <path
              d={`M ${sideGeo.backHemX + 3} ${hemY - 4} L ${sideGeo.frontHemX - 3} ${hemY - 4} L ${sideGeo.frontHemX - 1} ${baseY - 14} L ${sideGeo.backHemX + 4} ${baseY - 14} Z`}
              fill={`url(#${uid}_sockRib)`}
            />
          </g>
        )}

        {/* Shoe ground contact shadow */}
        <ellipse
          cx={(heelX + toeX) / 2 + 2}
          cy={baseY + 2.5}
          rx={(toeX - heelX) * 0.56}
          ry="4.8"
          fill="rgba(0,0,0,0.34)"
          filter={`url(#${uid}_blurSm)`}
        />

        {/* Side profile Oxford leather upper */}
        <path
          d={`
            M ${heelX + 2} ${baseY - 22}
            C ${heelX - 2} ${baseY - 12}, ${heelX} ${baseY - 2}, ${heelX + 2} ${baseY}
            L ${heelX + 21} ${baseY}
            L ${heelX + 23} ${baseY - 2.6}
            Q ${(heelX + toeX) / 2 + 8} ${baseY - 1}, ${toeX - 8} ${baseY}
            C ${toeX + 3} ${baseY}, ${toeX + 4} ${baseY - 6}, ${toeX - 6} ${baseY - 9.5}
            C ${toeX - 22} ${baseY - 13.5}, ${instepX + 8} ${baseY - 19}, ${instepX} ${baseY - 23}
            Z
          `}
          fill={`url(#${uid}_shoeLeather)`}
          stroke="#0A0604"
          strokeWidth="0.7"
        />
        {/* Stacked leather heel */}
        <rect x={heelX + 1.5} y={baseY - 5.5} width="19" height="5.5" rx="0.8" fill="#1E120C" />
        <line x1={heelX + 2} y1={baseY - 2.8} x2={heelX + 20} y2={baseY - 2.8} stroke="#6E4E34" strokeWidth="0.55" opacity="0.55" />
        {/* Goodyear welt */}
        <path
          d={`M ${heelX + 22} ${baseY - 2.5} L ${toeX - 4} ${baseY - 2.4}`}
          stroke="#A67E53"
          strokeWidth="0.75"
          strokeDasharray="2 1.4"
          opacity="0.75"
        />
        {/* Subtle laces & brass-dark eyelets */}
        <path
          d={`M ${instepX - 2} ${baseY - 20} L ${instepX + 6} ${baseY - 17} M ${instepX + 4} ${baseY - 18.5} L ${instepX + 11} ${baseY - 15.5}`}
          stroke="#3E2E24"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        {[
          { x: instepX - 1.5, y: baseY - 20 },
          { x: instepX + 2.5, y: baseY - 18.5 },
          { x: instepX + 6.5, y: baseY - 17 },
        ].map((pt, oIdx) => (
          <circle key={oIdx} cx={pt.x} cy={pt.y} r="0.62" fill="#8C6E4B" opacity="0.72" />
        ))}
        {/* Cap-toe brogue seam line */}
        <path
          d={`M ${toeX - 28} ${baseY - 11.8} Q ${toeX - 24} ${baseY - 6}, ${toeX - 21} ${baseY - 1.8}`}
          fill="none"
          stroke="#8D6E4C"
          strokeWidth="0.52"
          strokeDasharray="1.2 1.2"
          opacity="0.68"
        />
        {/* Vamp cap-toe shine */}
        <path
          d={`M ${toeX - 26} ${baseY - 11.5} Q ${toeX - 10} ${baseY - 11}, ${toeX - 3} ${baseY - 5.5} L ${toeX - 16} ${baseY - 4} Z`}
          fill={`url(#${uid}_shoeShine)`}
        />
      </g>
    );
  };

  // Front/Back Waistband interior curtain (when hanger is hidden)
  const renderWaistbandInterior = () => {
    if (showHanger) return null;
    const curtainDepth = 19;
    return (
      <g>
        <path
          d={`
            M ${wL + 1.5} ${waistTop + 3.2}
            Q ${cx} ${waistTop - curtainDepth}, ${wR - 1.5} ${waistTop + 3.2}
            Q ${cx} ${waistTop + 8.5}, ${wL + 1.5} ${waistTop + 3.2}
            Z
          `}
          fill={`url(#${uid}_curtainGrad)`}
          stroke={palette.subtleSeam}
          strokeWidth="0.65"
        />
        <path
          d={`
            M ${wL + 2.5} ${waistTop + 3}
            Q ${cx} ${waistTop - curtainDepth + 2}, ${wR - 2.5} ${waistTop + 3}
            Q ${cx} ${waistTop + 7.2}, ${wL + 2.5} ${waistTop + 3}
            Z
          `}
          fill={`url(#${uid}_curtainStripes)`}
        />
        {/* Gold satin piping along curtain edge */}
        <path
          d={`M ${wL + 4} ${waistTop + 2.8} Q ${cx} ${waistTop - curtainDepth + 3.5}, ${wR - 4} ${waistTop + 2.8}`}
          fill="none"
          stroke="#C5A059"
          strokeWidth="0.72"
          opacity="0.78"
        />
        {/* Subtle Savile-Row shirt-gripper rubber dots */}
        {[-36, -24, -12, 12, 24, 36].map((offset) => (
          <circle
            key={offset}
            cx={cx + offset}
            cy={waistTop - 4.2 + Math.abs(offset) * 0.08}
            r="0.75"
            fill={palette.isDark ? '#F1F5F9' : '#1E293B'}
            opacity="0.28"
          />
        ))}
        {/* Subtle interior French-bearer pearl button */}
        <circle
          cx={cx - 26}
          cy={waistTop - 2.8}
          r="2.1"
          fill="#EFE7D6"
          stroke="#A8844A"
          strokeWidth="0.4"
          opacity="0.82"
        />
        <circle cx={cx - 26.5} cy={waistTop - 3.2} r="0.32" fill="#5A4A38" opacity="0.7" />
        <circle cx={cx - 25.5} cy={waistTop - 2.4} r="0.32" fill="#5A4A38" opacity="0.7" />

        {/* Woven Ghorzah bespoke label — cleanly centered with corner gold bar-tacks */}
        <rect
          x={cx - 16}
          y={waistTop - 10.6}
          width="32"
          height="9.4"
          rx="1.3"
          fill="#1E2B33"
          stroke="#C4A265"
          strokeWidth="0.58"
        />
        {/* Corner golden hand-tacks */}
        <line x1={cx - 14.4} y1={waistTop - 9} x2={cx - 14.4} y2={waistTop - 2.8} stroke="#D9BE89" strokeWidth="0.5" opacity="0.82" />
        <line x1={cx + 14.4} y1={waistTop - 9} x2={cx + 14.4} y2={waistTop - 2.8} stroke="#D9BE89" strokeWidth="0.5" opacity="0.82" />
        <text
          x={cx}
          y={waistTop - 5.2}
          textAnchor="middle"
          fill="#F9F3E6"
          fontSize="4.9"
          fontWeight="700"
        >
          غُرزة
        </text>
        <text
          x={cx}
          y={waistTop - 2.1}
          textAnchor="middle"
          fill="#D9BE89"
          fontSize="2.25"
          fontWeight="600"
          letterSpacing="0.5"
        >
          BESPOKE
        </text>
      </g>
    );
  };

  // Burnished Leather / Suede / Woven Belt with punched holes, keeper loop & beveled buckle
  const renderBelt = () => {
    if (!showBelt || viewSide === 'side') return null;
    const beltTop = waistTop + 4.8;
    const beltH = 12.6;
    const loopPositions =
      viewSide === 'back'
        ? [wL + 11, cx - dims.waistHalf * 0.42, cx, cx + dims.waistHalf * 0.42, wR - 11]
        : [wL + 12, cx - dims.waistHalf * 0.46, cx + dims.waistHalf * 0.46, wR - 12];
    const beltDarkEdge = mixColors(activeBelt.colorHex || '#14161B', '#000000', 0.45);
    const stitchColor =
      activeBelt.id === 'leather_black' ? 'rgba(226,232,240,0.22)' : 'rgba(255,244,224,0.28)';

    return (
      <g>
        {/* Soft drop shadow underneath belt */}
        <path
          d={`M ${wL + 0.5} ${beltTop + beltH - 1} Q ${cx} ${beltTop + beltH + 3.8}, ${wR - 0.5} ${beltTop + beltH - 1} L ${wR - 0.5} ${beltTop + beltH + 2.8} Q ${cx} ${beltTop + beltH + 6.8}, ${wL + 0.5} ${beltTop + beltH + 2.8} Z`}
          fill="rgba(0,0,0,0.32)"
          filter={`url(#${uid}_blurXs)`}
        />

        {/* Leather/suede/woven belt strap */}
        <path
          d={`M ${wL - 0.4} ${beltTop} Q ${cx} ${beltTop + 2.8}, ${wR + 0.4} ${beltTop} L ${wR + 0.4} ${beltTop + beltH} Q ${cx} ${beltTop + beltH + 2.8}, ${wL - 0.4} ${beltTop + beltH} Z`}
          fill={activeBelt.colorHex}
          stroke={beltDarkEdge}
          strokeWidth="0.72"
        />
        {activeBelt.id === 'woven_navy' && (
          <path d={`M ${wL} ${beltTop} Q ${cx} ${beltTop + 2.8}, ${wR} ${beltTop} L ${wR} ${beltTop + beltH} Q ${cx} ${beltTop + beltH + 2.8}, ${wL} ${beltTop + beltH} Z`} fill={`url(#${uid}_beltWoven)`} />
        )}
        {activeBelt.id === 'suede_tan' && (
          <path d={`M ${wL} ${beltTop} Q ${cx} ${beltTop + 2.8}, ${wR} ${beltTop} L ${wR} ${beltTop + beltH} Q ${cx} ${beltTop + beltH + 2.8}, ${wL} ${beltTop + beltH} Z`} fill={`url(#${uid}_beltSuede)`} />
        )}

        {/* Top specular burnish & darker bottom bevel */}
        <path d={`M ${wL + 1.5} ${beltTop + 1.4} Q ${cx} ${beltTop + 4.2}, ${wR - 1.5} ${beltTop + 1.4}`} fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="1.25" />
        <path d={`M ${wL + 1.5} ${beltTop + beltH - 1.2} Q ${cx} ${beltTop + beltH + 1.6}, ${wR - 1.5} ${beltTop + beltH - 1.2}`} fill="none" stroke="rgba(0,0,0,0.34)" strokeWidth="1.35" />

        {/* Double-row saddle stitching */}
        <path d={`M ${wL + 3} ${beltTop + 2.3} Q ${cx} ${beltTop + 5.1}, ${wR - 3} ${beltTop + 2.3}`} fill="none" stroke={stitchColor} strokeWidth="0.48" strokeDasharray="2 1.8" />
        <path d={`M ${wL + 3} ${beltTop + beltH - 2.3} Q ${cx} ${beltTop + beltH + 0.5}, ${wR - 3} ${beltTop + beltH - 2.3}`} fill="none" stroke={stitchColor} strokeWidth="0.48" strokeDasharray="2 1.8" />

        {/* Front Buckle, Keeper Loop & Punched Sizing Holes */}
        {viewSide === 'front' && (
          <g>
            {/* Punched leather sizing holes to the left of buckle */}
            {[-18, -24, -30].map((dx) => (
              <circle key={dx} cx={cx + dx} cy={beltTop + beltH * 0.5 + 1.1} r="0.85" fill="rgba(0,0,0,0.55)" stroke="rgba(255,255,255,0.14)" strokeWidth="0.25" />
            ))}
            {/* Leather keeper loop holding the belt tip */}
            <rect x={cx + 12.2} y={beltTop + 0.2} width="5.2" height={beltH + 1.8} rx="1" fill={mixColors(activeBelt.colorHex || '#14161B', '#FFFFFF', 0.08)} stroke={beltDarkEdge} strokeWidth="0.65" />
            {/* Beveled metal buckle frame & shadow */}
            <rect x={cx - 10.2} y={beltTop - 0.6} width="20.4" height={beltH + 3.4} rx="3" fill="rgba(0,0,0,0.34)" filter={`url(#${uid}_blurXs)`} />
            <rect x={cx - 9.6} y={beltTop - 1.5} width="19.2" height={beltH + 3} rx="2.6" fill="none" stroke={`url(#${buckleGradId})`} strokeWidth="2.9" />
            <rect x={cx - 8.4} y={beltTop - 0.3} width="16.8" height={beltH + 0.6} rx="1.6" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="0.4" />
            {/* Prong & specular highlight */}
            <line x1={cx - 7.8} y1={beltTop + beltH * 0.5} x2={cx + 2.4} y2={beltTop + beltH * 0.5} stroke={`url(#${buckleGradId})`} strokeWidth="2.1" strokeLinecap="round" />
            <circle cx={cx - 7.2} cy={beltTop + 0.5} r="0.85" fill="#FFFFFF" opacity="0.65" />
          </g>
        )}

        {/* Stitched loops overlapping belt */}
        {hasBeltLoops &&
          loopPositions.map((lx, idx) => (
            <g key={idx}>
              <rect x={lx - 3.6} y={waistTop + 1.8} width="7.2" height={dims.waistHeight + 1.4} rx="1.2" fill="rgba(0,0,0,0.24)" filter={`url(#${uid}_blurXs)`} />
              <rect x={lx - 3.2} y={waistTop + 1.2} width="6.4" height={dims.waistHeight + 1.2} rx="1.2" fill={mixColors(palette.litBase, palette.highlightColor, 0.06)} stroke={palette.subtleSeam} strokeWidth="0.65" />
              <line x1={lx - 2.2} y1={waistTop + 2.6} x2={lx - 2.2} y2={waistBottom + 1.1} stroke={palette.stitchStroke} strokeWidth="0.38" strokeDasharray="1.4 1.3" opacity="0.55" />
              <line x1={lx + 2.2} y1={waistTop + 2.6} x2={lx + 2.2} y2={waistBottom + 1.1} stroke={palette.stitchStroke} strokeWidth="0.38" strokeDasharray="1.4 1.3" opacity="0.55" />
              <line x1={lx - 1.8} y1={waistTop + 3.2} x2={lx + 1.8} y2={waistTop + 3.2} stroke={palette.stitchStroke} strokeWidth="0.72" />
              <line x1={lx - 1.8} y1={waistBottom + 0.2} x2={lx + 1.8} y2={waistBottom + 0.2} stroke={palette.stitchStroke} strokeWidth="0.72" />
            </g>
          ))}
      </g>
    );
  };

  // Layered S-Curve Forward Pleats with deep folded throat shadow blending into leg press crease
  const renderFrontPleats = () => {
    if (viewSide !== 'front' || dims.pleatCount === 0) return null;
    const offsets = dims.pleatCount === 2 ? [0.39, 0.56] : [0.44];
    return (
      <g>
        {offsets.map((ratio, idx) => {
          const lx = cx - dims.hipHalf * ratio;
          const rx = cx + dims.hipHalf * ratio;
          const foldLen = idx === 0 ? 64 : 46;
          return (
            <g key={idx}>
              {[
                { x: lx, dir: -1 },
                { x: rx, dir: 1 },
              ].map((side, sIdx) => (
                <g key={sIdx}>
                  {/* Deep folded throat shadow right below waistband */}
                  <path
                    d={`M ${side.x - side.dir * 0.4} ${waistBottom + 1.5} L ${side.x + side.dir * 1.4} ${waistBottom + 18}`}
                    fill="none"
                    stroke={palette.cavityColor}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    opacity="0.48"
                    filter={`url(#${uid}_blurXs)`}
                  />
                  {/* Soft recessed tapering crease shadow */}
                  <path
                    d={`M ${side.x} ${waistBottom + 2} C ${side.x + side.dir * 2.6} ${waistBottom + 22}, ${side.x + side.dir * 4.2} ${waistBottom + foldLen * 0.68}, ${side.x + side.dir * 2.2} ${waistBottom + foldLen}`}
                    fill="none"
                    stroke={palette.foldShadow}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    opacity="0.62"
                    filter={`url(#${uid}_blurXs)`}
                  />
                  {/* Crisp pressed fold lip highlight */}
                  <path
                    d={`M ${side.x - side.dir * 1.2} ${waistBottom + 2.5} C ${side.x + side.dir * 1.1} ${waistBottom + 22}, ${side.x + side.dir * 2.5} ${waistBottom + foldLen * 0.68}, ${side.x + side.dir * 0.8} ${waistBottom + foldLen}`}
                    fill="none"
                    stroke={palette.foldHighlight}
                    strokeWidth="1.05"
                    strokeLinecap="round"
                    opacity="0.78"
                  />
                  {/* Hand-sewn tack bar right at waistband seam */}
                  <line x1={side.x - 1.3} y1={waistBottom + 2.2} x2={side.x + 1.3} y2={waistBottom + 2.2} stroke={palette.stitchStroke} strokeWidth="0.85" />
                </g>
              ))}
            </g>
          );
        })}
      </g>
    );
  };

  // Front & Back Pockets — AMF pick-stitching, triangle bar-tacks, pocket-bag contour & bellowed cargo gussets
  const renderPockets = () => {
    const pStyle = d.pocketStyle;
    if (viewSide === 'back') {
      const py = waistBottom + 38;
      const pw = 34;
      const showBtn = pStyle === 'back_buttoned';
      return (
        <g>
          {/* Tailored rear hip darts with subtle pressed fullness shadow */}
          {[-1, 1].map((dir) => (
            <g key={`dart-${dir}`}>
              <path
                d={`M ${cx + dir * dims.waistHalf * 0.44} ${waistBottom + 2} Q ${cx + dir * dims.waistHalf * 0.455} ${waistBottom + 20}, ${cx + dir * dims.waistHalf * 0.46} ${py - 4}`}
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth="1.6"
                opacity="0.5"
                filter={`url(#${uid}_blurXs)`}
              />
              <path
                d={`M ${cx + dir * dims.waistHalf * 0.44} ${waistBottom + 2} Q ${cx + dir * dims.waistHalf * 0.455} ${waistBottom + 20}, ${cx + dir * dims.waistHalf * 0.46} ${py - 4}`}
                fill="none"
                stroke={palette.subtleSeam}
                strokeWidth="0.65"
                opacity="0.75"
              />
              <line x1={cx + dir * dims.waistHalf * 0.44 + dir * 1.1} y1={waistBottom + 3} x2={cx + dir * dims.waistHalf * 0.46 + dir * 1.1} y2={py - 5} stroke={palette.foldHighlight} strokeWidth="0.48" opacity="0.52" />
            </g>
          ))}

          {/* Double-welt jetted rear pockets */}
          {[-1, 1].map((dir) => {
            const pCenterX = cx + dir * dims.hipHalf * 0.45;
            const x1 = pCenterX - pw * 0.5;
            const x2 = pCenterX + pw * 0.5;
            return (
              <g key={`bp-${dir}`}>
                <rect x={x1} y={py - 1.5} width={pw} height="5.2" rx="1.4" fill={palette.cavityColor} opacity="0.58" filter={`url(#${uid}_blurXs)`} />
                {/* Upper & lower distinct jetted welt lips */}
                <rect x={x1} y={py - 2.2} width={pw} height="2" rx="0.6" fill={mixColors(palette.litBase, palette.highlightColor, 0.05)} stroke={palette.subtleSeam} strokeWidth="0.5" />
                <rect x={x1} y={py + 0.9} width={pw} height="2.2" rx="0.6" fill={mixColors(palette.litBase, palette.shadeColor, 0.06)} stroke={palette.subtleSeam} strokeWidth="0.5" />
                <line x1={x1 + 1} y1={py + 3.8} x2={x2 - 1} y2={py + 3.8} stroke={palette.foldHighlight} strokeWidth="0.58" opacity="0.62" />
                {/* AMF pick-stitch above/below pocket */}
                <line x1={x1 + 2} y1={py - 3.6} x2={x2 - 2} y2={py - 3.6} stroke={palette.stitchStroke} strokeWidth="0.42" strokeDasharray="1.8 1.6" opacity="0.6" />
                <line x1={x1 + 2} y1={py + 4.8} x2={x2 - 2} y2={py + 4.8} stroke={palette.stitchStroke} strokeWidth="0.42" strokeDasharray="1.8 1.6" opacity="0.6" />
                {/* Triangular bar-tack corner reinforcements */}
                <path d={`M ${x1} ${py - 2.5} L ${x1 + 2.4} ${py + 0.4} L ${x1} ${py + 3.4} Z`} fill={palette.stitchStroke} opacity="0.72" />
                <path d={`M ${x2} ${py - 2.5} L ${x2 - 2.4} ${py + 0.4} L ${x2} ${py + 3.4} Z`} fill={palette.stitchStroke} opacity="0.72" />
                {showBtn && (
                  <>
                    {/* Embroidered tear-drop keyhole loop */}
                    <path
                      d={`M ${pCenterX - 2.5} ${py + 1.2} Q ${pCenterX - 1.8} ${py - 4.8}, ${pCenterX} ${py - 6.2} Q ${pCenterX + 1.8} ${py - 4.8}, ${pCenterX + 2.5} ${py + 1.2}`}
                      fill="none"
                      stroke={palette.stitchStroke}
                      strokeWidth="0.78"
                    />
                    {renderHornButton(pCenterX, py - 2.8, 2.85)}
                  </>
                )}
              </g>
            );
          })}
        </g>
      );
    }

    if (pStyle === 'minimal_hidden') {
      return null;
    }

    if (pStyle === 'side_cargo') {
      const cyTop = hipY + 18;
      const cargoH = 62;
      const cargoW = 12;
      return (
        <g>
          {[-1, 1].map((dir) => {
            const outerX = cx + dir * dims.thighOuterX;
            const x = dir === -1 ? outerX - 3.6 : outerX - cargoW + 3.6;
            return (
              <g key={`cargo-${dir}`}>
                <rect x={x + dir * 1.2} y={cyTop + 2.5} width={cargoW} height={cargoH} rx="2.8" fill="rgba(0,0,0,0.34)" filter={`url(#${uid}_blurSm)`} />
                <rect x={x} y={cyTop} width={cargoW} height={cargoH} rx="2.6" fill={mixColors(palette.litBase, palette.shadeColor, 0.14)} stroke={palette.subtleSeam} strokeWidth="0.75" />
                {/* Expansion gusset fold shadow + crisp pressed ridge highlight */}
                <line x1={x + cargoW * 0.5} y1={cyTop + 14} x2={x + cargoW * 0.5} y2={cyTop + cargoH - 2} stroke={palette.foldShadow} strokeWidth="1.2" opacity="0.48" />
                <line x1={x + cargoW * 0.5 + 1} y1={cyTop + 14} x2={x + cargoW * 0.5 + 1} y2={cyTop + cargoH - 2} stroke={palette.foldHighlight} strokeWidth="0.55" opacity="0.34" />
                {/* Subtle bottom hem stitching on bellows */}
                <line x1={x + 1.6} y1={cyTop + cargoH - 2.6} x2={x + cargoW - 1.6} y2={cyTop + cargoH - 2.6} stroke={palette.stitchStroke} strokeWidth="0.42" strokeDasharray="1.3 1.3" opacity="0.52" />
                {/* Sculpted mitered pocket flap */}
                <path
                  d={`M ${x - 0.8} ${cyTop - 2} L ${x + cargoW + 0.8} ${cyTop - 2} L ${x + cargoW + 0.8} ${cyTop + 11.5} L ${x + cargoW - 1.8} ${cyTop + 14.2} L ${x + 1.8} ${cyTop + 14.2} L ${x - 0.8} ${cyTop + 11.5} Z`}
                  fill={mixColors(palette.litBase, palette.highlightColor, 0.08)}
                  stroke={palette.subtleSeam}
                  strokeWidth="0.72"
                />
                {/* Soft top flap ridge highlight for crisp 3D read even on black */}
                <line x1={x + 0.6} y1={cyTop - 0.8} x2={x + cargoW - 0.6} y2={cyTop - 0.8} stroke={palette.foldHighlight} strokeWidth="0.65" opacity="0.48" />
                <line x1={x + 1.4} y1={cyTop + 12.6} x2={x + cargoW - 1.4} y2={cyTop + 12.6} stroke={palette.stitchStroke} strokeWidth="0.55" strokeDasharray="1.6 1.4" />
                {/* Subtle concealed snap depression */}
                <circle cx={x + cargoW * 0.5} cy={cyTop + 9.2} r="1.4" fill={palette.foldHighlight} opacity="0.32" />
              </g>
            );
          })}
          {/* Upper slant openings with pick-stitching */}
          {[-1, 1].map((dir) => {
            const topX = cx + dir * (dims.waistHalf - 7);
            const botX = cx + dir * (dims.hipHalf - 2.5);
            return (
              <g key={`cs-${dir}`}>
                <line x1={topX} y1={waistBottom + 3} x2={botX} y2={waistBottom + 44} stroke={palette.cavityColor} strokeWidth="2.4" opacity="0.42" filter={`url(#${uid}_blurXs)`} />
                <line x1={topX} y1={waistBottom + 3} x2={botX} y2={waistBottom + 44} stroke={palette.subtleSeam} strokeWidth="0.85" />
                <line x1={topX - dir * 2} y1={waistBottom + 3.5} x2={botX - dir * 2} y2={waistBottom + 43.5} stroke={palette.stitchStroke} strokeWidth="0.45" strokeDasharray="1.8 1.5" opacity="0.65" />
              </g>
            );
          })}
        </g>
      );
    }

    const isStraight = pStyle === 'straight_besom';
    return (
      <g>
        {[-1, 1].map((dir) => {
          const topX = cx + dir * (isStraight ? dims.waistHalf - 3.2 : dims.waistHalf - 8.5);
          const botX = cx + dir * (isStraight ? dims.hipHalf - 3.2 : dims.hipHalf - 1.8);
          const y1 = waistBottom + 2.8;
          const y2 = waistBottom + (isStraight ? 52 : 48);
          return (
            <g key={`fp-${dir}`}>
              {/* Whisper-soft inner pocket-bag contour shadow */}
              <path
                d={`M ${topX - dir * 12} ${y1 + 4} Q ${botX - dir * 18} ${y2 - 2}, ${botX - dir * 6} ${y2 + 12}`}
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth="3"
                opacity="0.18"
                filter={`url(#${uid}_blurSm)`}
              />
              {/* Soft crescent mouth cavity */}
              <path d={`M ${topX} ${y1} L ${botX} ${y2}`} fill="none" stroke={palette.cavityColor} strokeWidth="3.1" strokeLinecap="round" opacity="0.56" filter={`url(#${uid}_blurXs)`} />
              <path d={`M ${topX - dir * 0.8} ${y1} L ${botX - dir * 0.8} ${y2}`} fill="none" stroke={palette.subtleSeam} strokeWidth="0.85" />
              <path d={`M ${topX + dir * 1.1} ${y1 + 1} L ${botX + dir * 1.1} ${y2 - 1}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.72" opacity="0.66" />
              {/* Whisper-fine AMF pick-stitching along facing */}
              <path d={`M ${topX - dir * 2.5} ${y1 + 1} L ${botX - dir * 2.5} ${y2 - 1}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.45" strokeDasharray="1.8 1.6" opacity="0.65" />
              {/* Triangular hand-sewn bar-tacks */}
              <path d={`M ${topX - 2.4} ${y1} L ${topX + 2.4} ${y1} L ${topX} ${y1 + 2.4} Z`} fill={palette.stitchStroke} opacity="0.72" />
              <path d={`M ${botX - 2.4} ${y2} L ${botX + 2.4} ${y2} L ${botX} ${y2 - 2.2} Z`} fill={palette.stitchStroke} opacity="0.72" />
            </g>
          );
        })}

        {/* Classic coin/watch pocket under right waistband */}
        {pStyle === 'flap_coin' && (
          <g>
            <rect x={cx + dims.waistHalf * 0.34} y={waistBottom + 10.6} width="20" height="6.8" rx="1" fill={palette.foldShadow} opacity="0.34" filter={`url(#${uid}_blurXs)`} />
            <rect x={cx + dims.waistHalf * 0.34} y={waistBottom + 10} width="20" height="6.4" rx="1" fill={mixColors(palette.litBase, palette.highlightColor, 0.05)} stroke={palette.subtleSeam} strokeWidth="0.68" />
            <line x1={cx + dims.waistHalf * 0.34 + 1.5} y1={waistBottom + 15.1} x2={cx + dims.waistHalf * 0.34 + 18.5} y2={waistBottom + 15.1} stroke={palette.stitchStroke} strokeWidth="0.48" strokeDasharray="1.6 1.2" />
          </g>
        )}
      </g>
    );
  };

  // Front Waistband Details (Loops / Extended Tab / Side Adjusters / Elastic + Fly Closure)
  const renderFrontWaistAndFly = () => {
    const flyBottomY = crotchY - 12;
    return (
      <g>
        {/* Waistband base surface */}
        <path
          d={waistbandPath}
          fill={mixColors(palette.litBase, palette.shadeColor, 0.05)}
          stroke={palette.subtleSeam}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <path
          d={waistbandPath}
          fill={`url(#${uid}_weave)`}
          opacity="0.68"
        />
        <path
          d={waistbandPath}
          fill={`url(#${uid}_pelvisHoriz)`}
        />

        {/* Soft overhang shadow right beneath waistband */}
        <path
          d={`M ${wL + 1} ${waistBottom + 0.5} Q ${cx} ${waistBottom + 4.4}, ${wR - 1} ${waistBottom + 0.5}`}
          fill="none"
          stroke={palette.foldShadow}
          strokeWidth="3.2"
          filter={`url(#${uid}_blurXs)`}
          opacity="0.72"
        />

        {/* Subtle waistband top pick-stitching */}
        <path
          d={`M ${wL + 3} ${waistTop + 4.2} Q ${cx} ${waistTop + 1.2}, ${wR - 3} ${waistTop + 4.2}`}
          fill="none"
          stroke={palette.stitchStroke}
          strokeWidth="0.55"
          strokeDasharray="2 1.8"
          opacity="0.7"
        />

        {/* Elastic Waistband organic gathering */}
        {resolvedWaistStyle === 'elastic_waist' && (
          <g>
            {Array.from({ length: 15 }).map((_, idx) => {
              const t = (idx + 1) / 16;
              const x = wL + t * (wR - wL);
              return (
                <g key={idx}>
                  <path
                    d={`M ${x} ${waistTop + 2.5} Q ${x + (idx % 2 === 0 ? 1.2 : -1.2)} ${waistTop + dims.waistHeight * 0.5}, ${x} ${waistBottom + 0.5}`}
                    fill="none"
                    stroke={palette.foldShadow}
                    strokeWidth="1.2"
                    opacity="0.45"
                  />
                  <path
                    d={`M ${x + 1} ${waistTop + 2.5} Q ${x + 1 + (idx % 2 === 0 ? 1.2 : -1.2)} ${waistTop + dims.waistHeight * 0.5}, ${x + 1} ${waistBottom + 0.5}`}
                    fill="none"
                    stroke={palette.foldHighlight}
                    strokeWidth="0.55"
                    opacity="0.55"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Two-Piece Pointed Side Adjusters with keeper loops & brushed brass slide buckles */}
        {resolvedWaistStyle === 'side_adjusters' && (
          <g>
            {[-1, 1].map((dir) => {
              const ax = dir === -1 ? wL + 2 : wR - 25;
              return (
                <g key={dir}>
                  <path
                    d={
                      dir === -1
                        ? `M ${ax} ${waistTop + 8.6} L ${ax + 19} ${waistTop + 8.6} L ${ax + 22.5} ${waistTop + 11.7} L ${ax + 19} ${waistTop + 14.8} L ${ax} ${waistTop + 14.8} Z`
                        : `M ${ax + 23} ${waistTop + 8.6} L ${ax + 4} ${waistTop + 8.6} L ${ax + 0.5} ${waistTop + 11.7} L ${ax + 4} ${waistTop + 14.8} L ${ax + 23} ${waistTop + 14.8} Z`
                    }
                    fill="rgba(0,0,0,0.28)"
                    filter={`url(#${uid}_blurXs)`}
                  />
                  <path
                    d={
                      dir === -1
                        ? `M ${ax} ${waistTop + 7.8} L ${ax + 19} ${waistTop + 7.8} L ${ax + 22.5} ${waistTop + 10.9} L ${ax + 19} ${waistTop + 14} L ${ax} ${waistTop + 14} Z`
                        : `M ${ax + 23} ${waistTop + 7.8} L ${ax + 4} ${waistTop + 7.8} L ${ax + 0.5} ${waistTop + 10.9} L ${ax + 4} ${waistTop + 14} L ${ax + 23} ${waistTop + 14} Z`
                    }
                    fill={mixColors(palette.litBase, palette.highlightColor, 0.06)}
                    stroke={palette.subtleSeam}
                    strokeWidth="0.65"
                  />
                  {/* Fine strap edge stitching */}
                  <line
                    x1={ax + 2.5}
                    y1={waistTop + 10.9}
                    x2={ax + 19}
                    y2={waistTop + 10.9}
                    stroke={palette.stitchStroke}
                    strokeWidth="0.4"
                    strokeDasharray="1.5 1.3"
                    opacity="0.65"
                  />
                  {/* Brushed brass slide buckle */}
                  <rect
                    x={dir === -1 ? ax + 11 : ax + 5.5}
                    y={waistTop + 6.9}
                    width="6.5"
                    height="8"
                    rx="1.1"
                    fill="none"
                    stroke={`url(#${uid}_brassMetal)`}
                    strokeWidth="1.65"
                  />
                  <line
                    x1={dir === -1 ? ax + 14.25 : ax + 8.75}
                    y1={waistTop + 7.1}
                    x2={dir === -1 ? ax + 14.25 : ax + 8.75}
                    y2={waistTop + 14.6}
                    stroke={`url(#${uid}_brassMetal)`}
                    strokeWidth="0.95"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Center Fly Placket */}
        <g>
          <path
            d={`M ${cx} ${waistBottom + 1} L ${cx} ${flyBottomY - 12} Q ${cx} ${flyBottomY}, ${cx - 8.5} ${flyBottomY + 4}`}
            fill="none"
            stroke={palette.foldShadow}
            strokeWidth="2.4"
            filter={`url(#${uid}_blurXs)`}
            opacity="0.62"
          />
          {/* J-stitch placket line */}
          <path
            d={`M ${cx + 12} ${waistBottom + 2} L ${cx + 12} ${flyBottomY - 18} C ${cx + 12} ${flyBottomY - 2}, ${cx + 5} ${flyBottomY + 5}, ${cx - 1} ${flyBottomY + 6}`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.68"
            strokeDasharray="2.1 1.7"
          />
          {/* Hand-sewn J-stitch reinforcement bar-tack at bottom of fly */}
          <line
            x1={cx - 3}
            y1={flyBottomY + 5.6}
            x2={cx + 2.2}
            y2={flyBottomY + 5.6}
            stroke={palette.stitchStroke}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.88"
          />
          <line
            x1={cx}
            y1={waistBottom + 1.5}
            x2={cx}
            y2={flyBottomY + 2}
            stroke={palette.subtleSeam}
            strokeWidth="0.85"
          />

          {/* Subtle zipper teeth glint visible when zoomed into waist */}
          {d.closureStyle === 'zip_button' && zoom === 'waist' && (
            <path
              d={`M ${cx + 0.8} ${waistBottom + 8} V ${flyBottomY - 16}`}
              stroke={`url(#${uid}_silverMetal)`}
              strokeWidth="0.9"
              strokeDasharray="1.4 1.6"
              opacity="0.52"
            />
          )}

          {/* Button-fly subtle button bump impressions & top button */}
          {d.closureStyle === 'button_fly' && (
            <g>
              {[18, 36, 54].map((dy) => (
                <ellipse
                  key={dy}
                  cx={cx + 5.2}
                  cy={waistBottom + dy}
                  rx="3.2"
                  ry="2.6"
                  fill={palette.foldHighlight}
                  opacity="0.22"
                />
              ))}
            </g>
          )}

          {/* Braided drawstring cords & double-ring brushed brass aglets */}
          {d.closureStyle === 'drawstring_zip' && (
            <g>
              <path
                d={`M ${cx - 3.5} ${waistBottom - 5} C ${cx - 9} ${waistBottom + 14}, ${cx - 15} ${waistBottom + 24}, ${cx - 12} ${waistBottom + 36}`}
                fill="none"
                stroke="rgba(0,0,0,0.28)"
                strokeWidth="2.8"
                strokeLinecap="round"
                filter={`url(#${uid}_blurXs)`}
              />
              <path
                d={`M ${cx + 3.5} ${waistBottom - 5} C ${cx + 9} ${waistBottom + 14}, ${cx + 15} ${waistBottom + 24}, ${cx + 12} ${waistBottom + 36}`}
                fill="none"
                stroke="rgba(0,0,0,0.28)"
                strokeWidth="2.8"
                strokeLinecap="round"
                filter={`url(#${uid}_blurXs)`}
              />
              <path
                d={`M ${cx - 3.5} ${waistBottom - 6} C ${cx - 9} ${waistBottom + 14}, ${cx - 15} ${waistBottom + 24}, ${cx - 12} ${waistBottom + 36}`}
                fill="none"
                stroke={palette.liningLight}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d={`M ${cx - 3.5} ${waistBottom - 6} C ${cx - 9} ${waistBottom + 14}, ${cx - 15} ${waistBottom + 24}, ${cx - 12} ${waistBottom + 36}`}
                fill="none"
                stroke={palette.liningDark}
                strokeWidth="0.9"
                strokeDasharray="1.4 1.6"
                opacity="0.65"
              />
              <path
                d={`M ${cx + 3.5} ${waistBottom - 6} C ${cx + 9} ${waistBottom + 14}, ${cx + 15} ${waistBottom + 24}, ${cx + 12} ${waistBottom + 36}`}
                fill="none"
                stroke={palette.liningLight}
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d={`M ${cx + 3.5} ${waistBottom - 6} C ${cx + 9} ${waistBottom + 14}, ${cx + 15} ${waistBottom + 24}, ${cx + 12} ${waistBottom + 36}`}
                fill="none"
                stroke={palette.liningDark}
                strokeWidth="0.9"
                strokeDasharray="1.4 1.6"
                opacity="0.65"
              />
              <rect x={cx - 13.4} y={waistBottom + 35} width="2.8" height="5.4" rx="1" fill={`url(#${uid}_brassMetal)`} />
              <line x1={cx - 13.4} y1={waistBottom + 36.8} x2={cx - 10.6} y2={waistBottom + 36.8} stroke="#5B3D12" strokeWidth="0.45" />
              <rect x={cx + 10.6} y={waistBottom + 35} width="2.8" height="5.4" rx="1" fill={`url(#${uid}_brassMetal)`} />
              <line x1={cx + 10.6} y1={waistBottom + 36.8} x2={cx + 13.4} y2={waistBottom + 36.8} stroke="#5B3D12" strokeWidth="0.45" />
            </g>
          )}
        </g>

        {/* Belt Loops (when no belt is active) */}
        {!showBelt && hasBeltLoops && (
          <g>
            {[wL + 12, cx - dims.waistHalf * 0.46, cx + dims.waistHalf * 0.46, wR - 12].map(
              (lx, idx) => (
                <g key={idx}>
                  <rect
                    x={lx - 3}
                    y={waistTop + 1.4}
                    width="6"
                    height={dims.waistHeight + 0.8}
                    rx="1.1"
                    fill={mixColors(palette.litBase, palette.highlightColor, 0.05)}
                    stroke={palette.subtleSeam}
                    strokeWidth="0.65"
                  />
                  <line x1={lx - 1.5} y1={waistTop + 3.2} x2={lx + 1.5} y2={waistTop + 3.2} stroke={palette.stitchStroke} strokeWidth="0.6" />
                  <line x1={lx - 1.5} y1={waistBottom + 0.1} x2={lx + 1.5} y2={waistBottom + 0.1} stroke={palette.stitchStroke} strokeWidth="0.6" />
                </g>
              )
            )}
          </g>
        )}

        {/* Extended formal tab or center horn button (hidden beneath belt buckle when belt is worn) */}
        {!showBelt && resolvedWaistStyle === 'extended_tab' && (
          <g>
            {/* Soft contact shadow behind extended tab tongue */}
            <path
              d={`M ${cx - 6} ${waistTop + 4} L ${cx + 22.4} ${waistTop + 4} Q ${cx + 26} ${waistTop + 12}, ${cx + 22.4} ${waistBottom} L ${cx - 6} ${waistBottom} Z`}
              fill="rgba(0,0,0,0.22)"
              filter={`url(#${uid}_blurXs)`}
            />
            <path
              d={`M ${cx - 6} ${waistTop + 3} L ${cx + 22} ${waistTop + 3} Q ${cx + 25.5} ${waistTop + 11}, ${cx + 22} ${waistBottom - 1} L ${cx - 6} ${waistBottom - 1} Z`}
              fill={mixColors(palette.litBase, palette.highlightColor, 0.05)}
              stroke={palette.subtleSeam}
              strokeWidth="0.72"
            />
            {/* Delicate AMF pick-stitch perimeter */}
            <path
              d={`M ${cx - 4} ${waistTop + 4.5} L ${cx + 20.6} ${waistTop + 4.5} Q ${cx + 23.4} ${waistTop + 11}, ${cx + 20.6} ${waistBottom - 2.4} L ${cx - 4} ${waistBottom - 2.4}`}
              fill="none"
              stroke={palette.stitchStroke}
              strokeWidth="0.45"
              strokeDasharray="1.4 1.5"
              opacity="0.68"
            />
            {/* Purl-stitched keyhole buttonhole under horn button */}
            {d.closureStyle !== 'hook_bar_hidden' && (
              <path
                d={`M ${cx + 11} ${waistTop + dims.waistHeight * 0.54} L ${cx + 19.6} ${waistTop + dims.waistHeight * 0.54}`}
                stroke={palette.cavityColor}
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.58"
              />
            )}
            {d.closureStyle !== 'hook_bar_hidden' && renderHornButton(cx + 15.5, waistTop + dims.waistHeight * 0.54, 2.9)}
          </g>
        )}

        {!showBelt && resolvedWaistStyle !== 'extended_tab' && resolvedWaistStyle !== 'elastic_waist' && d.closureStyle !== 'hook_bar_hidden' && (
          renderHornButton(cx + 1, waistTop + dims.waistHeight * 0.54, 3.1)
        )}

        {/* Concealed Savile-Row hook-and-bar clean tailored overlap line */}
        {!showBelt && d.closureStyle === 'hook_bar_hidden' && resolvedWaistStyle !== 'elastic_waist' && (
          <g>
            <line
              x1={cx + 1.5}
              y1={waistTop + 3.2}
              x2={cx + 1.5}
              y2={waistBottom - 1.2}
              stroke={palette.foldShadow}
              strokeWidth="1.4"
              opacity="0.45"
            />
            <line
              x1={cx + 2.5}
              y1={waistTop + 3.8}
              x2={cx + 2.5}
              y2={waistBottom - 1.8}
              stroke={palette.foldHighlight}
              strokeWidth="0.65"
              opacity="0.55"
            />
          </g>
        )}

        {/* Belt worn over waistband */}
        {renderBelt()}
      </g>
    );
  };

  // Back Waistband Details (Authentic Savile-Row V-split notch + rear loops)
  const renderBackWaistband = () => (
    <g>
      <path
        d={waistbandPath}
        fill={mixColors(palette.litBase, palette.shadeColor, 0.05)}
        stroke={palette.subtleSeam}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d={waistbandPath} fill={`url(#${uid}_weave)`} opacity="0.68" />
      <path d={waistbandPath} fill={`url(#${uid}_pelvisHoriz)`} />
      <path
        d={`M ${wL + 1} ${waistBottom + 0.5} Q ${cx} ${waistBottom + 4.4}, ${wR - 1} ${waistBottom + 0.5}`}
        fill="none"
        stroke={palette.foldShadow}
        strokeWidth="3.2"
        filter={`url(#${uid}_blurXs)`}
        opacity="0.72"
      />
      {/* Rear center seam dropping down to crotch */}
      <line x1={cx} y1={waistTop + 8.5} x2={cx} y2={crotchY + 4} stroke={palette.subtleSeam} strokeWidth="0.85" />
      <line x1={cx + 1.2} y1={waistTop + 9} x2={cx + 1.2} y2={crotchY + 2} stroke={palette.foldHighlight} strokeWidth="0.6" opacity="0.52" />

      {!showBelt && hasBeltLoops && (
        <g>
          {[wL + 11, cx - dims.waistHalf * 0.42, cx, cx + dims.waistHalf * 0.42, wR - 11].map(
            (lx, idx) => (
              <rect
                key={idx}
                x={lx - 3}
                y={waistTop + 2.2}
                width="6"
                height={dims.waistHeight + 0.6}
                rx="1.1"
                fill={mixColors(palette.litBase, palette.highlightColor, 0.05)}
                stroke={palette.subtleSeam}
                strokeWidth="0.65"
              />
            )
          )}
        </g>
      )}
      {renderBelt()}
    </g>
  );

  // Hem Rendering (Plain, Turn-Up Cuff, Organic Scalloped Elastic, Cropped, Slit, Blind)
  const renderHems = () => {
    const lOut = cx - dims.hemOuterX;
    const lIn = cx - dims.hemInnerX;
    const rIn = cx + dims.hemInnerX;
    const rOut = cx + dims.hemOuterX;

    // True 3D open cylindrical hem wall + inner facing highlight + cloth-on-shoe shadow
    const hollowOpenings = (
      <g>
        {showShoes && d.hemStyle !== 'cropped_hem' && (
          <>
            <ellipse cx={leftLegMidBot} cy={hemY + 4.2} rx={(lIn - lOut) * 0.52} ry="3.6" fill="rgba(0,0,0,0.44)" filter={`url(#${uid}_blurXs)`} />
            <ellipse cx={rightLegMidBot} cy={hemY + 4.2} rx={(rOut - rIn) * 0.52} ry="3.6" fill="rgba(0,0,0,0.44)" filter={`url(#${uid}_blurXs)`} />
          </>
        )}
        {/* Shadowed interior back-wall of cylindrical cloth tube */}
        <path
          d={`M ${lOut + 0.6} ${hemY} Q ${leftLegMidBot} ${hemY + dims.hemDip + 3.4}, ${lIn - 0.6} ${hemY - 0.8} Q ${leftLegMidBot} ${hemY + dims.hemDip - 1.2}, ${lOut + 0.6} ${hemY} Z`}
          fill={palette.innerWallShadow}
          opacity="0.92"
        />
        <path
          d={`M ${rIn + 0.6} ${hemY - 0.8} Q ${rightLegMidBot} ${hemY + dims.hemDip + 3.4}, ${rOut - 0.6} ${hemY} Q ${rightLegMidBot} ${hemY + dims.hemDip - 1.2}, ${rIn + 0.6} ${hemY - 0.8} Z`}
          fill={palette.innerWallShadow}
          opacity="0.92"
        />
        <ellipse cx={leftLegMidBot} cy={hemY + 1.2} rx={(lIn - lOut) * 0.45} ry="2.2" fill={palette.cavityColor} opacity="0.72" />
        <ellipse cx={rightLegMidBot} cy={hemY + 1.2} rx={(rOut - rIn) * 0.45} ry="2.2" fill={palette.cavityColor} opacity="0.72" />
        {/* Delicate folded lower edge rim light */}
        <path
          d={`M ${lOut + 1} ${hemY - 0.1} Q ${leftLegMidBot} ${hemY + dims.hemDip}, ${lIn - 0.8} ${hemY - 0.9}`}
          fill="none"
          stroke={palette.innerHemEdge}
          strokeWidth="0.78"
          opacity="0.62"
        />
        <path
          d={`M ${rIn + 0.8} ${hemY - 0.9} Q ${rightLegMidBot} ${hemY + dims.hemDip}, ${rOut - 1} ${hemY - 0.1}`}
          fill="none"
          stroke={palette.innerHemEdge}
          strokeWidth="0.78"
          opacity="0.62"
        />
      </g>
    );

    if (d.hemStyle === 'turn_up_cuff') {
      const cuffH = 19;
      const cuffTopY = hemY - cuffH;
      const legs = [
        { x1: lOut - 1.2, x2: lIn + 0.8, mid: leftLegMidBot, grad: `${uid}_leftLegCyl` },
        { x1: rIn - 0.8, x2: rOut + 1.2, mid: rightLegMidBot, grad: `${uid}_rightLegCyl` },
      ];
      return (
        <g>
          {hollowOpenings}
          {legs.map((leg, idx) => (
            <g key={idx}>
              {/* Overhang shadow behind cuff top edge */}
              <path
                d={`M ${leg.x1} ${cuffTopY - 1} Q ${leg.mid} ${cuffTopY + 1.8}, ${leg.x2} ${cuffTopY - 1} L ${leg.x2} ${cuffTopY + 3.2} Q ${leg.mid} ${cuffTopY + 6}, ${leg.x1} ${cuffTopY + 3.2} Z`}
                fill={palette.foldShadow}
                filter={`url(#${uid}_blurXs)`}
                opacity="0.78"
              />
              {/* Folded cuff cloth body */}
              <path
                d={`M ${leg.x1} ${cuffTopY} Q ${leg.mid} ${cuffTopY + 2.2}, ${leg.x2} ${cuffTopY} L ${leg.x2 - 0.4} ${hemY - 0.6} Q ${leg.mid} ${hemY + dims.hemDip}, ${leg.x1 + 0.4} ${hemY - 0.6} Z`}
                fill={mixColors(palette.litBase, palette.highlightColor, 0.04)}
                stroke={palette.subtleSeam}
                strokeWidth="0.85"
                strokeLinejoin="round"
              />
              <path
                d={`M ${leg.x1} ${cuffTopY} Q ${leg.mid} ${cuffTopY + 2.2}, ${leg.x2} ${cuffTopY} L ${leg.x2 - 0.4} ${hemY - 0.6} Q ${leg.mid} ${hemY + dims.hemDip}, ${leg.x1 + 0.4} ${hemY - 0.6} Z`}
                fill={`url(#${uid}_weave)`}
                opacity="0.65"
              />
              <path
                d={`M ${leg.x1} ${cuffTopY} Q ${leg.mid} ${cuffTopY + 2.2}, ${leg.x2} ${cuffTopY} L ${leg.x2 - 0.4} ${hemY - 0.6} Q ${leg.mid} ${hemY + dims.hemDip}, ${leg.x1 + 0.4} ${hemY - 0.6} Z`}
                fill={`url(#${leg.grad})`}
              />
              {/* Crisp upper folded rim light & double-layer bottom cuff edge */}
              <path
                d={`M ${leg.x1 + 1.5} ${cuffTopY + 1.1} Q ${leg.mid} ${cuffTopY + 3.2}, ${leg.x2 - 1.5} ${cuffTopY + 1.1}`}
                fill="none"
                stroke={palette.foldHighlight}
                strokeWidth="0.8"
                opacity="0.72"
              />
              <path
                d={`M ${leg.x1 + 1.5} ${cuffTopY + 3.1} Q ${leg.mid} ${cuffTopY + 5.1}, ${leg.x2 - 1.5} ${cuffTopY + 3.1}`}
                fill="none"
                stroke={palette.stitchStroke}
                strokeWidth="0.42"
                strokeDasharray="1.4 1.6"
                opacity="0.52"
              />
              <path
                d={`M ${leg.x1 + 1.4} ${hemY - 1.6} Q ${leg.mid} ${hemY + dims.hemDip - 1}, ${leg.x2 - 1.4} ${hemY - 1.6}`}
                fill="none"
                stroke={palette.foldShadow}
                strokeWidth="0.7"
                opacity="0.48"
              />
              {/* Hand-tacked side seam bar-tacks */}
              <line x1={leg.x1 + 1.8} y1={cuffTopY + 2} x2={leg.x1 + 1.8} y2={cuffTopY + 6.5} stroke={palette.stitchStroke} strokeWidth="0.95" />
              <line x1={leg.x2 - 1.8} y1={cuffTopY + 2} x2={leg.x2 - 1.8} y2={cuffTopY + 6.5} stroke={palette.stitchStroke} strokeWidth="0.95" />
              {/* Center crease continuing through cuff */}
              {d.creaseStyle === 'front_crease' && viewSide === 'front' && (
                <line x1={leg.mid} y1={cuffTopY + 1.2} x2={leg.mid} y2={hemY + dims.hemDip * 0.45} stroke={palette.foldHighlight} strokeWidth="0.85" opacity="0.58" />
              )}
            </g>
          ))}
        </g>
      );
    }

    if (d.hemStyle === 'elastic_hem') {
      const cuffH = 14.5;
      const cuffTopY = hemY - cuffH;
      const legs = [
        { minX: lOut, w: lIn - lOut, grad: `${uid}_leftLegCyl` },
        { minX: rIn, w: rOut - rIn, grad: `${uid}_rightLegCyl` },
      ];
      return (
        <g>
          {hollowOpenings}
          {legs.map((leg, idx) => {
            const waves = 6;
            const seg = leg.w / waves;
            const gatherCurves = Array.from({ length: waves }).map((_, wIdx) => {
              const gx = leg.minX + seg * (wIdx + 0.5);
              return (
                <g key={wIdx}>
                  {/* Soft gathered cloth puff above cuff */}
                  <path
                    d={`M ${gx - seg * 0.45} ${cuffTopY + 0.8} C ${gx - seg * 0.55} ${cuffTopY - 6}, ${gx + seg * 0.55} ${cuffTopY - 6}, ${gx + seg * 0.45} ${cuffTopY + 0.8}`}
                    fill="none"
                    stroke={palette.foldShadow}
                    strokeWidth="1.6"
                    opacity="0.38"
                    filter={`url(#${uid}_blurXs)`}
                  />
                  {/* Organic scrunched ridge inside elastic band */}
                  <path
                    d={`M ${gx} ${cuffTopY + 1.5} Q ${gx + (wIdx % 2 === 0 ? 1.1 : -1.1)} ${cuffTopY + cuffH * 0.5}, ${gx} ${hemY - 1.5}`}
                    fill="none"
                    stroke={palette.foldShadow}
                    strokeWidth="1.35"
                    opacity="0.5"
                  />
                  <path
                    d={`M ${gx + 1.1} ${cuffTopY + 1.5} Q ${gx + 1.1 + (wIdx % 2 === 0 ? 1.1 : -1.1)} ${cuffTopY + cuffH * 0.5}, ${gx + 1.1} ${hemY - 1.5}`}
                    fill="none"
                    stroke={palette.foldHighlight}
                    strokeWidth="0.65"
                    opacity="0.65"
                  />
                </g>
              );
            });
            return (
              <g key={idx}>
                <path
                  d={`M ${leg.minX - 1.5} ${cuffTopY - 1.5} Q ${leg.minX + leg.w / 2} ${cuffTopY + 1.4}, ${leg.minX + leg.w + 1.5} ${cuffTopY - 1.5} L ${leg.minX + leg.w} ${hemY - 0.5} Q ${leg.minX + leg.w / 2} ${hemY + 2.8}, ${leg.minX} ${hemY - 0.5} Z`}
                  fill={mixColors(palette.litBase, palette.shadeColor, 0.08)}
                  stroke={palette.subtleSeam}
                  strokeWidth="0.8"
                />
                <path
                  d={`M ${leg.minX - 1.5} ${cuffTopY - 1.5} Q ${leg.minX + leg.w / 2} ${cuffTopY + 1.4}, ${leg.minX + leg.w + 1.5} ${cuffTopY - 1.5} L ${leg.minX + leg.w} ${hemY - 0.5} Q ${leg.minX + leg.w / 2} ${hemY + 2.8}, ${leg.minX} ${hemY - 0.5} Z`}
                  fill={`url(#${leg.grad})`}
                />
                {/* Subtle horizontal elastic knit rib lines */}
                {[0.28, 0.54, 0.78].map((ry) => (
                  <path
                    key={ry}
                    d={`M ${leg.minX + 0.5} ${cuffTopY + cuffH * ry} Q ${leg.minX + leg.w / 2} ${cuffTopY + cuffH * ry + 1.8}, ${leg.minX + leg.w - 0.5} ${cuffTopY + cuffH * ry}`}
                    fill="none"
                    stroke={palette.stitchStroke}
                    strokeWidth="0.38"
                    strokeDasharray="1.2 1.8"
                    opacity="0.45"
                  />
                ))}
                {gatherCurves}
              </g>
            );
          })}
        </g>
      );
    }

    if (d.hemStyle === 'slit_hem') {
      return (
        <g>
          {hollowOpenings}
          <path d={`M ${lOut} ${hemY - 18} L ${lOut + 5.2} ${hemY + 0.4} L ${lOut} ${hemY + 0.4} Z`} fill={palette.cavityColor} stroke={palette.subtleSeam} strokeWidth="0.8" strokeLinejoin="round" />
          <path d={`M ${rOut} ${hemY - 18} L ${rOut - 5.2} ${hemY + 0.4} L ${rOut} ${hemY + 0.4} Z`} fill={palette.cavityColor} stroke={palette.subtleSeam} strokeWidth="0.8" strokeLinejoin="round" />
        </g>
      );
    }

    if (d.hemStyle === 'blind_hem') {
      return (
        <g>
          {hollowOpenings}
          <path d={`M ${lOut + 3} ${hemY - 8} Q ${leftLegMidBot} ${hemY - 5.2}, ${lIn - 3} ${hemY - 8.5}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.7" opacity="0.48" />
          <path d={`M ${rIn + 3} ${hemY - 8.5} Q ${rightLegMidBot} ${hemY - 5.2}, ${rOut - 3} ${hemY - 8}`} fill="none" stroke={palette.foldHighlight} strokeWidth="0.7" opacity="0.48" />
        </g>
      );
    }

    // Plain hem / Cropped hem
    return (
      <g>
        {hollowOpenings}
        <path d={`M ${lOut + 3} ${hemY - 8} Q ${leftLegMidBot} ${hemY - 5.2}, ${lIn - 3} ${hemY - 8.5}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.7" strokeDasharray="2.2 2" />
        <path d={`M ${rIn + 3} ${hemY - 8.5} Q ${rightLegMidBot} ${hemY - 5.2}, ${rOut - 3} ${hemY - 8}`} fill="none" stroke={palette.stitchStroke} strokeWidth="0.7" strokeDasharray="2.2 2" />
      </g>
    );
  };

  // True Anatomical Side Profile Rendering
  const renderSideProfileContent = () => {
    const s = sideGeo;
    const isCuffed = d.hemStyle === 'turn_up_cuff';
    const isElastic = d.hemStyle === 'elastic_hem';

    const floorY = Math.min(410, showShoes ? s.shoeBaseY + 3 : s.hemY + 18);

    return (
      <g>
        {/* Luxury Studio Spotlight Halo & Grounded Pedestal Horizon */}
        {!compact && !isLoupeClone && (
          <g className="pointer-events-none">
            <ellipse cx={s.centerX} cy="186" rx="112" ry="158" fill={`url(#${uid}_atelierHalo)`} />
            <line x1="22" y1={floorY - 1} x2="258" y2={floorY - 1} stroke={`url(#${uid}_pedestalLine)`} strokeWidth="0.7" />
            <ellipse
              cx={s.centerX + (showShoes ? 14 : 2)}
              cy={floorY}
              rx={showShoes ? 78 : 56}
              ry="10"
              fill={`url(#${uid}_floorShadow)`}
              opacity={palette.isDark ? 0.34 : 0.16}
            />
            <ellipse
              cx={s.centerX + (showShoes ? 12 : 2)}
              cy={floorY - 1}
              rx={showShoes ? 46 : 32}
              ry="4.2"
              fill={`url(#${uid}_floorShadow)`}
              opacity={palette.isDark ? 0.42 : 0.2}
            />
          </g>
        )}

        {renderHanger(s.waistTop - 0.5, s.backWaistX + 2, s.frontWaistX - 2)}
        {renderSideShoe()}

        {/* Main Side Profile Cloth */}
        <g
          onClick={onZoneZoom ? () => onZoneZoom('legs') : undefined}
          className={onZoneZoom ? 'cursor-pointer' : undefined}
        >
          <path
            d={s.bodyPath}
            fill={palette.litBase}
            stroke={palette.opticalEdge}
            strokeWidth="0.72"
            strokeOpacity="0.64"
            strokeLinejoin="round"
          />
          <g clipPath={`url(#${uid}_bodyClip)`}>
            <path
              d={s.bodyPath}
              fill={`url(#${uid}_weave)`}
              opacity={isLoupeClone ? 1 : zoom === 'fit' ? fabricPhysics.weaveOpacity * 0.92 : Math.min(1, fabricPhysics.weaveOpacity * 1.08)}
            />
            {!compact && !isLoupeClone && (
              <rect x="0" y="0" width={PANTS_CANVAS_WIDTH} height={PANTS_CANVAS_HEIGHT} filter={`url(#${uid}_clothGrain)`} pointerEvents="none" />
            )}
            <path d={s.bodyPath} fill={`url(#${uid}_sideCyl)`} />
            <path d={s.bodyPath} fill={`url(#${uid}_studioGlow)`} />
            <path d={s.bodyPath} fill={`url(#${uid}_hemWeightGrad)`} />

            {/* Subtle seat fold & back-of-knee natural drape */}
            <path
              d={`M ${s.backSeatX + 3} ${s.hipY + 18} Q ${s.backSeatX + 16} ${s.hipY + 26}, ${s.sideSeamHipX - 2} ${s.hipY + 14}`}
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="2.8"
              filter={`url(#${uid}_blurSm)`}
              opacity="0.46"
            />
            <path
              d={`M ${s.backKneeX + 2} ${s.kneeY - 2} Q ${s.sideSeamKneeX - 6} ${s.kneeY + 4}, ${s.sideSeamKneeX + 4} ${s.kneeY}`}
              fill="none"
              stroke={palette.foldShadow}
              strokeWidth="2.4"
              filter={`url(#${uid}_blurSm)`}
              opacity="0.4"
            />
            {/* Front knee sheen */}
            <ellipse
              cx={s.frontKneeX - 10}
              cy={s.kneeY - 10}
              rx="10"
              ry="34"
              fill={`url(#${uid}_kneeGlow)`}
              opacity="0.52"
            />
            {/* Real front hem break crease over shoe vamp */}
            {s.breakFoldDepth > 0 && (
              <g>
                <path
                  d={`M ${s.frontHemX - 12} ${s.hemY - 14} Q ${s.frontHemX - 1} ${s.hemY - 8}, ${s.frontHemX + 5} ${s.hemY - 10}`}
                  fill="none"
                  stroke={palette.foldShadow}
                  strokeWidth="3"
                  filter={`url(#${uid}_blurXs)`}
                  opacity="0.58"
                />
                <path
                  d={`M ${s.frontHemX - 11} ${s.hemY - 16.5} Q ${s.frontHemX} ${s.hemY - 10.5}, ${s.frontHemX + 4.5} ${s.hemY - 12.5}`}
                  fill="none"
                  stroke={palette.foldHighlight}
                  strokeWidth="0.9"
                  opacity="0.65"
                />
              </g>
            )}
          </g>

          {/* Subtle side seam running waist → hem with delicate pick-stitching */}
          <path
            d={`M ${s.sideSeamTopX} ${s.waistBottom} C ${s.sideSeamHipX} ${s.hipY}, ${s.sideSeamKneeX} ${s.kneeY}, ${s.sideSeamHemX} ${s.hemY}`}
            fill="none"
            stroke={palette.subtleSeam}
            strokeWidth="0.72"
            opacity="0.68"
          />
          <path
            d={`M ${s.sideSeamTopX - 1.1} ${s.waistBottom + 3} C ${s.sideSeamHipX - 1.1} ${s.hipY}, ${s.sideSeamKneeX - 1.1} ${s.kneeY}, ${s.sideSeamHemX - 1.1} ${s.hemY - 4}`}
            fill="none"
            stroke={palette.stitchStroke}
            strokeWidth="0.4"
            strokeDasharray="1.5 1.8"
            opacity="0.46"
          />

          {/* Side pocket opening OR 3D side cargo pocket profile */}
          {d.pocketStyle === 'side_cargo' ? (
            <g>
              <rect
                x={s.cargoRect.x + 2}
                y={s.cargoRect.y + 3}
                width={s.cargoRect.width}
                height={s.cargoRect.height}
                rx="3"
                fill="rgba(0,0,0,0.28)"
                filter={`url(#${uid}_blurSm)`}
              />
              <rect
                x={s.cargoRect.x}
                y={s.cargoRect.y}
                width={s.cargoRect.width}
                height={s.cargoRect.height}
                rx="2.6"
                fill={mixColors(palette.litBase, palette.shadeColor, 0.1)}
                stroke={palette.subtleSeam}
                strokeWidth="0.78"
              />
              <rect
                x={s.cargoRect.x - 1}
                y={s.cargoRect.y - 2}
                width={s.cargoRect.width + 2}
                height="16"
                rx="2.2"
                fill={mixColors(palette.litBase, palette.highlightColor, 0.04)}
                stroke={palette.subtleSeam}
                strokeWidth="0.75"
              />
              <line
                x1={s.cargoRect.x + 2}
                y1={s.cargoRect.y + 13}
                x2={s.cargoRect.x + s.cargoRect.width - 2}
                y2={s.cargoRect.y + 13}
                stroke={palette.stitchStroke}
                strokeWidth="0.6"
                strokeDasharray="1.8 1.5"
              />
              {/* Box pleat seam */}
              <line
                x1={s.cargoRect.x + s.cargoRect.width * 0.5}
                y1={s.cargoRect.y + 14}
                x2={s.cargoRect.x + s.cargoRect.width * 0.5}
                y2={s.cargoRect.y + s.cargoRect.height - 2}
                stroke={palette.subtleSeam}
                strokeWidth="0.65"
                opacity="0.65"
              />
            </g>
          ) : d.pocketStyle !== 'minimal_hidden' ? (
            <g>
              <line
                x1={s.pocketTopX}
                y1={s.pocketTopY}
                x2={s.pocketBotX}
                y2={s.pocketBotY}
                stroke={palette.cavityColor}
                strokeWidth="2.8"
                strokeLinecap="round"
                opacity="0.52"
                filter={`url(#${uid}_blurXs)`}
              />
              <line
                x1={s.pocketTopX}
                y1={s.pocketTopY}
                x2={s.pocketBotX}
                y2={s.pocketBotY}
                stroke={palette.subtleSeam}
                strokeWidth="0.82"
              />
              <line
                x1={s.pocketTopX - 2}
                y1={s.pocketTopY}
                x2={s.pocketTopX + 2}
                y2={s.pocketTopY}
                stroke={palette.stitchStroke}
                strokeWidth="1"
              />
            </g>
          ) : null}

          {/* Side-profile crisp front press crease */}
          {d.creaseStyle === 'front_crease' && (
            <path
              d={`M ${s.frontHipX - 3} ${s.hipY + 8} Q ${s.frontKneeX - 1.5} ${s.kneeY}, ${s.frontHemX - 1.2} ${s.hemY - (isCuffed ? 20 : 4)}`}
              fill="none"
              stroke={palette.foldHighlight}
              strokeWidth="1.2"
              opacity="0.55"
            />
          )}

          {/* Side-profile Hem: Cuffed / Elastic / Plain */}
          {isCuffed && (
            <g>
              {/* Soft overhang shadow behind cuff top edge */}
              <path
                d={`M ${s.backHemX - 1.5} ${s.hemY - 19.8} L ${s.frontHemX + (s.breakFoldDepth > 0 ? 5.2 : 1.5)} ${s.hemY - 19.8} L ${s.frontHemX + (s.breakFoldDepth > 0 ? 5.2 : 1.5)} ${s.hemY - 16} L ${s.backHemX - 1.5} ${s.hemY - 16} Z`}
                fill={palette.foldShadow}
                filter={`url(#${uid}_blurXs)`}
                opacity="0.62"
              />
              {/* Soft leather-contact shadow where cuff kisses the Oxford vamp */}
              {showShoes && (
                <path
                  d={`M ${s.backHemX + 1} ${s.hemY + 1.8} Q ${s.centerX + 2} ${s.hemY + 5.2}, ${s.frontHemX + (s.breakFoldDepth > 0 ? 4.2 : 0.8)} ${s.hemY + 0.4}`}
                  fill="none"
                  stroke="rgba(0,0,0,0.42)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  filter={`url(#${uid}_blurXs)`}
                />
              )}
              <path
                d={`M ${s.backHemX - 1.5} ${s.hemY - 19} L ${s.frontHemX + (s.breakFoldDepth > 0 ? 5.2 : 1.5)} ${s.hemY - 19} Q ${s.frontHemX + (s.breakFoldDepth > 0 ? 5.8 : 2.1)} ${s.hemY - 9.5}, ${s.frontHemX + (s.breakFoldDepth > 0 ? 4.2 : 0.9)} ${s.hemY - 0.8} Q ${s.centerX + 2} ${s.hemY + 4.2}, ${s.backHemX - 0.8} ${s.hemY + 1.4} Z`}
                fill={mixColors(palette.litBase, palette.highlightColor, 0.04)}
                stroke={palette.subtleSeam}
                strokeWidth="0.82"
                strokeLinejoin="round"
              />
              <path
                d={`M ${s.backHemX - 1.5} ${s.hemY - 19} L ${s.frontHemX + (s.breakFoldDepth > 0 ? 5.2 : 1.5)} ${s.hemY - 19} Q ${s.frontHemX + (s.breakFoldDepth > 0 ? 5.8 : 2.1)} ${s.hemY - 9.5}, ${s.frontHemX + (s.breakFoldDepth > 0 ? 4.2 : 0.9)} ${s.hemY - 0.8} Q ${s.centerX + 2} ${s.hemY + 4.2}, ${s.backHemX - 0.8} ${s.hemY + 1.4} Z`}
                fill={`url(#${uid}_sideCyl)`}
              />
              <line x1={s.backHemX} y1={s.hemY - 17.8} x2={s.frontHemX + (s.breakFoldDepth > 0 ? 3.5 : 0)} y2={s.hemY - 17.8} stroke={palette.foldHighlight} strokeWidth="0.72" opacity="0.68" />
              <line x1={s.sideSeamHemX} y1={s.hemY - 18} x2={s.sideSeamHemX} y2={s.hemY - 12} stroke={palette.stitchStroke} strokeWidth="0.9" />
            </g>
          )}
          {isElastic && (
            <g>
              <path
                d={`M ${s.backHemX - 1} ${s.hemY - 14} Q ${s.centerX + 2} ${s.hemY - 12}, ${s.frontHemX + 1} ${s.hemY - 14} L ${s.frontHemX} ${s.hemY - 0.5} Q ${s.centerX + 2} ${s.hemY + 3.8}, ${s.backHemX} ${hemY + 1.2} Z`}
                fill={mixColors(palette.litBase, palette.shadeColor, 0.08)}
                stroke={palette.subtleSeam}
                strokeWidth="0.8"
              />
              {[0.2, 0.4, 0.6, 0.8].map((r) => {
                const gx = s.backHemX + r * (s.frontHemX - s.backHemX);
                return (
                  <line
                    key={r}
                    x1={gx}
                    y1={s.hemY - 12.5}
                    x2={gx}
                    y2={s.hemY - 0.8}
                    stroke={palette.foldShadow}
                    strokeWidth="1.2"
                    opacity="0.5"
                  />
                );
              })}
              {[0.3, 0.62].map((ry) => (
                <path
                  key={ry}
                  d={`M ${s.backHemX} ${s.hemY - 14 + 14 * ry} Q ${s.centerX + 2} ${s.hemY - 12 + 14 * ry}, ${s.frontHemX} ${s.hemY - 14 + 14 * ry}`}
                  fill="none"
                  stroke={palette.stitchStroke}
                  strokeWidth="0.38"
                  strokeDasharray="1.2 1.8"
                  opacity="0.44"
                />
              ))}
            </g>
          )}

          {/* Side-profile Waistband */}
          <path
            d={s.waistbandPath}
            fill={mixColors(palette.litBase, palette.shadeColor, 0.05)}
            stroke={palette.subtleSeam}
            strokeWidth="0.9"
          />
          <path d={s.waistbandPath} fill={`url(#${uid}_sideCyl)`} />

          {/* Belt cross-section on side view */}
          {showBelt && (
            <g>
              <path
                d={`M ${s.backWaistX + 0.5} ${s.waistTop + 1} Q ${s.centerX} ${s.waistTop + 2.5}, ${s.frontWaistX - 0.5} ${s.waistTop + 6.5} L ${s.frontWaistX - 0.2} ${s.waistTop + 18.2} Q ${s.centerX} ${s.waistTop + 14.5}, ${s.backWaistX + 0.5} ${s.waistTop + 12.5} Z`}
                fill={activeBelt.colorHex}
                stroke="rgba(0,0,0,0.45)"
                strokeWidth="0.65"
              />
              {activeBelt.id === 'woven_navy' && (
                <path
                  d={`M ${s.backWaistX + 0.5} ${s.waistTop + 1} Q ${s.centerX} ${s.waistTop + 2.5}, ${s.frontWaistX - 0.5} ${s.waistTop + 6.5} L ${s.frontWaistX - 0.2} ${s.waistTop + 18.2} Q ${s.centerX} ${s.waistTop + 14.5}, ${s.backWaistX + 0.5} ${s.waistTop + 12.5} Z`}
                  fill={`url(#${uid}_beltWoven)`}
                />
              )}
            </g>
          )}

          {/* Pointed side adjuster strap & brushed brass buckle matching front view */}
          {resolvedWaistStyle === 'side_adjusters' && (
            <g>
              <path
                d={`M ${s.sideSeamTopX - 19} ${s.waistTop + 6.4} L ${s.sideSeamTopX + 5} ${s.waistTop + 6.4} L ${s.sideSeamTopX + 9.2} ${s.waistTop + 9.6} L ${s.sideSeamTopX + 5} ${s.waistTop + 12.8} L ${s.sideSeamTopX - 19} ${s.waistTop + 12.8} Z`}
                fill="rgba(0,0,0,0.24)"
                filter={`url(#${uid}_blurXs)`}
              />
              <path
                d={`M ${s.sideSeamTopX - 19} ${s.waistTop + 5.6} L ${s.sideSeamTopX + 5} ${s.waistTop + 5.6} L ${s.sideSeamTopX + 9.2} ${s.waistTop + 8.8} L ${s.sideSeamTopX + 5} ${s.waistTop + 12} L ${s.sideSeamTopX - 19} ${s.waistTop + 12} Z`}
                fill={mixColors(palette.litBase, palette.highlightColor, 0.06)}
                stroke={palette.subtleSeam}
                strokeWidth="0.65"
              />
              <line
                x1={s.sideSeamTopX - 16.5}
                y1={s.waistTop + 8.8}
                x2={s.sideSeamTopX + 4.5}
                y2={s.waistTop + 8.8}
                stroke={palette.stitchStroke}
                strokeWidth="0.4"
                strokeDasharray="1.5 1.3"
                opacity="0.65"
              />
              <rect
                x={s.sideSeamTopX - 8}
                y={s.waistTop + 4.6}
                width="7.2"
                height="8.4"
                rx="1.2"
                fill="none"
                stroke={`url(#${uid}_brassMetal)`}
                strokeWidth="1.65"
              />
              <line
                x1={s.sideSeamTopX - 4.4}
                y1={s.waistTop + 4.8}
                x2={s.sideSeamTopX - 4.4}
                y2={s.waistTop + 12.8}
                stroke={`url(#${uid}_brassMetal)`}
                strokeWidth="0.95"
              />
            </g>
          )}

          {/* Side belt loop */}
          {hasBeltLoops && (
            <rect
              x={s.sideSeamTopX - 3}
              y={s.waistTop - 0.8}
              width="6"
              height={dims.waistHeight + 2}
              rx="1.2"
              fill={mixColors(palette.litBase, palette.highlightColor, 0.05)}
              stroke={palette.subtleSeam}
              strokeWidth="0.65"
            />
          )}

          {/* Subtle Rear Pocket Lip Peek */}
          <line
            x1={s.backWaistX + 1}
            y1={s.backPocketY}
            x2={s.backWaistX + 14}
            y2={s.backPocketY + 2}
            stroke={palette.subtleSeam}
            strokeWidth="0.8"
          />
        </g>

        {/* Side View Rise Measurement Indicator */}
        {showMeasurements && (
          <g>
            <line
              x1={s.frontWaistX + 16}
              y1={s.waistTop + 2}
              x2={s.frontWaistX + 16}
              y2={s.crotchY}
              stroke="#C5A059"
              strokeWidth="1.1"
              strokeDasharray="3 2"
            />
            <line x1={s.frontWaistX + 12} y1={s.waistTop + 2} x2={s.frontWaistX + 20} y2={s.waistTop + 2} stroke="#C5A059" strokeWidth="1" />
            <line x1={s.frontWaistX + 12} y1={s.crotchY} x2={s.frontWaistX + 20} y2={s.crotchY} stroke="#C5A059" strokeWidth="1" />
            <rect x={s.frontWaistX + 22} y={(s.waistTop + s.crotchY) / 2 - 7} width="46" height="14" rx="4" fill="#1E2B33" opacity="0.92" />
            <text x={s.frontWaistX + 45} y={(s.waistTop + s.crotchY) / 2 + 2.4} textAnchor="middle" fill="#F9F3E6" fontSize="6.6" fontWeight="700">
              {d.riseStyle === 'high_rise' ? 'مرتفع' : d.riseStyle === 'low_rise' ? 'منخفض' : 'متوسط'}
            </text>

            {/* Break Indicator */}
            <rect x={s.backHemX - 48} y={s.hemY - 12} width="44" height="13" rx="4" fill="#1E2B33" opacity="0.9" />
            <text x={s.backHemX - 26} y={s.hemY - 3.2} textAnchor="middle" fill="#F9F3E6" fontSize="6.1" fontWeight="700">
              {d.hemStyle === 'cropped_hem' ? 'قصير' : dims.breakType === 'full' ? 'كسرة كاملة' : dims.breakType === 'half' ? 'نصف كسرة' : 'بدون كسرة'}
            </text>
          </g>
        )}
        {/* Side View Interior Tailoring Cutaway */}
        {renderInteriorLiningCutaway()}
      </g>
    );
  };

  // Savile-Row Interior Tailoring Craft Cutaway (Bemberg Half-Knee Silk Lining + French Bearer + Crotch Stay + Heel Tape)
  const renderInteriorLiningCutaway = () => {
    if (!liningGeo || compact) return null;
    const accent = palette.silkLiningAccent;
    const showLabels = !isLoupeClone && zoom === 'fit';

    return (
      <g className="pointer-events-none">
        <g clipPath={`url(#${uid}_bodyClip)`}>
          {/* Waistband French-bearer interior curtain canvas */}
          <path
            d={liningGeo.waistCurtainPath}
            fill={`url(#${uid}_curtainStripes)`}
            opacity="0.78"
          />
          <path
            d={liningGeo.waistCurtainPath}
            fill={palette.silkLining}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="0.65"
            strokeDasharray="2.2 1.6"
          />

          {/* Champagne Bemberg Cupro Silk Half-Knee Lining Panels */}
          {liningGeo.kneeLiningPaths.map((p, idx) => (
            <g key={`kl-${idx}`}>
              <path d={p} fill={`url(#${uid}_bembergSilk)`} />
              <path d={p} fill={`url(#${uid}_bembergSheen)`} />
              <path
                d={p}
                fill="none"
                stroke={accent}
                strokeWidth="0.6"
                strokeDasharray="2.4 2"
                opacity="0.72"
              />
            </g>
          ))}

          {/* Authentic Serrated Pinking-Shear Lower Edge on Silk Lining */}
          {liningGeo.pinkedEdgePaths.map((p, idx) => (
            <path
              key={`pe-${idx}`}
              d={p}
              fill="none"
              stroke={accent}
              strokeWidth="0.95"
              strokeLinejoin="round"
              opacity="0.88"
            />
          ))}

          {/* Reinforced Crotch Stay / Saddle Shield */}
          <path
            d={liningGeo.crotchStayPath}
            fill={palette.silkLining}
            fillOpacity="0.34"
            stroke={accent}
            strokeWidth="0.75"
            strokeDasharray="1.8 1.4"
          />

          {/* Protective Heel-Guard Tape inside Lower Hem */}
          {liningGeo.heelGuardPaths.map((p, idx) => (
            <path
              key={`hg-${idx}`}
              d={p}
              fill={accent}
              fillOpacity="0.32"
              stroke={accent}
              strokeWidth="0.75"
              opacity="0.9"
            />
          ))}
        </g>

        {/* Subtle Architectural Bespoke Construction Callouts */}
        {showLabels &&
          liningGeo.callouts.map((c) => {
            const boxW = Math.max(40, c.text.length * 3.6 + 12);
            const clampedLabelX =
              c.align === 'start'
                ? Math.min(PANTS_CANVAS_WIDTH - boxW - 4, c.labelX)
                : Math.max(boxW + 4, c.labelX);
            const rectX = c.align === 'start' ? clampedLabelX : clampedLabelX - boxW;
            const elbowX = c.align === 'start' ? rectX - 4 : rectX + boxW + 4;
            return (
              <g key={c.id}>
                <path
                  d={`M ${c.anchorX} ${c.anchorY} L ${elbowX} ${c.labelY} L ${c.align === 'start' ? rectX : rectX + boxW} ${c.labelY}`}
                  fill="none"
                  stroke="#C4A265"
                  strokeWidth="0.8"
                  strokeDasharray="2 1.5"
                  opacity="0.92"
                />
                <circle cx={c.anchorX} cy={c.anchorY} r="2.2" fill="#1E2B33" stroke="#E6C87A" strokeWidth="0.8" />
                <rect
                  x={rectX}
                  y={c.labelY - 6.5}
                  width={boxW}
                  height="13"
                  rx="3.5"
                  fill="#0F2C33"
                  fillOpacity="0.92"
                  stroke="#C4A265"
                  strokeWidth="0.55"
                />
                <text
                  x={rectX + boxW * 0.5}
                  y={c.labelY + 2.2}
                  textAnchor="middle"
                  fill="#F9F3E6"
                  fontSize="5.9"
                  fontWeight="700"
                >
                  {c.text}
                </text>
              </g>
            );
          })}
      </g>
    );
  };

  // Upgraded RTL Dark-Mode-Aware Measurement Guide Overlay
  const renderMeasurementsOverlay = () => {
    if (!showMeasurements || compact || viewSide === 'side') return null;
    const pillBg = '#1E2B33';
    const pillText = '#F9F3E6';
    const accent = '#C5A059';

    return (
      <g className="pointer-events-none">
        {/* Waist — cleanly sits beneath waistband when hanger is shown so it never collides with walnut bar */}
        <line x1={wL} y1={showHanger ? waistBottom + 6 : waistTop - 9} x2={wR} y2={showHanger ? waistBottom + 6 : waistTop - 9} stroke={accent} strokeWidth="1" strokeDasharray="3 2" />
        <line x1={wL} y1={(showHanger ? waistBottom + 6 : waistTop - 9) - 4} x2={wL} y2={(showHanger ? waistBottom + 6 : waistTop - 9) + 4} stroke={accent} strokeWidth="1" />
        <line x1={wR} y1={(showHanger ? waistBottom + 6 : waistTop - 9) - 4} x2={wR} y2={(showHanger ? waistBottom + 6 : waistTop - 9) + 4} stroke={accent} strokeWidth="1" />
        <rect x={cx - 32} y={showHanger ? waistBottom + 0.5 : waistTop - 22} width="64" height="12.5" rx="4" fill={pillBg} stroke={accent} strokeWidth="0.6" />
        <text x={cx} y={showHanger ? waistBottom + 9.1 : waistTop - 13.4} textAnchor="middle" fill={pillText} fontSize="6.6" fontWeight="700">
          {measurements?.waist ? `الخصر ${fmt(measurements.waist)}` : 'الخصر'}
        </text>

        {/* Hips */}
        <line x1={hL - 4} y1={hipY} x2={hR + 4} y2={hipY} stroke={accent} strokeWidth="0.95" strokeDasharray="2.5 2" opacity="0.9" />
        <rect x={cx - 32} y={hipY - 6.5} width="64" height="12.5" rx="4" fill={pillBg} stroke={accent} strokeWidth="0.55" opacity="0.95" />
        <text x={cx} y={hipY + 2} textAnchor="middle" fill={pillText} fontSize="6.5" fontWeight="700">
          {measurements?.hips ? `الأرداف ${fmt(measurements.hips)}` : 'الأرداف'}
        </text>

        {/* Knee */}
        <line x1={cx - dims.kneeOuterX - 2} y1={kneeY} x2={cx - dims.kneeInnerX + 2} y2={kneeY} stroke={accent} strokeWidth="0.95" strokeDasharray="2.5 2" />
        <rect x={cx - (dims.kneeOuterX + dims.kneeInnerX) / 2 - 26} y={kneeY - 6.5} width="52" height="12" rx="4" fill={pillBg} stroke={accent} strokeWidth="0.5" opacity="0.94" />
        <text x={cx - (dims.kneeOuterX + dims.kneeInnerX) / 2} y={kneeY + 1.8} textAnchor="middle" fill={pillText} fontSize="6.2" fontWeight="700">
          {measurements?.knee ? `الركبة ${fmt(measurements.knee)}` : 'الركبة'}
        </text>

        {/* Thigh (right leg) */}
        {measurements?.thigh && (
          <g>
            <line x1={cx + dims.crotchInnerHalf + 4} y1={crotchY + 18} x2={cx + dims.thighOuterX - 2} y2={crotchY + 18} stroke={accent} strokeWidth="0.95" strokeDasharray="2.5 2" />
            <rect x={cx + (dims.thighOuterX + dims.crotchInnerHalf) / 2 - 24} y={crotchY + 12} width="48" height="12" rx="4" fill={pillBg} stroke={accent} strokeWidth="0.5" />
            <text x={cx + (dims.thighOuterX + dims.crotchInnerHalf) / 2} y={crotchY + 20.2} textAnchor="middle" fill={pillText} fontSize="6.1" fontWeight="700">
              الفخذ {fmt(measurements.thigh)}
            </text>
          </g>
        )}

        {/* Total Length (outer right edge) */}
        <line x1={hR + 14} y1={waistTop + 2} x2={hR + 14} y2={hemY} stroke={accent} strokeWidth="1" strokeDasharray="3 2" />
        <line x1={hR + 10} y1={waistTop + 2} x2={hR + 18} y2={waistTop + 2} stroke={accent} strokeWidth="1" />
        <line x1={hR + 10} y1={hemY} x2={hR + 18} y2={hemY} stroke={accent} strokeWidth="1" />
        <rect x={hR + 2} y={(waistTop + hemY) / 2 - 7} width="42" height="13" rx="4" fill={pillBg} stroke={accent} strokeWidth="0.55" />
        <text x={hR + 23} y={(waistTop + hemY) / 2 + 1.8} textAnchor="middle" fill={pillText} fontSize="6.1" fontWeight="700">
          {measurements?.length ? fmt(measurements.length) : 'الطول'}
        </text>

        {/* Hem opening */}
        <line x1={cx - dims.hemOuterX} y1={hemY + 12} x2={cx - dims.hemInnerX} y2={hemY + 12} stroke={accent} strokeWidth="1" strokeDasharray="2.5 2" />
        <rect x={leftLegMidBot - 28} y={hemY + 15.5} width="56" height="12.5" rx="4" fill={pillBg} stroke={accent} strokeWidth="0.55" />
        <text x={leftLegMidBot} y={hemY + 24.1} textAnchor="middle" fill={pillText} fontSize="6.3" fontWeight="700">
          {measurements?.hemWidth ? `الفتحة ${fmt(measurements.hemWidth)}` : 'الفتحة'}
        </text>
      </g>
    );
  };

  // Upgraded Interactive Hotspot Detail Pins with Architectural Label Callouts
  const renderHotspots = () => {
    if (!showHotspots || compact || isLoupeClone || zoom !== 'fit' || !onZoneZoom) return null;
    return (
      <g>
        {hotspots.map((pin) => {
          const isHovered = hoveredPinId === pin.id;
          const placeLeft = pin.x > cx;
          const labelW = Math.max(52, pin.label.length * 4.4 + 12);
          const lx = placeLeft ? Math.max(6, pin.x - 13 - labelW) : Math.min(PANTS_CANVAS_WIDTH - labelW - 6, pin.x + 13);
          return (
            <g
              key={pin.id}
              onClick={(e) => {
                e.stopPropagation();
                onZoneZoom(pin.zoom);
              }}
              onMouseEnter={() => setHoveredPinId(pin.id)}
              onMouseLeave={() => setHoveredPinId((prev) => (prev === pin.id ? null : prev))}
              className="cursor-pointer"
            >
              <circle
                cx={pin.x}
                cy={pin.y}
                r={isHovered ? '11.5' : '9.2'}
                fill="rgba(30,43,51,0.2)"
                stroke="#C4A265"
                strokeWidth={isHovered ? '1.15' : '0.85'}
              />
              <circle cx={pin.x} cy={pin.y} r="4.3" fill="#1E2B33" stroke="#F9F3E6" strokeWidth="1.25" />
              <circle cx={pin.x} cy={pin.y} r="1.4" fill="#E6C87A" />
              {/* Crisp Arabic callout pill always subtle, brighter on hover */}
              <g opacity={isHovered ? 1 : 0.88}>
                <line
                  x1={pin.x + (placeLeft ? -6 : 6)}
                  y1={pin.y}
                  x2={placeLeft ? lx + labelW : lx}
                  y2={pin.y}
                  stroke="#C4A265"
                  strokeWidth="0.7"
                />
                <rect
                  x={lx}
                  y={pin.y - 6.8}
                  width={labelW}
                  height="13.6"
                  rx="4"
                  fill={isHovered ? '#1E2B33' : '#0F252C'}
                  fillOpacity={isHovered ? '0.96' : '0.86'}
                  stroke="#C4A265"
                  strokeWidth={isHovered ? '0.75' : '0.5'}
                />
                <text
                  x={lx + labelW * 0.5}
                  y={pin.y + 2.3}
                  textAnchor="middle"
                  fill="#F9F3E6"
                  fontSize="5.8"
                  fontWeight="700"
                >
                  {pin.label}
                </text>
              </g>
              <title>{pin.label}</title>
            </g>
          );
        })}
      </g>
    );
  };

  const activeBodyPath = viewSide === 'side' ? sideGeo.bodyPath : pantsBodyPath;

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox.map((n) => n.toFixed(2)).join(' ')}
      preserveAspectRatio="xMidYMid meet"
      className={
        className ||
        (compact
          ? 'w-full h-full max-w-full max-h-full block'
          : 'w-full max-w-[290px] sm:max-w-[330px] h-auto max-h-full block mx-auto')
      }
      role="img"
      aria-label={`معاينة بنطال ${d.cutName} - ${d.fabricTypeName} - ${d.fabricColorName}`}
      {...(includeDataAttrs
        ? {
            'data-cut-style': d.cutStyle,
            'data-rise-style': d.riseStyle,
            'data-pleat-style': d.pleatStyle,
            'data-pocket-style': d.pocketStyle,
            'data-hem-style': d.hemStyle,
            'data-crease-style': d.creaseStyle,
            'data-fabric-color': d.fabricColor,
            'data-view-side': viewSide,
          }
        : {})}
    >
      <PantsSvgDefs
        uid={uid}
        palette={palette}
        fabricPhysics={fabricPhysics}
        fabricType={d.fabricType}
        dims={dims}
        viewSide={viewSide}
        pantsBodyPath={activeBodyPath}
        leftLegMinX={leftLegMinX}
        rightLegMaxX={rightLegMaxX}
        crotchY={crotchY}
        hemY={hemY}
        cx={cx}
      />

      {viewSide === 'side' ? (
        renderSideProfileContent()
      ) : (
        <>
          {/* Luxury Bespoke Atelier Studio Scenography (Halo + Drafting Scale Ticks + Grounded Pedestal) */}
          {!compact && !isLoupeClone && (() => {
            const floorY = Math.min(410, showShoes ? Math.max(hemY + 26, 398) : hemY + 18);
            return (
              <g className="pointer-events-none">
                {/* Soft figure-ground spotlight halo */}
                <ellipse cx={cx} cy="190" rx="124" ry="164" fill={`url(#${uid}_atelierHalo)`} />
                {/* Whisper-faint bespoke pattern drafting scale ticks along outer left studio margin */}
                <g opacity="0.22" stroke="#A8844A" strokeWidth="0.6">
                  <line x1="14" y1="62" x2="14" y2="362" strokeDasharray="1 5" />
                  {[70, 120, 170, 220, 270, 320, 360].map((ty, idx) => (
                    <line key={ty} x1="10" y1={ty} x2={idx % 2 === 0 ? '17' : '15'} y2={ty} />
                  ))}
                </g>
                {/* Grounded atelier floor horizon & dual-layer velvet ambient shadow */}
                <line x1="20" y1={floorY - 1} x2="260" y2={floorY - 1} stroke={`url(#${uid}_pedestalLine)`} strokeWidth="0.72" />
                <ellipse
                  cx={cx}
                  cy={floorY}
                  rx={showShoes ? 98 : 88}
                  ry="10.2"
                  fill={`url(#${uid}_floorShadow)`}
                  opacity={palette.isDark ? 0.34 : 0.16}
                />
                <ellipse
                  cx={cx}
                  cy={floorY - 0.8}
                  rx={showShoes ? 64 : 56}
                  ry="4.2"
                  fill={`url(#${uid}_floorShadow)`}
                  opacity={palette.isDark ? 0.44 : 0.21}
                />
              </g>
            );
          })()}

          {/* Cut Comparison Reference Ghost Outline (Regular Fit) */}
          {ghostPath && (
            <path
              d={ghostPath}
              fill="rgba(197,160,89,0.06)"
              stroke="#C5A059"
              strokeWidth="1.25"
              strokeDasharray="4 3"
              opacity="0.72"
            />
          )}

          {/* Interior waistband curtain when hanger is off */}
          {renderWaistbandInterior()}

          {/* Walnut & Brass Clamp Hanger */}
          {renderHanger(waistTop, wL, wR)}

          {/* Bespoke Oxford Dress Shoes */}
          {renderFrontBackShoes()}

          {/* Main Sculpted Trousers */}
          <g>
            <path
              d={pantsBodyPath}
              fill={palette.litBase}
              stroke={palette.opticalEdge}
              strokeWidth="0.72"
              strokeOpacity="0.64"
              strokeLinejoin="round"
            />

            <g
              clipPath={`url(#${uid}_bodyClip)`}
              onClick={onZoneZoom ? () => onZoneZoom('legs') : undefined}
              className={onZoneZoom ? 'cursor-pointer' : undefined}
            >
              {/* Tactile Fabric Weave (boosted cleanly when zoomed or inside 2.65× loupe) */}
              <path
                d={pantsBodyPath}
                fill={`url(#${uid}_weave)`}
                opacity={isLoupeClone ? 1 : zoom === 'fit' ? fabricPhysics.weaveOpacity * 0.92 : Math.min(1, fabricPhysics.weaveOpacity * 1.08)}
              />

              {/* Procedural Organic Cloth Micro-Grain (skipped in compact thumbnails & loupe for crisp weave read) */}
              {!compact && !isLoupeClone && (
                <rect x="0" y="0" width={PANTS_CANVAS_WIDTH} height={PANTS_CANVAS_HEIGHT} filter={`url(#${uid}_clothGrain)`} pointerEvents="none" />
              )}

              {/* Seamless Cross-Faded Pelvis Wrap */}
              <g mask={`url(#${uid}_pelvisMask)`}>
                <path d={pantsBodyPath} fill={`url(#${uid}_pelvisHoriz)`} />
              </g>

              {/* Seamless Cross-Faded Per-Leg Directional Wraps */}
              <g mask={`url(#${uid}_legsMask)`}>
                <g clipPath={`url(#${uid}_leftHalfClip)`}>
                  <path d={pantsBodyPath} fill={`url(#${uid}_leftLegCyl)`} />
                </g>
                <g clipPath={`url(#${uid}_rightHalfClip)`}>
                  <path d={pantsBodyPath} fill={`url(#${uid}_rightLegCyl)`} />
                </g>
              </g>

              {/* Anatomical Back-View Seat & Hip Volume Sculpting */}
              {viewSide === 'back' && (
                <g opacity="0.82">
                  <ellipse cx={cx - dims.hipHalf * 0.44} cy={hipY - 8} rx={dims.hipHalf * 0.36} ry="34" fill={`url(#${uid}_seatVolumeGlow)`} />
                  <ellipse cx={cx + dims.hipHalf * 0.44} cy={hipY - 8} rx={dims.hipHalf * 0.36} ry="34" fill={`url(#${uid}_seatVolumeGlow)`} />
                  {/* Subtle under-seat gravity drape curve */}
                  <path
                    d={`M ${cx - dims.hipHalf + 12} ${crotchY + 6} Q ${cx - dims.hipHalf * 0.44} ${crotchY + 15}, ${cx - 4} ${crotchY + 5}`}
                    fill="none"
                    stroke={palette.foldShadow}
                    strokeWidth="3.2"
                    opacity="0.34"
                    filter={`url(#${uid}_blurSm)`}
                  />
                  <path
                    d={`M ${cx + 4} ${crotchY + 5} Q ${cx + dims.hipHalf * 0.44} ${crotchY + 15}, ${cx + dims.hipHalf - 12} ${crotchY + 6}`}
                    fill="none"
                    stroke={palette.foldShadow}
                    strokeWidth="3.2"
                    opacity="0.34"
                    filter={`url(#${uid}_blurSm)`}
                  />
                </g>
              )}

              {/* Subtle Organic Inner-Thigh Ambient Occlusion & Gravity Drape Folds */}
              <g opacity={Math.min(0.62, 0.38 * fabricPhysics.drapeSoftness + 0.14)} filter={`url(#${uid}_blurSm)`}>
                <path d={`M ${cx - dims.crotchInnerHalf - 5} ${crotchY + 14} Q ${cx - dims.kneeInnerX - 10} ${kneeY - 26}, ${cx - dims.calfInnerX - 6} ${calfY + 8}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.1" />
                <path d={`M ${cx + dims.crotchInnerHalf + 5} ${crotchY + 14} Q ${cx + dims.kneeInnerX + 10} ${kneeY - 26}, ${cx + dims.calfInnerX + 6} ${calfY + 8}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.1" />
                {/* Natural fabric fork tension drapes (especially visible on soft linen & tropical fabrics) */}
                <path d={`M ${cx - 4} ${crotchY - 2} Q ${cx - dims.hipHalf * 0.34} ${crotchY + 6}, ${cx - dims.hipHalf * 0.56} ${crotchY - 4}`} fill="none" stroke={palette.foldShadow} strokeWidth="1.9" opacity="0.58" />
                <path d={`M ${cx + 4} ${crotchY - 2} Q ${cx + dims.hipHalf * 0.34} ${crotchY + 6}, ${cx + dims.hipHalf * 0.56} ${crotchY - 4}`} fill="none" stroke={palette.foldShadow} strokeWidth="1.9" opacity="0.58" />
              </g>

              {/* Soft Crotch Depth Occlusion */}
              <ellipse
                cx={cx}
                cy={crotchY + 6}
                rx="24"
                ry="16"
                fill={`url(#${uid}_crotchShadow)`}
                filter={`url(#${uid}_blurSm)`}
              />

              {/* Overhead 35° Softbox Glow & Hem Drape Weight */}
              <path d={pantsBodyPath} fill={`url(#${uid}_studioGlow)`} />
              <path d={pantsBodyPath} fill={`url(#${uid}_hemWeightGrad)`} />

              {/* Subtle Knee Luster */}
              {viewSide === 'front' && (
                <g opacity="0.58">
                  <ellipse cx={leftCreaseXMid} cy={kneeY - 8} rx="18" ry="38" fill={`url(#${uid}_kneeGlow)`} />
                  <ellipse cx={rightCreaseXMid} cy={kneeY - 8} rx="18" ry="38" fill={`url(#${uid}_kneeGlow)`} />
                </g>
              )}

              {/* Subtle Back-of-Knee Soft Articulation Fold */}
              {viewSide === 'back' && (
                <g opacity="0.48" filter={`url(#${uid}_blurSm)`}>
                  <path d={`M ${cx - dims.kneeOuterX + 10} ${kneeY - 2} Q ${leftCreaseXMid} ${kneeY + 5}, ${cx - dims.kneeInnerX - 6} ${kneeY - 3}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.2" />
                  <path d={`M ${cx + dims.kneeInnerX + 6} ${kneeY - 3} Q ${rightCreaseXMid} ${kneeY + 5}, ${cx + dims.kneeOuterX - 10} ${kneeY - 2}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.2" />
                </g>
              )}

              {/* Crisp optical satin rim highlight along outer leg edges */}
              <path
                d={`M ${wL + 1.4} ${waistBottom + 10} Q ${hL + 1.8} ${hipY}, ${cx - dims.kneeOuterX + 1.8} ${kneeY} L ${cx - dims.calfOuterX + 1.5} ${calfY}`}
                fill="none"
                stroke={palette.rimHighlight}
                strokeWidth="1.25"
                opacity="0.62"
              />
              <path
                d={`M ${wR - 1.4} ${waistBottom + 10} Q ${hR - 1.8} ${hipY}, ${cx + dims.kneeOuterX - 1.8} ${kneeY} L ${cx + dims.calfOuterX - 1.5} ${calfY}`}
                fill="none"
                stroke={palette.rimHighlight}
                strokeWidth="1.0"
                opacity="0.42"
              />

              {/* Subtle stacked break ripples above hem for half/full break */}
              {dims.breakType !== 'none' && d.hemStyle !== 'cropped_hem' && d.hemStyle !== 'elastic_hem' && (
                <g opacity={showShoes ? 0.56 : 0.32} filter={`url(#${uid}_blurXs)`}>
                  <path d={`M ${cx - dims.hemOuterX + 4} ${hemY - 12} Q ${leftLegMidBot} ${hemY - 7}, ${cx - dims.hemInnerX - 4} ${hemY - 13}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.0" />
                  <path d={`M ${cx + dims.hemInnerX + 4} ${hemY - 13} Q ${rightLegMidBot} ${hemY - 7}, ${cx + dims.hemOuterX - 4} ${hemY - 12}`} fill="none" stroke={palette.foldShadow} strokeWidth="3.0" />
                  {dims.breakType === 'full' && (
                    <>
                      <path d={`M ${cx - dims.hemOuterX + 6} ${hemY - 22} Q ${leftLegMidBot} ${hemY - 17}, ${cx - dims.hemInnerX - 6} ${hemY - 23}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.1" opacity="0.68" />
                      <path d={`M ${cx + dims.hemInnerX + 6} ${hemY - 23} Q ${rightLegMidBot} ${hemY - 17}, ${cx + dims.hemOuterX - 6} ${hemY - 22}`} fill="none" stroke={palette.foldShadow} strokeWidth="2.1" opacity="0.68" />
                    </>
                  )}
                </g>
              )}

              {/* 3D Knife-Edge Tailored Center Press Crease (flanking valley + crisp specular ridge) */}
              {d.creaseStyle === 'front_crease' && viewSide === 'front' && (
                <g>
                  {[
                    { top: leftCreaseXTop, mid: leftCreaseXMid, bot: leftCreaseXBot },
                    { top: rightCreaseXTop, mid: rightCreaseXMid, bot: rightCreaseXBot },
                  ].map((c, idx) => (
                    <g key={idx}>
                      {/* Shadow flank on right side of pressed ridge */}
                      <path
                        d={`M ${c.top + 1.4} ${waistBottom + 26} Q ${c.mid + 1.2} ${kneeY}, ${c.bot + 1.0} ${hemY - 6}`}
                        fill="none"
                        stroke={palette.foldShadow}
                        strokeWidth={2.0 * fabricPhysics.creaseSharpness}
                        opacity={Math.min(0.5, 0.36 * fabricPhysics.creaseSharpness)}
                        filter={`url(#${uid}_blurXs)`}
                      />
                      {/* Micro-shadow valley on left side for knife-edge depth */}
                      <path
                        d={`M ${c.top - 1.1} ${waistBottom + 32} Q ${c.mid - 0.9} ${kneeY}, ${c.bot - 0.7} ${hemY - 10}`}
                        fill="none"
                        stroke={palette.foldShadow}
                        strokeWidth="0.9"
                        opacity={0.18 * fabricPhysics.creaseSharpness}
                      />
                      {/* Specular pressed knife ridge */}
                      <path
                        d={`M ${c.top} ${waistBottom + 26} Q ${c.mid} ${kneeY}, ${c.bot} ${hemY - 6}`}
                        fill="none"
                        stroke={palette.foldHighlight}
                        strokeWidth={1.05 * Math.min(1.15, fabricPhysics.creaseSharpness)}
                        opacity={Math.min(0.8, 0.64 * fabricPhysics.creaseSharpness)}
                      />
                    </g>
                  ))}
                </g>
              )}

              {/* Front Pleats */}
              {renderFrontPleats()}
            </g>

            {/* Pockets (front or back) */}
            <g
              onClick={onZoneZoom ? () => onZoneZoom('waist') : undefined}
              className={onZoneZoom ? 'cursor-pointer' : undefined}
            >
              {renderPockets()}
            </g>

            {/* Hems */}
            <g
              onClick={onZoneZoom ? () => onZoneZoom('hem') : undefined}
              className={onZoneZoom ? 'cursor-pointer' : undefined}
            >
              {renderHems()}
            </g>

            {/* Waistband & Closure */}
            <g
              onClick={onZoneZoom ? () => onZoneZoom('waist') : undefined}
              className={onZoneZoom ? 'cursor-pointer' : undefined}
            >
              {viewSide === 'back' ? renderBackWaistband() : renderFrontWaistAndFly()}
            </g>
          </g>

          {/* Savile-Row Interior Tailoring Craft Cutaway */}
          {renderInteriorLiningCutaway()}

          {/* Measurements Overlay */}
          {renderMeasurementsOverlay()}
        </>
      )}

      {/* Hotspot Detail Pins */}
      {renderHotspots()}
    </svg>
  );
};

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

  const [viewMode, setViewMode] = useState<PantsPreviewViewSide | 'dual'>(initialViewSide);
  const [zoom, setZoom] = useState<PantsPreviewZoom>(initialZoom);
  const [lighting, setLighting] = useState<PantsPreviewLighting>(initialLighting);
  const [hangerVisible, setHangerVisible] = useState<boolean>(
    showHangerProp !== undefined ? showHangerProp : !compact
  );
  const [shoesVisible, setShoesVisible] = useState<boolean>(
    showShoesProp !== undefined ? showShoesProp : false
  );
  const [showMeasurements, setShowMeasurements] = useState<boolean>(false);
  const [showCutCompare, setShowCutCompare] = useState<boolean>(false);
  const [showHotspots, setShowHotspots] = useState<boolean>(false);
  const [showLining, setShowLining] = useState<boolean>(false);
  const [showLoupe, setShowLoupe] = useState<boolean>(false);
  const [loupeState, setLoupeState] = useState<{
    stageX: number;
    stageY: number;
    svgX: number;
    svgY: number;
    stageW: number;
    stageH: number;
    active: boolean;
  }>({
    stageX: 160,
    stageY: 110,
    svgX: 126,
    svgY: 78,
    stageW: 320,
    stageH: 380,
    active: false,
  });
  const [exporting, setExporting] = useState<boolean>(false);

  const dragStartRef = useRef<{ x: number; y: number; pointerId: number; dragged: boolean } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  const internalSvgRef = useRef<SVGSVGElement | null>(null);
  const assignSvgRef = useCallback(
    (node: SVGSVGElement | null) => {
      internalSvgRef.current = node;
      if (typeof svgRef === 'function') {
        svgRef(node);
      } else if (svgRef && 'current' in svgRef) {
        (svgRef as React.MutableRefObject<SVGSVGElement | null>).current = node;
      }
    },
    [svgRef]
  );

  const d = useMemo(() => normalizePantsDesign(design), [design]);
  const specSummary = useMemo(() => getPantsSpecSummary(d, measurements), [d, measurements]);
  const palette = useMemo(
    () => buildPantsPalette(d.fabricColor, lighting),
    [d.fabricColor, lighting]
  );
  const fabricPhysics = useMemo(
    () => getFabricPhysicsProfile(d.fabricType),
    [d.fabricType]
  );
  const dims = useMemo(
    () => computePantsDimensions(d, measurements),
    [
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
    ]
  );
  const refDims = useMemo(
    () => computePantsDimensions(d, measurements, 'regular_fit'),
    [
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
    ]
  );

  const activeSingleView: PantsPreviewViewSide =
    viewMode === 'dual' ? 'front' : viewMode;

  const [animatedBox, setAnimatedBox] = useState<[number, number, number, number]>(() =>
    getZoomViewBox(initialZoom, d.pocketStyle, activeSingleView)
  );
  const animBoxRef = useRef<[number, number, number, number]>(
    getZoomViewBox(initialZoom, d.pocketStyle, activeSingleView)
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
      if (tiltRafRef.current !== null) window.cancelAnimationFrame(tiltRafRef.current);
      if (zoomRafRef.current !== null) window.cancelAnimationFrame(zoomRafRef.current);
    };
  }, []);

  useEffect(() => {
    if (showHangerProp !== undefined) setHangerVisible(showHangerProp);
  }, [showHangerProp]);

  useEffect(() => {
    if (showShoesProp !== undefined) setShoesVisible(showShoesProp);
  }, [showShoesProp]);

  useEffect(() => {
    const target = getZoomViewBox(zoom, d.pocketStyle, activeSingleView);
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

    const duration = 260;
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
  }, [zoom, d.pocketStyle, activeSingleView, compact]);

  // Auto-flip cleanly when choosing rear pockets or front tailoring options
  const prevPocketRef = useRef(d.pocketStyle);
  const prevFrontDetailRef = useRef(`${d.pleatStyle}|${d.creaseStyle}|${d.closureStyle}|${d.waistStyle}`);
  useEffect(() => {
    if (showHangerProp !== undefined || compact) {
      prevPocketRef.current = d.pocketStyle;
      prevFrontDetailRef.current = `${d.pleatStyle}|${d.creaseStyle}|${d.closureStyle}|${d.waistStyle}`;
      return;
    }
    if (viewMode === 'dual') {
      prevPocketRef.current = d.pocketStyle;
      prevFrontDetailRef.current = `${d.pleatStyle}|${d.creaseStyle}|${d.closureStyle}|${d.waistStyle}`;
      return;
    }
    if (prevPocketRef.current !== d.pocketStyle) {
      prevPocketRef.current = d.pocketStyle;
      if (d.pocketStyle === 'back_plain' || d.pocketStyle === 'back_buttoned') {
        setViewMode('back');
      } else {
        setViewMode('front');
      }
    }
    const frontKey = `${d.pleatStyle}|${d.creaseStyle}|${d.closureStyle}|${d.waistStyle}`;
    if (prevFrontDetailRef.current !== frontKey) {
      prevFrontDetailRef.current = frontKey;
      setViewMode('front');
    }
  }, [d.pocketStyle, d.pleatStyle, d.creaseStyle, d.closureStyle, d.waistStyle, showHangerProp, compact, viewMode]);

  const handleZoneZoom = useCallback(
    (target: PantsPreviewZoom) => {
      if (!showStudioControls || showLoupe) return;
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
      setZoom((prev) => (prev === target ? 'fit' : target));
    },
    [showStudioControls, showLoupe]
  );

  const flushTiltDom = useCallback(() => {
    tiltRafRef.current = null;
    const { rx, ry, gx, gy, active } = tiltTargetRef.current;
    if (tiltWrapperRef.current) {
      tiltWrapperRef.current.style.transform = active
        ? `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
        : '';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = active ? '1' : '0';
      if (active) {
        glareRef.current.style.background = `radial-gradient(circle 220px at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.12), transparent 72%)`;
      }
    }
  }, []);

  // Reset loupe cleanly when switching to dual view
  useEffect(() => {
    if (viewMode === 'dual' && showLoupe) {
      setShowLoupe(false);
    }
  }, [viewMode, showLoupe]);

  // Position initial loupe neatly over the waistband/pocket craft zone upon activation
  const toggleLoupe = useCallback(() => {
    setShowLoupe((prev) => {
      const next = !prev;
      if (next && stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        setLoupeState({
          stageX: rect.width * 0.46,
          stageY: rect.height * 0.28,
          svgX: PANTS_CENTER_X - 10,
          svgY: dims.waistTopFront + dims.waistHeight + 18,
          stageW: rect.width,
          stageH: rect.height,
          active: true,
        });
      }
      return next;
    });
  }, [dims.waistTopFront, dims.waistHeight]);

  const updateLoupeFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (!stageRef.current || !internalSvgRef.current) return;
      const stageRect = stageRef.current.getBoundingClientRect();
      const svgRect = internalSvgRef.current.getBoundingClientRect();
      if (svgRect.width <= 0 || svgRect.height <= 0) return;

      const [vbX, vbY, vbW, vbH] = animBoxRef.current;
      const scale = Math.min(svgRect.width / vbW, svgRect.height / vbH);
      const renderedW = vbW * scale;
      const renderedH = vbH * scale;
      const offsetX = svgRect.left + (svgRect.width - renderedW) * 0.5;
      const offsetY = svgRect.top + (svgRect.height - renderedH) * 0.5;

      const svgX = vbX + (clientX - offsetX) / scale;
      const svgY = vbY + (clientY - offsetY) / scale;

      setLoupeState({
        stageX: Math.max(12, Math.min(stageRect.width - 12, clientX - stageRect.left)),
        stageY: Math.max(12, Math.min(stageRect.height - 12, clientY - stageRect.top)),
        svgX,
        svgY,
        stageW: stageRect.width,
        stageH: stageRect.height,
        active: true,
      });
    },
    []
  );

  const cycleViewSide = useCallback((step: 1 | -1) => {
    const order: PantsPreviewViewSide[] = ['front', 'side', 'back'];
    setViewMode((prev) => {
      if (prev === 'dual') return prev;
      const idx = order.indexOf(prev);
      const nextIdx = (idx + step + order.length) % order.length;
      return order[nextIdx];
    });
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (compact || viewMode === 'dual') return;
      if (showLoupe) {
        updateLoupeFromClientPoint(e.clientX, e.clientY);
        return;
      }
      if (!showStudioControls) return;
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        pointerId: e.pointerId,
        dragged: false,
      };
    },
    [compact, viewMode, showLoupe, showStudioControls, updateLoupeFromClientPoint]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (compact || viewMode === 'dual' || !stageRef.current) return;

      if (showLoupe) {
        updateLoupeFromClientPoint(e.clientX, e.clientY);
        return;
      }

      if (dragStartRef.current && dragStartRef.current.pointerId === e.pointerId) {
        const dx = e.clientX - dragStartRef.current.x;
        const dy = e.clientY - dragStartRef.current.y;
        if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          cycleViewSide(dx > 0 ? 1 : -1);
          dragStartRef.current = {
            x: e.clientX,
            y: e.clientY,
            pointerId: e.pointerId,
            dragged: true,
          };
          suppressNextClickRef.current = true;
          return;
        }
      }

      if (e.pointerType !== 'mouse') return;
      const rect = stageRef.current.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      tiltTargetRef.current = {
        rx: -ny * 4.2,
        ry: nx * 5.0,
        gx: (nx + 0.5) * 100,
        gy: (ny + 0.5) * 100,
        active: true,
      };
      if (tiltRafRef.current === null) {
        tiltRafRef.current = window.requestAnimationFrame(flushTiltDom);
      }
    },
    [compact, viewMode, showLoupe, updateLoupeFromClientPoint, cycleViewSide, flushTiltDom]
  );

  const handlePointerUp = useCallback(() => {
    dragStartRef.current = null;
  }, []);

  const handlePointerLeave = useCallback(() => {
    dragStartRef.current = null;
    tiltTargetRef.current = { ...tiltTargetRef.current, rx: 0, ry: 0, active: false };
    if (tiltRafRef.current === null) {
      tiltRafRef.current = window.requestAnimationFrame(flushTiltDom);
    }
  }, [flushTiltDom]);

  const loupeViewBox = useMemo(
    () =>
      showLoupe
        ? computeLoupeViewBox(loupeState.svgX, loupeState.svgY, animatedBox, 2.65)
        : animatedBox,
    [showLoupe, loupeState.svgX, loupeState.svgY, animatedBox]
  );

  const handleExportPng = useCallback(async () => {
    if (!internalSvgRef.current || exporting) return;
    setExporting(true);
    try {
      const svgNode = internalSvgRef.current.cloneNode(true) as SVGSVGElement;
      svgNode.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      svgNode.setAttribute('width', String(PANTS_CANVAS_WIDTH * 3));
      svgNode.setAttribute('height', String(PANTS_CANVAS_HEIGHT * 3));
      const serialized = new XMLSerializer().serializeToString(svgNode);
      const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const hasMeas = specSummary.hasAnyMeasurement;
          canvas.width = PANTS_CANVAS_WIDTH * 3 + 64;
          canvas.height = PANTS_CANVAS_HEIGHT * 3 + (hasMeas ? 168 : 132);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            reject(new Error('no-ctx'));
            return;
          }
          // Warm silk cream bespoke atelier plate background
          const grad = ctx.createRadialGradient(
            canvas.width / 2,
            canvas.height * 0.22,
            40,
            canvas.width / 2,
            canvas.height * 0.5,
            canvas.width * 0.92
          );
          grad.addColorStop(0, '#FCF8F0');
          grad.addColorStop(1, '#E8DCC6');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Double hairline antique-gold bespoke frame
          ctx.strokeStyle = 'rgba(168,132,74,0.55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
          ctx.strokeStyle = 'rgba(30,43,51,0.22)';
          ctx.lineWidth = 1;
          ctx.strokeRect(25, 25, canvas.width - 50, canvas.height - 50);

          // Draw high-res trouser artwork
          ctx.drawImage(img, 32, 26, PANTS_CANVAS_WIDTH * 3, PANTS_CANVAS_HEIGHT * 3);

          // Fabric color swatch circle in footer
          const swatchX = 72;
          const swatchY = canvas.height - (hasMeas ? 88 : 66);
          ctx.beginPath();
          ctx.arc(swatchX, swatchY, 18, 0, Math.PI * 2);
          ctx.fillStyle = d.fabricColor || '#1B2D48';
          ctx.fill();
          ctx.strokeStyle = '#A8844A';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Footer bespoke typography
          ctx.fillStyle = '#1E2B33';
          ctx.textAlign = 'center';
          ctx.font = 'bold 28px "Tajawal", system-ui, sans-serif';
          ctx.fillText(
            `غُرزة · ${specSummary.cutEnglish} · ${fabricPhysics.labelAr}`,
            canvas.width / 2,
            canvas.height - (hasMeas ? 92 : 70)
          );
          ctx.fillStyle = '#6E5332';
          ctx.font = '600 20px "Tajawal", system-ui, sans-serif';
          ctx.fillText(
            `${d.fabricColorName} · ${specSummary.riseLabel} · ${d.hemName}`,
            canvas.width / 2,
            canvas.height - (hasMeas ? 60 : 38)
          );

          if (hasMeas && measurements) {
            const parts: string[] = [];
            if (measurements.waist) parts.push(`الخصر ${measurements.waist}`);
            if (measurements.hips) parts.push(`الأرداف ${measurements.hips}`);
            if (measurements.length) parts.push(`الطول ${measurements.length}`);
            if (measurements.hemWidth) parts.push(`الفتحة ${measurements.hemWidth}`);
            if (parts.length > 0) {
              ctx.fillStyle = '#3C5860';
              ctx.font = '600 17px "Tajawal", system-ui, sans-serif';
              ctx.fillText(
                `${parts.join('  ·  ')} (${specSummary.unitLabel})`,
                canvas.width / 2,
                canvas.height - 32
              );
            }
          }

          const pngUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = `ghorzah-pants-${d.cutStyle}-${activeSingleView}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('img-load-failed'));
        };
        img.src = url;
      });
    } catch {
      // Keep UI calm if browser blocks image serialization
    } finally {
      setExporting(false);
    }
  }, [exporting, specSummary, fabricPhysics.labelAr, d, measurements, activeSingleView]);

  const lightingBackdropClass = useMemo(
    () => getPantsLightingBackdropClass(lighting),
    [lighting]
  );

  // Ultra-clean Compact Mode (used by receipts, barcodes, tracking, suit cards, order details)
  if (compact) {
    return (
      <div className={`relative flex items-center justify-center select-none w-full h-full ${className}`}>
        <SinglePantsCanvas
          uid={uid}
          viewSide={activeSingleView}
          d={d}
          measurements={measurements}
          palette={palette}
          fabricPhysics={fabricPhysics}
          dims={dims}
          refDims={refDims}
          viewBox={getZoomViewBox('fit', d.pocketStyle, activeSingleView)}
          compact
          showHanger={hangerVisible}
          showShoes={shoesVisible}
          showMeasurements={false}
          showCutCompare={false}
          showHotspots={false}
          showLining={false}
          showStudioControls={false}
          zoom="fit"
          svgRef={assignSvgRef}
        />
      </div>
    );
  }

  // Compute clamped floating circular loupe coordinates inside stage
  const loupeSize = 122;
  const loupeHalf = loupeSize / 2;
  const loupeLeft = Math.max(
    8,
    Math.min(Math.max(8, loupeState.stageW - loupeSize - 8), loupeState.stageX - loupeHalf)
  );
  const preferAbove = loupeState.stageY > loupeSize + 18;
  const loupeTop = preferAbove
    ? Math.max(8, loupeState.stageY - loupeSize - 14)
    : Math.min(Math.max(8, loupeState.stageH - loupeSize - 8), loupeState.stageY + 18);

  return (
    <div
      className={`w-full select-none ${
        fitStage
          ? 'space-y-2 lg:h-full lg:min-h-0 lg:flex lg:flex-col'
          : 'space-y-2.5'
      } ${className}`}
    >
      {/* Dynamic Luxury Atelier Stage (supports Drag-to-Turn + 2.65× Fabric Loupe) */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        className={`relative w-full flex items-center justify-center overflow-hidden rounded-2xl border border-[#C4A265]/28 dark:border-[#C4A265]/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.32)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors duration-300 ${lightingBackdropClass} ${
          showLoupe
            ? 'cursor-crosshair touch-none'
            : showStudioControls && viewMode !== 'dual'
              ? 'cursor-grab active:cursor-grabbing'
              : ''
        } ${fitStage ? 'py-2 lg:py-1 lg:flex-1 lg:min-h-0' : viewMode === 'side' ? 'pt-9 pb-2.5' : 'py-2.5'}`}
      >
        <div
          ref={glareRef}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{ opacity: 0 }}
        />

        {/* Delicate Architectural Corner Filigree Brackets */}
        <span aria-hidden="true" className="pointer-events-none absolute top-2.5 start-2.5 h-3.5 w-3.5 border-t border-s border-[#C4A265]/50 rounded-ts-sm" />
        <span aria-hidden="true" className="pointer-events-none absolute top-2.5 end-2.5 h-3.5 w-3.5 border-t border-e border-[#C4A265]/50 rounded-te-sm" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 start-2.5 h-3.5 w-3.5 border-b border-s border-[#C4A265]/50 rounded-bs-sm" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 end-2.5 h-3.5 w-3.5 border-b border-e border-[#C4A265]/50 rounded-be-sm" />

        {/* Subtle Vertical Tailoring Stitch & Measuring Tape Ticks along Side Margins */}
        {!compact && viewMode !== 'dual' && (
          <>
            <svg
              aria-hidden="true"
              viewBox="0 0 18 240"
              className="pointer-events-none hidden sm:block absolute start-3.5 inset-y-8 w-4 h-[calc(100%-4rem)] opacity-38 dark:opacity-28"
              preserveAspectRatio="none"
            >
              <line x1="9" y1="0" x2="9" y2="240" stroke="#E08A3C" strokeWidth="1" strokeDasharray="3 5" />
              {[20, 44, 68, 92, 116, 140, 164, 188, 212].map((y, idx) => (
                <line
                  key={y}
                  x1={idx % 2 === 0 ? 3 : 6}
                  y1={y}
                  x2={idx % 2 === 0 ? 15 : 12}
                  y2={y}
                  stroke="#B8893D"
                  strokeWidth={idx % 2 === 0 ? '1.1' : '0.8'}
                />
              ))}
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 18 240"
              className="pointer-events-none hidden sm:block absolute end-3.5 inset-y-8 w-4 h-[calc(100%-4rem)] opacity-38 dark:opacity-28"
              preserveAspectRatio="none"
            >
              <line x1="9" y1="0" x2="9" y2="240" stroke="#E08A3C" strokeWidth="1" strokeDasharray="3 5" />
              {[20, 44, 68, 92, 116, 140, 164, 188, 212].map((y, idx) => (
                <line
                  key={y}
                  x1={idx % 2 === 0 ? 3 : 6}
                  y1={y}
                  x2={idx % 2 === 0 ? 15 : 12}
                  y2={y}
                  stroke="#B8893D"
                  strokeWidth={idx % 2 === 0 ? '1.1' : '0.8'}
                />
              ))}
            </svg>
          </>
        )}

        {/* Tactile Live Fabric Swatch Medallion (clickable to toggle 2.6× Loupe) */}
        {showStudioControls && viewMode !== 'dual' && !showLoupe && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleLoupe();
            }}
            title="انقر لتفعيل عدسة فحص القماش 2.6×"
            className="group absolute top-2.5 start-2.5 z-10 flex items-center gap-1.5 rounded-full border border-[#C4A265]/40 bg-[#FBF7EE]/92 dark:bg-[#0D1C24]/92 ps-1.5 pe-2.5 py-1 shadow-[0_6px_16px_rgba(30,43,51,0.1)] dark:shadow-[0_6px_16px_rgba(0,0,0,0.38)] transition-all duration-200 hover:border-[#C4A265]/80 hover:scale-[1.02] cursor-pointer"
          >
            <span
              className="relative h-5 w-5 shrink-0 rounded-full border border-[#C4A265]/85 shadow-inner overflow-hidden"
              style={{
                background: `radial-gradient(circle at 30% 25%, ${palette.highlightColor} 0%, ${palette.litBase} 52%, ${palette.deepShadeColor} 100%)`,
              }}
            >
              <span className="absolute inset-0 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.12)_0px,rgba(255,255,255,0.12)_1px,transparent_1px,transparent_3px)]" />
            </span>
            <span className="flex flex-col items-start text-start leading-tight">
              <span className="text-[9.5px] font-bold text-[#1E2B33] dark:text-[#EFE4CE] max-w-[92px] truncate">
                {d.fabricColorName}
              </span>
              <span className="text-[8px] font-medium text-[#7B623B] dark:text-[#B9A074] max-w-[96px] truncate">
                {fabricPhysics.labelAr}
              </span>
            </span>
          </button>
        )}

        {/* Cut comparison legend when active */}
        {showCutCompare && dims.canonicalCut !== 'regular_fit' && viewMode !== 'side' && (
          <div className="pointer-events-none absolute bottom-2.5 start-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-[#C4A265]/40 bg-[#1E2B33]/92 px-2.5 py-1 text-[10px] font-bold text-[#F9F3E6] backdrop-blur-sm">
            <span className="inline-block h-0.5 w-3 border-t border-dashed border-[#C4A265]" />
            <span>خط المقارنة: Regular Fit</span>
          </div>
        )}

        {/* Active Interior Cutaway Quiet Legend */}
        {showLining && viewMode !== 'dual' && (
          <div className="pointer-events-none absolute bottom-2 end-2 z-10 inline-flex items-center gap-1.5 rounded-lg border border-[#C4A265]/45 bg-[#0F252C]/90 px-2.5 py-1 text-[10px] font-bold text-[#F9F3E6] backdrop-blur-sm">
            <Layers className="h-3 w-3 text-[#D9BE89]" />
            <span>تشريح البطانة الداخلية (Bemberg Silk)</span>
          </div>
        )}

        {/* Interactive 2.65× Brass-Bezel Tailoring Fabric Loupe */}
        {showLoupe && loupeState.active && viewMode !== 'dual' && (
          <>
            {/* Precision reticle dot at exact inspected point */}
            <div
              className="pointer-events-none absolute z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#C4A265] bg-[#1E2B33]/35 shadow-sm"
              style={{ left: `${loupeState.stageX}px`, top: `${loupeState.stageY}px` }}
            />
            <div
              className="pointer-events-none absolute z-30 overflow-hidden rounded-full border-2 border-[#C4A265] bg-[#F6EFE2] dark:bg-[#0D1A21] shadow-[0_14px_34px_rgba(8,22,28,0.42),inset_0_0_0_2px_rgba(255,255,255,0.28)]"
              style={{
                width: `${loupeSize}px`,
                height: `${loupeSize}px`,
                left: `${loupeLeft}px`,
                top: `${loupeTop}px`,
              }}
              aria-hidden="true"
            >
              <SinglePantsCanvas
                uid={`${uid}_loupe`}
                viewSide={activeSingleView}
                d={d}
                measurements={measurements}
                palette={palette}
                fabricPhysics={fabricPhysics}
                dims={dims}
                refDims={refDims}
                viewBox={loupeViewBox}
                isLoupeClone
                showHanger={hangerVisible}
                showShoes={shoesVisible}
                showMeasurements={false}
                showCutCompare={false}
                showHotspots={false}
                showLining={showLining}
                showStudioControls={false}
                zoom="waist"
                includeDataAttrs={false}
                className="h-full w-full block"
              />
              {/* Subtle convex optical glass reflection & tailoring reticle */}
              <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_22%,rgba(255,255,255,0.16)_0%,transparent_48%)] ring-1 ring-inset ring-black/15" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#C4A265]/35" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#C4A265]/35" />
              <span
                dir="ltr"
                className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-md bg-[#0F252C]/88 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#E6C87A]"
              >
                2.6×
              </span>
            </div>
          </>
        )}

        <div
          ref={tiltWrapperRef}
          className={`w-full flex items-center justify-center transition-transform duration-200 ease-out ${
            fitStage ? 'lg:h-full lg:min-h-0' : ''
          }`}
        >
          {viewMode === 'dual' ? (
            <div className="grid w-full grid-cols-2 gap-1.5 px-1 sm:gap-3 sm:px-2">
              <div className="flex flex-col items-center gap-1">
                <SinglePantsCanvas
                  uid={`${uid}_dual_f`}
                  viewSide="front"
                  d={d}
                  measurements={measurements}
                  palette={palette}
                  fabricPhysics={fabricPhysics}
                  dims={dims}
                  refDims={refDims}
                  viewBox={getZoomViewBox(zoom, d.pocketStyle, 'front')}
                  showHanger={hangerVisible}
                  showShoes={shoesVisible}
                  showMeasurements={showMeasurements}
                  showCutCompare={showCutCompare}
                  showHotspots={false}
                  showLining={showLining}
                  showStudioControls={showStudioControls}
                  zoom={zoom}
                  svgRef={assignSvgRef}
                  onZoneZoom={showStudioControls ? handleZoneZoom : undefined}
                  className="w-full max-w-[185px] h-auto block"
                />
                <span className="text-[10.5px] font-bold text-[#1E2B33] dark:text-[#A9D6DC]">
                  أمامي
                </span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <SinglePantsCanvas
                  uid={`${uid}_dual_b`}
                  viewSide="back"
                  d={d}
                  measurements={measurements}
                  palette={palette}
                  fabricPhysics={fabricPhysics}
                  dims={dims}
                  refDims={refDims}
                  viewBox={getZoomViewBox(zoom, d.pocketStyle, 'back')}
                  showHanger={hangerVisible}
                  showShoes={shoesVisible}
                  showMeasurements={false}
                  showCutCompare={showCutCompare}
                  showHotspots={false}
                  showLining={showLining}
                  showStudioControls={showStudioControls}
                  zoom={zoom}
                  includeDataAttrs={false}
                  onZoneZoom={showStudioControls ? handleZoneZoom : undefined}
                  className="w-full max-w-[185px] h-auto block"
                />
                <span className="text-[10.5px] font-bold text-[#1E2B33] dark:text-[#A9D6DC]">
                  خلفي
                </span>
              </div>
            </div>
          ) : (
            <SinglePantsCanvas
              uid={uid}
              viewSide={activeSingleView}
              d={d}
              measurements={measurements}
              palette={palette}
              fabricPhysics={fabricPhysics}
              dims={dims}
              refDims={refDims}
              viewBox={animatedBox}
              showHanger={hangerVisible}
              showShoes={shoesVisible}
              showMeasurements={showMeasurements}
              showCutCompare={showCutCompare}
              showHotspots={showHotspots}
              showLining={showLining}
              showStudioControls={showStudioControls}
              zoom={zoom}
              svgRef={assignSvgRef}
              onZoneZoom={showStudioControls ? handleZoneZoom : undefined}
            />
          )}
        </div>
      </div>

      {/* Luxury Ghorzah Atelier Controls */}
      {showStudioControls && (
        <div
          className={`${
            fitStage ? 'space-y-1.5 pt-2.5' : 'space-y-2.5 pt-2.5'
          } border-t border-[#C4A265]/35 dark:border-[#2A4049] shrink-0`}
        >
          {!fitStage && (
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1 text-[11px] text-stone-600 dark:text-[#9CB0B9]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#1E2B33] dark:text-[#EFE4CE] truncate">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C4A265] shrink-0" />
                <span className="truncate">{specSummary.cutEnglish} · {specSummary.riseLabel} · {fabricPhysics.labelAr}</span>
              </span>
              <span className="truncate text-[10.5px]">
                {showLoupe
                  ? 'حرّك المؤشر على البنطال لفحص النسيج والتفاصيل 2.6×'
                  : showLining
                    ? 'معاينة تشريح البطانة الحريرية وتقويات التفصيل'
                    : zoom === 'waist'
                      ? 'تفاصيل الكمر والجيوب والإغلاق'
                      : zoom === 'legs'
                        ? 'ملمس النسيج وخط الكي'
                        : zoom === 'hem'
                          ? 'تفاصيل الحافة والوقفة على الحذاء'
                          : shoesVisible || viewMode === 'side'
                            ? specSummary.breakLabel
                            : 'اسحب للتدوير أو انقر أي جزء للتكبير'}
              </span>
            </div>
          )}

          {/* Tier 1: View Angle & Zoom Zones */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto no-scrollbar rounded-xl border border-[#C9B99B]/65 dark:border-[#2A3F47] bg-[#EFE6D4]/80 dark:bg-[#0D1820] p-0.5"
              role="group"
              aria-label="زاوية معاينة البنطال"
            >
              {VIEW_MODE_OPTIONS.map((opt) => {
                const active = viewMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setViewMode(opt.id)}
                    className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1E2B33] text-[#F9F3E6] shadow-sm dark:bg-[#1E5B65] dark:text-white'
                        : 'text-stone-700 hover:bg-white/60 dark:text-[#A3B6BF] dark:hover:bg-[#172830] dark:hover:text-white'
                    }`}
                  >
                    {opt.id === 'dual' && <Columns2 className="h-3 w-3 shrink-0" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto no-scrollbar rounded-xl border border-[#C9B99B]/65 dark:border-[#2A3F47] bg-[#EFE6D4]/80 dark:bg-[#0D1820] p-0.5"
              role="group"
              aria-label="تكبير أجزاء البنطال"
            >
              <ZoomIn className="mx-1 h-3.5 w-3.5 shrink-0 text-[#73573A] dark:text-[#8DA2AC]" />
              {(['fit', 'waist', 'legs', 'hem'] as PantsPreviewZoom[]).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  className={`min-h-[28px] shrink-0 whitespace-nowrap rounded-lg px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                    zoom === z
                      ? 'bg-white text-[#1E2B33] shadow-sm dark:bg-[#1E333C] dark:text-[#86DCE5]'
                      : 'text-stone-700 hover:text-stone-950 dark:text-[#9CB0B9] dark:hover:text-white'
                  }`}
                >
                  {VIEWBOX_PRESETS[z].label}
                </button>
              ))}
            </div>
          </div>

          {/* Tier 2: Studio Lighting & Atelier Tools */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div
              className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto no-scrollbar rounded-xl border border-[#C9B99B]/65 dark:border-[#2A3F47] bg-[#EFE6D4]/80 dark:bg-[#0D1820] p-0.5"
              role="group"
              aria-label="إضاءة الاستوديو"
            >
              {LIGHTING_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = lighting === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLighting(opt.id)}
                    className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-[10.5px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#1E2B33] shadow-sm dark:bg-[#1E333C] dark:text-[#86DCE5]'
                        : 'text-stone-700 hover:text-stone-950 dark:text-[#9CB0B9] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex max-w-full flex-wrap items-center gap-1">
              {viewMode !== 'dual' && (
                <button
                  type="button"
                  onClick={toggleLoupe}
                  aria-pressed={showLoupe}
                  title="عدسة فحص النسيج والتفاصيل الدقيقة 2.6×"
                  className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                    showLoupe
                      ? 'border-[#A8844A] bg-[#A8844A]/18 text-[#63481E] dark:border-[#C4A265]/75 dark:bg-[#A8844A]/24 dark:text-[#EFE0BD]'
                      : 'border-[#C9B99B]/60 bg-white/65 text-stone-700 hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9]'
                  }`}
                >
                  <ScanSearch className="h-3 w-3 shrink-0" />
                  <span>عدسة</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowLining((v) => !v)}
                aria-pressed={showLining}
                title="معاينة تشريح البطانة الحريرية وتقويات الخياطة الداخلية"
                className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                  showLining
                    ? 'border-[#A8844A] bg-[#A8844A]/18 text-[#63481E] dark:border-[#C4A265]/75 dark:bg-[#A8844A]/24 dark:text-[#EFE0BD]'
                    : 'border-[#C9B99B]/60 bg-white/65 text-stone-700 hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9]'
                }`}
              >
                <Layers className="h-3 w-3 shrink-0" />
                <span>البطانة</span>
              </button>

              <button
                type="button"
                onClick={() => setShoesVisible((v) => !v)}
                aria-pressed={shoesVisible}
                title="معاينة سقوط القماش ووقفة البنطال على الحذاء"
                className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                  shoesVisible
                    ? 'border-[#A8844A] bg-[#A8844A]/18 text-[#63481E] dark:border-[#C4A265]/75 dark:bg-[#A8844A]/24 dark:text-[#EFE0BD]'
                    : 'border-[#C9B99B]/60 bg-white/65 text-stone-700 hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9]'
                }`}
              >
                <Footprints className="h-3 w-3 shrink-0" />
                <span>الوقفة</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMeasurements((v) => !v)}
                aria-pressed={showMeasurements}
                className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                  showMeasurements
                    ? 'border-[#A8844A] bg-[#A8844A]/18 text-[#63481E] dark:border-[#C4A265]/75 dark:bg-[#A8844A]/24 dark:text-[#EFE0BD]'
                    : 'border-[#C9B99B]/60 bg-white/65 text-stone-700 hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9]'
                }`}
              >
                <Ruler className="h-3 w-3 shrink-0" />
                <span>المقاسات</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCutCompare((v) => !v)}
                aria-pressed={showCutCompare}
                title="مقارنة القَصّة الحالية مع Regular Fit"
                className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                  showCutCompare
                    ? 'border-[#A8844A] bg-[#A8844A]/18 text-[#63481E] dark:border-[#C4A265]/75 dark:bg-[#A8844A]/24 dark:text-[#EFE0BD]'
                    : 'border-[#C9B99B]/60 bg-white/65 text-stone-700 hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9]'
                }`}
              >
                <GitCompareArrows className="h-3 w-3 shrink-0" />
                <span>مقارنة</span>
              </button>

              <button
                type="button"
                onClick={() => setHangerVisible((v) => !v)}
                aria-pressed={hangerVisible}
                className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                  hangerVisible
                    ? 'border-[#A8844A] bg-[#A8844A]/18 text-[#63481E] dark:border-[#C4A265]/75 dark:bg-[#A8844A]/24 dark:text-[#EFE0BD]'
                    : 'border-[#C9B99B]/60 bg-white/65 text-stone-700 hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9]'
                }`}
              >
                <Shirt className="h-3 w-3 shrink-0" />
                <span>العلاقة</span>
              </button>

              {viewMode !== 'dual' && (
                <button
                  type="button"
                  onClick={() => {
                    setShowHotspots((v) => !v);
                    if (zoom !== 'fit') setZoom('fit');
                  }}
                  aria-pressed={showHotspots}
                  title="إظهار نقاط التركيز التفاعلية"
                  className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[10.5px] font-bold transition-colors cursor-pointer ${
                    showHotspots
                      ? 'border-[#A8844A] bg-[#A8844A]/18 text-[#63481E] dark:border-[#C4A265]/75 dark:bg-[#A8844A]/24 dark:text-[#EFE0BD]'
                      : 'border-[#C9B99B]/60 bg-white/65 text-stone-700 hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9]'
                  }`}
                >
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span>نقاط</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportPng}
                disabled={exporting}
                title="حفظ لوحة مواصفات ومعاينة عالية الدقة"
                className="inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#1E2B33]/25 bg-[#1E2B33]/8 px-2 text-[10.5px] font-bold text-[#1E2B33] transition-colors hover:bg-[#1E2B33]/16 disabled:opacity-50 dark:border-[#86DCE5]/25 dark:bg-[#1E2B33]/30 dark:text-[#A9E4EB] cursor-pointer"
              >
                <Download className="h-3 w-3 shrink-0" />
                <span>{exporting ? '...' : 'حفظ'}</span>
              </button>

              {zoom !== 'fit' && (
                <button
                  type="button"
                  onClick={() => setZoom('fit')}
                  title="إعادة العرض الكامل"
                  className="inline-flex min-h-[28px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#C9B99B]/60 bg-white/80 px-2 text-[10.5px] font-bold text-[#1E2B33] transition-colors hover:bg-white dark:border-[#2A3F47] dark:bg-[#0D1820] dark:text-[#9CB0B9] dark:hover:text-white cursor-pointer"
                >
                  <RotateCw className="h-3 w-3 shrink-0" />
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
