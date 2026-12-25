import React, { useId } from 'react';
import { GarmentLandmarks, getSleeveCurveParams } from '../../utils/thobeGeometry';
import { ThobeShaderPalette } from './thobePreviewTheme';

export type ThobePreviewPartId = 'collar' | 'cuff' | 'placket' | 'pocket' | 'cut' | 'fabric';
export type ThobeZoomLevel = 'fit' | 'collar' | 'chest' | 'cuff' | 'hem';

export interface ThobeStudioSvgProps {
  palette: ThobeShaderPalette;
  landmarks: GarmentLandmarks;
  torsoPath: string;
  placketSpan: {
    startY: number;
    endY: number;
    buttonCount: number;
    buttonYPositions: number[];
  };
  isKidMode: boolean;
  viewAngle: 'front' | 'back';
  zoomLevel: ThobeZoomLevel;
  effectiveColor: string;
  cutStyle: string;
  collarStyle: string;
  sleeveStyle: string;
  cuffStyle: string;
  placketStyle: string;
  pocketStyle: string;
  fabricTexture: string;
  backPleatStyle: string;
  embroideryInitial: string;
  showMannequinStand: boolean;
  showMeasurements: boolean;
  hoveredMeasurement: string | null;
  onHoverMeasurement: (id: string | null) => void;
  effectivePartHighlight: ThobePreviewPartId | null;
  onPartClick: (part: ThobePreviewPartId) => void;
  effectiveMeasurements: {
    unit: string;
    totalLength: number;
    shoulder: number;
    chest: number;
    sleeveLength: number;
    neck: number;
    thobeBottomWidth: number;
    wrist: number;
  };
  unitSuffix: string;
}

