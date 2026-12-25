import { ThobeLightingMode } from '../../data/thobeDesignOptions';

export interface ThobeShaderPalette {
  isDarkColor: boolean;
  isVeryDarkColor: boolean;
  isLuminousWhite: boolean;
  luma: number;
  baseHex: string;
  /** Delicate seam outline matched to cloth hue */
  mainStroke: string;
  /** Softer secondary seam line */
  subtleStroke: string;
  /** Thread topstitching tone */
  stitchStroke: string;
  /** Soft crease shadow tint */
  foldShadow: string;
  /** Deep cloth crease shadow */
  deepFoldShadow: string;
  /** Soft edge vignette shadow for 3D cylindrical volume */
  edgeShadeColor: string;
  /** Fabric specular highlight tint */
  fabricSheenStop: string;
  highlightGleam: string;
  /** Bottom/shadow end of fabric gradient (100% opaque hue-matched hex) */
  fabricGradEnd: string;
  /** Highlight crest hex (100% opaque hue-matched hex) */
  fabricLightHex: string;
  /** Mid-tone cloth shadow hex */
  fabricMidShadowHex: string;
  /** Interior collar/wrist/hem lining shadow hex */
  collarStandShade: string;
  /** Deep interior throat/hem cavity hex */
  interiorCavityHex: string;
  /** Ambient cast shadow for collar/placket/pocket overlays */
  castShadowColor: string;
  /** Button styling */
  buttonFill: string;
  buttonBorder: string;
  buttonGleamCenter: string;
  /** Lighting intensity factors */
  sheenOpacity: number;
  studioTint: string;
  /** Subtle horizontal key-light shift (px in 400-wide canvas) reacting to lighting mode */
  lightShiftX: number;
  /** Pocket lip & stitching adaptive contrast tokens */
  pocketLipFill: string;
  pocketLipHighlight: string;
  pocketSurfaceTint: string;
  pocketStitchColor: string;
  pocketInnerShadow: string;
  placketStitchColor: string;
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  if (!hex || !hex.startsWith('#')) {
    return { r: 250, g: 250, b: 250 };
  }
  const clean = hex.substring(1).trim();
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((x) => x + x)
          .join('')
      : clean;
  const num = parseInt(expanded, 16);
  if (isNaN(num)) {
    return { r: 250, g: 250, b: 250 };
  }
  return {
    r: (num >> 16) & 0xff,
    g: (num >> 8) & 0xff,
    b: num & 0xff,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return `#${((1 << 24) + (cr << 16) + (cg << 8) + cb).toString(16).slice(1)}`;
}

function mixRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number
): string {
  return rgbToHex(
    a.r + (b.r - a.r) * t,
    a.g + (b.g - a.g) * t,
    a.b + (b.b - a.b) * t
  );
}

function gradeFabricRgb(
  rgb: { r: number; g: number; b: number },
  effectiveLighting: ThobeLightingMode
): { r: number; g: number; b: number } {
  const maxC = Math.max(rgb.r, rgb.g, rgb.b);
  const minC = Math.min(rgb.r, rgb.g, rgb.b);
  const luma = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  const isNavyOrSlateBlue =
    rgb.b > rgb.r + 14 && rgb.b >= rgb.g && maxC <= 135 && minC <= 65 && luma < 110;

  if (!isNavyOrSlateBlue) {
    return rgb;
  }

  // Transform washed-out slate/faded navy into rich, velvety Deep Royal Navy
  const lightBoost =
    effectiveLighting === 'bright'
      ? { r: 21, g: 45, b: 84 }
      : effectiveLighting === 'warm'
      ? { r: 17, g: 35, b: 64 }
      : effectiveLighting === 'dim'
      ? { r: 11, g: 24, b: 46 }
      : { r: 16, g: 36, b: 70 };

  const blend = luma > 48 ? 0.62 : 0.44;
  return {
    r: Math.round(rgb.r * (1 - blend) + lightBoost.r * blend),
    g: Math.round(rgb.g * (1 - blend) + lightBoost.g * blend),
    b: Math.round(rgb.b * (1 - blend) + lightBoost.b * blend),
  };
}

