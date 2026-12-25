import { GraduationDesignOptions, GraduationKitComponents } from '../types';
import { resolveGraduationDesign } from '../data/graduationOptions';

export type GraduationPreviewZoom = 'fit' | 'cap' | 'sash' | 'robe';
export type GraduationPreviewLighting = 'natural' | 'warm' | 'bright';
export type GraduationPreviewViewSide = 'front' | 'back';

export interface GraduationFabricSwatch {
  id: string;
  label: string;
  hex: string;
}

export const GRADUATION_ROBE_SWATCHES: GraduationFabricSwatch[] = [
  { id: 'black', label: 'أسود ملكي', hex: '#1B1F24' },
  { id: 'navy', label: 'كحلي داكن', hex: '#172A45' },
  { id: 'emerald', label: 'أخضر زمردي', hex: '#123D34' },
  { id: 'burgundy', label: 'عنابي فخم', hex: '#4B1622' },
  { id: 'charcoal', label: 'رمادي فحمي', hex: '#38404A' },
  { id: 'sand', label: 'بيج رملي', hex: '#C7B69B' },
  { id: 'ivory', label: 'عاجي', hex: '#EFE8DA' },
];

export const GRADUATION_SASH_SWATCHES: GraduationFabricSwatch[] = [
  { id: 'petrol', label: 'بترولي', hex: '#154A52' },
  { id: 'burgundy', label: 'عنابي', hex: '#5E1A2A' },
  { id: 'navy', label: 'كحلي', hex: '#193254' },
  { id: 'saudi_green', label: 'أخضر سعودي', hex: '#135A39' },
  { id: 'champagne', label: 'ذهبي شمبانيا', hex: '#B98D4F' },
  { id: 'plum', label: 'بنفسجي ملكي', hex: '#4D2359' },
  { id: 'black', label: 'أسود', hex: '#1F2429' },
  { id: 'ivory', label: 'عاجي', hex: '#F3EBDC' },
];

export const DEFAULT_ROBE_COLOR = '#1B1F24';
export const DEFAULT_SASH_COLOR = '#154A52';
export const DEFAULT_THREAD_COLOR_HEX = '#D9B266';

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

interface ThreadColorKeyword {
  keywords: string[];
  hex: string;
  label: string;
}

const THREAD_COLOR_KEYWORDS: ThreadColorKeyword[] = [
  { keywords: ['ذهبي', 'ذهب', 'قصب', 'gold', 'golden'], hex: '#D9B266', label: 'ذهبي' },
  { keywords: ['فضي', 'فضة', 'silver'], hex: '#C7CDD4', label: 'فضي' },
  { keywords: ['نحاسي', 'برونزي', 'copper', 'bronze'], hex: '#C87843', label: 'نحاسي' },
  { keywords: ['عنابي', 'خمري', 'عودي', 'burgundy', 'maroon'], hex: '#8F2D43', label: 'عنابي' },
  { keywords: ['احمر', 'أحمر', 'قرمزي', 'red', 'crimson'], hex: '#B92B32', label: 'أحمر' },
  { keywords: ['كحلي', 'ازرق داكن', 'أزرق داكن', 'navy'], hex: '#244A7C', label: 'كحلي' },
  { keywords: ['ازرق', 'أزرق', 'ملكي', 'blue', 'royal'], hex: '#2B6CB0', label: 'أزرق' },
  { keywords: ['بترولي', 'تركواز داكن', 'petrol', 'teal'], hex: '#1E707A', label: 'بترولي' },
  { keywords: ['تركواز', 'سماوي', 'turquoise', 'cyan'], hex: '#3BA3B0', label: 'تركواز' },
  { keywords: ['اخضر', 'أخضر', 'زمردي', 'سعودي', 'زيتي', 'green', 'emerald'], hex: '#1F6F4E', label: 'أخضر' },
  { keywords: ['ابيض', 'أبيض', 'white'], hex: '#F4F2EE', label: 'أبيض' },
  { keywords: ['عاجي', 'سكري', 'اوف وايت', 'أوف وايت', 'كريمي', 'ivory', 'cream', 'off white'], hex: '#EDE2CB', label: 'عاجي' },
  { keywords: ['بيج', 'رملي', 'beige', 'sand'], hex: '#C8B28E', label: 'بيج' },
  { keywords: ['اسود', 'أسود', 'فحمي', 'black', 'onyx'], hex: '#1F2429', label: 'أسود' },
  { keywords: ['رمادي', 'رصاصي', 'gray', 'grey', 'slate'], hex: '#7D8790', label: 'رمادي' },
  { keywords: ['بنفسجي', 'موف', 'ارغواني', 'purple', 'plum', 'violet'], hex: '#6A3F7A', label: 'بنفسجي' },
  { keywords: ['وردي', 'زهري', 'rose', 'pink'], hex: '#C77A8D', label: 'وردي' },
  { keywords: ['بني', 'شوكولا', 'brown'], hex: '#6B4935', label: 'بني' },
  { keywords: ['اصفر', 'أصفر', 'yellow'], hex: '#E0B841', label: 'أصفر' },
];

