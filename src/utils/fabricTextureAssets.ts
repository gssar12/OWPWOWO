import React from 'react';
import cottonPoplinTex from '../assets/images/textures/cotton_poplin.webp';
import twillKoreanTex from '../assets/images/textures/twill_korean.webp';
import woolSuitingTex from '../assets/images/textures/wool_suiting.webp';
import linenSlubTex from '../assets/images/textures/linen_slub.webp';

export type FabricWeaveTextureKind = 'poplin' | 'twill' | 'wool' | 'linen';

const TEXTURE_MAP: Record<FabricWeaveTextureKind, string> = {
  poplin: cottonPoplinTex,
  twill: twillKoreanTex,
  wool: woolSuitingTex,
  linen: linenSlubTex,
};

const TEXTURE_LABELS: Record<FabricWeaveTextureKind, string> = {
  poplin: 'نسيج قطن ناعم',
  twill: 'نسيج تويل كوري/ياباني',
  wool: 'نسيج صوف/جوخ فاخر',
  linen: 'نسيج كتان طبيعي',
};

/**
 * Classifies a fabric's weave texture from its Arabic/English name, composition,
 * category, or notes so visually identical white/neutral fabrics remain distinct.
 */
export function resolveFabricWeaveKind(hints: {
  name?: string;
  composition?: string;
  category?: string;
  origin?: string;
  notes?: string;
  fabricType?: string;
}): FabricWeaveTextureKind {
  const combined = `${hints.name || ''} ${hints.composition || ''} ${hints.category || ''} ${hints.origin || ''} ${hints.notes || ''} ${hints.fabricType || ''}`.toLowerCase();

  if (
    /صوف|جوخ|كشمير|شتوي|بدل|بدلة|wool|cashmere|worsted|tweed|herringbone|suiting|flannel/.test(
      combined
    )
  ) {
    return 'wool';
  }
  if (/كتان|لنن|لينن|تترون|linen|slub|ramie|خيش/.test(combined)) {
    return 'linen';
  }
  if (
    /كوري|تويل|مقلم|كريب|سبان|مخلوط|نص واقف|نصف واقف|واقف|twill|korean|semi|gabardine|crepe|polyester|مبرد/.test(
      combined
    )
  ) {
    return 'twill';
  }
  // Japanese soft / Egyptian cotton / Poplin / Silk default
  return 'poplin';
}

export function getFabricWeaveTextureUrl(kind: FabricWeaveTextureKind): string {
  return TEXTURE_MAP[kind] || cottonPoplinTex;
}

export function getFabricWeaveLabel(kind: FabricWeaveTextureKind): string {
  return TEXTURE_LABELS[kind] || TEXTURE_LABELS.poplin;
}

/**
 * Lightweight lazy-loaded WebP micro-texture overlay (<25KB each, loaded only on view)
 * tinted cleanly over any fabric hex color to give realistic tactile weave depth.
 */
export const FabricWeaveTextureOverlay: React.FC<{
  kind: FabricWeaveTextureKind;
  opacity?: number;
  className?: string;
}> = ({ kind, opacity = 0.58, className = '' }) => {
  const src = getFabricWeaveTextureUrl(kind);
  return React.createElement('img', {
    src,
    alt: '',
    'aria-hidden': true,
    loading: 'lazy',
    decoding: 'async',
    className: `pointer-events-none select-none absolute inset-0 w-full h-full object-cover mix-blend-multiply dark:mix-blend-soft-light ${className}`,
    style: { opacity },
  });
};
