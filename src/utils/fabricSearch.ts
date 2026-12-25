import type { InventoryFabric } from '../types';
import { normalizeArabicText } from './searchUtils';

export const TEXTILE_STOP_WORDS = new Set([
  'قماش',
  'اقمشه',
  'خامه',
  'خامات',
  'طاقه',
  'طاقات',
  'نسيج',
  'منسوجات',
  'بكره',
  'بكرات',
  'مخزون',
  'صنف',
  'اصناف',
]);

function stripArabicArticle(word: string): string {
  if (word.length > 3 && word.startsWith('ال')) {
    return word.slice(2);
  }
  return word;
}

function isTextileWord(word: string): boolean {
  const base = stripArabicArticle(word);
  if (TEXTILE_STOP_WORDS.has(word) || TEXTILE_STOP_WORDS.has(base)) return true;
  if (base.startsWith('قماش') || base.startsWith('اقمش') || base.startsWith('خام')) return true;
  return false;
}

/**
 * Checks if a search query is specifically or generally asking for fabrics/textiles.
 */
export function isTextileSearchQuery(rawQuery: string): boolean {
  const norm = normalizeArabicText(rawQuery).trim();
  if (!norm) return false;

  const words = norm.split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;

  return words.some(w => {
    if (isTextileWord(w)) return true;
    const base = stripArabicArticle(w);
    if (
      base === 'سميراميس' ||
      base === 'تيبو' ||
      base === 'تويوبو' ||
      base === 'سلك' ||
      base === 'تترون' ||
      base === 'شكيب' ||
      base === 'زبده' ||
      base === 'كتان' ||
      base === 'صوف' ||
      base === 'حرير' ||
      base === 'قطن'
    ) {
      return true;
    }
    return false;
  });
}

/**
 * Generates an extensive searchable string for an inventory fabric item.
 */
export function buildFabricSearchHaystack(fabric: InventoryFabric): string {
  const seasonLabels =
    fabric.season === 'summer'
      ? 'صيفي صيفيه صيف أقمشة صيفية أقمشه صيفيه بارد خفيف'
      : fabric.season === 'winter'
      ? 'شتوي شتويه شتاء أقمشة شتوية أقمشه شتويه دافئ ثقيل صوف'
      : 'طوال العام سنوي مستمر دائم ربيعي خريفي معتدل';

  const colorVariantsText = Array.isArray(fabric.colors)
    ? fabric.colors.map(c => `${c.name || ''} ${c.colorHex || ''}`).join(' ')
    : '';

  // Include color synonyms
  const colorNorm = normalizeArabicText(fabric.color || '');
  let colorSynonyms = '';
  if (colorNorm.includes('ابيض') || colorNorm.includes('لؤلؤي') || colorNorm.includes('ثلجي')) {
    colorSynonyms += ' بيضاء ابيض ناصع فاتح ';
  }
  if (colorNorm.includes('سكري') || colorNorm.includes('كريمي') || colorNorm.includes('اوف وايت')) {
    colorSynonyms += ' بيج سكري كريمي فاتح ';
  }

  const parts = [
    fabric.name,
    fabric.color,
    colorSynonyms,
    fabric.category,
    fabric.skuCode,
    fabric.supplierName,
    fabric.originCountry,
    fabric.composition,
    fabric.location,
    fabric.notes,
    seasonLabels,
    colorVariantsText,
    'قماش اقمشه طاقه طاقات خامه خامات نسيج مخزون'
  ];

  return normalizeArabicText(parts.filter(Boolean).join(' '));
}

/**
 * Determines whether a given fabric matches the user's search query.
 */
export function matchFabricQuery(fabric: InventoryFabric, rawQuery: string): boolean {
  const qNorm = normalizeArabicText(rawQuery).trim();
  if (!qNorm) return false;

  const rawTokens = qNorm.split(/\s+/).filter(Boolean);
  if (rawTokens.length === 0) return false;

  // Extract specific tokens excluding generic textile stop-words
  const specificTokens = rawTokens.filter(t => !isTextileWord(t));

  // If query is ONLY textile keywords (e.g. "قماش", "أقمشة", "خامات", "طاقات أقمشة", "مخزون الأقمشة"):
  // Always match all active fabrics so the tailor immediately sees their stock!
  if (specificTokens.length === 0 && rawTokens.some(t => isTextileWord(t))) {
    return true;
  }

  const tokensToMatch = specificTokens.length > 0 ? specificTokens : rawTokens;
  const haystack = buildFabricSearchHaystack(fabric);

  return tokensToMatch.every(token => {
    if (haystack.includes(token)) return true;

    // Check with stripped 'ال'
    const unarticled = stripArabicArticle(token);
    if (unarticled !== token && haystack.includes(unarticled)) return true;

    // Stem matching for Arabic feminine/adjective endings (e.g. "يابانيه" -> "ياباني", "صيفيه" -> "صيفي")
    if (token.length > 3 && token.endsWith('ه')) {
      const stem = token.slice(0, -1);
      if (haystack.includes(stem)) return true;
    }
    if (token.length > 4 && token.endsWith('ات')) {
      const stem = token.slice(0, -2);
      if (haystack.includes(stem)) return true;
    }

    return false;
  });
}

/**
 * High performance search and sort across fabrics for the unified search palette.
 */
export function searchFabricsForPalette(
  fabrics: InventoryFabric[],
  rawQuery: string,
  limit: number = 8
): InventoryFabric[] {
  if (!rawQuery.trim() || !Array.isArray(fabrics)) return [];

  const matched = fabrics.filter(f => matchFabricQuery(f, rawQuery));
  if (matched.length === 0) return [];

  const qNorm = normalizeArabicText(rawQuery).trim();
  const sorted = [...matched].sort((a, b) => {
    const aNameMatch = normalizeArabicText(a.name).includes(qNorm);
    const bNameMatch = normalizeArabicText(b.name).includes(qNorm);
    if (aNameMatch && !bNameMatch) return -1;
    if (!aNameMatch && bNameMatch) return 1;
    return (b.quantity || 0) - (a.quantity || 0);
  });

  return sorted.slice(0, limit);
}