export function normalizeHex(hex: string, fallback = DEFAULT_THREAD_COLOR_HEX): string {
  const clean = (hex || '').trim();
  if (!HEX_COLOR_RE.test(clean)) return fallback;
  if (clean.length === 4) {
    return (
      '#' +
      clean
        .slice(1)
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase()
    );
  }
  return clean.toUpperCase();
}

export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const full = normalizeHex(hex, '#1B1F24').slice(1);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixColors(hexA: string, hexB: string, ratioB: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex(
    a.r * (1 - t) + b.r * t,
    a.g * (1 - t) + b.g * t,
    a.b * (1 - t) + b.b * t
  );
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function resolveThreadColor(rawThreadColor?: string | null): {
  hex: string;
  label: string;
  isDefault: boolean;
} {
  const input = (rawThreadColor || '').trim();
  if (!input) {
    return { hex: DEFAULT_THREAD_COLOR_HEX, label: 'ذهبي (افتراضي)', isDefault: true };
  }

  if (HEX_COLOR_RE.test(input)) {
    const normalized = normalizeHex(input);
    return { hex: normalized, label: normalized, isDefault: false };
  }

  const normalizedInput = input
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');

  for (const entry of THREAD_COLOR_KEYWORDS) {
    for (const kw of entry.keywords) {
      const normalizedKw = kw
        .toLowerCase()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ة/g, 'ه');
      if (normalizedInput.includes(normalizedKw)) {
        return { hex: entry.hex, label: input, isDefault: false };
      }
    }
  }

  return { hex: DEFAULT_THREAD_COLOR_HEX, label: input, isDefault: true };
}

export function getEmbroideryTextContrastColor(
  threadHex: string,
  sashHex: string
): string {
  const threadLum = getRelativeLuminance(threadHex);
  const sashLum = getRelativeLuminance(sashHex);
  const diff = Math.abs(threadLum - sashLum);
  if (diff >= 0.22) {
    return threadHex;
  }
  return sashLum < 0.45 ? '#F3E3B8' : '#2E2318';
}

export interface GraduationViewBoxPreset {
  box: [number, number, number, number];
  label: string;
}

export const GRADUATION_VIEWBOX_PRESETS: Record<
  GraduationPreviewZoom,
  GraduationViewBoxPreset
> = {
  fit: { box: [0, 0, 320, 400], label: 'كامل' },
  cap: { box: [68, 12, 184, 146], label: 'القبعة' },
  sash: { box: [68, 108, 184, 240], label: 'الشال' },
  robe: { box: [22, 108, 276, 280], label: 'الروب والأكمام' },
};

export interface GraduationPreviewState {
  hasRobe: boolean;
  hasCap: boolean;
  hasSash: boolean;
  isEmpty: boolean;
  sashOnly: boolean;
  capOnly: boolean;
  activeCount: number;
  threadHex: string;
  threadLabel: string;
  embroideryText: string;
  embroideryDisplayLines: string[];
  embroideryRenderColor: string;
  batchLabel: string;
  viewBox: string;
  design: Required<GraduationDesignOptions>;
  activeMemberName?: string;
  activeMemberIndex?: number;
  totalNamedMembers?: number;
  isAutoMemberName?: boolean;
}

export function splitEmbroideryText(text: string, maxCharsPerLine = 16): string[] {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];

  if (cleaned.includes('·')) {
    const segments = cleaned
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length >= 2) {
      return segments.slice(0, 2);
    }
  }

  if (cleaned.length <= maxCharsPerLine) {
    return [cleaned];
  }

  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === 2) break;
    }
  }
  if (current && lines.length < 2) {
    lines.push(current);
  }
  return lines.slice(0, 2);
}

export interface ResolveSashEmbroideryParams {
  sashEmbroideryText?: string | null;
  members?: Array<{ name?: string }> | null;
  activeMemberIndex?: number;
}

export interface ResolvedSashEmbroidery {
  effectiveText: string;
  source: 'custom' | 'member' | 'empty';
  activeMemberName: string;
  activeMemberIndex: number;
  totalNamedMembers: number;
  namedMembers: string[];
}