export function computeThobeShaderPalette(
  effectiveColor: string,
  effectiveLighting: ThobeLightingMode,
  buttonType: string = 'pearl'
): ThobeShaderPalette {
  const rawRgb = parseHexRgb(effectiveColor);
  const rgb = gradeFabricRgb(rawRgb, effectiveLighting);
  const gradedHex = rgbToHex(rgb.r, rgb.g, rgb.b);
  const luma = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  const isDark = luma < 140;
  const isVeryDark = luma < 52;
  const isWhite = luma > 238;
  const isCoolBlueDark = isDark && rgb.b > rgb.r + 12;
  const isLightWarmOrCream = luma > 205;

  // Lighting atmosphere calibration (adaptive silky sheen on darks, warm airy translucence on lights)
  let sheenOpacity = isDark ? 0.15 : 0.25;
  let sheenColor = isCoolBlueDark
    ? 'rgba(138, 174, 224, 0.3)'
    : isDark
    ? 'rgba(182, 190, 204, 0.22)'
    : 'rgba(255, 252, 244, 0.56)';
  let studioTint = isLightWarmOrCream
    ? 'rgba(246, 238, 222, 0.04)'
    : 'rgba(247, 241, 230, 0.035)';
  let lightShiftX = -10;
  let shadowTarget = isLightWarmOrCream
    ? { r: 208, g: 199, b: 186 }
    : isCoolBlueDark
    ? { r: 4, g: 10, b: 22 }
    : isDark
    ? { r: 6, g: 7, b: 10 }
    : { r: Math.max(6, rgb.r * 0.48), g: Math.max(7, rgb.g * 0.48), b: Math.max(10, rgb.b * 0.52) };
  let highlightTarget = isCoolBlueDark
    ? { r: 82, g: 118, b: 174 }
    : isDark
    ? { r: Math.min(255, rgb.r + 58), g: Math.min(255, rgb.g + 60), b: Math.min(255, rgb.b + 66) }
    : { r: 255, g: 253, b: 249 };

  if (effectiveLighting === 'warm') {
    sheenColor = isDark ? 'rgba(248, 220, 164, 0.16)' : 'rgba(255, 242, 214, 0.56)';
    studioTint = 'rgba(245, 194, 107, 0.06)';
    lightShiftX = -22;
    highlightTarget = isCoolBlueDark
      ? { r: 94, g: 118, b: 160 }
      : isDark
      ? { r: Math.min(255, rgb.r + 62), g: Math.min(255, rgb.g + 58), b: Math.min(255, rgb.b + 50) }
      : { r: 255, g: 249, b: 233 };
    if (isLightWarmOrCream) {
      shadowTarget = { r: 214, g: 199, b: 176 };
    }
  } else if (effectiveLighting === 'bright') {
    sheenOpacity = isDark ? 0.19 : 0.3;
    sheenColor = isCoolBlueDark
      ? 'rgba(182, 208, 244, 0.28)'
      : isDark
      ? 'rgba(208, 216, 228, 0.24)'
      : 'rgba(255, 254, 250, 0.72)';
    studioTint = 'rgba(232, 244, 252, 0.04)';
    lightShiftX = 12;
    highlightTarget = isCoolBlueDark
      ? { r: 98, g: 138, b: 198 }
      : isDark
      ? { r: Math.min(255, rgb.r + 70), g: Math.min(255, rgb.g + 72), b: Math.min(255, rgb.b + 78) }
      : { r: 255, g: 255, b: 255 };
    if (isLightWarmOrCream) {
      shadowTarget = { r: 212, g: 216, b: 222 };
    }
  } else if (effectiveLighting === 'dim') {
    sheenOpacity = isDark ? 0.12 : 0.22;
    sheenColor = isCoolBlueDark
      ? 'rgba(120, 152, 202, 0.22)'
      : isDark
      ? 'rgba(164, 174, 188, 0.18)'
      : 'rgba(226, 232, 240, 0.30)';
    studioTint = 'rgba(10, 16, 28, 0.08)';
    lightShiftX = -16;
    if (isLightWarmOrCream) {
      shadowTarget = { r: 196, g: 194, b: 190 };
    }
  }

  // Smooth hue-calibrated fabric tonal ramp (luminous pearl-ivory white, authentic cream/off-white undertones, rich depth on darks)
  const isPureWhite = luma > 249;
  const fabricLightHex = isPureWhite
    ? effectiveLighting === 'bright'
      ? '#FFFFFF'
      : effectiveLighting === 'warm'
      ? '#FFFDFA'
      : '#FEFEFC'
    : mixRgb(rgb, highlightTarget, isVeryDark ? 0.23 : isDark ? 0.20 : isWhite ? 0.45 : 0.32);

  const fabricMidShadowHex = isPureWhite
    ? effectiveLighting === 'warm'
      ? '#EDE4D3'
      : effectiveLighting === 'dim'
      ? '#DFE4EB'
      : effectiveLighting === 'bright'
      ? '#ECF1F6'
      : '#EAE6DF'
    : mixRgb(rgb, shadowTarget, isVeryDark ? 0.25 : isDark ? 0.24 : isWhite ? 0.26 : 0.23);

  const fabricGradEnd = isPureWhite
    ? effectiveLighting === 'warm'
      ? '#D7C8AE'
      : effectiveLighting === 'dim'
      ? '#C3CBD6'
      : effectiveLighting === 'bright'
      ? '#D0D9E4'
      : '#D2CDC3'
    : mixRgb(rgb, shadowTarget, isVeryDark ? 0.45 : isDark ? 0.40 : isWhite ? 0.52 : 0.39);

  const collarStandShade = isWhite
    ? effectiveLighting === 'warm'
      ? '#C9B99D'
      : effectiveLighting === 'bright'
      ? '#C0C8D2'
      : '#C2BCB2'
    : mixRgb(rgb, { r: 6, g: 10, b: 16 }, isVeryDark ? 0.49 : isDark ? 0.44 : 0.33);

  const interiorCavityHex = isWhite
    ? effectiveLighting === 'warm'
      ? '#AD9E85'
      : effectiveLighting === 'bright'
      ? '#A0AAB6'
      : '#A29B91'
    : mixRgb(rgb, { r: 4, g: 8, b: 14 }, isVeryDark ? 0.69 : isDark ? 0.63 : 0.52);

  // Tone-on-tone seam & silhouette strokes (ZERO chalky white/gray borders on dark & royal navy fabrics)
  const mainStroke = isVeryDark
    ? luma < 22
      ? mixRgb(rgb, { r: 44, g: 52, b: 68 }, 0.36)
      : mixRgb(rgb, { r: 3, g: 7, b: 16 }, 0.48)
    : isDark
    ? mixRgb(rgb, { r: 4, g: 9, b: 18 }, 0.42)
    : isWhite
    ? effectiveLighting === 'warm'
      ? '#9A8F80'
      : effectiveLighting === 'bright'
      ? '#8C97A4'
      : '#938E87'
    : mixRgb(rgb, { r: 18, g: 22, b: 30 }, 0.32);

  const subtleStroke = isVeryDark
    ? mixRgb(rgb, { r: 3, g: 7, b: 16 }, 0.34)
    : isDark
    ? mixRgb(rgb, { r: 6, g: 12, b: 22 }, 0.28)
    : isWhite
    ? effectiveLighting === 'warm'
      ? '#B4A99A'
      : effectiveLighting === 'bright'
      ? '#A5B0BD'
      : '#ACA7A0'
    : mixRgb(rgb, { r: 24, g: 32, b: 44 }, 0.24);

  const stitchStroke = isVeryDark
    ? mixRgb(rgb, highlightTarget, 0.24)
    : isDark
    ? mixRgb(rgb, highlightTarget, 0.20)
    : isWhite
    ? effectiveLighting === 'warm'
      ? '#A69B8B'
      : effectiveLighting === 'bright'
      ? '#97A2B0'
      : '#9D9891'
    : mixRgb(rgb, { r: 18, g: 24, b: 34 }, 0.28);

  // Button material aesthetics (harmonized micro-rims matching fabric depth)
  let buttonFill = isDark ? mixRgb(rgb, { r: 226, g: 232, b: 240 }, 0.22) : '#FCFBF7';
  let buttonBorder = isDark ? mixRgb(rgb, { r: 4, g: 8, b: 16 }, 0.42) : '#8A847C';
  let buttonGleamCenter = isDark ? mixRgb(rgb, { r: 255, g: 255, b: 255 }, 0.42) : '#FFFFFF';

  switch (buttonType) {
    case 'gold':
      buttonFill = '#E2AE3B';
      buttonBorder = '#7C3E0E';
      buttonGleamCenter = '#FEF08A';
      break;
    case 'silver':
      buttonFill = isDark ? '#9FB0C4' : '#DCE3EC';
      buttonBorder = isDark ? '#334155' : '#64748B';
      buttonGleamCenter = '#F8FAFC';
      break;
    case 'bone':
      buttonFill = '#EAD7B0';
      buttonBorder = '#8C5C2A';
      buttonGleamCenter = '#FFFBEB';
      break;
    default:
      buttonFill = isDark
        ? isCoolBlueDark
          ? mixRgb(rgb, { r: 155, g: 180, b: 214 }, 0.34)
          : mixRgb(rgb, { r: 220, g: 224, b: 232 }, 0.28)
        : '#FCFBF7';
      buttonBorder = isDark ? mixRgb(rgb, { r: 3, g: 6, b: 12 }, 0.52) : '#8A847C';
      buttonGleamCenter = isDark ? mixRgb(rgb, { r: 244, g: 248, b: 255 }, 0.56) : '#FFFFFF';
      break;
  }

  // Adaptive pocket lip, subtle surface sheen delta, visible stitching thread & placket stitching
  // Ensures crisp legibility on burgundy, black, navy, cream, and pure white without floating patch contrast
  const pocketThreadLightTarget = isCoolBlueDark
    ? { r: 196, g: 216, b: 242 }
    : { r: 232, g: 226, b: 218 };

  const pocketLipFill = isPureWhite
    ? effectiveLighting === 'warm'
      ? '#EFE8DC'
      : effectiveLighting === 'bright'
      ? '#EDF1F6'
      : '#EEEBE4'
    : isDark
    ? mixRgb(rgb, highlightTarget, isVeryDark ? 0.14 : 0.11)
    : mixRgb(rgb, shadowTarget, isWhite ? 0.24 : 0.16);

  const pocketLipHighlight = isPureWhite
    ? '#FFFFFF'
    : isDark
    ? mixRgb(rgb, pocketThreadLightTarget, isVeryDark ? 0.26 : 0.22)
    : fabricLightHex;

  const pocketSurfaceTint = isDark
    ? mixRgb(rgb, pocketThreadLightTarget, 0.34)
    : isLightWarmOrCream
    ? '#7A6E5E'
    : '#2C2824';

  const pocketStitchColor = isDark
    ? mixRgb(rgb, pocketThreadLightTarget, isVeryDark ? 0.22 : 0.20)
    : isWhite
    ? effectiveLighting === 'warm'
      ? '#9A8E7F'
      : effectiveLighting === 'bright'
      ? '#8894A4'
      : '#91897E'
    : mixRgb(rgb, { r: 18, g: 22, b: 30 }, 0.30);

  const pocketInnerShadow = isDark
    ? 'rgba(0, 0, 0, 0.62)'
    : isLightWarmOrCream
    ? 'rgba(56, 44, 30, 0.34)'
    : 'rgba(22, 18, 14, 0.38)';

  const placketStitchColor = isDark
    ? mixRgb(rgb, pocketThreadLightTarget, isVeryDark ? 0.25 : 0.22)
    : pocketStitchColor;

  return {
    isDarkColor: isDark,
    isVeryDarkColor: isVeryDark,
    isLuminousWhite: isWhite,
    luma,
    baseHex: gradedHex,
    mainStroke,
    subtleStroke,
    stitchStroke,
    foldShadow: isVeryDark
      ? 'rgba(2, 4, 10, 0.42)'
      : isDark
      ? 'rgba(2, 6, 14, 0.30)'
      : isLightWarmOrCream
      ? 'rgba(64, 52, 38, 0.105)'
      : 'rgba(30, 26, 22, 0.115)',
    deepFoldShadow: isDark
      ? 'rgba(2, 4, 10, 0.50)'
      : isLightWarmOrCream
      ? 'rgba(56, 44, 32, 0.165)'
      : 'rgba(26, 22, 18, 0.18)',
    edgeShadeColor: isDark
      ? isCoolBlueDark
        ? '#030711'
        : '#040508'
      : isLightWarmOrCream
      ? '#4A3F32'
      : '#2E2A24',
    fabricSheenStop: sheenColor,
    highlightGleam: isCoolBlueDark
      ? '#A9C4E8'
      : isDark
      ? '#9BA4B2'
      : '#FFFDF8',
    fabricGradEnd,
    fabricLightHex,
    fabricMidShadowHex,
    collarStandShade,
    interiorCavityHex,
    castShadowColor: isDark
      ? 'rgba(2, 4, 10, 0.46)'
      : isLightWarmOrCream
      ? 'rgba(58, 46, 34, 0.135)'
      : 'rgba(26, 22, 18, 0.15)',
    buttonFill,
    buttonBorder,
    buttonGleamCenter,
    sheenOpacity,
    studioTint,
    lightShiftX,
    pocketLipFill,
    pocketLipHighlight,
    pocketSurfaceTint,
    pocketStitchColor,
    pocketInnerShadow,
    placketStitchColor,
  };
}