const ThobeStudioSvgInner: React.FC<ThobeStudioSvgProps> = ({
  palette,
  landmarks,
  torsoPath,
  placketSpan,
  isKidMode,
  viewAngle,
  zoomLevel,
  effectiveColor,
  cutStyle,
  collarStyle,
  sleeveStyle,
  cuffStyle,
  placketStyle,
  pocketStyle,
  fabricTexture,
  backPleatStyle,
  embroideryInitial,
  showMannequinStand,
  showMeasurements,
  hoveredMeasurement,
  onHoverMeasurement,
  effectivePartHighlight,
  onPartClick,
  effectiveMeasurements,
  unitSuffix,
}) => {
  const uid = useId().replace(/:/g, '');
  const {
    isDarkColor,
    mainStroke,
    subtleStroke,
    stitchStroke,
    foldShadow,
    deepFoldShadow,
    edgeShadeColor,
    fabricSheenStop,
    highlightGleam,
    fabricGradEnd,
    fabricLightHex,
    fabricMidShadowHex,
    collarStandShade,
    interiorCavityHex,
    castShadowColor,
    buttonFill,
    buttonBorder,
    buttonGleamCenter,
    baseHex,
    lightShiftX,
    sheenOpacity,
    pocketLipFill,
    pocketLipHighlight,
    pocketSurfaceTint,
    pocketStitchColor,
    pocketInnerShadow,
    placketStitchColor,
  } = palette;

  const viewBox =
    zoomLevel === 'collar'
      ? isKidMode
        ? '120 10 160 170'
        : '110 6 180 180'
      : zoomLevel === 'chest'
      ? isKidMode
        ? '96 20 208 215'
        : '90 12 220 248'
      : zoomLevel === 'cuff'
      ? isKidMode
        ? '44 105 312 195'
        : '28 115 344 215'
      : zoomLevel === 'hem'
      ? isKidMode
        ? '50 360 300 170'
        : '40 370 320 180'
      : showMeasurements
      ? '-38 -28 472 610'
      : '0 0 400 560';

  const drapeStrength =
    fabricTexture === 'soft_draped'
      ? 1.2
      : fabricTexture === 'crisp'
      ? 0.84
      : fabricTexture === 'cotton_blend'
      ? 0.92
      : 1.0;

  const specularStrength =
    fabricTexture === 'soft_draped'
      ? 1.12
      : fabricTexture === 'cotton_blend'
      ? 0.62
      : fabricTexture === 'crisp'
      ? 1.02
      : 0.92;

  const unifiedPlacketBtnR = isKidMode ? 2.15 : 2.45;

  const renderStitchedButton = (cx: number, cy: number, r: number, key?: React.Key) => (
    <g key={key}>
      <circle
        cx={cx + 0.4}
        cy={cy + 0.85}
        r={r + 0.42}
        fill={isDarkColor ? 'rgba(0,0,0,0.44)' : 'rgba(18,16,12,0.12)'}
      />
      <circle
        cx={cx + 0.2}
        cy={cy + 0.45}
        r={r + 0.14}
        fill={isDarkColor ? 'rgba(0,0,0,0.34)' : 'rgba(18,16,12,0.16)'}
      />
      {isDarkColor && (
        <circle
          cx={cx}
          cy={cy}
          r={r + 0.36}
          fill="none"
          stroke={placketStitchColor}
          strokeOpacity="0.34"
          strokeWidth="0.4"
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={`url(#${uid}_btnSpec)`}
        stroke={buttonBorder}
        strokeWidth="0.62"
      />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.72}
        fill="none"
        stroke={isDarkColor ? pocketLipHighlight : buttonBorder}
        strokeWidth="0.36"
        opacity={isDarkColor ? '0.34' : '0.48'}
      />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.42}
        fill={isDarkColor ? 'rgba(0,0,0,0.22)' : 'rgba(26,22,18,0.06)'}
      />
      <line
        x1={cx - r * 0.24}
        y1={cy - r * 0.24}
        x2={cx + r * 0.24}
        y2={cy + r * 0.24}
        stroke={isDarkColor ? 'rgba(255,255,255,0.48)' : placketStitchColor}
        strokeWidth="0.46"
        strokeLinecap="round"
      />
      <line
        x1={cx + r * 0.24}
        y1={cy - r * 0.24}
        x2={cx - r * 0.24}
        y2={cy + r * 0.24}
        stroke={isDarkColor ? 'rgba(255,255,255,0.48)' : placketStitchColor}
        strokeWidth="0.46"
        strokeLinecap="round"
      />
      <circle
        cx={cx - r * 0.28}
        cy={cy - r * 0.3}
        r={r * 0.2}
        fill="#FFFFFF"
        opacity={isDarkColor ? '0.58' : '0.84'}
      />
    </g>
  );

  // Subtle woven atelier brand label inside open collars
  const renderAtelierNeckTag = (yPos: number) => (
    <g pointerEvents="none">
      <rect
        x="191"
        y={yPos}
        width="18"
        height="7.5"
        rx="1.4"
        fill="#F6F1E7"
        stroke="#B87542"
        strokeWidth="0.5"
      />
      <line
        x1="193"
        y1={yPos + 1.5}
        x2="207"
        y2={yPos + 1.5}
        stroke="#D4B483"
        strokeWidth="0.38"
      />
      <text
        x="200"
        y={yPos + 5.7}
        textAnchor="middle"
        fontSize="4.6"
        fontWeight="800"
        fill="#143C42"
        fontFamily="Cairo, Tajawal, sans-serif"
      >
        غرزة
      </text>
    </g>
  );

  const hemBottomY = isKidMode ? 485 : 526;
  const hemCurveY = isKidMode ? 498 : 538;

  const isCutHighlighted = effectivePartHighlight === 'cut';
  const isCollarHighlighted = effectivePartHighlight === 'collar';
  const isPlacketHighlighted = effectivePartHighlight === 'placket';
  const isPocketHighlighted = effectivePartHighlight === 'pocket';
  const isCuffHighlighted = effectivePartHighlight === 'cuff';

  const highlightAmber = '#C87D3B';

  const svgDefs = React.useMemo(
    () => (
      <defs>
        {/* Garment ClipPath for clean internal 3D cloth shading */}
        <clipPath id={`${uid}_torsoClip`}>
          <path d={torsoPath} />
        </clipPath>

        {/* 1. Primary Cloth Base & Vertical Falloff */}
        <linearGradient
          id={`${uid}_fabricVol`}
          x1="150"
          y1="38"
          x2="250"
          y2="544"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricLightHex} />
          <stop offset="22%" stopColor={baseHex} />
          <stop offset="56%" stopColor={fabricMidShadowHex} />
          <stop offset="84%" stopColor={fabricGradEnd} />
          <stop offset="100%" stopColor={fabricMidShadowHex} />
        </linearGradient>

        {/* 2. Continuous Torso & Sleeve Horizontal 3D Wrap (Seamless shoulder-to-sleeve flow with zero dark armhole pinch) */}
        <linearGradient
          id={`${uid}_cylWrap`}
          x1="52"
          y1="260"
          x2="348"
          y2="260"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.18' : '0.072'} />
          <stop offset="18%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.09' : '0.032'} />
          <stop offset="32%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.035' : '0.012'} />
          <stop
            offset="44%"
            stopColor={highlightGleam}
            stopOpacity={((isDarkColor ? 0.12 : 0.40) * specularStrength).toFixed(2)}
          />
          <stop
            offset="50%"
            stopColor={highlightGleam}
            stopOpacity={((isDarkColor ? 0.14 : 0.46) * specularStrength).toFixed(2)}
          />
          <stop
            offset="56%"
            stopColor={highlightGleam}
            stopOpacity={((isDarkColor ? 0.12 : 0.40) * specularStrength).toFixed(2)}
          />
          <stop offset="68%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.035' : '0.012'} />
          <stop offset="82%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.09' : '0.032'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.18' : '0.072'} />
        </linearGradient>

        {/* 3. Overhead Studio Key-Light on Upper Chest & Shoulders (shifts subtly with active lighting) */}
        <radialGradient
          id={`${uid}_studioKeyLight`}
          cx={`${50 + lightShiftX * 0.45}%`}
          cy="17%"
          r="56%"
        >
          <stop
            offset="0%"
            stopColor={fabricSheenStop}
            stopOpacity={(Math.min(0.68, sheenOpacity * 1.18) * specularStrength).toFixed(2)}
          />
          <stop offset="48%" stopColor={fabricSheenStop} stopOpacity={isDarkColor ? '0.07' : '0.15'} />
          <stop offset="100%" stopColor={fabricSheenStop} stopOpacity="0" />
        </radialGradient>

        {/* 3b. Soft Sculpted Chest Curvature & Diffused Underarm Ambient Occlusion */}
        <radialGradient id={`${uid}_chestSculpt`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.08' : '0.26'} />
          <stop offset="65%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.025' : '0.07'} />
          <stop offset="100%" stopColor={highlightGleam} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}_underarmAO`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.24' : '0.095'} />
          <stop offset="48%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.095' : '0.036'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </radialGradient>

        {/* 4. Feathered Vertical Mask for Seamless Silk Skirt Drapes (Zero abrupt starts or smudges) */}
        <linearGradient
          id={`${uid}_drapeMaskGrad`}
          x1="200"
          y1={isKidMode ? 140 : 152}
          x2="200"
          y2={hemCurveY + 6}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#000000" />
          <stop offset="22%" stopColor="#555555" />
          <stop offset="48%" stopColor="#D8D8D8" />
          <stop offset="82%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#C8C8C8" />
        </linearGradient>
        <mask id={`${uid}_drapeMask`}>
          <rect x="0" y="0" width="400" height="560" fill={`url(#${uid}_drapeMaskGrad)`} />
        </mask>

        {/* Soft Wide Silk Drape Columns (Sculpted pressed vertical pleats & highlight crests) */}
        <linearGradient
          id={`${uid}_fluteLeft`}
          x1="112"
          y1="260"
          x2="180"
          y2="260"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="34%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.24' : '0.065'} />
          <stop offset="54%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.30' : '0.088'} />
          <stop offset="76%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.11' : '0.26'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </linearGradient>

        <linearGradient
          id={`${uid}_fluteRight`}
          x1="220"
          y1="260"
          x2="288"
          y2="260"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="24%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.11' : '0.26'} />
          <stop offset="46%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.30' : '0.088'} />
          <stop offset="66%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.24' : '0.065'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`${uid}_centerFold`} x1="176" y1="320" x2="224" y2="320" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="34%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.085' : '0.24'} />
          <stop offset="50%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.16' : '0.044'} />
          <stop offset="66%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.085' : '0.24'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`${uid}_innerFluteL`} x1="158" y1="300" x2="192" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="45%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.16' : '0.042'} />
          <stop offset="72%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.075' : '0.21'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`${uid}_innerFluteR`} x1="208" y1="300" x2="242" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="28%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.075' : '0.21'} />
          <stop offset="55%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.16' : '0.042'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </linearGradient>

        {/* Natural Lower Skirt Fabric Weight & Hem Falloff */}
        <linearGradient
          id={`${uid}_hemWeightShade`}
          x1="200"
          y1={hemBottomY - 68}
          x2="200"
          y2={hemCurveY + 2}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="64%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.18' : '0.055'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.30' : '0.105'} />
        </linearGradient>

        {/* Soft Sculpted Collar Base Occlusion */}
        <radialGradient id={`${uid}_clavicleShade`} cx="50%" cy="20%" r="55%">
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.24' : '0.095'} />
          <stop offset="58%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.08' : '0.032'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </radialGradient>

        {/* 5. Sculpted Shoulder Cap & Armhole Contour Shadow */}
        <linearGradient id={`${uid}_armholeShadeL`} x1="112" y1="74" x2="146" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="50%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.28' : '0.095'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}_armholeShadeR`} x1="288" y1="74" x2="254" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="50%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.28' : '0.095'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity="0" />
        </linearGradient>

        {/* 6. Bespoke Atelier Mannequin Wood & Brushed Brass Gradients */}
        <linearGradient
          id={`${uid}_brass`}
          x1="184"
          y1="0"
          x2="216"
          y2="0"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#63350D" />
          <stop offset="24%" stopColor="#D89A44" />
          <stop offset="48%" stopColor="#FFF7D6" />
          <stop offset="72%" stopColor="#B87324" />
          <stop offset="100%" stopColor="#462205" />
        </linearGradient>
        <linearGradient
          id={`${uid}_walnut`}
          x1="184"
          y1="0"
          x2="216"
          y2="0"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1B0F09" />
          <stop offset="22%" stopColor="#5C3623" />
          <stop offset="44%" stopColor="#7C4E34" />
          <stop offset="68%" stopColor="#4A2A1B" />
          <stop offset="88%" stopColor="#2A160E" />
          <stop offset="100%" stopColor="#140905" />
        </linearGradient>
        <linearGradient
          id={`${uid}_walnutBase`}
          x1="156"
          y1="0"
          x2="244"
          y2="0"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1A0E09" />
          <stop offset="28%" stopColor="#683D27" />
          <stop offset="50%" stopColor="#85553A" />
          <stop offset="76%" stopColor="#48291A" />
          <stop offset="100%" stopColor="#160B06" />
        </linearGradient>

        {/* 7. Luxury Button Radial Gleam */}
        <radialGradient id={`${uid}_btnSpec`} cx="30%" cy="28%" r="70%">
          <stop offset="0%" stopColor={buttonGleamCenter} stopOpacity="1" />
          <stop offset="52%" stopColor={buttonFill} />
          <stop offset="100%" stopColor={buttonBorder} />
        </radialGradient>

        {/* 8. Studio Pedestal Contact Shadow + Soft Garment Ambient Drop Shadow & Lighting Halo */}
        <radialGradient id={`${uid}_floorShadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#14100C" stopOpacity="0.28" />
          <stop offset="45%" stopColor="#14100C" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#14100C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}_ambientBackShadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#16120D" stopOpacity="0.14" />
          <stop offset="55%" stopColor="#16120D" stopOpacity="0.055" />
          <stop offset="100%" stopColor="#16120D" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}_backdropGlow`} cx="50%" cy="32%" r="55%">
          <stop offset="0%" stopColor={fabricSheenStop} stopOpacity={isDarkColor ? '0.08' : '0.24'} />
          <stop offset="58%" stopColor={fabricSheenStop} stopOpacity={isDarkColor ? '0.02' : '0.08'} />
          <stop offset="100%" stopColor={fabricSheenStop} stopOpacity="0" />
        </radialGradient>

        {/* 9. Collar & Wrist Lining / Exterior Cylindrical Gradients */}
        <linearGradient
          id={`${uid}_collarStand`}
          x1="170"
          y1="32"
          x2="230"
          y2="56"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={interiorCavityHex} />
          <stop offset="28%" stopColor={collarStandShade} />
          <stop offset="50%" stopColor={fabricMidShadowHex} />
          <stop offset="72%" stopColor={collarStandShade} />
          <stop offset="100%" stopColor={interiorCavityHex} />
        </linearGradient>

        <linearGradient
          id={`${uid}_collarVol`}
          x1="168"
          y1="34"
          x2="232"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricMidShadowHex} />
          <stop offset="24%" stopColor={baseHex} />
          <stop offset="50%" stopColor={fabricLightHex} />
          <stop offset="76%" stopColor={baseHex} />
          <stop offset="100%" stopColor={fabricMidShadowHex} />
        </linearGradient>

        {/* 9b. Pocket Subtle Gradient, Folded Welt Lip & Inner Opening Depth Gradients */}
        <linearGradient
          id={`${uid}_pocketVol`}
          x1={landmarks.pocketBounds.x}
          y1={landmarks.pocketBounds.y}
          x2={landmarks.pocketBounds.x + landmarks.pocketBounds.width}
          y2={landmarks.pocketBounds.tipY}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricLightHex} />
          <stop offset="50%" stopColor={baseHex} />
          <stop offset="100%" stopColor={fabricMidShadowHex} />
        </linearGradient>
        <linearGradient
          id={`${uid}_pocketLipGrad`}
          x1={landmarks.pocketBounds.x}
          y1={landmarks.pocketBounds.y}
          x2={landmarks.pocketBounds.x}
          y2={landmarks.pocketBounds.y + (isKidMode ? 6.2 : 7.5)}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={pocketLipHighlight} stopOpacity={isDarkColor ? '0.9' : '0.72'} />
          <stop offset="28%" stopColor={pocketLipFill} stopOpacity="0.96" />
          <stop offset="100%" stopColor={pocketLipFill} stopOpacity="0.72" />
        </linearGradient>
        <linearGradient
          id={`${uid}_pocketInnerLipShadow`}
          x1={landmarks.pocketBounds.x}
          y1={landmarks.pocketBounds.y + (isKidMode ? 6.2 : 7.5)}
          x2={landmarks.pocketBounds.x}
          y2={landmarks.pocketBounds.y + (isKidMode ? 9.6 : 11.4)}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={pocketInnerShadow} stopOpacity={isDarkColor ? '0.68' : '0.46'} />
          <stop offset="100%" stopColor={pocketInnerShadow} stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={`${uid}_hemRoll`}
          x1="200"
          y1={hemBottomY - 12}
          x2="200"
          y2={hemCurveY + 2}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={edgeShadeColor} stopOpacity="0" />
          <stop offset="45%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.06' : '0.26'} />
          <stop offset="82%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.24' : '0.085'} />
          <stop offset="100%" stopColor={edgeShadeColor} stopOpacity={isDarkColor ? '0.32' : '0.12'} />
        </linearGradient>

        {/* 10. Placket Pillowed Interlining Gradient (matched smoothly to upper-chest tone) */}
        <linearGradient
          id={`${uid}_placketBand`}
          x1="192"
          y1="60"
          x2="208"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricMidShadowHex} />
          <stop offset="22%" stopColor={baseHex} />
          <stop offset="50%" stopColor={fabricLightHex} />
          <stop offset="78%" stopColor={baseHex} />
          <stop offset="100%" stopColor={fabricMidShadowHex} />
        </linearGradient>

        {/* 11. Sleeve & Cuff Cylindrical Volume Shaders (continuous light sheen without dark tube side-edges) */}
        <linearGradient
          id={`${uid}_leftSleeveVol`}
          x1={landmarks.elbowLeft.centerX - 24}
          y1={landmarks.elbowLeft.centerY - 3.5}
          x2={landmarks.elbowLeft.centerX + 24}
          y2={landmarks.elbowLeft.centerY + 3.5}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={highlightGleam} stopOpacity="0" />
          <stop offset="50%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.085' : '0.22'} />
          <stop offset="100%" stopColor={highlightGleam} stopOpacity="0" />
        </linearGradient>

        <linearGradient
          id={`${uid}_rightSleeveVol`}
          x1={landmarks.elbowRight.centerX + 24}
          y1={landmarks.elbowRight.centerY - 3.5}
          x2={landmarks.elbowRight.centerX - 24}
          y2={landmarks.elbowRight.centerY + 3.5}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={highlightGleam} stopOpacity="0" />
          <stop offset="50%" stopColor={highlightGleam} stopOpacity={isDarkColor ? '0.085' : '0.22'} />
          <stop offset="100%" stopColor={highlightGleam} stopOpacity="0" />
        </linearGradient>

        <linearGradient
          id={`${uid}_leftCuffVol`}
          x1={landmarks.wristLeft.x1}
          y1={landmarks.wristLeft.y1 - 8}
          x2={landmarks.wristLeft.x2 + 4}
          y2={landmarks.wristLeft.y2 - 8}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricMidShadowHex} />
          <stop offset="26%" stopColor={baseHex} />
          <stop offset="50%" stopColor={fabricLightHex} />
          <stop offset="76%" stopColor={baseHex} />
          <stop offset="100%" stopColor={fabricMidShadowHex} />
        </linearGradient>

        <linearGradient
          id={`${uid}_rightCuffVol`}
          x1={landmarks.wristRight.x1 - 4}
          y1={landmarks.wristRight.y1 - 8}
          x2={landmarks.wristRight.x2}
          y2={landmarks.wristRight.y2 - 8}
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricMidShadowHex} />
          <stop offset="24%" stopColor={baseHex} />
          <stop offset="50%" stopColor={fabricLightHex} />
          <stop offset="74%" stopColor={baseHex} />
          <stop offset="100%" stopColor={fabricMidShadowHex} />
        </linearGradient>

        {/* 12. Ultra-Fine Luxury Silk Micro-Weave (Whisper-soft tactile grain without diagonal striping) */}
        <pattern
          id={`${uid}_microWeave`}
          width={fabricTexture === 'winter_wool' ? '4.2' : '3.2'}
          height={fabricTexture === 'winter_wool' ? '4.2' : '3.2'}
          patternUnits="userSpaceOnUse"
        >
          {fabricTexture === 'winter_wool' ? (
            <path
              d="M 0 4.2 L 4.2 0 M 0 2.1 L 2.1 4.2"
              stroke={isDarkColor ? 'rgba(255,255,255,0.016)' : 'rgba(24,28,36,0.015)'}
              strokeWidth="0.34"
            />
          ) : fabricTexture === 'crisp' ? (
            <path
              d="M 0 1.6 L 3.2 1.6 M 1.6 0 L 1.6 3.2"
              stroke={isDarkColor ? 'rgba(255,255,255,0.010)' : 'rgba(24,28,36,0.009)'}
              strokeWidth="0.28"
            />
          ) : fabricTexture === 'soft_draped' ? (
            <path
              d="M 0 3.2 L 3.2 0 M 0 1.6 L 3.2 1.6"
              stroke={isDarkColor ? 'rgba(255,255,255,0.008)' : 'rgba(24,28,36,0.007)'}
              strokeWidth="0.26"
            />
          ) : fabricTexture === 'cotton_blend' ? (
            <path
              d="M 0 1.6 L 3.2 1.6 M 1.6 0 L 1.6 3.2"
              stroke={isDarkColor ? 'rgba(255,255,255,0.011)' : 'rgba(24,28,36,0.010)'}
              strokeWidth="0.3"
            />
          ) : (
            <path
              d="M 0 1.6 L 3.2 1.6 M 1.6 0 L 1.6 3.2"
              stroke={isDarkColor ? 'rgba(255,255,255,0.009)' : 'rgba(24,28,36,0.008)'}
              strokeWidth="0.28"
            />
          )}
        </pattern>

        {/* 13. Cufflink Gem Specular */}
        <radialGradient id={`${uid}_cuffGem`} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="38%" stopColor={buttonGleamCenter} stopOpacity="0.88" />
          <stop offset="75%" stopColor={buttonFill} />
          <stop offset="100%" stopColor={buttonBorder} />
        </radialGradient>

        {/* 14. Measurement Arrowhead Markers */}
        <marker
          id={`${uid}_arrStart`}
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 10 1.5 L 0 5 L 10 8.5 Z" fill="#B45309" />
        </marker>
        <marker
          id={`${uid}_arrEnd`}
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 Z" fill="#B45309" />
        </marker>
      </defs>
    ),
    [
      uid,
      torsoPath,
      fabricLightHex,
      baseHex,
      lightShiftX,
      fabricMidShadowHex,
      fabricGradEnd,
      edgeShadeColor,
      isDarkColor,
      highlightGleam,
      specularStrength,
      fabricSheenStop,
      sheenOpacity,
      hemBottomY,
      hemCurveY,
      buttonGleamCenter,
      buttonFill,
      buttonBorder,
      interiorCavityHex,
      collarStandShade,
      landmarks.elbowLeft.outerX,
      landmarks.elbowLeft.outerY,
      landmarks.elbowLeft.innerX,
      landmarks.elbowLeft.innerY,
      landmarks.elbowRight.outerX,
      landmarks.elbowRight.outerY,
      landmarks.elbowRight.innerX,
      landmarks.elbowRight.innerY,
      landmarks.wristLeft.x1,
      landmarks.wristLeft.y1,
      landmarks.wristLeft.x2,
      landmarks.wristLeft.y2,
      landmarks.wristRight.x1,
      landmarks.wristRight.y1,
      landmarks.wristRight.x2,
      landmarks.wristRight.y2,
      landmarks.pocketBounds.x,
      landmarks.pocketBounds.y,
      landmarks.pocketBounds.width,
      landmarks.pocketBounds.tipY,
      fabricTexture,
    ]
  );

  // Memoize the heavy garment body independently of zoomLevel & measurements overlay
  // so zooming, toggling measurements, or hovering measurement badges costs 0 garment reconciliation.
  const garmentScene = React.useMemo(
    () => (
      <>
      {/* Lighting-Reactive Studio Rim Glow & Soft Ambient Backdrop Shadow */}
      <ellipse
        cx={200 + lightShiftX * 0.8}
        cy={isKidMode ? '220' : '235'}
        rx={isKidMode ? '168' : '188'}
        ry={isKidMode ? '200' : '228'}
        fill={`url(#${uid}_backdropGlow)`}
        pointerEvents="none"
      />
      <ellipse
        cx="200"
        cy={isKidMode ? '280' : '298'}
        rx={isKidMode ? '130' : '152'}
        ry={isKidMode ? '230' : '258'}
        fill={`url(#${uid}_ambientBackShadow)`}
        pointerEvents="none"
      />

      {/* Studio Pedestal Floor Contact Shadow (Layered showroom grounding) */}
      <ellipse
        cx="200"
        cy={isKidMode ? '507' : '548'}
        rx={isKidMode ? '118' : '146'}
        ry="14"
        fill={`url(#${uid}_floorShadow)`}
        pointerEvents="none"
      />
      <ellipse
        cx="200"
        cy={isKidMode ? '506.5' : '547.5'}
        rx={isKidMode ? '50' : '64'}
        ry="6.8"
        fill="#14100C"
        fillOpacity="0.16"
        pointerEvents="none"
      />

      {/* Bespoke Tailor Mannequin Stand (Turned Walnut Wood & Brushed Brass) */}
      {showMannequinStand && (
        <g id={`${uid}_mannequinStand`} pointerEvents="none">
          {/* Stepped Walnut Pedestal Base with Subtle Grain & Brass Trim */}
          <ellipse
            cx="200"
            cy={isKidMode ? '506.5' : '547.5'}
            rx={isKidMode ? '38' : '46'}
            ry="7"
            fill={`url(#${uid}_walnutBase)`}
            stroke={`url(#${uid}_brass)`}
            strokeWidth="1.2"
          />
          <path
            d={
              isKidMode
                ? 'M 173 506.5 Q 200 509.5, 227 506.5'
                : 'M 166 547.5 Q 200 551, 234 547.5'
            }
            stroke="#9C6A4A"
            strokeWidth="0.6"
            opacity="0.45"
            fill="none"
          />
          <ellipse
            cx="200"
            cy={isKidMode ? '504.2' : '545.2'}
            rx={isKidMode ? '23' : '28'}
            ry="3.6"
            fill={`url(#${uid}_brass)`}
          />
          {/* Brushed Brass Support Pole */}
          <rect
            x="196.6"
            y={isKidMode ? '482' : '524'}
            width="6.8"
            height="22"
            fill={`url(#${uid}_brass)`}
          />
          <line
            x1="199"
            y1={isKidMode ? '482' : '524'}
            x2="199"
            y2={isKidMode ? '504' : '545'}
            stroke="#FFF7D6"
            strokeWidth="0.9"
            opacity="0.68"
          />
          {/* Turned Walnut Neck Block with Natural Wood Grain */}
          <path
            d={
              isKidMode
                ? 'M 190 54 L 192 34 Q 194 27.5, 190.5 24.5 L 209.5 24.5 Q 206 27.5, 208 34 L 210 54 Z'
                : 'M 189 44 L 191 22.5 Q 193 16, 189.5 13 L 210.5 13 Q 207 16, 209 22.5 L 211 44 Z'
            }
            fill={`url(#${uid}_walnut)`}
            stroke="#2B140A"
            strokeWidth="0.7"
          />
          {/* Fine wood grain striations */}
          <path
            d={
              isKidMode
                ? 'M 194.5 27 Q 193.5 38, 194 51 M 198 26 Q 198.6 38, 197.8 50 M 203.2 26.5 Q 202.2 38, 203.5 51'
                : 'M 194 15.5 Q 193 28, 193.5 41 M 198.2 14.5 Q 199 28, 197.8 41 M 204 15 Q 202.8 28, 204.2 41'
            }
            stroke="#B07A56"
            strokeWidth="0.55"
            opacity="0.34"
            fill="none"
          />
          <line
            x1="196.2"
            y1={isKidMode ? '27' : '15.5'}
            x2="196.2"
            y2={isKidMode ? '44' : '35'}
            stroke="#C99874"
            strokeWidth="1.05"
            opacity="0.5"
            strokeLinecap="round"
          />
          {/* Brass Neck Collar Ring & Turned Finial */}
          <ellipse
            cx="200"
            cy={isKidMode ? '24.5' : '13'}
            rx="11.5"
            ry="3"
            fill={`url(#${uid}_brass)`}
            stroke="#784214"
            strokeWidth="0.45"
          />
          <ellipse
            cx="200"
            cy={isKidMode ? '18.8' : '7.5'}
            rx="5.8"
            ry="5.1"
            fill={`url(#${uid}_brass)`}
            stroke="#784214"
            strokeWidth="0.45"
          />
          <circle
            cx="198.1"
            cy={isKidMode ? '16.9' : '5.6'}
            r="1.45"
            fill="#FFFFFF"
            opacity="0.88"
          />
        </g>
      )}

      {/* Hollow 3D Sleeve Wrist Interior Cavities (tubular sleeve opening depth) */}
      <g pointerEvents="none" opacity={isDarkColor ? '0.78' : '0.52'}>
        <path
          d={`M ${landmarks.wristLeft.x1 + 1} ${landmarks.wristLeft.y1} Q ${landmarks.wristLeft.centerX} ${
            landmarks.wristLeft.centerY + 5.2
          }, ${landmarks.wristLeft.x2 - 1} ${landmarks.wristLeft.y2} Q ${landmarks.wristLeft.centerX} ${
            landmarks.wristLeft.centerY + 1.2
          }, ${landmarks.wristLeft.x1 + 1} ${landmarks.wristLeft.y1} Z`}
          fill={interiorCavityHex}
          stroke={mainStroke}
          strokeWidth="0.65"
        />
        <path
          d={`M ${landmarks.wristRight.x1 + 1} ${landmarks.wristRight.y1} Q ${landmarks.wristRight.centerX} ${
            landmarks.wristRight.centerY + 5.2
          }, ${landmarks.wristRight.x2 - 1} ${landmarks.wristRight.y2} Q ${landmarks.wristRight.centerX} ${
            landmarks.wristRight.centerY + 1.2
          }, ${landmarks.wristRight.x1 + 1} ${landmarks.wristRight.y1} Z`}
          fill={interiorCavityHex}
          stroke={mainStroke}
          strokeWidth="0.65"
        />
      </g>

      {/* Hollow 3D Back-Hem Interior Cavity */}
      <path
        d={`M ${landmarks.hemBottom.leftX} ${hemBottomY} Q 200 ${hemCurveY}, ${landmarks.hemBottom.rightX} ${hemBottomY} Q 200 ${
          hemCurveY + 9
        }, ${landmarks.hemBottom.leftX} ${hemBottomY} Z`}
        fill={interiorCavityHex}
        opacity={isDarkColor ? '0.82' : '0.52'}
        pointerEvents="none"
      />
      <path
        d={`M ${landmarks.hemBottom.leftX + 10} ${hemBottomY + 2} Q 200 ${hemCurveY + 4.5}, ${
          landmarks.hemBottom.rightX - 10
        } ${hemBottomY + 2}`}
        stroke={stitchStroke}
        strokeWidth="0.7"
        strokeDasharray="2.5 2"
        opacity="0.42"
        pointerEvents="none"
      />

      {viewAngle === 'back' ? (
        /* ============================================================== */
        /* BACK VIEW OF THE THOBE                                         */
        /* ============================================================== */
        <g id={`${uid}_backGroup`}>
          {/* Crisp Studio Contact Depth Halo (Zero filter cost, lifts white & dark thobes cleanly off backdrop) */}
          <path
            d={torsoPath}
            transform="translate(0, 3.2)"
            fill="none"
            stroke="#0F172A"
            strokeOpacity={isDarkColor ? '0.18' : '0.095'}
            strokeWidth="4.6"
            strokeLinejoin="round"
            pointerEvents="none"
          />
          <path
            d={torsoPath}
            fill={`url(#${uid}_fabricVol)`}
            stroke={mainStroke}
            strokeWidth={isDarkColor ? '0.88' : '1.08'}
            strokeLinejoin="round"
          />
          {/* Clipped Volumetric 3D Cloth Shading */}
          <g clipPath={`url(#${uid}_torsoClip)`} pointerEvents="none">
            <rect x="0" y="0" width="400" height="560" fill={`url(#${uid}_cylWrap)`} />
            <ellipse cx={200 + lightShiftX * 0.7} cy="110" rx="145" ry="125" fill={`url(#${uid}_studioKeyLight)`} />
            {/* Seamless Feathered Back Skirt Silk Drapes */}
            <g
              mask={`url(#${uid}_drapeMask)`}
              opacity={((isDarkColor ? 0.64 : 0.82) * drapeStrength).toFixed(2)}
              transform={`translate(${(lightShiftX * 0.16).toFixed(1)}, 0)`}
            >
              <path
                d={isKidMode ? 'M 150 150 C 156 260, 144 375, 118 505' : 'M 148 160 C 158 280, 144 405, 114 550'}
                stroke={`url(#${uid}_fluteLeft)`}
                strokeWidth="38"
                strokeLinecap="round"
              />
              <path
                d={isKidMode ? 'M 250 150 C 244 260, 256 375, 282 505' : 'M 252 160 C 242 280, 256 405, 286 550'}
                stroke={`url(#${uid}_fluteRight)`}
                strokeWidth="38"
                strokeLinecap="round"
              />
              <path
                d={isKidMode ? 'M 200 155 L 200 508' : 'M 200 165 L 200 552'}
                stroke={`url(#${uid}_centerFold)`}
                strokeWidth="34"
                strokeLinecap="round"
              />
            </g>
            {/* Soft Diffused Underarm Depth Only (no hard vertical armhole lines) */}
            <ellipse
              cx={landmarks.armpitLeft.x + 1}
              cy={landmarks.armpitLeft.y + 7}
              rx={isKidMode ? '13' : '15'}
              ry={isKidMode ? '21' : '25'}
              fill={`url(#${uid}_underarmAO)`}
            />
            <ellipse
              cx={landmarks.armpitRight.x - 1}
              cy={landmarks.armpitRight.y + 7}
              rx={isKidMode ? '13' : '15'}
              ry={isKidMode ? '21' : '25'}
              fill={`url(#${uid}_underarmAO)`}
            />
            {/* Micro-Weave Texture & Unified Lighting Atmosphere Tint */}
            <rect x="0" y="0" width="400" height="560" fill={`url(#${uid}_microWeave)`} />
            {palette.studioTint && palette.studioTint !== 'transparent' && (
              <rect x="0" y="0" width="400" height="560" fill={palette.studioTint} />
            )}
            {/* Soft Back Upper Shoulder & Outer Sleeve Rim Light */}
            {(() => {
              const { capEndX, capEndY, capCp1X, capCp1Y, capCp2X, capCp2Y, sleeveCp1X, sleeveCp1Y, sleeveCp2X, sleeveCp2Y } =
                getSleeveCurveParams(isKidMode, sleeveStyle);
              const off = 1.4;
              const d = isKidMode
                ? `M 168 56.5 C 155 60.0, 142 64.5, 130 70.0 C ${capCp1X + off} ${capCp1Y + 1}, ${capCp2X + off} ${capCp2Y + 1}, ${capEndX + off} ${capEndY} C ${sleeveCp1X + off} ${sleeveCp1Y}, ${sleeveCp2X + off} ${sleeveCp2Y}, ${landmarks.wristLeft.x1 + 1.5} ${landmarks.wristLeft.y1 - 4} M 232 56.5 C 245 60.0, 258 64.5, 270 70.0 C ${400 - capCp1X - off} ${capCp1Y + 1}, ${400 - capCp2X - off} ${capCp2Y + 1}, ${400 - capEndX - off} ${capEndY} C ${400 - sleeveCp1X - off} ${sleeveCp1Y}, ${400 - sleeveCp2X - off} ${sleeveCp2Y}, ${landmarks.wristRight.x2 - 1.5} ${landmarks.wristRight.y2 - 4}`
                : `M 165 46.5 C 151 50.0, 136 56.2, 123 63.0 C ${capCp1X + off} ${capCp1Y + 1}, ${capCp2X + off} ${capCp2Y + 1}, ${capEndX + off} ${capEndY} C ${sleeveCp1X + off} ${sleeveCp1Y}, ${sleeveCp2X + off} ${sleeveCp2Y}, ${landmarks.wristLeft.x1 + 1.8} ${landmarks.wristLeft.y1 - 5} M 235 46.5 C 249 50.0, 264 56.2, 277 63.0 C ${400 - capCp1X - off} ${capCp1Y + 1}, ${400 - capCp2X - off} ${capCp2Y + 1}, ${400 - capEndX - off} ${capEndY} C ${400 - sleeveCp1X - off} ${sleeveCp1Y}, ${400 - sleeveCp2X - off} ${sleeveCp2Y}, ${landmarks.wristRight.x2 - 1.8} ${landmarks.wristRight.y2 - 5}`;
              return (
                <path
                  d={d}
                  stroke={highlightGleam}
                  strokeWidth={isDarkColor ? '1.6' : '1.25'}
                  opacity={isDarkColor ? '0.038' : '0.22'}
                  strokeLinecap="round"
                  fill="none"
                />
              );
            })()}
          </g>

          {/* Back Shoulder Top Seam */}
          <path
            d={
              isKidMode
                ? 'M 167 57.3 C 154.5 60.5, 141.8 65.0, 130.2 70.4 M 233 57.3 C 245.5 60.5, 258.2 65.0, 269.8 70.4'
                : 'M 164 47.3 C 150.5 50.8, 135.8 56.6, 123.2 63.4 M 236 47.3 C 249.5 50.8, 264.2 56.6, 276.8 63.4'
            }
            stroke={stitchStroke}
            strokeWidth="0.62"
            strokeDasharray="2.2 2"
            opacity="0.38"
            fill="none"
          />

          {/* Back Shoulder Yoke Seam (Tailored Back Sufrah — anchored flush to the back armscye seam) */}
          {(() => {
            const t = 0.5;
            const u = 1 - t;
            const p0x = landmarks.shoulderLeft.x;
            const p1x = landmarks.shoulderLeft.x + 5.5;
            const p2x = landmarks.armpitLeft.x + 1.0;
            const p3x = landmarks.armpitLeft.x;
            const p0y = landmarks.shoulderLeft.y + 0.8;
            const p1y = landmarks.shoulderLeft.y + 28;
            const p2y = landmarks.armpitLeft.y - 22;
            const p3y = landmarks.armpitLeft.y;
            const yLx = Number(
              (u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x).toFixed(1)
            );
            const yRx = Number((400 - yLx).toFixed(1));
            const yY = Number(
              (u * u * u * p0y + 3 * u * u * t * p1y + 3 * u * t * t * p2y + t * t * t * p3y).toFixed(1)
            );
            const dip = isKidMode ? 6.5 : 8;
            return (
              <g>
                <path
                  d={`M ${yLx} ${yY} Q 200 ${yY + dip}, ${yRx} ${yY}`}
                  stroke={mainStroke}
                  strokeWidth="1.05"
                  fill="none"
                />
                <path
                  d={`M ${yLx + 0.5} ${yY + 1.8} Q 200 ${yY + dip + 1.8}, ${yRx - 0.5} ${yY + 1.8}`}
                  stroke={foldShadow}
                  strokeWidth="1.6"
                  fill="none"
                />
                <path
                  d={`M ${yLx - 0.3} ${yY - 2.3} Q 200 ${yY + dip - 2.3}, ${yRx + 0.3} ${yY - 2.3}`}
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2.2 2"
                  opacity="0.65"
                  fill="none"
                />
              </g>
            );
          })()}

          {/* Back Pleat Variations */}
          {backPleatStyle === 'single_inverted' ? (
            <g id={`${uid}_backPleatSingle`}>
              <rect
                x="194"
                y={isKidMode ? 116 : 120}
                width="12"
                height="3.5"
                rx="1"
                fill={stitchStroke}
                opacity="0.75"
              />
              <line
                x1="200"
                y1={isKidMode ? 120 : 124}
                x2="200"
                y2={hemBottomY}
                stroke={deepFoldShadow}
                strokeWidth="2.8"
                opacity="0.35"
              />
              <line
                x1="200"
                y1={isKidMode ? 120 : 124}
                x2="200"
                y2={hemBottomY}
                stroke={mainStroke}
                strokeWidth="1.1"
              />
              <line
                x1="196.5"
                y1={isKidMode ? 122 : 126}
                x2="196.5"
                y2={hemBottomY}
                stroke={subtleStroke}
                strokeWidth="0.72"
                strokeDasharray="3 3"
              />
              <line
                x1="203.5"
                y1={isKidMode ? 122 : 126}
                x2="203.5"
                y2={hemBottomY}
                stroke={subtleStroke}
                strokeWidth="0.72"
                strokeDasharray="3 3"
              />
            </g>
          ) : backPleatStyle === 'double_side' ? (
            <g id={`${uid}_backPleatDouble`}>
              <line
                x1="168"
                y1={isKidMode ? 116 : 120}
                x2="162"
                y2={hemBottomY}
                stroke={mainStroke}
                strokeWidth="1.1"
              />
              <line
                x1="232"
                y1={isKidMode ? 116 : 120}
                x2="238"
                y2={hemBottomY}
                stroke={mainStroke}
                strokeWidth="1.1"
              />
              <line
                x1="165"
                y1={isKidMode ? 118 : 122}
                x2="159"
                y2={hemBottomY}
                stroke={subtleStroke}
                strokeWidth="0.72"
                strokeDasharray="3 3"
              />
              <line
                x1="235"
                y1={isKidMode ? 118 : 122}
                x2="241"
                y2={hemBottomY}
                stroke={subtleStroke}
                strokeWidth="0.72"
                strokeDasharray="3 3"
              />
            </g>
          ) : (
            <g opacity="0.55">
              <line
                x1="200"
                y1={isKidMode ? 120 : 124}
                x2="200"
                y2={hemBottomY - 6}
                stroke={foldShadow}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <line
                x1="201.3"
                y1={isKidMode ? 124 : 128}
                x2="201.3"
                y2={hemBottomY - 6}
                stroke={highlightGleam}
                strokeWidth="0.8"
                opacity={isDarkColor ? '0.08' : '0.42'}
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Rear Collar Stand (Proportionally scaled to match tailored neck opening) */}
          <g
            transform={
              isKidMode
                ? 'translate(200, 55) scale(1.20, 1.24) translate(-200, -55)'
                : 'translate(200, 45) scale(1.22, 1.30) translate(-200, -45)'
            }
          >
          {collarStyle !== 'collar_emirati_round' && cutStyle !== 'emirati_clean' ? (
            <g>
              <path
                d={
                  isKidMode
                    ? 'M 172.5 54.5 Q 200 60.5, 227.5 54.5 Q 225.5 61.5, 224 63.5 Q 200 69.5, 176 63.5 Q 174.5 61.5, 172.5 54.5 Z'
                    : 'M 170.5 44.5 Q 200 51.5, 229.5 44.5 Q 227.5 52.5, 226 54.8 Q 200 61.2, 174 54.8 Q 172.5 52.5, 170.5 44.5 Z'
                }
                fill={castShadowColor}
              />
              <path
                d={
                  isKidMode
                    ? collarStyle === 'collar_royal'
                      ? 'M 173 53.5 C 175 45, 185 40, 200 39.5 C 215 40, 225 45, 227 53.5 Q 225.5 59.5, 224 60.5 Q 200 66, 176 60.5 Q 174.5 59.5, 173 53.5 Z'
                      : 'M 173 53.5 C 175 47, 185 43, 200 42.5 C 215 43, 225 47, 227 53.5 Q 225.5 59.5, 224 60.5 Q 200 66, 176 60.5 Q 174.5 59.5, 173 53.5 Z'
                    : collarStyle === 'collar_royal'
                    ? 'M 171 43.5 C 173 34, 184 29, 200 28.5 C 216 29, 227 34, 229 43.5 Q 227 50.5, 225.5 52 Q 200 58, 174.5 52 Q 173 50.5, 171 43.5 Z'
                    : 'M 171 43.5 C 173 36.5, 184 32.5, 200 32 C 216 32.5, 227 36.5, 229 43.5 Q 227 50.5, 225.5 52 Q 200 58, 174.5 52 Q 173 50.5, 171 43.5 Z'
                }
                fill={`url(#${uid}_collarVol)`}
                stroke={mainStroke}
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
              <path
                d={
                  isKidMode
                    ? collarStyle === 'collar_royal'
                      ? 'M 173 53.5 C 175 45, 185 40, 200 39.5 C 215 40, 225 45, 227 53.5 Q 225.5 59.5, 224 60.5 Q 200 66, 176 60.5 Q 174.5 59.5, 173 53.5 Z'
                      : 'M 173 53.5 C 175 47, 185 43, 200 42.5 C 215 43, 225 47, 227 53.5 Q 225.5 59.5, 224 60.5 Q 200 66, 176 60.5 Q 174.5 59.5, 173 53.5 Z'
                    : collarStyle === 'collar_royal'
                    ? 'M 171 43.5 C 173 34, 184 29, 200 28.5 C 216 29, 227 34, 229 43.5 Q 227 50.5, 225.5 52 Q 200 58, 174.5 52 Q 173 50.5, 171 43.5 Z'
                    : 'M 171 43.5 C 173 36.5, 184 32.5, 200 32 C 216 32.5, 227 36.5, 229 43.5 Q 227 50.5, 225.5 52 Q 200 58, 174.5 52 Q 173 50.5, 171 43.5 Z'
                }
                fill={`url(#${uid}_microWeave)`}
                pointerEvents="none"
              />
              {collarStyle === 'collar_turn_down' ? (
                <g>
                  <path
                    d={
                      isKidMode
                        ? 'M 172 52.5 Q 200 57, 228 52.5 Q 227.5 60, 225 63.5 Q 200 69.5, 175 63.5 Q 172.5 60, 172 52.5 Z'
                        : 'M 170 42.5 Q 200 47.2, 230 42.5 Q 229.5 51.5, 226.5 55.2 Q 200 61.5, 173.5 55.2 Q 170.5 51.5, 170 42.5 Z'
                    }
                    fill={`url(#${uid}_collarVol)`}
                    stroke={mainStroke}
                    strokeWidth="1.0"
                    strokeLinejoin="round"
                  />
                  <path
                    d={isKidMode ? 'M 175.5 61.5 Q 200 67.2, 224.5 61.5' : 'M 174 53.2 Q 200 59.5, 226 53.2'}
                    stroke={stitchStroke}
                    strokeWidth="0.65"
                    strokeDasharray="2 1.8"
                  />
                </g>
              ) : (
                <path
                  d={isKidMode ? 'M 175 58 Q 200 63.5, 225 58' : 'M 173 49.5 Q 200 55.5, 227 49.5'}
                  stroke={collarStyle === 'collar_royal' ? '#B87542' : stitchStroke}
                  strokeWidth={collarStyle === 'collar_royal' ? '0.9' : '0.65'}
                  strokeDasharray="2 1.8"
                />
              )}
            </g>
          ) : (
            <path
              d={isKidMode ? 'M 173 54.2 Q 200 60, 227 54.2' : 'M 171 44.2 Q 200 50.5, 229 44.2'}
              stroke={mainStroke}
              strokeWidth="1.1"
            />
          )}
          </g>

          {/* Rear Hem Double-Needle Topstitch */}
          <g pointerEvents="none">
            <path
              d={`M ${landmarks.hemBottom.leftX + 2} ${hemBottomY - 8.5} Q 200 ${hemCurveY - 8.5}, ${
                landmarks.hemBottom.rightX - 2
              } ${hemBottomY - 8.5}`}
              stroke={stitchStroke}
              strokeWidth="0.82"
              strokeDasharray="3 2"
              opacity="0.72"
            />
            <path
              d={`M ${landmarks.hemBottom.leftX + 2} ${hemBottomY - 5.5} Q 200 ${hemCurveY - 5.5}, ${
                landmarks.hemBottom.rightX - 2
              } ${hemBottomY - 5.5}`}
              stroke={stitchStroke}
              strokeWidth="0.62"
              strokeDasharray="3 2"
              opacity="0.46"
            />
          </g>

          {/* Back Sleeve Drapes & Back Cuffs (Seamless shoulder-to-sleeve continuation) */}
          <g pointerEvents="none">
            <path
              d={`M ${landmarks.shoulderLeft.x - 10} ${landmarks.shoulderLeft.y + 42} Q ${
                landmarks.elbowLeft.centerX + 2
              } ${landmarks.elbowLeft.centerY}, ${landmarks.wristLeft.centerX + 1.5} ${
                landmarks.wristLeft.centerY - 10
              }`}
              stroke={foldShadow}
              strokeWidth="0.95"
              strokeLinecap="round"
              opacity="0.22"
            />
            <path
              d={`M ${landmarks.shoulderRight.x + 10} ${landmarks.shoulderRight.y + 42} Q ${
                landmarks.elbowRight.centerX - 2
              } ${landmarks.elbowRight.centerY}, ${landmarks.wristRight.centerX - 1.5} ${
                landmarks.wristRight.centerY - 10
              }`}
              stroke={foldShadow}
              strokeWidth="0.95"
              strokeLinecap="round"
              opacity="0.22"
            />

            {(() => {
              const cuffH = isKidMode ? 12 : 15;
              const { sleeveCp2X, sleeveCp2Y, innerCp1X, innerCp1Y } = getSleeveCurveParams(isKidMode, sleeveStyle);
              const outerSlope = (sleeveCp2X - landmarks.wristLeft.x1) / Math.max(1, landmarks.wristLeft.y1 - sleeveCp2Y);
              const innerSlope = (innerCp1X - landmarks.wristLeft.x2) / Math.max(1, landmarks.wristLeft.y2 - innerCp1Y);
              const dxOut = cuffH * outerSlope;
              const dxIn = cuffH * innerSlope;
              const lx1 = landmarks.wristLeft.x1;
              const ly1 = landmarks.wristLeft.y1;
              const lx2 = landmarks.wristLeft.x2;
              const ly2 = landmarks.wristLeft.y2;
              const ltx1 = lx1 + dxOut;
              const lty1 = ly1 - cuffH;
              const ltx2 = lx2 + dxIn;
              const lty2 = ly2 - cuffH;
              const ltcx = (ltx1 + ltx2) / 2;
              const ltcy = (lty1 + lty2) / 2;
              const lbcx = landmarks.wristLeft.centerX;
              const lbcy = landmarks.wristLeft.centerY;

              const rx1 = landmarks.wristRight.x1;
              const ry1 = landmarks.wristRight.y1;
              const rx2 = landmarks.wristRight.x2;
              const ry2 = landmarks.wristRight.y2;
              const rtx1 = rx1 - dxIn;
              const rty1 = ry1 - cuffH;
              const rtx2 = rx2 - dxOut;
              const rty2 = ry2 - cuffH;
              const rtcx = (rtx1 + rtx2) / 2;
              const rtcy = (rty1 + rty2) / 2;
              const rbcx = landmarks.wristRight.centerX;
              const rbcy = landmarks.wristRight.centerY;

              const leftBackCuffPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2}, ${ltx2} ${lty2} L ${lx2} ${ly2} Q ${lbcx} ${
                lbcy + 3
              }, ${lx1} ${ly1} Z`;
              const rightBackCuffPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2}, ${rtx2} ${rty2} L ${rx2} ${ry2} Q ${rbcx} ${
                rbcy + 3
              }, ${rx1} ${ry1} Z`;

              if (cuffStyle === 'plain') {
                return (
                  <g>
                    <path
                      d={`M ${lx1 + 1.2} ${ly1 - 4.6} Q ${lbcx} ${lbcy - 2.0}, ${lx2 - 1.2} ${ly2 - 4.6}`}
                      stroke={placketStitchColor}
                      strokeWidth="0.44"
                      strokeDasharray="1.45 1.25"
                      strokeOpacity={isDarkColor ? '0.38' : '0.54'}
                    />
                    <path
                      d={`M ${rx1 + 1.2} ${ry1 - 4.6} Q ${rbcx} ${rbcy - 2.0}, ${rx2 - 1.2} ${ry2 - 4.6}`}
                      stroke={placketStitchColor}
                      strokeWidth="0.44"
                      strokeDasharray="1.45 1.25"
                      strokeOpacity={isDarkColor ? '0.38' : '0.54'}
                    />
                  </g>
                );
              }

              return (
                <g>
                  <path
                    d={leftBackCuffPath}
                    fill={`url(#${uid}_leftCuffVol)`}
                    stroke={mainStroke}
                    strokeWidth="1.15"
                    strokeLinejoin="round"
                  />
                  <path d={leftBackCuffPath} fill={`url(#${uid}_microWeave)`} />
                  <path
                    d={rightBackCuffPath}
                    fill={`url(#${uid}_rightCuffVol)`}
                    stroke={mainStroke}
                    strokeWidth="1.15"
                    strokeLinejoin="round"
                  />
                  <path d={rightBackCuffPath} fill={`url(#${uid}_microWeave)`} />
                  <path
                    d={`M ${ltx1 + 1.5} ${lty1 + 2.5} Q ${ltcx} ${ltcy + 4.5}, ${ltx2 - 1.5} ${lty2 + 2.5}`}
                    stroke={stitchStroke}
                    strokeWidth="0.72"
                    strokeDasharray="2 1.5"
                  />
                  <path
                    d={`M ${rtx1 + 1.5} ${rty1 + 2.5} Q ${rtcx} ${rtcy + 4.5}, ${rtx2 - 1.5} ${rty2 + 2.5}`}
                    stroke={stitchStroke}
                    strokeWidth="0.72"
                    strokeDasharray="2 1.5"
                  />
                  {cuffStyle !== 'plain' && cuffStyle !== 'elastic' && (
                    <g>
                      {renderStitchedButton(lbcx, lbcy - 5, 2.1)}
                      {renderStitchedButton(rbcx, rbcy - 5, 2.1)}
                    </g>
                  )}
                </g>
              );
            })()}
          </g>
        </g>
      ) : (
        /* ============================================================== */
        /* FRONT VIEW OF THE THOBE                                        */
        /* ============================================================== */
        <g id="thobe-front-group">
          {/* 1. Base Silhouette */}
          <g
            id="thobe-cut-layer"
            className="cursor-pointer"
            onClick={() => onPartClick('cut')}
          >
            {/* Soft Multi-Layer Atelier Depth Shadow (Lifts white & colored thobes off backdrop) */}
            <path
              d={torsoPath}
              transform="translate(2.5, 5.5)"
              fill="#14100C"
              fillOpacity={isDarkColor ? '0.16' : '0.065'}
              pointerEvents="none"
            />
            <path
              d={torsoPath}
              transform="translate(0, 3.2)"
              fill="none"
              stroke="#14100C"
              strokeOpacity={isDarkColor ? '0.20' : '0.105'}
              strokeWidth="4.8"
              strokeLinejoin="round"
              pointerEvents="none"
            />
            {isCutHighlighted && (
              <path
                d={torsoPath}
                fill="none"
                stroke={highlightAmber}
                strokeOpacity="0.28"
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
            )}
            <path
              d={torsoPath}
              fill={`url(#${uid}_fabricVol)`}
              stroke={isCutHighlighted ? highlightAmber : mainStroke}
              strokeWidth={isCutHighlighted ? '1.8' : isDarkColor ? '0.88' : '1.08'}
              strokeLinejoin="round"
            />
          </g>

          {/* 2. Clipped Volumetric Cloth Shading, Silky Drapes & Micro-Weave (100% Filter-Free) */}
          <g clipPath={`url(#${uid}_torsoClip)`} pointerEvents="none">
            <rect x="0" y="0" width="400" height="560" fill={`url(#${uid}_cylWrap)`} />
            <ellipse cx={200 + lightShiftX * 0.7} cy="115" rx="148" ry="130" fill={`url(#${uid}_studioKeyLight)`} />

            {/* Seamless Feathered Silk Vertical Skirt Drapes (gently shifting with active lighting direction) */}
            <g
              mask={`url(#${uid}_drapeMask)`}
              opacity={((isDarkColor ? 0.68 : 0.88) * drapeStrength).toFixed(2)}
              transform={`translate(${(lightShiftX * 0.16).toFixed(1)}, 0)`}
            >
              <path
                d={
                  isKidMode
                    ? 'M 152 155 C 158 265, 146 375, 122 505'
                    : 'M 150 165 C 160 285, 146 408, 118 550'
                }
                stroke={`url(#${uid}_fluteLeft)`}
                strokeWidth="38"
                strokeLinecap="round"
              />
              <path
                d={
                  isKidMode
                    ? 'M 248 155 C 242 265, 254 375, 278 505'
                    : 'M 250 165 C 240 285, 254 408, 282 550'
                }
                stroke={`url(#${uid}_fluteRight)`}
                strokeWidth="38"
                strokeLinecap="round"
              />
              <path
                d={isKidMode ? 'M 178 160 Q 174 340, 162 508' : 'M 178 175 Q 174 360, 160 552'}
                stroke={`url(#${uid}_innerFluteL)`}
                strokeWidth="26"
                strokeLinecap="round"
              />
              <path
                d={isKidMode ? 'M 222 160 Q 226 340, 238 508' : 'M 222 175 Q 226 360, 240 552'}
                stroke={`url(#${uid}_innerFluteR)`}
                strokeWidth="26"
                strokeLinecap="round"
              />
              <path
                d={isKidMode ? 'M 200 160 L 200 510' : 'M 200 175 L 200 554'}
                stroke={`url(#${uid}_centerFold)`}
                strokeWidth="36"
                strokeLinecap="round"
              />
            </g>

            {/* Subtle Pectoral / Upper Chest 3D Form Highlights */}
            <ellipse
              cx={isKidMode ? '170' : '166'}
              cy={isKidMode ? '118' : '116'}
              rx={isKidMode ? '28' : '34'}
              ry={isKidMode ? '36' : '44'}
              fill={`url(#${uid}_chestSculpt)`}
            />
            <ellipse
              cx={isKidMode ? '230' : '234'}
              cy={isKidMode ? '118' : '116'}
              rx={isKidMode ? '28' : '34'}
              ry={isKidMode ? '36' : '44'}
              fill={`url(#${uid}_chestSculpt)`}
            />

            {/* Lower Skirt Weight Shading & Whisper-Soft Collar Base Occlusion */}
            <rect
              x="70"
              y={hemBottomY - 64}
              width="260"
              height="76"
              fill={`url(#${uid}_hemWeightShade)`}
            />
            <ellipse
              cx="200"
              cy={isKidMode ? '67' : '58'}
              rx={isKidMode ? '38' : '44'}
              ry={isKidMode ? '16' : '18'}
              fill={`url(#${uid}_clavicleShade)`}
            />

            {/* Soft Diffused Underarm Shadow Only (Natural depth beneath armpits without any vertical shoulder-armhole divider) */}
            <ellipse
              cx={landmarks.armpitLeft.x + 1}
              cy={landmarks.armpitLeft.y + 7}
              rx={isKidMode ? '13' : '15'}
              ry={isKidMode ? '21' : '25'}
              fill={`url(#${uid}_underarmAO)`}
            />
            <ellipse
              cx={landmarks.armpitRight.x - 1}
              cy={landmarks.armpitRight.y + 7}
              rx={isKidMode ? '13' : '15'}
              ry={isKidMode ? '21' : '25'}
              fill={`url(#${uid}_underarmAO)`}
            />

            {/* Smooth Continuous Cylindrical Sleeve Sheen (flows directly from shoulder cap down the sleeve) */}
            {(() => {
              const sleeveVolW = isKidMode
                ? sleeveStyle === 'slim_tapered'
                  ? '29'
                  : sleeveStyle === 'loose_wide'
                  ? '42'
                  : '35'
                : sleeveStyle === 'slim_tapered'
                ? '35'
                : sleeveStyle === 'loose_wide'
                ? '49'
                : '42';
              return (
                <>
                  <path
                    d={`M ${landmarks.shoulderLeft.x - 8} ${landmarks.shoulderLeft.y + 18} Q ${
                      landmarks.elbowLeft.centerX
                    } ${landmarks.elbowLeft.centerY}, ${landmarks.wristLeft.centerX} ${landmarks.wristLeft.centerY}`}
                    stroke={`url(#${uid}_leftSleeveVol)`}
                    strokeWidth={sleeveVolW}
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d={`M ${landmarks.shoulderRight.x + 8} ${landmarks.shoulderRight.y + 18} Q ${
                      landmarks.elbowRight.centerX
                    } ${landmarks.elbowRight.centerY}, ${landmarks.wristRight.centerX} ${landmarks.wristRight.centerY}`}
                    stroke={`url(#${uid}_rightSleeveVol)`}
                    strokeWidth={sleeveVolW}
                    strokeLinecap="round"
                    fill="none"
                  />
                </>
              );
            })()}

            {/* Ultra-Fine Silk Twill Micro-Weave Texture */}
            <rect x="0" y="0" width="400" height="560" fill={`url(#${uid}_microWeave)`} />

            {/* Subtle Upper Shoulder, Deltoid & Outer Sleeve Studio Rim Light */}
            {(() => {
              const { capEndX, capEndY, capCp1X, capCp1Y, capCp2X, capCp2Y, sleeveCp1X, sleeveCp1Y, sleeveCp2X, sleeveCp2Y } =
                getSleeveCurveParams(isKidMode, sleeveStyle);
              const off = 1.4;
              const d = isKidMode
                ? `M 168 56.5 C 155 60.0, 142 64.5, 130 70.0 C ${capCp1X + off} ${capCp1Y + 1}, ${capCp2X + off} ${capCp2Y + 1}, ${capEndX + off} ${capEndY} C ${sleeveCp1X + off} ${sleeveCp1Y}, ${sleeveCp2X + off} ${sleeveCp2Y}, ${landmarks.wristLeft.x1 + 1.5} ${landmarks.wristLeft.y1 - 4} M 232 56.5 C 245 60.0, 258 64.5, 270 70.0 C ${400 - capCp1X - off} ${capCp1Y + 1}, ${400 - capCp2X - off} ${capCp2Y + 1}, ${400 - capEndX - off} ${capEndY} C ${400 - sleeveCp1X - off} ${sleeveCp1Y}, ${400 - sleeveCp2X - off} ${sleeveCp2Y}, ${landmarks.wristRight.x2 - 1.5} ${landmarks.wristRight.y2 - 4}`
                : `M 165 46.5 C 151 50.0, 136 56.2, 123 63.0 C ${capCp1X + off} ${capCp1Y + 1}, ${capCp2X + off} ${capCp2Y + 1}, ${capEndX + off} ${capEndY} C ${sleeveCp1X + off} ${sleeveCp1Y}, ${sleeveCp2X + off} ${sleeveCp2Y}, ${landmarks.wristLeft.x1 + 1.8} ${landmarks.wristLeft.y1 - 5} M 235 46.5 C 249 50.0, 264 56.2, 277 63.0 C ${400 - capCp1X - off} ${capCp1Y + 1}, ${400 - capCp2X - off} ${capCp2Y + 1}, ${400 - capEndX - off} ${capEndY} C ${400 - sleeveCp1X - off} ${sleeveCp1Y}, ${400 - sleeveCp2X - off} ${sleeveCp2Y}, ${landmarks.wristRight.x2 - 1.8} ${landmarks.wristRight.y2 - 5}`;
              return (
                <path
                  d={d}
                  stroke={highlightGleam}
                  strokeWidth={isDarkColor ? '1.65' : '1.3'}
                  opacity={isDarkColor ? '0.038' : '0.22'}
                  strokeLinecap="round"
                  fill="none"
                />
              );
            })()}

            {/* Feathered Side Drape Highlight Crests (clipped to torsoClip so zero bleed past hem) */}
            <g mask={`url(#${uid}_drapeMask)`} opacity={isDarkColor ? '0.05' : '0.32'}>
              <path
                d={
                  isKidMode
                    ? 'M 150 176 C 156 282, 146 382, 128 492'
                    : 'M 148 184 C 156 298, 144 418, 124 534'
                }
                stroke={highlightGleam}
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={
                  isKidMode
                    ? 'M 250 176 C 244 282, 254 382, 272 492'
                    : 'M 252 184 C 244 298, 256 418, 276 534'
                }
                stroke={highlightGleam}
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          </g>

          {/* 3. Tailored Surface Details, Flush Side Seam Pockets & Soft Creases */}
          <g pointerEvents="none">
            {/* Front Tailored Forward-Rolled Shoulder Yoke Seam (قصة الكتف السعودية) — crisp couture detail */}
            <path
              d={
                isKidMode
                  ? 'M 166 59.9 C 153.5 63.0, 141 67.4, 130.4 72.8 M 234 59.9 C 246.5 63.0, 259 67.4, 269.6 72.8'
                  : 'M 163 50.3 C 149.5 53.8, 135.5 59.6, 123.4 66.2 M 237 50.3 C 250.5 53.8, 264.5 59.6, 276.6 66.2'
              }
              stroke={subtleStroke}
              strokeWidth="0.72"
              opacity="0.52"
              fill="none"
            />
            <path
              d={
                isKidMode
                  ? 'M 166 61.3 C 153.5 64.4, 141 68.8, 130.5 74.2 M 234 61.3 C 246.5 64.4, 259 68.8, 269.5 74.2'
                  : 'M 163 51.8 C 149.5 55.3, 135.5 61.1, 123.6 67.7 M 237 51.8 C 250.5 55.3, 264.5 61.1, 276.4 67.7'
              }
              stroke={stitchStroke}
              strokeWidth="0.58"
              strokeDasharray="2.2 2"
              opacity="0.48"
              fill="none"
            />

            {/* Crisp Pressed Fabric Crease Lines (dynamically aligned to each cut's silhouette) */}
            {fabricTexture === 'crisp' && (
              <g opacity="0.34" stroke={subtleStroke} strokeWidth="0.65">
                <line
                  x1={landmarks.waistLeft.x}
                  y1={isKidMode ? '178' : '192'}
                  x2={landmarks.hemBottom.leftX + 12}
                  y2={isKidMode ? '478' : '518'}
                />
                <line
                  x1={landmarks.waistRight.x}
                  y1={isKidMode ? '178' : '192'}
                  x2={landmarks.hemBottom.rightX - 12}
                  y2={isKidMode ? '478' : '518'}
                />
              </g>
            )}

            {/* Authentic Gulf Side Seam Pockets (exact Bezier match with generateTorsoPath — zero seam drift) */}
            {(() => {
              const evalCubic = (p0: number, p1: number, p2: number, p3: number, t: number) => {
                const u = 1 - t;
                return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
              };
              const isSlimFit = !isKidMode && cutStyle === 'slim_fit';
              const ax = landmarks.armpitLeft.x;
              const ay = landmarks.armpitLeft.y;
              const hx = landmarks.hemBottom.leftX;
              const hy = landmarks.hemBottom.leftY;
              const wx = landmarks.waistLeft.x;
              const wy = landmarks.waistLeft.y;
              const inset = isKidMode ? 2.4 : 2.8;
              let px1: number, py1: number, px2: number, py2: number;
              if (isSlimFit) {
                px1 = evalCubic(ax, ax + 4, wx, wx, 0.72) + inset;
                py1 = evalCubic(ay, 192, 236, wy, 0.72);
                px2 = evalCubic(wx, wx, hx + 10, hx, 0.08) + inset;
                py2 = evalCubic(wy, 340, 430, hy, 0.08);
              } else if (isKidMode) {
                px1 = evalCubic(ax, ax - 2, hx + 24, hx, 0.25) + inset;
                py1 = evalCubic(ay, ay + 68, 342, hy, 0.25);
                px2 = evalCubic(ax, ax - 2, hx + 24, hx, 0.37) + inset;
                py2 = evalCubic(ay, ay + 68, 342, hy, 0.37);
              } else {
                px1 = evalCubic(ax, ax - 5, hx + 18, hx, 0.27) + inset;
                py1 = evalCubic(ay, ay + 88, 376, hy, 0.27);
                px2 = evalCubic(ax, ax - 5, hx + 18, hx, 0.41) + inset;
                py2 = evalCubic(ay, ay + 88, 376, hy, 0.41);
              }
              return (
                <g opacity="0.6">
                  <line x1={px1} y1={py1} x2={px2} y2={py2} stroke={mainStroke} strokeWidth="0.95" strokeLinecap="round" />
                  <line x1={px1 + 2} y1={py1 + 2} x2={px2 + 2} y2={py2 - 2} stroke={stitchStroke} strokeWidth="0.6" strokeDasharray="2 1.8" />
                  <line x1={px1 - 0.6} y1={py1} x2={px1 + 2.6} y2={py1 + 0.3} stroke={stitchStroke} strokeWidth="0.9" strokeLinecap="round" />
                  <line x1={px2 - 0.6} y1={py2} x2={px2 + 2.6} y2={py2 + 0.3} stroke={stitchStroke} strokeWidth="0.9" strokeLinecap="round" />
                  <line x1={400 - px1} y1={py1} x2={400 - px2} y2={py2} stroke={mainStroke} strokeWidth="0.95" strokeLinecap="round" />
                  <line x1={400 - px1 - 2} y1={py1 + 2} x2={400 - px2 - 2} y2={py2 - 2} stroke={stitchStroke} strokeWidth="0.6" strokeDasharray="2 1.8" />
                  <line x1={400 - px1 + 0.6} y1={py1} x2={400 - px1 - 2.6} y2={py1 + 0.3} stroke={stitchStroke} strokeWidth="0.9" strokeLinecap="round" />
                  <line x1={400 - px2 + 0.6} y1={py2} x2={400 - px2 - 2.6} y2={py2 + 0.3} stroke={stitchStroke} strokeWidth="0.9" strokeLinecap="round" />
                </g>
              );
            })()}

            {/* Whisper-Soft Inner Sleeve Running Seam (seamless continuous fabric integration) */}
            {(() => {
              const { innerCp1X, innerCp1Y, innerCp2X, innerCp2Y } = getSleeveCurveParams(isKidMode, sleeveStyle);
              return (
                <g stroke={stitchStroke} strokeWidth="0.52" strokeDasharray="3 2.4" opacity="0.22">
                  <path
                    d={`M ${landmarks.armpitLeft.x - 1.4} ${landmarks.armpitLeft.y + 5} C ${innerCp2X - 1.6} ${innerCp2Y}, ${innerCp1X - 1.6} ${innerCp1Y}, ${landmarks.wristLeft.x2 - 1.4} ${landmarks.wristLeft.y2 - 2}`}
                  />
                  <path
                    d={`M ${landmarks.armpitRight.x + 1.4} ${landmarks.armpitRight.y + 5} C ${400 - innerCp2X + 1.6} ${innerCp2Y}, ${400 - innerCp1X + 1.6} ${innerCp1Y}, ${landmarks.wristRight.x1 + 1.4} ${landmarks.wristRight.y1 - 2}`}
                  />
                </g>
              );
            })()}

            {/* Subtle Pressed Sleeve Drape Fold (clean, tailored — no harsh splits or elbow scratches) */}
            <g>
              <path
                d={`M ${landmarks.shoulderLeft.x - 10} ${landmarks.shoulderLeft.y + 42} Q ${
                  landmarks.elbowLeft.centerX + 2
                } ${landmarks.elbowLeft.centerY}, ${landmarks.wristLeft.centerX + 1.5} ${
                  landmarks.wristLeft.centerY - 12
                }`}
                stroke={foldShadow}
                strokeWidth={isKidMode ? '0.9' : '1.0'}
                strokeLinecap="round"
                opacity="0.22"
              />
              <path
                d={`M ${landmarks.shoulderRight.x + 10} ${landmarks.shoulderRight.y + 42} Q ${
                  landmarks.elbowRight.centerX - 2
                } ${landmarks.elbowRight.centerY}, ${landmarks.wristRight.centerX - 1.5} ${
                  landmarks.wristRight.centerY - 12
                }`}
                stroke={foldShadow}
                strokeWidth={isKidMode ? '0.9' : '1.0'}
                strokeLinecap="round"
                opacity="0.22"
              />
              {sleeveStyle === 'loose_wide' && (
                <g opacity="0.75">
                  <path
                    d={`M ${landmarks.elbowLeft.centerX - 12} ${landmarks.elbowLeft.centerY + 8} C ${
                      landmarks.elbowLeft.centerX - 8
                    } ${landmarks.elbowLeft.centerY + 35}, ${landmarks.wristLeft.x1 + 6} ${
                      landmarks.wristLeft.y1 - 12
                    }, ${landmarks.wristLeft.x1 + 8} ${landmarks.wristLeft.y1}`}
                    stroke={foldShadow}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${landmarks.elbowRight.centerX + 12} ${landmarks.elbowRight.centerY + 8} C ${
                      landmarks.elbowRight.centerX + 8
                    } ${landmarks.elbowRight.centerY + 35}, ${landmarks.wristRight.x2 - 6} ${
                      landmarks.wristRight.y2 - 12
                    }, ${landmarks.wristRight.x2 - 8} ${landmarks.wristRight.y2}`}
                    stroke={foldShadow}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </g>
              )}
              {sleeveStyle === 'slim_tapered' && (
                <g opacity="0.65">
                  <path
                    d={`M ${landmarks.elbowLeft.outerX + 2.2} ${landmarks.elbowLeft.outerY} Q ${(landmarks.elbowLeft.outerX + landmarks.wristLeft.x1) / 2 - 0.5} ${(landmarks.elbowLeft.outerY + landmarks.wristLeft.y1) / 2}, ${landmarks.wristLeft.x1 + 2.2} ${landmarks.wristLeft.y1 - 4}`}
                    stroke={stitchStroke}
                    strokeWidth="0.75"
                    strokeDasharray="2.5 2"
                  />
                  <path
                    d={`M ${landmarks.elbowRight.outerX - 2.2} ${landmarks.elbowRight.outerY} Q ${(landmarks.elbowRight.outerX + landmarks.wristRight.x2) / 2 + 0.5} ${(landmarks.elbowRight.outerY + landmarks.wristRight.y2) / 2}, ${landmarks.wristRight.x2 - 2.2} ${landmarks.wristRight.y2 - 4}`}
                    stroke={stitchStroke}
                    strokeWidth="0.75"
                    strokeDasharray="2.5 2"
                  />
                </g>
              )}
            </g>

            {/* Precision Double-Needle Bottom Hem Stitch (ثنية أسفل الثوب المتقنة) */}
            <g pointerEvents="none" opacity="0.62">
              <path
                d={`M ${landmarks.hemBottom.leftX + 3.5} ${hemBottomY - 10.5} Q 200 ${hemCurveY - 10.5}, ${
                  landmarks.hemBottom.rightX - 3.5
                } ${hemBottomY - 10.5}`}
                stroke={stitchStroke}
                strokeWidth="0.72"
                strokeDasharray="2.8 2.0"
                fill="none"
              />
              <path
                d={`M ${landmarks.hemBottom.leftX + 2.5} ${hemBottomY - 8.2} Q 200 ${hemCurveY - 8.2}, ${
                  landmarks.hemBottom.rightX - 2.5
                } ${hemBottomY - 8.2}`}
                stroke={subtleStroke}
                strokeWidth="0.48"
                opacity="0.55"
                fill="none"
              />
            </g>

            {/* Side Hem Vent Reinforcement Triangles */}
            {!isKidMode && (
              <g opacity="0.78">
                <path
                  d={`M ${landmarks.hemBottom.leftX + 1} ${hemBottomY - 12} L ${landmarks.hemBottom.leftX + 5} ${hemBottomY} L ${landmarks.hemBottom.leftX} ${hemBottomY}`}
                  stroke={stitchStroke}
                  strokeWidth="0.78"
                  fill="none"
                />
                <path
                  d={`M ${landmarks.hemBottom.rightX - 1} ${hemBottomY - 12} L ${landmarks.hemBottom.rightX - 5} ${hemBottomY} L ${landmarks.hemBottom.rightX} ${hemBottomY}`}
                  stroke={stitchStroke}
                  strokeWidth="0.78"
                  fill="none"
                />
              </g>
            )}
          </g>

          {/* 4. Sleeve Gathering Pleats & Tailored Gauntlet Tower Plackets */}
          {(() => {
            const isStructuredCuff =
              cuffStyle === 'french_square' ||
              cuffStyle === 'french_round' ||
              cuffStyle === 'pointed_cut';
            const cuffH = isStructuredCuff ? (isKidMode ? 13 : 16) : isKidMode ? 10.5 : 12.5;
            const { sleeveCp2X, sleeveCp2Y, innerCp1X, innerCp1Y } = getSleeveCurveParams(isKidMode, sleeveStyle);
            const outerSlope = (sleeveCp2X - landmarks.wristLeft.x1) / Math.max(1, landmarks.wristLeft.y1 - sleeveCp2Y);
            const innerSlope = (innerCp1X - landmarks.wristLeft.x2) / Math.max(1, landmarks.wristLeft.y2 - innerCp1Y);
            const dxOut = cuffH * outerSlope;
            const dxIn = cuffH * innerSlope;

            const lTopX1 = landmarks.wristLeft.x1 + dxOut;
            const lTopY1 = landmarks.wristLeft.y1 - cuffH;
            const lTopX2 = landmarks.wristLeft.x2 + dxIn;
            const lTopY2 = landmarks.wristLeft.y2 - cuffH;
            const lTopCx = (lTopX1 + lTopX2) / 2;
            const lTopCy = (lTopY1 + lTopY2) / 2 + 1.2;

            const rTopX1 = landmarks.wristRight.x1 - dxIn;
            const rTopY1 = landmarks.wristRight.y1 - cuffH;
            const rTopX2 = landmarks.wristRight.x2 - dxOut;
            const rTopY2 = landmarks.wristRight.y2 - cuffH;
            const rTopCx = (rTopX1 + rTopX2) / 2;
            const rTopCy = (rTopY1 + rTopY2) / 2 + 1.2;

            const gauntLen = isKidMode ? 20 : 25;
            const gauntShiftX = isKidMode ? 4.2 : 5.4;

            return (
              <g pointerEvents="none">
                {/* Cuff-Seam Gather Relief Shadow & Pleats (only for structured/elastic cuffs — never floating on plain hem) */}
                {(isStructuredCuff || cuffStyle === 'elastic') && (
                  <>
                    <path
                      d={`M ${lTopX1 + 1.5} ${lTopY1 - 0.8} Q ${lTopCx} ${lTopCy + 0.8}, ${lTopX2 - 1.5} ${lTopY2 - 0.8}`}
                      stroke={deepFoldShadow}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      opacity={isDarkColor ? '0.26' : '0.16'}
                    />
                    <path
                      d={`M ${rTopX1 + 1.5} ${rTopY1 - 0.8} Q ${rTopCx} ${rTopCy + 0.8}, ${rTopX2 - 1.5} ${rTopY2 - 0.8}`}
                      stroke={deepFoldShadow}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      opacity={isDarkColor ? '0.26' : '0.16'}
                    />
                    <path
                      d={`M ${lTopCx - 2} ${lTopCy} Q ${lTopCx + 1} ${lTopCy - 9}, ${lTopCx + 3} ${lTopCy - 17}`}
                      stroke={foldShadow}
                      strokeWidth="1.15"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                    <path
                      d={`M ${lTopCx + 5} ${lTopCy + 0.5} Q ${lTopCx + 7.2} ${lTopCy - 7.5}, ${lTopCx + 9} ${lTopCy - 14}`}
                      stroke={foldShadow}
                      strokeWidth="1.0"
                      strokeLinecap="round"
                      opacity="0.6"
                    />
                    <path
                      d={`M ${rTopCx + 2} ${rTopCy} Q ${rTopCx - 1} ${rTopCy - 9}, ${rTopCx - 3} ${rTopCy - 17}`}
                      stroke={foldShadow}
                      strokeWidth="1.15"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                    <path
                      d={`M ${rTopCx - 5} ${rTopCy + 0.5} Q ${rTopCx - 7.2} ${rTopCy - 7.5}, ${rTopCx - 9} ${rTopCy - 14}`}
                      stroke={foldShadow}
                      strokeWidth="1.0"
                      strokeLinecap="round"
                      opacity="0.6"
                    />
                  </>
                )}

                {isStructuredCuff && (
                  <g>
                    {(() => {
                      const gxBase = lTopX1 + (isKidMode ? 4.5 : 5.5);
                      const gyBase = lTopY1 + 0.8;
                      const gxTop = gxBase + gauntShiftX;
                      const gyTop = gyBase - gauntLen;
                      const w = isKidMode ? 4.4 : 5.2;
                      const leftGauntletPath = `M ${gxBase} ${gyBase} L ${gxTop} ${gyTop + 4} L ${
                        gxTop + w * 0.65
                      } ${gyTop} L ${gxTop + w} ${gyTop + 4.5} L ${gxBase + w} ${gyBase + 0.5} Z`;
                      return (
                        <g>
                          <path
                            d={leftGauntletPath}
                            fill={`url(#${uid}_leftCuffVol)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                            strokeLinejoin="round"
                          />
                          <path d={leftGauntletPath} fill={`url(#${uid}_microWeave)`} />
                          <line
                            x1={gxTop + 0.6}
                            y1={gyTop + 5.2}
                            x2={gxTop + w - 0.5}
                            y2={gyTop + 5.6}
                            stroke={stitchStroke}
                            strokeWidth="0.85"
                          />
                          <circle
                            cx={(gxBase + gxTop) / 2 + w * 0.52}
                            cy={(gyBase + gyTop) / 2 + 2.5}
                            r={isKidMode ? '1.35' : '1.65'}
                            fill={`url(#${uid}_btnSpec)`}
                            stroke={buttonBorder}
                            strokeWidth="0.5"
                          />
                        </g>
                      );
                    })()}

                    {(() => {
                      const gxBase = rTopX2 - (isKidMode ? 4.5 : 5.5);
                      const gyBase = rTopY2 + 0.8;
                      const gxTop = gxBase - gauntShiftX;
                      const gyTop = gyBase - gauntLen;
                      const w = isKidMode ? 4.4 : 5.2;
                      const rightGauntletPath = `M ${gxBase} ${gyBase} L ${gxTop} ${gyTop + 4} L ${
                        gxTop - w * 0.65
                      } ${gyTop} L ${gxTop - w} ${gyTop + 4.5} L ${gxBase - w} ${gyBase + 0.5} Z`;
                      return (
                        <g>
                          <path
                            d={rightGauntletPath}
                            fill={`url(#${uid}_rightCuffVol)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                            strokeLinejoin="round"
                          />
                          <path d={rightGauntletPath} fill={`url(#${uid}_microWeave)`} />
                          <line
                            x1={gxTop - 0.6}
                            y1={gyTop + 5.2}
                            x2={gxTop - w + 0.5}
                            y2={gyTop + 5.6}
                            stroke={stitchStroke}
                            strokeWidth="0.85"
                          />
                          <circle
                            cx={(gxBase + gxTop) / 2 - w * 0.52}
                            cy={(gyBase + gyTop) / 2 + 2.5}
                            r={isKidMode ? '1.35' : '1.65'}
                            fill={`url(#${uid}_btnSpec)`}
                            stroke={buttonBorder}
                            strokeWidth="0.5"
                          />
                        </g>
                      );
                    })()}
                  </g>
                )}
              </g>
            );
          })()}

          {/* 5. Placket & Chest Section */}
          {(() => {
            const placketNeckTopY =
              collarStyle === 'collar_kuwaiti'
                ? isKidMode
                  ? 81
                  : 86
                : collarStyle === 'collar_emirati_round' || cutStyle === 'emirati_clean'
                ? isKidMode
                  ? 72
                  : 66
                : isKidMode
                ? 67
                : 59;
            return (
              <g
                id={`${uid}_placketLayer`}
                className="cursor-pointer"
                onClick={() => onPartClick('placket')}
              >
                {cutStyle === 'moroccan_heritage' ? (
                  <g>
                    <line
                      x1="201.4"
                      y1={placketNeckTopY + 1}
                      x2="201.4"
                      y2="281"
                      stroke={castShadowColor}
                      strokeWidth="6.4"
                    />
                    <line x1="200" y1={placketNeckTopY} x2="200" y2="280" stroke="#B87542" strokeWidth="5.8" />
                    <line
                      x1="200"
                      y1={placketNeckTopY}
                      x2="200"
                      y2="280"
                      stroke="#FDE68A"
                      strokeWidth="2.2"
                      strokeDasharray="2 2.5"
                    />
                    {[92, 121, 150, 179, 208, 237, 266].map((y, idx) => (
                      <g key={idx}>
                        <circle cx="200.4" cy={y + 0.75} r={unifiedPlacketBtnR} fill="rgba(15,23,42,0.22)" />
                        <circle
                          cx="200"
                          cy={y}
                          r={unifiedPlacketBtnR}
                          fill="#D97706"
                          stroke="#78350F"
                          strokeWidth="0.65"
                        />
                        <circle cx="199.2" cy={y - 0.75} r={unifiedPlacketBtnR * 0.24} fill="#FEF3C7" opacity="0.82" />
                      </g>
                    ))}
                  </g>
                ) : placketStyle === 'exposed_buttons' || placketStyle === 'fly_front' ? (
                  <g>
                    {isPlacketHighlighted && (
                      <rect
                        x="192"
                        y={placketNeckTopY}
                        width="16"
                        height={placketSpan.endY - placketNeckTopY}
                        rx="2"
                        fill="none"
                        stroke={highlightAmber}
                        strokeOpacity="0.28"
                        strokeWidth="5"
                      />
                    )}
                    {/* Double-layered raised placket drop shadow */}
                    <rect
                      x="193.8"
                      y={placketNeckTopY + 2.4}
                      width="16"
                      height={placketSpan.endY - placketNeckTopY}
                      rx="2.2"
                      fill={edgeShadeColor}
                      fillOpacity={isDarkColor ? '0.24' : '0.075'}
                    />
                    <rect
                      x="192.9"
                      y={placketNeckTopY + 1.2}
                      width="16"
                      height={placketSpan.endY - placketNeckTopY}
                      rx="2"
                      fill={castShadowColor}
                    />
                    <rect
                      x="192"
                      y={placketNeckTopY}
                      width="16"
                      height={placketSpan.endY - placketNeckTopY}
                      rx="2"
                      fill={`url(#${uid}_placketBand)`}
                      stroke={isPlacketHighlighted ? highlightAmber : mainStroke}
                      strokeWidth={isPlacketHighlighted ? '1.5' : isDarkColor ? '0.78' : '0.88'}
                    />
                    <rect
                      x="192"
                      y={placketNeckTopY}
                      width="16"
                      height={placketSpan.endY - placketNeckTopY}
                      rx="2"
                      fill={`url(#${uid}_microWeave)`}
                      fillOpacity={isDarkColor ? '0.24' : '0.40'}
                      pointerEvents="none"
                    />
                    {/* Subtle center interfaced pillow crest highlight */}
                    <line
                      x1="200"
                      y1={placketNeckTopY + 3}
                      x2="200"
                      y2={placketSpan.endY - 5}
                      stroke={highlightGleam}
                      strokeWidth="2.8"
                      opacity={isDarkColor ? '0.06' : '0.24'}
                    />
                    {/* Double-needle precision side stitching (adaptive contrast for burgundy, navy, black & white) */}
                    <line
                      x1="194.1"
                      y1={placketNeckTopY + 2}
                      x2="194.1"
                      y2={placketSpan.endY - 2.5}
                      stroke={placketStitchColor}
                      strokeWidth="0.74"
                      strokeDasharray="2.2 1.5"
                      strokeOpacity={isDarkColor ? '0.58' : '0.62'}
                    />
                    <line
                      x1="205.9"
                      y1={placketNeckTopY + 2}
                      x2="205.9"
                      y2={placketSpan.endY - 2.5}
                      stroke={placketStitchColor}
                      strokeWidth="0.74"
                      strokeDasharray="2.2 1.5"
                      strokeOpacity={isDarkColor ? '0.58' : '0.62'}
                    />
                    <line
                      x1="193"
                      y1={placketSpan.endY - 4}
                      x2="207"
                      y2={placketSpan.endY - 4}
                      stroke={placketStitchColor}
                      strokeWidth="0.78"
                      strokeOpacity={isDarkColor ? '0.62' : '0.68'}
                    />
                    <line
                      x1="193"
                      y1={placketSpan.endY - 6}
                      x2="207"
                      y2={placketSpan.endY - 6}
                      stroke={placketStitchColor}
                      strokeWidth="0.62"
                      strokeDasharray="2 1.5"
                      strokeOpacity={isDarkColor ? '0.54' : '0.58'}
                    />
                    <line
                      x1="193.1"
                      y1={placketNeckTopY + 3}
                      x2="193.1"
                      y2={placketSpan.endY - 3}
                      stroke={pocketLipHighlight}
                      strokeWidth="0.68"
                      opacity={isDarkColor ? '0.28' : '0.46'}
                    />
                    {isDarkColor && (
                      <line
                        x1="206.9"
                        y1={placketNeckTopY + 3}
                        x2="206.9"
                        y2={placketSpan.endY - 3}
                        stroke={pocketLipHighlight}
                        strokeWidth="0.58"
                        opacity="0.22"
                      />
                    )}
                    {placketStyle === 'exposed_buttons' &&
                      placketSpan.buttonYPositions.map((y, idx) =>
                        renderStitchedButton(200, y, unifiedPlacketBtnR, idx)
                      )}
                  </g>
                ) : placketStyle === 'plain_minimal' ? (
                  <g>
                    {isPlacketHighlighted && (
                      <line
                        x1="200"
                        y1={placketNeckTopY}
                        x2="200"
                        y2={placketSpan.endY}
                        stroke={highlightAmber}
                        strokeOpacity="0.28"
                        strokeWidth="5"
                      />
                    )}
                    <line
                      x1="200"
                      y1={placketNeckTopY}
                      x2="200"
                      y2={placketSpan.endY}
                      stroke={isPlacketHighlighted ? highlightAmber : mainStroke}
                      strokeWidth={isPlacketHighlighted ? '1.5' : isDarkColor ? '0.76' : '0.88'}
                    />
                    <line
                      x1="198"
                      y1={placketNeckTopY + 4}
                      x2="198"
                      y2={placketSpan.endY - 6}
                      stroke={placketStitchColor}
                      strokeWidth="0.72"
                      strokeDasharray="2 1.8"
                      strokeOpacity={isDarkColor ? '0.56' : '0.62'}
                    />
                    {isDarkColor && (
                      <line
                        x1="199.1"
                        y1={placketNeckTopY + 2}
                        x2="199.1"
                        y2={placketSpan.endY - 2}
                        stroke={pocketLipHighlight}
                        strokeWidth="0.58"
                        opacity="0.22"
                      />
                    )}
                  </g>
                ) : (
                  /* Concealed Zip */
                  <g>
                    {isPlacketHighlighted && (
                      <line
                        x1="200"
                        y1={placketNeckTopY}
                        x2="200"
                        y2={placketSpan.endY}
                        stroke={highlightAmber}
                        strokeOpacity="0.28"
                        strokeWidth="5.5"
                      />
                    )}
                    {/* Soft concealed placket flap depth shadow & subtle left-side lip highlight */}
                    <line
                      x1="201.4"
                      y1={placketNeckTopY}
                      x2="201.4"
                      y2={placketSpan.endY}
                      stroke={castShadowColor}
                      strokeWidth="2.8"
                    />
                    <line
                      x1="198.7"
                      y1={placketNeckTopY + 2}
                      x2="198.7"
                      y2={placketSpan.endY - 2}
                      stroke={pocketLipHighlight}
                      strokeWidth="0.85"
                      opacity={isDarkColor ? '0.20' : '0.44'}
                    />
                    <line
                      x1="200"
                      y1={placketNeckTopY}
                      x2="200"
                      y2={placketSpan.endY}
                      stroke={isPlacketHighlighted ? highlightAmber : isDarkColor ? pocketInnerShadow : mainStroke}
                      strokeWidth={isPlacketHighlighted ? '1.5' : isDarkColor ? '0.92' : '0.88'}
                    />
                    {/* Fine concealed zipper teeth hint right under the seam */}
                    <line
                      x1="200"
                      y1={placketNeckTopY + 6}
                      x2="200"
                      y2={placketSpan.endY - 12}
                      stroke={placketStitchColor}
                      strokeWidth="0.56"
                      strokeDasharray="1.1 1.7"
                      strokeOpacity={isDarkColor ? '0.48' : '0.45'}
                    />
                    <line
                      x1="195.8"
                      y1={placketNeckTopY + 6}
                      x2="195.8"
                      y2={placketSpan.endY - 6}
                      stroke={placketStitchColor}
                      strokeWidth="0.72"
                      strokeDasharray="2.6 1.8"
                      strokeOpacity={isDarkColor ? '0.56' : '0.62'}
                    />
                    <line
                      x1="204.2"
                      y1={placketNeckTopY + 6}
                      x2="204.2"
                      y2={placketSpan.endY - 6}
                      stroke={placketStitchColor}
                      strokeWidth="0.62"
                      strokeDasharray="2.4 1.9"
                      strokeOpacity={isDarkColor ? '0.48' : '0.52'}
                    />
                    {(() => {
                      const zipPullY = Math.max(
                        placketSpan.startY + 6,
                        collarStyle === 'collar_turn_down'
                          ? isKidMode
                            ? 82
                            : 79
                          : collarStyle === 'collar_kuwaiti'
                          ? isKidMode
                            ? 88
                            : 95
                          : placketNeckTopY + 12
                      );
                      return (
                        <g>
                          <rect
                            x={placketStyle === 'kids_safe_zip' ? '197.4' : '198.2'}
                            y={zipPullY}
                            width={placketStyle === 'kids_safe_zip' ? '5.2' : '3.6'}
                            height={placketStyle === 'kids_safe_zip' ? '8' : '7.5'}
                            rx={placketStyle === 'kids_safe_zip' || isKidMode ? 2.4 : 1.6}
                            fill={`url(#${uid}_btnSpec)`}
                            stroke={buttonBorder}
                            strokeWidth="0.6"
                          />
                          {placketStyle === 'kids_safe_zip' ? (
                            <circle cx="200" cy={zipPullY + 4} r="1.15" fill="#FFFFFF" opacity="0.9" />
                          ) : (
                            <path
                              d={`M 199.1 ${zipPullY + 7.2} L 200.9 ${zipPullY + 7.2} L 200.5 ${zipPullY + 12.2} Q 200 ${zipPullY + 13}, 199.5 ${zipPullY + 12.2} Z`}
                              fill={buttonBorder}
                              opacity="0.72"
                            />
                          )}
                        </g>
                      );
                    })()}
                  </g>
                )}
              </g>
            );
          })()}

          {/* 6. Collar Section (Proportionally balanced to real Gulf thobe neck-to-shoulder geometry) */}
          <g
            id={`${uid}_collarLayer`}
            className="cursor-pointer"
            onClick={() => onPartClick('collar')}
            transform={
              isKidMode
                ? 'translate(200, 55) scale(1.20, 1.24) translate(-200, -55)'
                : 'translate(200, 45) scale(1.22, 1.30) translate(-200, -45)'
            }
          >
            {cutStyle === 'emirati_clean' || collarStyle === 'collar_emirati_round' ? (
              <g>
                {isCollarHighlighted && (
                  <path
                    d={isKidMode ? 'M 173 54 Q 200 69, 227 54' : 'M 171 44 Q 200 63, 229 44'}
                    stroke={highlightAmber}
                    strokeOpacity="0.28"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                )}
                <path
                  d={
                    isKidMode
                      ? 'M 174 54 Q 200 42, 226 54 Q 200 68, 174 54 Z'
                      : 'M 172 44 Q 200 32, 228 44 Q 200 62, 172 44 Z'
                  }
                  fill={`url(#${uid}_collarStand)`}
                  stroke={mainStroke}
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                {renderAtelierNeckTag(isKidMode ? 48 : 38)}
                <path
                  d={
                    isKidMode
                      ? 'M 174 54 Q 200 42, 226 54 Q 200 68, 174 54 Z'
                      : 'M 172 44 Q 200 32, 228 44 Q 200 62, 172 44 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                <path
                  d={isKidMode ? 'M 173 54 Q 200 69, 227 54' : 'M 171 44 Q 200 63, 229 44'}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.6' : isDarkColor ? '0.84' : '0.96'}
                  strokeLinecap="round"
                />
                <path
                  d={isKidMode ? 'M 175 56 Q 200 71, 225 56' : 'M 173 46 Q 200 65, 227 46'}
                  stroke="#B87542"
                  strokeWidth="1.1"
                  strokeDasharray="2.2 1.4"
                />
                <circle cx="200" cy={isKidMode ? 69 : 63} r="1.9" fill="#B87542" />
                <path
                  d={
                    isKidMode
                      ? 'M 200.8 69 C 193.8 92, 207.8 120, 202.8 145'
                      : 'M 200.8 63 C 191.8 94, 209.8 136, 202.8 175'
                  }
                  stroke={castShadowColor}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 200 69 C 193 92, 207 120, 202 145'
                      : 'M 200 63 C 191 94, 209 136, 202 175'
                  }
                  stroke="#C27D38"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 200 69 C 193 92, 207 120, 202 145'
                      : 'M 200 63 C 191 94, 209 136, 202 175'
                  }
                  stroke="#FDE68A"
                  strokeWidth="1.05"
                  strokeDasharray="2 2.5"
                  strokeLinecap="round"
                />
                <rect
                  x="199"
                  y={isKidMode ? 142.5 : 172.5}
                  width="6"
                  height="4.5"
                  rx="1.5"
                  fill={`url(#${uid}_brass)`}
                  stroke="#92400E"
                  strokeWidth="0.55"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 198 147 L 206 147 L 205.5 166 L 198.5 166 Z'
                      : 'M 197.5 177 L 206.5 177 L 206 202 L 198 202 Z'
                  }
                  fill="#C27D38"
                  stroke="#92400E"
                  strokeWidth="0.6"
                />
                {[-2.4, -0.8, 0.8, 2.4].map((dx, idx) => (
                  <line
                    key={idx}
                    x1={202 + dx}
                    y1={isKidMode ? 148 : 178}
                    x2={202 + dx * 1.15}
                    y2={isKidMode ? 165 : 201}
                    stroke={idx % 2 === 0 ? '#FDE68A' : '#92400E'}
                    strokeWidth="0.55"
                    opacity="0.85"
                  />
                ))}
              </g>
            ) : collarStyle === 'collar_turn_down' ? (
              <g>
                {/* Back Inner Collar Stand */}
                <path
                  d={
                    isKidMode
                      ? 'M 173 53 Q 200 40.5, 227 53 L 225 63 Q 200 67.5, 175 63 Z'
                      : 'M 170.5 43 Q 200 30, 229.5 43 L 226.5 54.5 Q 200 59.5, 173.5 54.5 Z'
                  }
                  fill={`url(#${uid}_collarStand)`}
                  stroke={mainStroke}
                  strokeWidth="1.05"
                  strokeLinejoin="round"
                />
                {renderAtelierNeckTag(isKidMode ? 48 : 37)}
                <path
                  d={
                    isKidMode
                      ? 'M 173 53 Q 200 40.5, 227 53 L 225 63 Q 200 67.5, 175 63 Z'
                      : 'M 170.5 43 Q 200 30, 229.5 43 L 226.5 54.5 Q 200 59.5, 173.5 54.5 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />

                {/* Front Collar Stand Band */}
                <path
                  d={
                    isKidMode
                      ? 'M 173 53 Q 200 59.5, 227 53 L 224 66 Q 200 72, 176 66 Z'
                      : 'M 170.5 43 Q 200 50.5, 229.5 43 L 226 59 Q 200 65.5, 174 59 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={mainStroke}
                  strokeWidth="1.0"
                  strokeLinejoin="round"
                />
                <path
                  d={isKidMode ? 'M 176.5 65 Q 200 70.5, 223.5 65' : 'M 174.5 58 Q 200 64.5, 225.5 58'}
                  stroke={stitchStroke}
                  strokeWidth="0.65"
                  strokeDasharray="2 1.8"
                />

                {/* Soft Cast Shadow Tucked Directly Under Collar Wings */}
                <path
                  d={
                    isKidMode
                      ? 'M 172 56.5 Q 178 67.5, 185 77.5 L 200 60.5 L 215 77.5 Q 222 67.5, 228 56.5'
                      : 'M 169.5 46.8 Q 176 59.5, 184 72.5 L 200 53.5 L 216 72.5 Q 224 59.5, 230.5 46.8'
                  }
                  stroke={castShadowColor}
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                  fill="none"
                />

                {isCollarHighlighted && (
                  <g fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" strokeLinejoin="round">
                    <path
                      d={
                        isKidMode
                          ? 'M 173 52 C 175 47.5, 185 52, 200 57.5 L 185 75 Q 176.5 65.5, 171.5 54.5 Z'
                          : 'M 170 42.2 C 173 36.8, 185 43, 200 50.5 L 184 70 Q 174.5 58.5, 168.5 45.8 Z'
                      }
                    />
                    <path
                      d={
                        isKidMode
                          ? 'M 227 52 C 225 47.5, 215 52, 200 57.5 L 215 75 Q 223.5 65.5, 228.5 54.5 Z'
                          : 'M 230 42.2 C 227 36.8, 215 43, 200 50.5 L 216 70 Q 225.5 58.5, 231.5 45.8 Z'
                      }
                    />
                  </g>
                )}

                {/* Left & Right Turn-Down Collar Wings (Graceful Bespoke Spread) */}
                <path
                  d={
                    isKidMode
                      ? 'M 173 52 C 175 47.5, 185 52, 200 57.5 L 185 75 Q 176.5 65.5, 171.5 54.5 Z'
                      : 'M 170 42.2 C 173 36.8, 185 43, 200 50.5 L 184 70 Q 174.5 58.5, 168.5 45.8 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.78' : '0.88'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 173 52 C 175 47.5, 185 52, 200 57.5 L 185 75 Q 176.5 65.5, 171.5 54.5 Z'
                      : 'M 170 42.2 C 173 36.8, 185 43, 200 50.5 L 184 70 Q 174.5 58.5, 168.5 45.8 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 227 52 C 225 47.5, 215 52, 200 57.5 L 215 75 Q 223.5 65.5, 228.5 54.5 Z'
                      : 'M 230 42.2 C 227 36.8, 215 43, 200 50.5 L 216 70 Q 225.5 58.5, 231.5 45.8 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.78' : '0.88'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 227 52 C 225 47.5, 215 52, 200 57.5 L 215 75 Q 223.5 65.5, 228.5 54.5 Z'
                      : 'M 230 42.2 C 227 36.8, 215 43, 200 50.5 L 216 70 Q 225.5 58.5, 231.5 45.8 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />

                {/* Delicate Edge Topstitching */}
                <path
                  d={isKidMode ? 'M 174.2 54.5 Q 178.2 64.2, 184.8 72.2 L 197.2 58.2' : 'M 171.2 46 Q 176.2 57.2, 183.8 67.2 L 197.2 51.5'}
                  stroke={stitchStroke}
                  strokeWidth="0.62"
                  strokeDasharray="2 1.8"
                  opacity="0.72"
                  fill="none"
                />
                <path
                  d={isKidMode ? 'M 225.8 54.5 Q 221.8 64.2, 215.2 72.2 L 202.8 58.2' : 'M 228.8 46 Q 223.8 57.2, 216.2 67.2 L 202.8 51.5'}
                  stroke={stitchStroke}
                  strokeWidth="0.62"
                  strokeDasharray="2 1.8"
                  opacity="0.72"
                  fill="none"
                />

                {renderStitchedButton(200, isKidMode ? 61.5 : 54.2, unifiedPlacketBtnR)}
                {renderStitchedButton(200, isKidMode ? 68 : 61, unifiedPlacketBtnR)}
              </g>
            ) : collarStyle === 'collar_mandarin' || collarStyle === 'collar_kids_soft' ? (
              <g>
                <path
                  d={
                    isKidMode
                      ? 'M 173 53 Q 200 41, 227 53 L 225 61 Q 200 66, 175 61 Z'
                      : 'M 171 43 Q 200 30, 229 43 L 227 53 Q 200 58, 173 53 Z'
                  }
                  fill={`url(#${uid}_collarStand)`}
                  stroke={mainStroke}
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                {renderAtelierNeckTag(isKidMode ? 48 : 37)}
                <path
                  d={
                    isKidMode
                      ? 'M 173 53.5 Q 200 60.5, 227 53.5 L 225 65.5 Q 200 73.5, 175 65.5 Z'
                      : 'M 171 43.5 Q 200 51.5, 229 43.5 L 227 57.5 Q 200 66.5, 173 57.5 Z'
                  }
                  fill={castShadowColor}
                />
                {isCollarHighlighted && (
                  <path
                    d={
                      isKidMode
                        ? 'M 173 52 Q 200 59, 227 52 L 225 64 Q 200 72, 175 64 Z'
                        : 'M 171 42 Q 200 50, 229 42 L 227 56 Q 200 65, 173 56 Z'
                    }
                    fill="none"
                    stroke={highlightAmber}
                    strokeOpacity="0.28"
                    strokeWidth="4.8"
                  />
                )}
                <path
                  d={
                    isKidMode
                      ? 'M 173 52 Q 200 59, 227 52 L 225 64 Q 200 72, 175 64 Z'
                      : 'M 171 42 Q 200 50, 229 42 L 227 56 Q 200 65, 173 56 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.80' : '0.92'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 173 52 Q 200 59, 227 52 L 225 64 Q 200 72, 175 64 Z'
                      : 'M 171 42 Q 200 50, 229 42 L 227 56 Q 200 65, 173 56 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                <path
                  d={isKidMode ? 'M 173.5 52.8 Q 200 59.8, 226.5 52.8' : 'M 171.5 42.8 Q 200 50.8, 228.5 42.8'}
                  stroke={highlightGleam}
                  strokeWidth="0.9"
                  opacity={isDarkColor ? '0.07' : '0.54'}
                  fill="none"
                />
                <path
                  d={isKidMode ? 'M 175 54 Q 200 61, 225 54' : 'M 173 44 Q 200 52, 227 44'}
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2 1.5"
                />
                <path
                  d={isKidMode ? 'M 176 62 Q 200 70, 224 62' : 'M 174 54 Q 200 63, 226 54'}
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2 1.5"
                />
                <path
                  d={isKidMode ? 'M 197 55 Q 200 56, 200 68' : 'M 197 46 Q 200 47, 200 61'}
                  stroke={mainStroke}
                  strokeWidth="1.05"
                  fill="none"
                />
                {renderStitchedButton(200, isKidMode ? 62 : 54, unifiedPlacketBtnR)}
              </g>
            ) : collarStyle === 'collar_kuwaiti' ? (
              <g>
                {/* Deep Open V Throat Cavity */}
                <path
                  d={
                    isKidMode
                      ? 'M 173 54 Q 200 40, 227 54 Q 213 66, 200 77 Q 187 66, 173 54 Z'
                      : 'M 171 44 Q 200 28, 229 44 Q 214 60, 200 78 Q 186 60, 171 44 Z'
                  }
                  fill={`url(#${uid}_collarStand)`}
                  stroke={mainStroke}
                  strokeWidth="1.05"
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 173 54 Q 200 40, 227 54 Q 213 66, 200 77 Q 187 66, 173 54 Z'
                      : 'M 171 44 Q 200 28, 229 44 Q 214 60, 200 78 Q 186 60, 171 44 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                {renderAtelierNeckTag(isKidMode ? 48 : 37)}

                {/* Back Neck Stand Roll */}
                <path
                  d={
                    isKidMode
                      ? 'M 173 53.5 Q 200 40, 227 53.5 L 225 60 Q 200 49, 175 60 Z'
                      : 'M 171 43.5 Q 200 28.5, 229 43.5 L 226.5 51 Q 200 38, 173.5 51 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={mainStroke}
                  strokeWidth="1.05"
                  strokeLinejoin="round"
                />
                <path
                  d={isKidMode ? 'M 175 56 Q 200 45, 225 56' : 'M 173 46.5 Q 200 34, 227 46.5'}
                  stroke={stitchStroke}
                  strokeWidth="0.7"
                  strokeDasharray="2 1.5"
                  fill="none"
                />

                {/* Soft Cast Shadow Beneath the Curved Kuwaiti V-Wings */}
                <path
                  d={
                    isKidMode
                      ? 'M 171 54 C 167 59, 169 66, 179 72 Q 190 78, 200 80 Q 210 78, 221 72 C 231 66, 233 59, 229 54'
                      : 'M 169 44 C 164.5 50, 167 60, 178 71 Q 190 79, 200 81.5 Q 210 79, 222 71 C 233 60, 235.5 50, 231 44'
                  }
                  stroke={castShadowColor}
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />

                {isCollarHighlighted && (
                  <g fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" strokeLinejoin="round">
                    <path
                      d={
                        isKidMode
                          ? 'M 173 53 C 168 57, 170 64, 179 70 Q 190 76, 199.4 77 L 200 74.2 Q 188 63, 176 53.5 Z'
                          : 'M 171 42.5 C 166 47.5, 168 58, 178 69 Q 189 77, 199.4 78.5 L 200 75.5 Q 187 60, 175 43.5 Z'
                      }
                    />
                    <path
                      d={
                        isKidMode
                          ? 'M 227 53 C 232 57, 230 64, 221 70 Q 210 76, 200.6 77 L 200 74.2 Q 212 63, 224 53.5 Z'
                          : 'M 229 42.5 C 234 47.5, 232 58, 222 69 Q 211 77, 200.6 78.5 L 200 75.5 Q 213 60, 225 43.5 Z'
                      }
                    />
                  </g>
                )}

                {/* Left & Right Sculpted Kuwaiti V-Collar Wings */}
                <path
                  d={
                    isKidMode
                      ? 'M 173 53 C 168 57, 170 64, 179 70 Q 190 76, 199.4 77 L 200 74.2 Q 188 63, 176 53.5 Z'
                      : 'M 171 42.5 C 166 47.5, 168 58, 178 69 Q 189 77, 199.4 78.5 L 200 75.5 Q 187 60, 175 43.5 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.80' : '0.92'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 173 53 C 168 57, 170 64, 179 70 Q 190 76, 199.4 77 L 200 74.2 Q 188 63, 176 53.5 Z'
                      : 'M 171 42.5 C 166 47.5, 168 58, 178 69 Q 189 77, 199.4 78.5 L 200 75.5 Q 187 60, 175 43.5 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 227 53 C 232 57, 230 64, 221 70 Q 210 76, 200.6 77 L 200 74.2 Q 212 63, 224 53.5 Z'
                      : 'M 229 42.5 C 234 47.5, 232 58, 222 69 Q 211 77, 200.6 78.5 L 200 75.5 Q 213 60, 225 43.5 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.80' : '0.92'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 227 53 C 232 57, 230 64, 221 70 Q 210 76, 200.6 77 L 200 74.2 Q 212 63, 224 53.5 Z'
                      : 'M 229 42.5 C 234 47.5, 232 58, 222 69 Q 211 77, 200.6 78.5 L 200 75.5 Q 213 60, 225 43.5 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />

                {/* Crisp Inner Open V-Throat Rim */}
                <path
                  d={
                    isKidMode
                      ? 'M 176 53.5 Q 188 63, 200 74.5 Q 212 63, 224 53.5'
                      : 'M 175 43.5 Q 187 60, 200 75.5 Q 213 60, 225 43.5'
                  }
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Tailored Edge Topstitching along Curved V Wings */}
                <path
                  d={
                    isKidMode
                      ? 'M 172.5 55.5 C 170 60, 173 65, 181 70 Q 190 74.5, 197.5 75.5'
                      : 'M 170.5 46 C 168 51.5, 171 59.5, 180 68.5 Q 189.5 75, 197.5 76.8'
                  }
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2 1.5"
                  fill="none"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 227.5 55.5 C 230 60, 227 65, 219 70 Q 210 74.5, 202.5 75.5'
                      : 'M 229.5 46 C 232 51.5, 229 59.5, 220 68.5 Q 210.5 75, 202.5 76.8'
                  }
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2 1.5"
                  fill="none"
                />

                {/* Tailored V-Apex Bartack Join */}
                <line
                  x1="200"
                  y1={isKidMode ? '74.5' : '75.8'}
                  x2="200"
                  y2={isKidMode ? '77.5' : '79'}
                  stroke={mainStroke}
                  strokeWidth="1.05"
                  strokeLinecap="round"
                />
              </g>
            ) : collarStyle === 'collar_qatari' ? (
              <g>
                <path
                  d={
                    isKidMode
                      ? 'M 172 52 Q 200 39, 228 52 L 226 62 Q 200 67, 174 62 Z'
                      : 'M 170 41 Q 200 27, 230 41 L 228 53 Q 200 58, 172 53 Z'
                  }
                  fill={`url(#${uid}_collarStand)`}
                  stroke={mainStroke}
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 51.5 L 195 57.5 L 200 61.5 L 205 57.5 L 228 51.5 L 226 66.5 Q 200 74.5, 174 66.5 Z'
                      : 'M 170 40.5 L 194 47.5 L 200 52.5 L 206 47.5 L 230 40.5 L 228 58.5 Q 200 67.5, 172 58.5 Z'
                  }
                  fill={castShadowColor}
                />
                {isCollarHighlighted && (
                  <path
                    d={
                      isKidMode
                        ? 'M 172 50 L 195 56 L 200 60 L 205 56 L 228 50 L 226 65 Q 200 73, 174 65 Z'
                        : 'M 170 39 L 194 46 L 200 51 L 206 46 L 230 39 L 228 57 Q 200 66, 172 57 Z'
                    }
                    fill="none"
                    stroke={highlightAmber}
                    strokeOpacity="0.28"
                    strokeWidth="4.8"
                  />
                )}
                <path
                  d={
                    isKidMode
                      ? 'M 172 50 L 195 56 L 200 60 L 205 56 L 228 50 L 226 65 Q 200 73, 174 65 Z'
                      : 'M 170 39 L 194 46 L 200 51 L 206 46 L 230 39 L 228 57 Q 200 66, 172 57 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.80' : '0.92'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 50 L 195 56 L 200 60 L 205 56 L 228 50 L 226 65 Q 200 73, 174 65 Z'
                      : 'M 170 39 L 194 46 L 200 51 L 206 46 L 230 39 L 228 57 Q 200 66, 172 57 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                <line
                  x1="200"
                  y1={isKidMode ? '60' : '51'}
                  x2="200"
                  y2={isKidMode ? '69' : '62'}
                  stroke={mainStroke}
                  strokeWidth="1.05"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 175 52 L 195 58 M 225 52 L 205 58'
                      : 'M 173 41 L 194 48 M 227 41 L 206 48'
                  }
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2 1.5"
                />
                {renderStitchedButton(200, isKidMode ? 60 : 52, unifiedPlacketBtnR)}
                {renderStitchedButton(200, isKidMode ? 66 : 58.5, unifiedPlacketBtnR)}
              </g>
            ) : collarStyle === 'collar_royal' ? (
              <g>
                <path
                  d={
                    isKidMode
                      ? 'M 172 49 Q 200 36, 228 49 L 226 62 Q 200 67, 174 62 Z'
                      : 'M 170 38 Q 200 24, 230 38 L 228 53 Q 200 58, 172 53 Z'
                  }
                  fill={`url(#${uid}_collarStand)`}
                  stroke={mainStroke}
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 51.0 Q 200 58.0, 228 51.0 L 226 68.0 Q 200 76.2, 174 68.0 Z'
                      : 'M 170 40.2 Q 200 48.4, 230 40.2 L 228 60.4 Q 200 70.6, 172 60.4 Z'
                  }
                  fill={edgeShadeColor}
                  fillOpacity={isDarkColor ? '0.26' : '0.075'}
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 49.5 Q 200 56.5, 228 49.5 L 226 66.5 Q 200 74.5, 174 66.5 Z'
                      : 'M 170 38.5 Q 200 46.5, 230 38.5 L 228 58.5 Q 200 68.5, 172 58.5 Z'
                  }
                  fill={castShadowColor}
                />
                {isCollarHighlighted && (
                  <path
                    d={
                      isKidMode
                        ? 'M 172 48 Q 200 55, 228 48 L 226 65 Q 200 73, 174 65 Z'
                        : 'M 170 37 Q 200 45, 230 37 L 228 57 Q 200 67, 172 57 Z'
                    }
                    fill="none"
                    stroke={highlightAmber}
                    strokeOpacity="0.28"
                    strokeWidth="4.8"
                  />
                )}
                <path
                  d={
                    isKidMode
                      ? 'M 172 48 Q 200 55, 228 48 L 226 65 Q 200 73, 174 65 Z'
                      : 'M 170 37 Q 200 45, 230 37 L 228 57 Q 200 67, 172 57 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.80' : '0.92'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 48 Q 200 55, 228 48 L 226 65 Q 200 73, 174 65 Z'
                      : 'M 170 37 Q 200 45, 230 37 L 228 57 Q 200 67, 172 57 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                {/* Crisp fused-interlining top crest highlight */}
                <path
                  d={isKidMode ? 'M 172.8 48.8 Q 200 55.8, 227.2 48.8' : 'M 170.8 37.8 Q 200 45.8, 229.2 37.8'}
                  stroke={highlightGleam}
                  strokeWidth="0.9"
                  opacity={isDarkColor ? '0.07' : '0.62'}
                  fill="none"
                />
                <path
                  d={isKidMode ? 'M 174 50 Q 200 57, 226 50' : 'M 172 39.5 Q 200 47.5, 228 39.5'}
                  stroke="#B87542"
                  strokeWidth="1.4"
                  strokeDasharray="3 1.8"
                />
                <path
                  d={isKidMode ? 'M 174 52.5 Q 200 59.5, 226 52.5' : 'M 172 42 Q 200 50, 228 42'}
                  stroke="#F59E0B"
                  strokeWidth="0.8"
                  strokeDasharray="2 1.8"
                />
                {renderStitchedButton(200, isKidMode ? 58 : 49.5, unifiedPlacketBtnR)}
                {renderStitchedButton(200, isKidMode ? 65 : 57, unifiedPlacketBtnR)}
              </g>
            ) : (
              /* Double-Button / Default Standing Collar */
              <g>
                <path
                  d={
                    isKidMode
                      ? 'M 172 50 Q 200 37, 228 50 L 226 62 Q 200 67, 174 62 Z'
                      : 'M 170 39 Q 200 25, 230 39 L 228 53 Q 200 58, 172 53 Z'
                  }
                  fill={`url(#${uid}_collarStand)`}
                  stroke={mainStroke}
                  strokeWidth="1.15"
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 52.0 Q 200 59.0, 228 52.0 L 226 68.0 Q 200 76.2, 174 68.0 Z'
                      : 'M 170 41.2 Q 200 49.4, 230 41.2 L 228 60.4 Q 200 70.6, 172 60.4 Z'
                  }
                  fill={edgeShadeColor}
                  fillOpacity={isDarkColor ? '0.26' : '0.075'}
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 50.5 Q 200 57.5, 228 50.5 L 226 66.5 Q 200 74.5, 174 66.5 Z'
                      : 'M 170 39.5 Q 200 47.5, 230 39.5 L 228 58.5 Q 200 68.5, 172 58.5 Z'
                  }
                  fill={castShadowColor}
                />
                {isCollarHighlighted && (
                  <path
                    d={
                      isKidMode
                        ? 'M 172 49 Q 200 56, 228 49 L 226 65 Q 200 73, 174 65 Z'
                        : 'M 170 38 Q 200 46, 230 38 L 228 57 Q 200 67, 172 57 Z'
                    }
                    fill="none"
                    stroke={highlightAmber}
                    strokeOpacity="0.28"
                    strokeWidth="4.8"
                  />
                )}
                <path
                  d={
                    isKidMode
                      ? 'M 172 49 Q 200 56, 228 49 L 226 65 Q 200 73, 174 65 Z'
                      : 'M 170 38 Q 200 46, 230 38 L 228 57 Q 200 67, 172 57 Z'
                  }
                  fill={`url(#${uid}_collarVol)`}
                  stroke={isCollarHighlighted ? highlightAmber : mainStroke}
                  strokeWidth={isCollarHighlighted ? '1.5' : isDarkColor ? '0.80' : '0.92'}
                  strokeLinejoin="round"
                />
                <path
                  d={
                    isKidMode
                      ? 'M 172 49 Q 200 56, 228 49 L 226 65 Q 200 73, 174 65 Z'
                      : 'M 170 38 Q 200 46, 230 38 L 228 57 Q 200 67, 172 57 Z'
                  }
                  fill={`url(#${uid}_microWeave)`}
                  fillOpacity={isDarkColor ? '0.22' : '0.40'}
                  pointerEvents="none"
                />
                {/* Crisp fused-interlining top crest highlight */}
                <path
                  d={isKidMode ? 'M 172.8 49.8 Q 200 56.8, 227.2 49.8' : 'M 170.8 38.8 Q 200 46.8, 229.2 38.8'}
                  stroke={highlightGleam}
                  strokeWidth="0.9"
                  opacity={isDarkColor ? '0.07' : '0.62'}
                  fill="none"
                />
                <path
                  d={isKidMode ? 'M 174 51.3 Q 200 58.3, 226 51.3' : 'M 172 40.3 Q 200 48.3, 228 40.3'}
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2 1.5"
                />
                <path
                  d={isKidMode ? 'M 176 63 Q 200 71, 224 63' : 'M 174 55 Q 200 65, 226 55'}
                  stroke={stitchStroke}
                  strokeWidth="0.72"
                  strokeDasharray="2 1.5"
                />
                {renderStitchedButton(200, isKidMode ? 58 : 49.5, unifiedPlacketBtnR)}
                {renderStitchedButton(200, isKidMode ? 65 : 57, unifiedPlacketBtnR)}
              </g>
            )}
          </g>

          {/* 7. Chest Pocket Section (Realistic stitched Saudi pocket with crisp opening lip, inner shadow, visible fine stitching & tight 1-2px contact shadow) */}
          <g
            id={`${uid}_pocketLayer`}
            className="cursor-pointer"
            onClick={() => onPartClick('pocket')}
          >
            {(() => {
              const px = landmarks.pocketBounds.x;
              const py = landmarks.pocketBounds.y;
              const pw = landmarks.pocketBounds.width;
              const ph = landmarks.pocketBounds.height;
              const pTipY = landmarks.pocketBounds.tipY;
              const pCx = landmarks.pocketBounds.centerX;
              const pCy = landmarks.pocketBounds.centerY;
              const lipH = isKidMode ? 6.2 : 7.5;
              const lipY = py + lipH;

              if (pocketStyle === 'external_pointed' || pocketStyle === 'pen_pocket') {
                const bodyPath = `M ${px} ${py} L ${px + pw} ${py} L ${px + pw} ${py + ph - 8} L ${pCx} ${pTipY} L ${px} ${py + ph - 8} Z`;
                const sidesBottomPath = `M ${px} ${py + 0.5} L ${px} ${py + ph - 8} L ${pCx} ${pTipY} L ${px + pw} ${py + ph - 8} L ${px + pw} ${py + 0.5}`;
                return (
                  <g>
                    {isPocketHighlighted && (
                      <path
                        d={bodyPath}
                        fill="none"
                        stroke={highlightAmber}
                        strokeOpacity="0.28"
                        strokeWidth="4.8"
                        strokeLinejoin="round"
                      />
                    )}
                    {/* Tight Contact Shadow (1px-2px right beneath left, right & bottom stitched edges — never floating) */}
                    <path
                      d={sidesBottomPath}
                      transform="translate(0.5, 1.15)"
                      fill="none"
                      stroke={isDarkColor ? '#000000' : edgeShadeColor}
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                      strokeOpacity={isDarkColor ? '0.24' : '0.095'}
                      pointerEvents="none"
                    />
                    <path
                      d={sidesBottomPath}
                      transform="translate(0.25, 0.65)"
                      fill="none"
                      stroke={isDarkColor ? '#000000' : edgeShadeColor}
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                      strokeOpacity={isDarkColor ? '0.40' : '0.18'}
                      pointerEvents="none"
                    />
                    {/* Pocket Surface: subtle 3-5% luminance/sheen shift over underlying chest fabric */}
                    <path
                      d={bodyPath}
                      fill={pocketSurfaceTint}
                      fillOpacity={isDarkColor ? '0.045' : '0.034'}
                      pointerEvents="all"
                      stroke={isPocketHighlighted ? highlightAmber : pocketStitchColor}
                      strokeWidth={isPocketHighlighted ? '1.4' : '0.48'}
                      strokeOpacity={isPocketHighlighted ? '1' : isDarkColor ? '0.26' : '0.34'}
                      strokeLinejoin="round"
                    />
                    {/* Folded Upper Pocket Lip / Welt (فوهة الجيب) with subtle top light */}
                    <rect
                      x={px + 0.35}
                      y={py + 0.35}
                      width={pw - 0.7}
                      height={lipH - 0.35}
                      rx="0.6"
                      fill={`url(#${uid}_pocketLipGrad)`}
                      fillOpacity={isDarkColor ? '0.74' : '0.72'}
                      pointerEvents="none"
                    />
                    {/* Subtle Top-Edge Highlight on the Pocket Welt */}
                    <line
                      x1={px + 0.8}
                      y1={py + 0.75}
                      x2={px + pw - 0.8}
                      y2={py + 0.75}
                      stroke={pocketLipHighlight}
                      strokeWidth="0.65"
                      strokeOpacity={isDarkColor ? '0.36' : '0.62'}
                      pointerEvents="none"
                    />
                    {/* Soft Feathered Inner Shadow Dropping Beneath the Pocket Lip */}
                    <rect
                      x={px + 0.7}
                      y={lipY}
                      width={pw - 1.4}
                      height={isKidMode ? '3.2' : '3.8'}
                      fill={`url(#${uid}_pocketInnerLipShadow)`}
                      opacity={isDarkColor ? '0.68' : '0.46'}
                      pointerEvents="none"
                    />
                    {/* Crisp Inner Opening Shadow Crease (shows real usable pocket depth) */}
                    <line
                      x1={px + 0.7}
                      y1={lipY}
                      x2={px + pw - 0.7}
                      y2={lipY}
                      stroke={pocketInnerShadow}
                      strokeWidth="0.92"
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                    {/* Fine Welt Bottom Topstitch Row */}
                    <line
                      x1={px + 1.2}
                      y1={lipY - 1.65}
                      x2={px + pw - 1.2}
                      y2={lipY - 1.65}
                      stroke={pocketStitchColor}
                      strokeWidth="0.4"
                      strokeDasharray="1.35 1.15"
                      strokeOpacity={isDarkColor ? '0.40' : '0.44'}
                      pointerEvents="none"
                    />
                    {/* Visible Fine Perimeter Double Topstitch (refined integrated thread) */}
                    <path
                      d={`M ${px + 1.75} ${lipY + 0.6} L ${px + 1.75} ${py + ph - 8.6} L ${pCx} ${
                        pTipY - 1.9
                      } L ${px + pw - 1.75} ${py + ph - 8.6} L ${px + pw - 1.75} ${lipY + 0.6}`}
                      fill="none"
                      stroke={pocketStitchColor}
                      strokeWidth="0.45"
                      strokeDasharray="1.45 1.15"
                      strokeOpacity={isDarkColor ? '0.42' : '0.46'}
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                    {/* Delicate Reinforced Corner Bartacks */}
                    <line
                      x1={px + 0.5}
                      y1={py + 0.9}
                      x2={px + 3.2}
                      y2={py + 0.9}
                      stroke={pocketStitchColor}
                      strokeWidth="0.68"
                      strokeLinecap="round"
                      strokeOpacity={isDarkColor ? '0.46' : '0.50'}
                      pointerEvents="none"
                    />
                    <line
                      x1={px + pw - 3.2}
                      y1={py + 0.9}
                      x2={px + pw - 0.5}
                      y2={py + 0.9}
                      stroke={pocketStitchColor}
                      strokeWidth="0.68"
                      strokeLinecap="round"
                      strokeOpacity={isDarkColor ? '0.46' : '0.50'}
                      pointerEvents="none"
                    />

                    {pocketStyle === 'pen_pocket' ? (
                      <g>
                        <line
                          x1={px + 8.5}
                          y1={py + 0.6}
                          x2={px + 8.5}
                          y2={py + ph - 8}
                          stroke={pocketStitchColor}
                          strokeWidth="0.45"
                          strokeDasharray="1.45 1.15"
                          strokeOpacity={isDarkColor ? '0.44' : '0.44'}
                        />
                        <rect
                          x={px + 3}
                          y={py - 12}
                          width="4"
                          height="26"
                          rx="1.6"
                          fill="#111820"
                          stroke={mainStroke}
                          strokeWidth="0.5"
                        />
                        <line
                          x1={px + 4.1}
                          y1={py - 10}
                          x2={px + 4.1}
                          y2={py + 11}
                          stroke="#FFFFFF"
                          strokeWidth="0.45"
                          opacity="0.35"
                        />
                        <line
                          x1={px + 5}
                          y1={py - 10}
                          x2={px + 5}
                          y2={py + 4}
                          stroke={buttonFill}
                          strokeWidth="1.35"
                          strokeLinecap="round"
                        />
                        <circle
                          cx={px + 5}
                          cy={py - 10.5}
                          r="1.2"
                          fill={buttonFill}
                          stroke={buttonBorder}
                          strokeWidth="0.45"
                        />
                      </g>
                    ) : (
                      <line
                        x1={px + 7.2}
                        y1={py + 0.9}
                        x2={px + 7.2}
                        y2={lipY + 4.2}
                        stroke={pocketStitchColor}
                        strokeWidth="0.38"
                        strokeDasharray="1.3 1.2"
                        strokeOpacity={isDarkColor ? '0.32' : '0.34'}
                      />
                    )}

                    {embroideryInitial && (
                      <text
                        x={pCx}
                        y={pCy + (isKidMode ? 8 : 12)}
                        textAnchor="middle"
                        fill={isDarkColor ? '#FBBF24' : '#9A5B25'}
                        fontSize={isKidMode ? '9' : '10'}
                        fontWeight="900"
                        fontFamily="'Cairo', sans-serif"
                      >
                        {embroideryInitial}
                      </text>
                    )}
                  </g>
                );
              }

              if (pocketStyle === 'external_square') {
                const sidesBottomPath = `M ${px} ${py + 0.5} L ${px} ${py + ph - 1.2} Q ${px} ${py + ph}, ${px + 1.2} ${
                  py + ph
                } L ${px + pw - 1.2} ${py + ph} Q ${px + pw} ${py + ph}, ${px + pw} ${py + ph - 1.2} L ${px + pw} ${
                  py + 0.5
                }`;
                return (
                  <g>
                    {isPocketHighlighted && (
                      <rect
                        x={px}
                        y={py}
                        width={pw}
                        height={ph}
                        rx="1.6"
                        fill="none"
                        stroke={highlightAmber}
                        strokeOpacity="0.28"
                        strokeWidth="4.8"
                      />
                    )}
                    {/* Tight Contact Shadow (1px-2px right beneath left, right & bottom stitched edges) */}
                    <path
                      d={sidesBottomPath}
                      transform="translate(0.5, 1.15)"
                      fill="none"
                      stroke={isDarkColor ? '#000000' : edgeShadeColor}
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                      strokeOpacity={isDarkColor ? '0.24' : '0.095'}
                      pointerEvents="none"
                    />
                    <path
                      d={sidesBottomPath}
                      transform="translate(0.25, 0.65)"
                      fill="none"
                      stroke={isDarkColor ? '#000000' : edgeShadeColor}
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                      strokeOpacity={isDarkColor ? '0.40' : '0.18'}
                      pointerEvents="none"
                    />
                    {/* Pocket Surface: subtle 3-5% luminance/sheen shift over underlying chest fabric */}
                    <rect
                      x={px}
                      y={py}
                      width={pw}
                      height={ph}
                      rx="1.4"
                      fill={pocketSurfaceTint}
                      fillOpacity={isDarkColor ? '0.045' : '0.034'}
                      pointerEvents="all"
                      stroke={isPocketHighlighted ? highlightAmber : pocketStitchColor}
                      strokeWidth={isPocketHighlighted ? '1.4' : '0.48'}
                      strokeOpacity={isPocketHighlighted ? '1' : isDarkColor ? '0.26' : '0.34'}
                    />
                    {/* Folded Upper Pocket Lip / Welt (فوهة الجيب) with subtle top light */}
                    <rect
                      x={px + 0.35}
                      y={py + 0.35}
                      width={pw - 0.7}
                      height={lipH - 0.35}
                      rx="0.6"
                      fill={`url(#${uid}_pocketLipGrad)`}
                      fillOpacity={isDarkColor ? '0.74' : '0.72'}
                      pointerEvents="none"
                    />
                    {/* Subtle Top-Edge Highlight on the Pocket Welt */}
                    <line
                      x1={px + 0.8}
                      y1={py + 0.75}
                      x2={px + pw - 0.8}
                      y2={py + 0.75}
                      stroke={pocketLipHighlight}
                      strokeWidth="0.65"
                      strokeOpacity={isDarkColor ? '0.36' : '0.62'}
                      pointerEvents="none"
                    />
                    {/* Soft Feathered Inner Shadow Dropping Beneath the Pocket Lip */}
                    <rect
                      x={px + 0.7}
                      y={lipY}
                      width={pw - 1.4}
                      height={isKidMode ? '3.2' : '3.8'}
                      fill={`url(#${uid}_pocketInnerLipShadow)`}
                      opacity={isDarkColor ? '0.68' : '0.46'}
                      pointerEvents="none"
                    />
                    {/* Crisp Inner Opening Shadow Crease */}
                    <line
                      x1={px + 0.7}
                      y1={lipY}
                      x2={px + pw - 0.7}
                      y2={lipY}
                      stroke={pocketInnerShadow}
                      strokeWidth="0.92"
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                    {/* Fine Welt Bottom Topstitch Row */}
                    <line
                      x1={px + 1.2}
                      y1={lipY - 1.65}
                      x2={px + pw - 1.2}
                      y2={lipY - 1.65}
                      stroke={pocketStitchColor}
                      strokeWidth="0.4"
                      strokeDasharray="1.35 1.15"
                      strokeOpacity={isDarkColor ? '0.40' : '0.44'}
                      pointerEvents="none"
                    />
                    {/* Visible Fine Perimeter Double Topstitch */}
                    <path
                      d={`M ${px + 1.75} ${lipY + 0.6} L ${px + 1.75} ${py + ph - 1.75} L ${px + pw - 1.75} ${
                        py + ph - 1.75
                      } L ${px + pw - 1.75} ${lipY + 0.6}`}
                      fill="none"
                      stroke={pocketStitchColor}
                      strokeWidth="0.45"
                      strokeDasharray="1.45 1.15"
                      strokeOpacity={isDarkColor ? '0.42' : '0.46'}
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                    {/* Delicate Reinforced Corner Bartacks */}
                    <line
                      x1={px + 0.5}
                      y1={py + 0.9}
                      x2={px + 3.2}
                      y2={py + 0.9}
                      stroke={pocketStitchColor}
                      strokeWidth="0.68"
                      strokeLinecap="round"
                      strokeOpacity={isDarkColor ? '0.46' : '0.50'}
                      pointerEvents="none"
                    />
                    <line
                      x1={px + pw - 3.2}
                      y1={py + 0.9}
                      x2={px + pw - 0.5}
                      y2={py + 0.9}
                      stroke={pocketStitchColor}
                      strokeWidth="0.68"
                      strokeLinecap="round"
                      strokeOpacity={isDarkColor ? '0.46' : '0.50'}
                      pointerEvents="none"
                    />
                    {embroideryInitial && (
                      <text
                        x={pCx}
                        y={pCy + (isKidMode ? 6 : 8)}
                        textAnchor="middle"
                        fill={isDarkColor ? '#FBBF24' : '#9A5B25'}
                        fontSize="10"
                        fontWeight="bold"
                      >
                        {embroideryInitial}
                      </text>
                    )}
                  </g>
                );
              }

              return null;
            })()}
            {pocketStyle !== 'external_pointed' &&
              pocketStyle !== 'pen_pocket' &&
              pocketStyle !== 'external_square' &&
              isPocketHighlighted && (
                <g opacity="0.65">
                  <rect
                    x={landmarks.pocketBounds.x}
                    y={landmarks.pocketBounds.y}
                    width={landmarks.pocketBounds.width}
                    height={landmarks.pocketBounds.height}
                    rx="2"
                    fill="none"
                    stroke={highlightAmber}
                    strokeWidth="1.35"
                    strokeDasharray="3 2"
                  />
                </g>
              )}
          </g>

          {/* 8. Cuffs & Wrists Section */}
          {(() => {
            const isStructuredCuff =
              cuffStyle === 'french_square' ||
              cuffStyle === 'french_round' ||
              cuffStyle === 'pointed_cut';
            const cuffH = isStructuredCuff ? (isKidMode ? 13 : 16) : isKidMode ? 10.5 : 12.5;
            const { sleeveCp2X, sleeveCp2Y, innerCp1X, innerCp1Y } = getSleeveCurveParams(isKidMode, sleeveStyle);
            const outerSlope = (sleeveCp2X - landmarks.wristLeft.x1) / Math.max(1, landmarks.wristLeft.y1 - sleeveCp2Y);
            const innerSlope = (innerCp1X - landmarks.wristLeft.x2) / Math.max(1, landmarks.wristLeft.y2 - innerCp1Y);
            const dxOut = cuffH * outerSlope;
            const dxIn = cuffH * innerSlope;

            const lx1 = landmarks.wristLeft.x1;
            const ly1 = landmarks.wristLeft.y1;
            const lx2 = landmarks.wristLeft.x2;
            const ly2 = landmarks.wristLeft.y2;
            const ltx1 = lx1 + dxOut;
            const lty1 = ly1 - cuffH;
            const ltx2 = lx2 + dxIn;
            const lty2 = ly2 - cuffH;
            const ltcx = (ltx1 + ltx2) / 2;
            const ltcy = (lty1 + lty2) / 2;
            const lbcx = landmarks.wristLeft.centerX;
            const lbcy = landmarks.wristLeft.centerY;
            const lMidX = (ltcx + lbcx) / 2;
            const lMidY = (ltcy + lbcy) / 2 + 1;

            const rx1 = landmarks.wristRight.x1;
            const ry1 = landmarks.wristRight.y1;
            const rx2 = landmarks.wristRight.x2;
            const ry2 = landmarks.wristRight.y2;
            const rtx1 = rx1 - dxIn;
            const rty1 = ry1 - cuffH;
            const rtx2 = rx2 - dxOut;
            const rty2 = ry2 - cuffH;
            const rtcx = (rtx1 + rtx2) / 2;
            const rtcy = (rty1 + rty2) / 2;
            const rbcx = landmarks.wristRight.centerX;
            const rbcy = landmarks.wristRight.centerY;
            const rMidX = (rtcx + rbcx) / 2;
            const rMidY = (rtcy + rbcy) / 2 + 1;

            const activeCuffStroke = isCuffHighlighted ? highlightAmber : mainStroke;
            const activeCuffStrokeW = isCuffHighlighted ? '1.5' : isDarkColor ? '0.76' : '0.88';

            const renderCufflink = (cx: number, cy: number, rBase: number) => (
              <g>
                <ellipse
                  cx={cx}
                  cy={cy + 0.8}
                  rx={rBase + 0.25}
                  ry={rBase}
                  fill="rgba(15,23,42,0.22)"
                />
                <circle cx={cx} cy={cy} r={rBase} fill={buttonBorder} />
                <circle
                  cx={cx}
                  cy={cy}
                  r={rBase * 0.78}
                  fill={`url(#${uid}_cuffGem)`}
                  stroke={buttonBorder}
                  strokeWidth="0.5"
                />
                <circle cx={cx - rBase * 0.25} cy={cy - rBase * 0.25} r="0.82" fill="#FFFFFF" opacity="0.92" />
              </g>
            );

            return (
              <g
                id="thobe-cuff-layer"
                className="cursor-pointer"
                onClick={() => onPartClick('cuff')}
              >
                {cuffStyle === 'elastic' ? (
                  <g>
                    {(() => {
                      const cinch = 1.4;
                      const leftElasticPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.2}, ${ltx2} ${lty2} L ${
                        lx2 - cinch
                      } ${ly2 + 0.5} Q ${lbcx} ${lbcy + 3.2}, ${lx1 + cinch} ${ly1 + 0.5} Z`;
                      const rightElasticPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.2}, ${rtx2} ${rty2} L ${
                        rx2 - cinch
                      } ${ry2 + 0.5} Q ${rbcx} ${rbcy + 3.2}, ${rx1 + cinch} ${ry1 + 0.5} Z`;
                      return (
                        <>
                          {isCuffHighlighted && (
                            <>
                              <path d={leftElasticPath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                              <path d={rightElasticPath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                            </>
                          )}
                          <path
                            d={`M ${lx1 + cinch} ${ly1 + 0.5} Q ${lbcx} ${lbcy + 3.2}, ${lx2 - cinch} ${
                              ly2 + 0.5
                            } Q ${lbcx} ${lbcy + 5.8}, ${lx1 + cinch} ${ly1 + 0.5} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.9"
                          />
                          <path
                            d={leftElasticPath}
                            fill={`url(#${uid}_leftCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={leftElasticPath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          {[0.18, 0.34, 0.5, 0.66, 0.82].map((t, idx) => {
                            const gxTop = ltx1 + t * (ltx2 - ltx1);
                            const gyTop = lty1 + t * (lty2 - lty1) + 1.2;
                            const gxBot = lx1 + cinch + t * (lx2 - cinch - (lx1 + cinch));
                            const gyBot = ly1 + t * (ly2 - ly1) + 1.4;
                            return (
                              <line
                                key={`el-l-${idx}`}
                                x1={gxTop}
                                y1={gyTop}
                                x2={gxBot}
                                y2={gyBot}
                                stroke={foldShadow}
                                strokeWidth="1.1"
                                strokeLinecap="round"
                              />
                            );
                          })}

                          <path
                            d={`M ${rx1 + cinch} ${ry1 + 0.5} Q ${rbcx} ${rbcy + 3.2}, ${rx2 - cinch} ${
                              ry2 + 0.5
                            } Q ${rbcx} ${rbcy + 5.8}, ${rx1 + cinch} ${ry1 + 0.5} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.9"
                          />
                          <path
                            d={rightElasticPath}
                            fill={`url(#${uid}_rightCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={rightElasticPath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          {[0.18, 0.34, 0.5, 0.66, 0.82].map((t, idx) => {
                            const gxTop = rtx1 + t * (rtx2 - rtx1);
                            const gyTop = rty1 + t * (rty2 - rty1) + 1.2;
                            const gxBot = rx1 + cinch + t * (rx2 - cinch - (rx1 + cinch));
                            const gyBot = ry1 + t * (ry2 - ry1) + 1.4;
                            return (
                              <line
                                key={`el-r-${idx}`}
                                x1={gxTop}
                                y1={gyTop}
                                x2={gxBot}
                                y2={gyBot}
                                stroke={foldShadow}
                                strokeWidth="1.1"
                                strokeLinecap="round"
                              />
                            );
                          })}
                        </>
                      );
                    })()}
                  </g>
                ) : cuffStyle === 'french_square' ? (
                  <g>
                    {(() => {
                      const leftSquarePath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.4}, ${ltx2} ${lty2} L ${
                        lx2 - 0.6
                      } ${ly2 + 2} Q ${lbcx} ${lbcy + 5.2}, ${lx1 - 0.6} ${ly1 + 2} Z`;
                      const rightSquarePath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.4}, ${rtx2} ${rty2} L ${
                        rx2 + 0.6
                      } ${ry2 + 2} Q ${rbcx} ${rbcy + 5.2}, ${rx1 + 0.6} ${ry1 + 2} Z`;
                      return (
                        <>
                          {isCuffHighlighted && (
                            <>
                              <path d={leftSquarePath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                              <path d={rightSquarePath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                            </>
                          )}
                          <path
                            d={`M ${lx1 - 0.6} ${ly1 + 2} Q ${lbcx} ${lbcy + 5.2}, ${lx2 - 0.6} ${
                              ly2 + 2
                            } Q ${lbcx} ${lbcy + 8.5}, ${lx1 - 0.6} ${ly1 + 2} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                          />
                          <path
                            d={leftSquarePath}
                            fill={`url(#${uid}_leftCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={leftSquarePath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          <path
                            d={`M ${ltx1 + 2} ${lty1 + 2.2} Q ${ltcx} ${ltcy + 4.4}, ${ltx2 - 2.2} ${
                              lty2 + 2.2
                            } L ${lx2 - 2.6} ${ly2 - 0.2} Q ${lbcx} ${lbcy + 2.6}, ${lx1 + 1.6} ${ly1 - 0.2} Z`}
                            fill="none"
                            stroke={stitchStroke}
                            strokeWidth="0.72"
                            strokeDasharray="2.2 1.5"
                          />
                          <line
                            x1={lMidX - 5.2}
                            y1={lMidY - 0.5}
                            x2={lMidX + 5.2}
                            y2={lMidY + 0.7}
                            stroke={stitchStroke}
                            strokeWidth="1.15"
                            strokeLinecap="round"
                          />
                          {renderCufflink(lMidX, lMidY, isKidMode ? 3.1 : 3.9)}

                          <path
                            d={`M ${rx1 + 0.6} ${ry1 + 2} Q ${rbcx} ${rbcy + 5.2}, ${rx2 + 0.6} ${
                              ry2 + 2
                            } Q ${rbcx} ${rbcy + 8.5}, ${rx1 + 0.6} ${ry1 + 2} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                          />
                          <path
                            d={rightSquarePath}
                            fill={`url(#${uid}_rightCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={rightSquarePath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          <path
                            d={`M ${rtx1 + 2.2} ${rty1 + 2.2} Q ${rtcx} ${rtcy + 4.4}, ${rtx2 - 2} ${
                              rty2 + 2.2
                            } L ${rx2 - 1.6} ${ry2 - 0.2} Q ${rbcx} ${rbcy + 2.6}, ${rx1 + 2.6} ${ry1 - 0.2} Z`}
                            fill="none"
                            stroke={stitchStroke}
                            strokeWidth="0.72"
                            strokeDasharray="2.2 1.5"
                          />
                          <line
                            x1={rMidX - 5.2}
                            y1={rMidY + 0.7}
                            x2={rMidX + 5.2}
                            y2={rMidY - 0.5}
                            stroke={stitchStroke}
                            strokeWidth="1.15"
                            strokeLinecap="round"
                          />
                          {renderCufflink(rMidX, rMidY, isKidMode ? 3.1 : 3.9)}
                        </>
                      );
                    })()}
                  </g>
                ) : cuffStyle === 'french_round' ? (
                  <g>
                    {(() => {
                      const leftRoundPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.4}, ${ltx2} ${lty2} L ${lx2} ${
                        ly2 - 3.5
                      } Q ${lx2 - 1} ${ly2 + 3.5}, ${lx2 - 7} ${ly2 + 3.8} Q ${lbcx} ${lbcy + 5.2}, ${
                        lx1 + 6
                      } ${ly1 + 3.6} Q ${lx1} ${ly1 + 3.2}, ${lx1 + 0.5} ${ly1 - 3.5} Z`;
                      const rightRoundPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.4}, ${rtx2} ${rty2} L ${
                        rx2 - 0.5
                      } ${ry2 - 3.5} Q ${rx2} ${ry2 + 3.2}, ${rx2 - 6} ${ry2 + 3.6} Q ${rbcx} ${rbcy + 5.2}, ${
                        rx1 + 7
                      } ${ry1 + 3.8} Q ${rx1 + 1} ${ry1 + 3.5}, ${rx1} ${ry1 - 3.5} Z`;
                      return (
                        <>
                          {isCuffHighlighted && (
                            <>
                              <path d={leftRoundPath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                              <path d={rightRoundPath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                            </>
                          )}
                          <path
                            d={`M ${lx1 + 4} ${ly1 + 2.8} Q ${lbcx} ${lbcy + 5.2}, ${lx2 - 5} ${
                              ly2 + 3
                            } Q ${lbcx} ${lbcy + 8}, ${lx1 + 4} ${ly1 + 2.8} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                          />
                          <path
                            d={leftRoundPath}
                            fill={`url(#${uid}_leftCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={leftRoundPath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          <line
                            x1={lMidX - 5}
                            y1={lMidY - 0.4}
                            x2={lMidX + 5}
                            y2={lMidY + 0.6}
                            stroke={stitchStroke}
                            strokeWidth="1.15"
                            strokeLinecap="round"
                          />
                          {renderCufflink(lMidX, lMidY, isKidMode ? 2.9 : 3.8)}

                          <path
                            d={`M ${rx1 + 5} ${ry1 + 3} Q ${rbcx} ${rbcy + 5.2}, ${rx2 - 4} ${
                              ry2 + 2.8
                            } Q ${rbcx} ${rbcy + 8}, ${rx1 + 5} ${ry1 + 3} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                          />
                          <path
                            d={rightRoundPath}
                            fill={`url(#${uid}_rightCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={rightRoundPath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          <line
                            x1={rMidX - 5}
                            y1={rMidY + 0.6}
                            x2={rMidX + 5}
                            y2={rMidY - 0.4}
                            stroke={stitchStroke}
                            strokeWidth="1.15"
                            strokeLinecap="round"
                          />
                          {renderCufflink(rMidX, rMidY, isKidMode ? 2.9 : 3.8)}
                        </>
                      );
                    })()}
                  </g>
                ) : cuffStyle === 'pointed_cut' ? (
                  <g>
                    {(() => {
                      const lTipX = lbcx - 1;
                      const lTipY = lbcy + (isKidMode ? 7.5 : 9.5);
                      const rTipX = rbcx + 1;
                      const rTipY = rbcy + (isKidMode ? 7.5 : 9.5);
                      const leftPointedPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2.4}, ${ltx2} ${lty2} L ${lx2} ${
                        ly2 + 0.5
                      } L ${lTipX} ${lTipY} L ${lx1} ${ly1 + 0.5} Z`;
                      const rightPointedPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2.4}, ${rtx2} ${rty2} L ${rx2} ${
                        ry2 + 0.5
                      } L ${rTipX} ${rTipY} L ${rx1} ${ry1 + 0.5} Z`;
                      return (
                        <>
                          {isCuffHighlighted && (
                            <>
                              <path d={leftPointedPath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                              <path d={rightPointedPath} fill="none" stroke={highlightAmber} strokeOpacity="0.28" strokeWidth="4.8" />
                            </>
                          )}
                          <path
                            d={`M ${lx1 + 1} ${ly1 + 0.5} L ${lTipX} ${lTipY} L ${lx2 - 1} ${
                              ly2 + 0.5
                            } Q ${lbcx} ${lTipY + 2.5}, ${lx1 + 1} ${ly1 + 0.5} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                          />
                          <path
                            d={leftPointedPath}
                            fill={`url(#${uid}_leftCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={leftPointedPath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          <line
                            x1={lMidX - 5}
                            y1={lMidY}
                            x2={lMidX + 5}
                            y2={lMidY + 1}
                            stroke={stitchStroke}
                            strokeWidth="1.15"
                            strokeLinecap="round"
                          />
                          {renderCufflink(lMidX, lMidY + 0.4, isKidMode ? 2.8 : 3.6)}

                          <path
                            d={`M ${rx1 + 1} ${ry1 + 0.5} L ${rTipX} ${rTipY} L ${rx2 - 1} ${
                              ry2 + 0.5
                            } Q ${rbcx} ${rTipY + 2.5}, ${rx1 + 1} ${ry1 + 0.5} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={mainStroke}
                            strokeWidth="0.95"
                          />
                          <path
                            d={rightPointedPath}
                            fill={`url(#${uid}_rightCuffVol)`}
                            stroke={activeCuffStroke}
                            strokeWidth={activeCuffStrokeW}
                            strokeLinejoin="round"
                          />
                          <path d={rightPointedPath} fill={`url(#${uid}_microWeave)`} pointerEvents="none" />
                          <line
                            x1={rMidX - 5}
                            y1={rMidY + 1}
                            x2={rMidX + 5}
                            y2={rMidY}
                            stroke={stitchStroke}
                            strokeWidth="1.15"
                            strokeLinecap="round"
                          />
                          {renderCufflink(rMidX, rMidY + 0.4, isKidMode ? 2.8 : 3.6)}
                        </>
                      );
                    })()}
                  </g>
                ) : (
                  /* Plain Tailored Sleeve Hem (seamless continuous Saudi hem — crisp edge & blind-hem stitch, no cut-off band line) */
                  <g>
                    {(() => {
                      const leftPlainHitPath = `M ${ltx1} ${lty1} Q ${ltcx} ${ltcy + 2}, ${ltx2} ${lty2} L ${lx2} ${ly2} Q ${lbcx} ${
                        lbcy + 2.8
                      }, ${lx1} ${ly1} Z`;
                      const rightPlainHitPath = `M ${rtx1} ${rty1} Q ${rtcx} ${rtcy + 2}, ${rtx2} ${rty2} L ${rx2} ${ry2} Q ${rbcx} ${
                        rbcy + 2.8
                      }, ${rx1} ${ry1} Z`;
                      const rimDepth = sleeveStyle === 'loose_wide' ? 5.8 : 4.0;
                      return (
                        <>
                          {isCuffHighlighted && (
                            <>
                              <path d={leftPlainHitPath} fill="none" stroke={highlightAmber} strokeOpacity="0.3" strokeWidth="4.6" />
                              <path d={rightPlainHitPath} fill="none" stroke={highlightAmber} strokeOpacity="0.3" strokeWidth="4.6" />
                            </>
                          )}
                          {/* Click target area */}
                          <path d={leftPlainHitPath} fill="transparent" />
                          <path d={rightPlainHitPath} fill="transparent" />

                          {/* Left Plain Hem (Seamless blind hem with fine plain topstitch, zero harsh cut-edge highlight) */}
                          <path
                            d={`M ${lx1} ${ly1} Q ${lbcx} ${lbcy + 2.6}, ${lx2} ${ly2} Q ${lbcx} ${
                              lbcy + rimDepth
                            }, ${lx1} ${ly1} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={isDarkColor ? edgeShadeColor : mainStroke}
                            strokeWidth={isDarkColor ? '0.52' : '0.72'}
                            strokeOpacity={isDarkColor ? '0.55' : '0.88'}
                          />
                          <path
                            d={`M ${lx1} ${ly1} Q ${lbcx} ${lbcy + 2.6}, ${lx2} ${ly2}`}
                            fill="none"
                            stroke={isCuffHighlighted ? highlightAmber : isDarkColor ? edgeShadeColor : mainStroke}
                            strokeWidth={isCuffHighlighted ? activeCuffStrokeW : isDarkColor ? '0.55' : '0.72'}
                            strokeOpacity={isCuffHighlighted ? '1' : isDarkColor ? '0.58' : '0.88'}
                            strokeLinecap="round"
                          />
                          <path
                            d={`M ${lx1 + 1.2} ${ly1 - 4.4} Q ${lbcx} ${lbcy - 1.8}, ${lx2 - 1.2} ${ly2 - 4.4}`}
                            fill="none"
                            stroke={placketStitchColor}
                            strokeWidth="0.44"
                            strokeDasharray="1.45 1.25"
                            strokeOpacity={isDarkColor ? '0.38' : '0.56'}
                          />
                          <path
                            d={`M ${lx1 + 1.4} ${ly1 - 6.5} Q ${lbcx} ${lbcy - 3.9}, ${lx2 - 1.4} ${ly2 - 6.5}`}
                            fill="none"
                            stroke={placketStitchColor}
                            strokeWidth="0.36"
                            strokeDasharray="1.3 1.35"
                            strokeOpacity={isDarkColor ? '0.24' : '0.38'}
                          />

                          {/* Right Plain Hem (Seamless blind hem with fine plain topstitch, symmetric with left) */}
                          <path
                            d={`M ${rx1} ${ry1} Q ${rbcx} ${rbcy + 2.6}, ${rx2} ${ry2} Q ${rbcx} ${
                              rbcy + rimDepth
                            }, ${rx1} ${ry1} Z`}
                            fill={`url(#${uid}_collarStand)`}
                            stroke={isDarkColor ? edgeShadeColor : mainStroke}
                            strokeWidth={isDarkColor ? '0.52' : '0.72'}
                            strokeOpacity={isDarkColor ? '0.55' : '0.88'}
                          />
                          <path
                            d={`M ${rx1} ${ry1} Q ${rbcx} ${rbcy + 2.6}, ${rx2} ${ry2}`}
                            fill="none"
                            stroke={isCuffHighlighted ? highlightAmber : isDarkColor ? edgeShadeColor : mainStroke}
                            strokeWidth={isCuffHighlighted ? activeCuffStrokeW : isDarkColor ? '0.55' : '0.72'}
                            strokeOpacity={isCuffHighlighted ? '1' : isDarkColor ? '0.58' : '0.88'}
                            strokeLinecap="round"
                          />
                          <path
                            d={`M ${rx1 + 1.2} ${ry1 - 4.4} Q ${rbcx} ${rbcy - 1.8}, ${rx2 - 1.2} ${ry2 - 4.4}`}
                            fill="none"
                            stroke={placketStitchColor}
                            strokeWidth="0.44"
                            strokeDasharray="1.45 1.25"
                            strokeOpacity={isDarkColor ? '0.38' : '0.56'}
                          />
                          <path
                            d={`M ${rx1 + 1.4} ${ry1 - 6.5} Q ${rbcx} ${rbcy - 3.9}, ${rx2 - 1.4} ${ry2 - 6.5}`}
                            fill="none"
                            stroke={placketStitchColor}
                            strokeWidth="0.36"
                            strokeDasharray="1.3 1.35"
                            strokeOpacity={isDarkColor ? '0.24' : '0.38'}
                          />
                        </>
                      );
                    })()}
                  </g>
                )}
              </g>
            );
          })()}

          {/* 9. Hem Bottom Folded Weight Relief & Double-Needle Topstitch */}
          <g id={`${uid}_hemLayer`} pointerEvents="none">
            <path
              d={`M ${landmarks.hemBottom.leftX + 1.5} ${hemBottomY - 11.5} Q 200 ${hemCurveY - 11.5}, ${
                landmarks.hemBottom.rightX - 1.5
              } ${hemBottomY - 11.5} L ${landmarks.hemBottom.rightX} ${hemBottomY} Q 200 ${hemCurveY + 1.8}, ${
                landmarks.hemBottom.leftX
              } ${hemBottomY} Z`}
              fill={`url(#${uid}_hemRoll)`}
            />
            <path
              d={`M ${landmarks.hemBottom.leftX + 5} ${hemBottomY - 9.2} Q 200 ${hemCurveY - 8.4}, ${
                landmarks.hemBottom.rightX - 5
              } ${hemBottomY - 9.2}`}
              stroke={foldShadow}
              strokeWidth="1.6"
              opacity={isDarkColor ? '0.36' : '0.28'}
            />
            <path
              d={`M ${landmarks.hemBottom.leftX + 9} ${hemBottomY - 7.1} Q 200 ${hemCurveY - 6.2}, ${
                landmarks.hemBottom.rightX - 9
              } ${hemBottomY - 7.1}`}
              stroke={stitchStroke}
              strokeWidth="0.78"
              strokeDasharray="2.8 1.9"
              opacity="0.78"
            />
            <path
              d={`M ${landmarks.hemBottom.leftX + 9} ${hemBottomY - 4.9} Q 200 ${hemCurveY - 4.0}, ${
                landmarks.hemBottom.rightX - 9
              } ${hemBottomY - 4.9}`}
              stroke={stitchStroke}
              strokeWidth="0.6"
              strokeDasharray="2.4 1.9"
              opacity="0.58"
            />
            <path
              d={`M ${landmarks.hemBottom.leftX + 6} ${hemBottomY - 2.3} Q 200 ${hemCurveY - 1.2}, ${
                landmarks.hemBottom.rightX - 6
              } ${hemBottomY - 2.3}`}
              stroke={highlightGleam}
              strokeWidth="0.88"
              opacity={isDarkColor ? '0.12' : '0.46'}
            />
          </g>

          {/* 10. Unified Garment-Wide Lighting & Fabric Cohesion Veil (Unifies body, sleeves, pocket, placket & cuffs as one continuous piece of cloth) */}
          <g clipPath={`url(#${uid}_torsoClip)`} pointerEvents="none">
            <ellipse
              cx={200 + lightShiftX * 0.7}
              cy="120"
              rx="170"
              ry="150"
              fill={`url(#${uid}_studioKeyLight)`}
              opacity="0.18"
            />
            {palette.studioTint && palette.studioTint !== 'transparent' && (
              <rect x="0" y="0" width="400" height="560" fill={palette.studioTint} />
            )}
          </g>
        </g>
      )}
      </>
    ),
    [
      uid,
      palette,
      landmarks,
      torsoPath,
      placketSpan,
      isKidMode,
      viewAngle,
      effectiveColor,
      cutStyle,
      collarStyle,
      sleeveStyle,
      cuffStyle,
      placketStyle,
      pocketStyle,
      fabricTexture,
      backPleatStyle,
      embroideryInitial,
      showMannequinStand,
      effectivePartHighlight,
      onPartClick,
    ]
  );

  return (
    <svg
      viewBox={viewBox}
      className="w-full h-full"
      fill="none"
      shapeRendering="geometricPrecision"
      preserveAspectRatio="xMidYMid meet"
      xmlns="http://www.w3.org/2000/svg"
    >
      {svgDefs}
      {garmentScene}

      {/* 10. REAL-TIME TAILOR MEASUREMENTS & DIMENSIONS OVERLAY (CAD-accurate seam-anchored rails) */}
      {showMeasurements && (() => {
        const evalCubic = (p0: number, p1: number, p2: number, p3: number, t: number) => {
          const u = 1 - t;
          return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
        };
        // Find exact torso left X at target chest measurement Y
        const chestY = isKidMode ? 188 : 204;
        const isSlimFit = !isKidMode && cutStyle === 'slim_fit';
        const solveTorsoLeftXAtY = (targetY: number) => {
          const ax = landmarks.armpitLeft.x;
          const ay = landmarks.armpitLeft.y;
          const hx = landmarks.hemBottom.leftX;
          const hy = landmarks.hemBottom.leftY;
          const wx = landmarks.waistLeft.x;
          const wy = landmarks.waistLeft.y;
          let lo = 0;
          let hi = 1;
          for (let i = 0; i < 14; i++) {
            const mid = (lo + hi) / 2;
            const y = isSlimFit
              ? evalCubic(ay, 192, 236, wy, mid)
              : isKidMode
              ? evalCubic(ay, ay + 68, 342, hy, mid)
              : evalCubic(ay, ay + 88, 376, hy, mid);
            if (y < targetY) lo = mid;
            else hi = mid;
          }
          const t = (lo + hi) / 2;
          return isSlimFit
            ? evalCubic(ax, ax + 4, wx, wx, t)
            : isKidMode
            ? evalCubic(ax, ax - 2, hx + 24, hx, t)
            : evalCubic(ax, ax - 5, hx + 18, hx, t);
        };
        const chestLeftX = Number(solveTorsoLeftXAtY(chestY).toFixed(1));
        const chestRightX = Number((400 - chestLeftX).toFixed(1));

        // Dimension badge helper
        const renderMeasureBadge = (
          x: number,
          y: number,
          label: string,
          value: number,
          isHov: boolean,
          width = 90
        ) => (
          <g transform={`translate(${x}, ${y})`}>
            <rect
              x={-width / 2}
              y="-12"
              width={width}
              height="24"
              rx="6.5"
              fill="#0F1B23"
              fillOpacity="0.94"
              stroke={isHov ? '#F59E0B' : '#B87542'}
              strokeWidth={isHov ? '1.8' : '1.1'}
            />
            <text x="0" y="4.2" textAnchor="middle" fontFamily="Cairo, Tajawal, sans-serif">
              <tspan fill="#E5C09B" fontSize="10" fontWeight="700">
                {label}{' '}
              </tspan>
              <tspan fill="#FFFFFF" fontSize="12.5" fontWeight="900">
                {value}
              </tspan>
              <tspan fill="#C5CDD2" fontSize="9.2" fontWeight="600">
                {' '}
                {unitSuffix}
              </tspan>
            </text>
          </g>
        );

        // Outer-right total length rail (never collides with sleeves or wide Kuwaiti hem)
        const lenTopY = landmarks.shoulderRight.y;
        const lenBotY = landmarks.hemBottom.rightY;
        const lenRailX = Math.max(landmarks.hemBottom.rightX, landmarks.wristRight.x2) + 28;
        const lenBadgeY = Math.round(lenTopY + (lenBotY - lenTopY) * 0.68);
        const lenHov = hoveredMeasurement === 'length';

        // Shoulder width line (clear below collar wings & above chest pocket, anchored to exact shoulder tips)
        const shLineY = landmarks.shoulderLeft.y + (isKidMode ? 36 : 38);
        const shHov = hoveredMeasurement === 'shoulder';

        // Sleeve length rail (mathematically parallel offset outside outer sleeve contour)
        const slx0 = landmarks.shoulderLeft.x;
        const sly0 = landmarks.shoulderLeft.y;
        const slx1 = landmarks.wristLeft.x1;
        const sly1 = landmarks.wristLeft.y1;
        const sldx = slx1 - slx0;
        const sldy = sly1 - sly0;
        const slLen = Math.hypot(sldx, sldy) || 1;
        // Outward normal pointing left-up
        const slnx = -sldy / slLen;
        const slny = sldx / slLen;
        const slOffset = 22;
        const slP0x = slx0 + slnx * slOffset;
        const slP0y = sly0 + slny * slOffset;
        const slP1x = slx1 + slnx * slOffset;
        const slP1y = sly1 + slny * slOffset;
        const slMidX = (slP0x + slP1x) / 2;
        const slMidY = (slP0y + slP1y) / 2;
        const slHov = hoveredMeasurement === 'sleeve';

        // Wrist / cuff width rail (accounts for pointed_cut tip depth so zero overlap)
        const cuffExtra = cuffStyle === 'pointed_cut' ? 11 : 4;
        const wrLineY = Math.max(landmarks.wristRight.y1, landmarks.wristRight.y2) + cuffExtra + 14;
        const wrCenterX = landmarks.wristRight.centerX;
        const wrHov = hoveredMeasurement === 'wrist';

        // Hem width rail (cleanly below curved bottom hem)
        const hemRailY = landmarks.hemBottom.centerY + 18;
        const hemHov = hoveredMeasurement === 'hem';

        // Neck opening arc
        const neckLineY = landmarks.neckCenter.y - 4;
        const neckHov = hoveredMeasurement === 'neck';

        return (
          <g id={`${uid}_measurementsOverlay`}>
            {/* 1. Total Thobe Length */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => onHoverMeasurement('length')}
              onMouseLeave={() => onHoverMeasurement(null)}
            >
              <line
                x1={landmarks.shoulderRight.x + 3}
                y1={lenTopY}
                x2={lenRailX + 5}
                y2={lenTopY}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={landmarks.hemBottom.rightX + 3}
                y1={lenBotY}
                x2={lenRailX + 5}
                y2={lenBotY}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={lenRailX}
                y1={lenTopY + 5}
                x2={lenRailX}
                y2={lenBotY - 5}
                stroke={lenHov ? '#78350F' : '#B45309'}
                strokeWidth={lenHov ? '2.2' : '1.5'}
                markerStart={`url(#${uid}_arrStart)`}
                markerEnd={`url(#${uid}_arrEnd)`}
              />
              {renderMeasureBadge(lenRailX, lenBadgeY, 'طول', effectiveMeasurements.totalLength, lenHov, 86)}
            </g>

            {/* 2. Shoulder Width */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => onHoverMeasurement('shoulder')}
              onMouseLeave={() => onHoverMeasurement(null)}
            >
              <line
                x1={landmarks.shoulderLeft.x}
                y1={landmarks.shoulderLeft.y - 2}
                x2={landmarks.shoulderLeft.x}
                y2={shLineY + 5}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={landmarks.shoulderRight.x}
                y1={landmarks.shoulderRight.y - 2}
                x2={landmarks.shoulderRight.x}
                y2={shLineY + 5}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={landmarks.shoulderLeft.x + 5}
                y1={shLineY}
                x2={landmarks.shoulderRight.x - 5}
                y2={shLineY}
                stroke={shHov ? '#78350F' : '#B45309'}
                strokeWidth={shHov ? '2.2' : '1.5'}
                markerStart={`url(#${uid}_arrStart)`}
                markerEnd={`url(#${uid}_arrEnd)`}
              />
              {renderMeasureBadge(200, shLineY, 'الكتف', effectiveMeasurements.shoulder, shHov, 90)}
            </g>

            {/* 3. Sleeve Length (Exact parallel outer-edge rail with perpendicular witness ticks) */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => onHoverMeasurement('sleeve')}
              onMouseLeave={() => onHoverMeasurement(null)}
            >
              <line
                x1={slx0}
                y1={sly0}
                x2={slP0x + slnx * 4}
                y2={slP0y + slny * 4}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={slx1}
                y1={sly1}
                x2={slP1x + slnx * 4}
                y2={slP1y + slny * 4}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={slP0x}
                y1={slP0y}
                x2={slP1x}
                y2={slP1y}
                stroke={slHov ? '#78350F' : '#B45309'}
                strokeWidth={slHov ? '2.2' : '1.5'}
                markerStart={`url(#${uid}_arrStart)`}
                markerEnd={`url(#${uid}_arrEnd)`}
              />
              {renderMeasureBadge(
                Math.max(12, slMidX - 26),
                slMidY,
                'الكم',
                effectiveMeasurements.sleeveLength,
                slHov,
                84
              )}
            </g>

            {/* 4. Chest Width (Exact side-seam-to-side-seam width, cleanly below chest pocket) */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => onHoverMeasurement('chest')}
              onMouseLeave={() => onHoverMeasurement(null)}
            >
              <line
                x1={chestLeftX}
                y1={chestY - 7}
                x2={chestLeftX}
                y2={chestY + 7}
                stroke="#B45309"
                strokeWidth="1.2"
                opacity="0.85"
              />
              <line
                x1={chestRightX}
                y1={chestY - 7}
                x2={chestRightX}
                y2={chestY + 7}
                stroke="#B45309"
                strokeWidth="1.2"
                opacity="0.85"
              />
              <line
                x1={chestLeftX + 5}
                y1={chestY}
                x2={chestRightX - 5}
                y2={chestY}
                stroke={hoveredMeasurement === 'chest' ? '#78350F' : '#B45309'}
                strokeWidth={hoveredMeasurement === 'chest' ? '2.2' : '1.5'}
                strokeDasharray="4 2"
                markerStart={`url(#${uid}_arrStart)`}
                markerEnd={`url(#${uid}_arrEnd)`}
              />
              {renderMeasureBadge(200, chestY, 'الصدر', effectiveMeasurements.chest, hoveredMeasurement === 'chest', 90)}
            </g>

            {/* 5. Neck Circumference (front view — cleanly cleared above taller collar stand) */}
            {viewAngle === 'front' && (
              <g
                className="cursor-pointer"
                onMouseEnter={() => onHoverMeasurement('neck')}
                onMouseLeave={() => onHoverMeasurement(null)}
              >
                <path
                  d={`M ${landmarks.neckLeft.x - 2} ${neckLineY + 6} Q 200 ${neckLineY - 12}, ${
                    landmarks.neckRight.x + 2
                  } ${neckLineY + 6}`}
                  stroke={neckHov ? '#78350F' : '#B45309'}
                  strokeWidth={neckHov ? '2.1' : '1.5'}
                  fill="none"
                  strokeDasharray="3.5 2"
                />
                {renderMeasureBadge(
                  200,
                  isKidMode ? neckLineY - 27 : neckLineY - 32,
                  'الرقبة',
                  effectiveMeasurements.neck,
                  neckHov,
                  86
                )}
              </g>
            )}

            {/* 6. Hem Bottom Flare (Exact corner witness lines below curved bottom hem) */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => onHoverMeasurement('hem')}
              onMouseLeave={() => onHoverMeasurement(null)}
            >
              <line
                x1={landmarks.hemBottom.leftX}
                y1={landmarks.hemBottom.leftY + 2}
                x2={landmarks.hemBottom.leftX}
                y2={hemRailY + 5}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={landmarks.hemBottom.rightX}
                y1={landmarks.hemBottom.rightY + 2}
                x2={landmarks.hemBottom.rightX}
                y2={hemRailY + 5}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={landmarks.hemBottom.leftX + 5}
                y1={hemRailY}
                x2={landmarks.hemBottom.rightX - 5}
                y2={hemRailY}
                stroke={hemHov ? '#78350F' : '#B45309'}
                strokeWidth={hemHov ? '2.2' : '1.5'}
                markerStart={`url(#${uid}_arrStart)`}
                markerEnd={`url(#${uid}_arrEnd)`}
              />
              {renderMeasureBadge(200, hemRailY, 'الجلوة', effectiveMeasurements.thobeBottomWidth, hemHov, 92)}
            </g>

            {/* 7. Wrist / Cuff Width (Exact corner witness ticks) */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => onHoverMeasurement('wrist')}
              onMouseLeave={() => onHoverMeasurement(null)}
            >
              <line
                x1={landmarks.wristRight.x1}
                y1={landmarks.wristRight.y1 + 2}
                x2={landmarks.wristRight.x1}
                y2={wrLineY + 5}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={landmarks.wristRight.x2}
                y1={landmarks.wristRight.y2 + 2}
                x2={landmarks.wristRight.x2}
                y2={wrLineY + 5}
                stroke="#B45309"
                strokeWidth="1"
                strokeDasharray="3 2"
                opacity="0.78"
              />
              <line
                x1={landmarks.wristRight.x1 + 3}
                y1={wrLineY}
                x2={landmarks.wristRight.x2 - 3}
                y2={wrLineY}
                stroke={wrHov ? '#78350F' : '#B45309'}
                strokeWidth={wrHov ? '2.1' : '1.5'}
                markerStart={`url(#${uid}_arrStart)`}
                markerEnd={`url(#${uid}_arrEnd)`}
              />
              {renderMeasureBadge(
                Math.min(lenRailX - 2, wrCenterX + 14),
                wrLineY + 18,
                'الكبك',
                effectiveMeasurements.wrist,
                wrHov,
                86
              )}
            </g>
          </g>
        );
      })()}
    </svg>
  );
};

export const ThobeStudioSvg = React.memo(ThobeStudioSvgInner);