export function resolveSashEmbroidery(params: ResolveSashEmbroideryParams): ResolvedSashEmbroidery {
  const namedMembers = (params.members || [])
    .map((m) => (m.name || '').trim())
    .filter(Boolean);

  const totalNamedMembers = namedMembers.length;
  let activeIndex = Math.max(0, Math.floor(Number(params.activeMemberIndex) || 0));
  if (totalNamedMembers > 0 && activeIndex >= totalNamedMembers) {
    activeIndex = totalNamedMembers - 1;
  }
  const activeMemberName = totalNamedMembers > 0 ? namedMembers[activeIndex] || '' : '';

  const raw = (params.sashEmbroideryText || '').trim();

  // If raw contains a template tag like {الاسم} or {name} or {خريج}
  const templateRegex = /\{(?:الاسم|اسم_الخريج|name|student)\}/gi;
  if (templateRegex.test(raw)) {
    const replaced = raw.replace(templateRegex, activeMemberName || 'خريج');
    return {
      effectiveText: replaced,
      source: 'member',
      activeMemberName,
      activeMemberIndex: activeIndex,
      totalNamedMembers,
      namedMembers,
    };
  }

  // If raw is empty, automatically use active member's name
  if (!raw) {
    if (activeMemberName) {
      return {
        effectiveText: activeMemberName,
        source: 'member',
        activeMemberName,
        activeMemberIndex: activeIndex,
        totalNamedMembers,
        namedMembers,
      };
    }
    return {
      effectiveText: '',
      source: 'empty',
      activeMemberName: '',
      activeMemberIndex: activeIndex,
      totalNamedMembers,
      namedMembers,
    };
  }

  // Otherwise, custom text is used
  return {
    effectiveText: raw,
    source: 'custom',
    activeMemberName,
    activeMemberIndex: activeIndex,
    totalNamedMembers,
    namedMembers,
  };
}

export function buildGraduationPreviewState(params: {
  components?: GraduationKitComponents | null;
  design?: GraduationDesignOptions | null;
  sashEmbroideryText?: string | null;
  threadColor?: string | null;
  batchName?: string | null;
  robeColor?: string | null;
  sashColor?: string | null;
  zoom?: GraduationPreviewZoom;
  members?: Array<{ name?: string }> | null;
  activeMemberIndex?: number;
}): GraduationPreviewState {
  const hasRobe = Boolean(params.components?.robe);
  const hasCap = Boolean(params.components?.cap);
  const hasSash = Boolean(params.components?.sash);
  const activeCount = Number(hasRobe) + Number(hasCap) + Number(hasSash);
  const isEmpty = activeCount === 0;
  const sashOnly = hasSash && !hasRobe && !hasCap;
  const capOnly = hasCap && !hasRobe && !hasSash;

  const resolvedDesign = resolveGraduationDesign(params.design);
  const effectiveRobeHex = normalizeHex(
    params.robeColor || resolvedDesign.robeColor || DEFAULT_ROBE_COLOR,
    DEFAULT_ROBE_COLOR
  );
  const effectiveSashHex = normalizeHex(
    params.sashColor || resolvedDesign.sashColor || DEFAULT_SASH_COLOR,
    DEFAULT_SASH_COLOR
  );

  const thread = resolveThreadColor(params.threadColor);
  const embroideryRenderColor = getEmbroideryTextContrastColor(thread.hex, effectiveSashHex);

  const resolvedEmbroidery = resolveSashEmbroidery({
    sashEmbroideryText: params.sashEmbroideryText,
    members: params.members,
    activeMemberIndex: params.activeMemberIndex,
  });

  const rawEmbroidery = resolvedEmbroidery.effectiveText;
  const embroideryDisplayLines = splitEmbroideryText(rawEmbroidery, 14);
  const batchLabel = (params.batchName || '').trim();

  const zoomKey: GraduationPreviewZoom = params.zoom || 'fit';
  let box = GRADUATION_VIEWBOX_PRESETS[zoomKey].box;

  if (zoomKey === 'fit') {
    if (capOnly) {
      box = [62, 10, 196, 152];
    } else if (sashOnly) {
      box = [62, 102, 196, 250];
    }
  }

  return {
    hasRobe,
    hasCap,
    hasSash,
    isEmpty,
    sashOnly,
    capOnly,
    activeCount,
    threadHex: thread.hex,
    threadLabel: thread.label,
    embroideryText: rawEmbroidery,
    embroideryDisplayLines,
    embroideryRenderColor,
    batchLabel,
    activeMemberName: resolvedEmbroidery.activeMemberName,
    activeMemberIndex: resolvedEmbroidery.activeMemberIndex,
    totalNamedMembers: resolvedEmbroidery.totalNamedMembers,
    isAutoMemberName: resolvedEmbroidery.source === 'member',
    viewBox: box.join(' '),
    design: {
      ...resolvedDesign,
      robeColor: effectiveRobeHex,
      sashColor: effectiveSashHex,
    },
  };
}
