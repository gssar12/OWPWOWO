import { GraduationMember, Order } from '../types';

export const GRADUATION_SAFE_START_DAYS = 14;
export const GRADUATION_DELIVERY_ALERT_DAYS = 3;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidGraduationYear(year: number): boolean {
  return Number.isInteger(year) && year >= 2000 && year <= 2100;
}

export function parseIsoDateUtc(dateStr?: string): number | null {
  if (!dateStr) return null;
  const clean = dateStr.trim().slice(0, 10);
  const m = ISO_DATE_RE.exec(clean);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!isValidGraduationYear(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = Date.UTC(year, month - 1, day);
  const d = new Date(utc);
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return utc;
}

export function isValidGraduationDate(dateStr?: string): boolean {
  return parseIsoDateUtc(dateStr) !== null;
}

function formatUtcIsoDate(utcMs: number): string {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getLocalTodayIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function isGraduationOrder(
  order?: Pick<Order, 'orderCategory' | 'graduationDetails'> | null
): boolean {
  if (!order) return false;
  return order.orderCategory === 'graduation' || Boolean(order.graduationDetails);
}

/**
 * Safe latest start date = ceremony date minus 14 days (timezone-safe UTC date math).
 * Strictly requires a full 4-digit year >= 2000.
 */
export function getGraduationSafeStartDate(ceremonyDate?: string): string | null {
  const ms = parseIsoDateUtc(ceremonyDate);
  if (ms === null) return null;
  return formatUtcIsoDate(ms - GRADUATION_SAFE_START_DAYS * 86400000);
}

/**
 * Suggests delivery date exactly 1 day prior to ceremony date.
 * Strictly requires a full 4-digit year >= 2000.
 */
export function getSuggestedGraduationDeliveryDate(ceremonyDate?: string): string | null {
  const ms = parseIsoDateUtc(ceremonyDate);
  if (ms === null) return null;
  return formatUtcIsoDate(ms - 86400000);
}

/**
 * Checks if deliveryDate is strictly after ceremonyDate.
 * Returns false if either date is missing or has an invalid/incomplete year.
 */
export function isDeliveryAfterCeremony(deliveryDate?: string, ceremonyDate?: string): boolean {
  const deliveryMs = parseIsoDateUtc(deliveryDate);
  const ceremonyMs = parseIsoDateUtc(ceremonyDate);
  if (deliveryMs === null || ceremonyMs === null) return false;
  return deliveryMs > ceremonyMs;
}

/**
 * Returns whole days from todayStr (defaults to local today) until dateStr.
 * Protected against incomplete/corrupted years.
 */
export function getDaysUntilIsoDate(dateStr?: string, todayStr?: string): number | null {
  const targetMs = parseIsoDateUtc(dateStr);
  const baseMs = parseIsoDateUtc(todayStr || getLocalTodayIsoDate());
  if (targetMs === null || baseMs === null) return null;
  return Math.round((targetMs - baseMs) / 86400000);
}

export function applyGraduationBulkDiscount(
  rawTotal: number,
  bulkDiscountPct?: number | ''
): { finalTotal: number; discountAmount: number; appliedPct: number } {
  const safeBase = Math.max(0, Number(rawTotal) || 0);
  const rawPct = Number(bulkDiscountPct);
  const appliedPct =
    Number.isFinite(rawPct) && rawPct > 0 ? Math.min(100, parseFloat(rawPct.toFixed(2))) : 0;
  if (appliedPct <= 0 || safeBase <= 0) {
    return {
      finalTotal: parseFloat(safeBase.toFixed(2)),
      discountAmount: 0,
      appliedPct: 0,
    };
  }
  const discountAmount = parseFloat(((safeBase * appliedPct) / 100).toFixed(2));
  const finalTotal = Math.max(0, parseFloat((safeBase - discountAmount).toFixed(2)));
  return { finalTotal, discountAmount, appliedPct };
}

export interface GraduationAlertSummary {
  totalAlertCount: number;
  urgentDeliveryOrders: Order[]; // ceremony within <= 3 days
  startSoonOrders: Order[];      // ceremony in 4..14 days
  firstPriorityOrder: Order | null;
}

/**
 * Computes calm Dashboard graduation alerts ONLY for active graduation orders
 * with ceremonyDate within 14 days (start/execute) or 3 days (delivery).
 */
export function getGraduationAlertSummary(
  orders: Order[],
  todayStr?: string
): GraduationAlertSummary {
  const today = todayStr || getLocalTodayIsoDate();
  const urgentDeliveryOrders: Order[] = [];
  const startSoonOrders: Order[] = [];

  for (const order of orders) {
    if (!order || order.status === 'delivered' || order.status === 'cancelled') continue;
    if (!isGraduationOrder(order)) continue;
    const ceremonyDate = order.graduationDetails?.ceremonyDate;
    const daysLeft = getDaysUntilIsoDate(ceremonyDate, today);
    if (daysLeft === null) continue;
    if (daysLeft <= GRADUATION_DELIVERY_ALERT_DAYS) {
      urgentDeliveryOrders.push(order);
    } else if (daysLeft <= GRADUATION_SAFE_START_DAYS) {
      startSoonOrders.push(order);
    }
  }

  // Sort earliest ceremony first
  const byDateAsc = (a: Order, b: Order) =>
    (a.graduationDetails?.ceremonyDate || '').localeCompare(b.graduationDetails?.ceremonyDate || '');
  urgentDeliveryOrders.sort(byDateAsc);
  startSoonOrders.sort(byDateAsc);

  return {
    totalAlertCount: urgentDeliveryOrders.length + startSoonOrders.length,
    urgentDeliveryOrders,
    startSoonOrders,
    firstPriorityOrder: urgentDeliveryOrders[0] || startSoonOrders[0] || null,
  };
}

export const DEFAULT_GRADUATION_KIT = {
  robe: true,
  cap: true,
  sash: true,
} as const;

export const GRADUATION_KIT_ITEMS = [
  { key: 'robe' as const, label: 'روب / عباية تخرج' },
  { key: 'cap' as const, label: 'قبعة تخرج' },
  { key: 'sash' as const, label: 'وشاح مطرز' },
] as const;

export function getGraduationKitLabels(
  components?: { robe?: boolean; cap?: boolean; sash?: boolean } | null
): string[] {
  if (!components) return [];
  const labels: string[] = [];
  if (components.robe) labels.push('روب / عباية تخرج');
  if (components.cap) labels.push('قبعة تخرج');
  if (components.sash) labels.push('وشاح مطرز');
  return labels;
}

export interface MissingSizeMemberInfo {
  id: string;
  index: number;
  displayIndex: number;
  name: string;
}

export interface GraduationMembersAnalysis {
  completedCount: number;
  duplicateNames: string[];
  sizeEntries: Array<{ rawSize: string; label: string; count: number }>;
  missingSizeCount: number;
  missingSizeMembers: MissingSizeMemberInfo[];
  missingSizeNamesText: string;
  embroideryListText: string;
  sizesSummaryText: string;
}

export function analyzeGraduationMembers(
  members: Array<{ id?: string; name?: string; sizeOrHeight?: string; notes?: string }> = [],
  normalizeText: (value: string) => string = (v) => v
): GraduationMembersAnalysis {
  let completedCount = 0;
  let missingSizeCount = 0;
  const missingSizeMembers: MissingSizeMemberInfo[] = [];
  const dupCounts = new Map<string, { raw: string; count: number }>();
  const sizeCounts = new Map<string, { rawSize: string; label: string; count: number }>();
  const namesOrdered: string[] = [];

  members.forEach((m, idx) => {
    const rawName = (m?.name || '').trim();
    const rawSize = (m?.sizeOrHeight || '').trim();
    const memberId = m?.id || `gm-${idx}`;

    if (rawName && rawSize) {
      completedCount += 1;
    }

    if (rawName) {
      namesOrdered.push(rawName);
      const normKey = normalizeText(rawName).toLowerCase().replace(/\s+/g, ' ');
      const existingDup = dupCounts.get(normKey);
      if (existingDup) {
        existingDup.count += 1;
      } else {
        dupCounts.set(normKey, { raw: rawName, count: 1 });
      }
    }

    if (rawSize) {
      const normalizedSize = rawSize.replace(/\s+/g, ' ');
      const label = normalizedSize.startsWith('مقاس') ? normalizedSize : `مقاس ${normalizedSize}`;
      const existingSize = sizeCounts.get(label);
      if (existingSize) {
        existingSize.count += 1;
      } else {
        sizeCounts.set(label, { rawSize: normalizedSize, label, count: 1 });
      }
    } else if (rawName || (m?.notes || '').trim()) {
      missingSizeCount += 1;
      missingSizeMembers.push({
        id: memberId,
        index: idx,
        displayIndex: idx + 1,
        name: rawName || `الخريج #${idx + 1}`,
      });
    }
  });

  const duplicateNames: string[] = [];
  for (const info of dupCounts.values()) {
    if (info.count > 1) {
      duplicateNames.push(info.raw);
    }
  }

  const sizeEntries = Array.from(sizeCounts.values());
  const summaryParts = sizeEntries.map((entry) => `${entry.label}: ${entry.count}`);
  if (missingSizeCount > 0) {
    summaryParts.push(`لم يكتمل مقاسهم: ${missingSizeCount}`);
  }

  return {
    completedCount,
    duplicateNames,
    sizeEntries,
    missingSizeCount,
    missingSizeMembers,
    missingSizeNamesText: missingSizeMembers.map((m) => `#${m.displayIndex} ${m.name}`).join('، '),
    embroideryListText: namesOrdered.join('\n'),
    sizesSummaryText: summaryParts.join('، '),
  };
}

/**
 * Clones a graduate's tailoring specifications (size, notes, cap size, quantity),
 * inserting the duplicated member immediately after the source member.
 * By default, clears `name` to empty string so the newly created graduate is
 * immediately ready for their unique name and does not trigger duplicate name warnings.
 */
export function duplicateGraduationMember(
  members: GraduationMember[],
  targetKey: string,
  generateId: () => string = () => `gm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  options: { clearName?: boolean } = { clearName: true }
): GraduationMember[] {
  const targetIndex = members.findIndex((m, idx) => (m.id || `gm-${idx}`) === targetKey);
  if (targetIndex === -1) return members;
  const source = members[targetIndex];
  const duplicated: GraduationMember = {
    ...source,
    id: generateId(),
    name: options.clearName ? '' : (source.name || ''),
    sizeOrHeight: source.sizeOrHeight || '',
    notes: source.notes || '',
  };
  const next = [...members];
  next.splice(targetIndex + 1, 0, duplicated);
  return next;
}
export interface ParsedWhatsAppMember {
  name: string;
  sizeOrHeight: string;
  notes: string;
}

export function normalizeArabicDigits(str: string): string {
  if (!str) return '';
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  let res = str;
  arabicDigits.forEach((d, i) => {
    res = res.split(d).join(String(i));
  });
  return res;
}

/**
 * Normalizes digits (converting Eastern Arabic-Indic numerals ٠-٩ to 0-9)
 * and uppercase letter sizes (s, m, l, xl, xxl, 2xl).
 */
export function normalizeSizeToken(token: string): string {
  if (!token) return '';
  const trimmed = normalizeArabicDigits(token.trim());
  if (/^[a-zA-Z0-9]+$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return trimmed;
}

/**
 * Validates if a token is a legitimate garment size or height:
 * - 3-digit student height in centimeters: 100 - 220 cm (e.g. 170, 175, 165, 180)
 * - 2-digit traditional robe length in inches: 38 - 70 (e.g. 52, 54, 56, 58, 60)
 * - Standard letter sizes: S, M, L, XL, XXL, 2XL, 3XL, 4XL, 5XL
 */
export function isValidSizeToken(token: string): boolean {
  if (!token) return false;
  const normalized = normalizeSizeToken(token);
  if (/^\d{2,3}$/.test(normalized)) {
    const num = Number(normalized);
    return (num >= 38 && num <= 70) || (num >= 100 && num <= 220);
  }
  if (/^([SMLX]{1,4}|[2-5]XL)$/i.test(normalized)) {
    return true;
  }
  return false;
}

/**
 * Extracts size and remaining note from an inline string or parenthetical expression.
 * Handles both 3-digit heights (170, 175, 165) and 2-digit thobe sizes (56, 58) as well as letter sizes.
 */
export function extractSizeFromString(input: string): { size: string; remainingNote: string } {
  if (!input) return { size: '', remainingNote: '' };
  const trimmed = input.trim();
  const normalized = normalizeArabicDigits(trimmed);

  // Pattern A: Explicit prefix "مقاس 170" or "طول 170" or "الطول 175 سم" or "مقاس XL"
  const explicitMatch = normalized.match(
    /(?:مقاس|طول|الطول)\s*[:\-]?\s*([0-9]{2,3}|[sSmMlLxX]{1,4}|[2-5][xX][lL])(?:\s*(?:سم|cm|إنش|انش))?/i
  );
  if (explicitMatch) {
    const candidate = normalizeSizeToken(explicitMatch[1]);
    if (isValidSizeToken(candidate)) {
      const matchText = explicitMatch[0];
      const escaped = matchText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      let remaining = trimmed.replace(new RegExp(escaped, 'i'), '');
      if (remaining === trimmed) {
        remaining = normalized.replace(matchText, '');
      }
      remaining = remaining.replace(/^[\,\،\-\/\:\|\s]+|[\,\،\-\/\:\|\s]+$/g, '').trim();
      return { size: candidate, remainingNote: remaining };
    }
  }

  // Pattern B: Size with explicit unit, e.g. "170 سم", "175سم", "170cm", "58 إنش"
  const unitMatch = normalized.match(
    /(?:^|[^\d])([0-9]{2,3})\s*(?:سم|cm|إنش|انش)(?:$|[^\d])/i
  );
  if (unitMatch) {
    const candidate = normalizeSizeToken(unitMatch[1]);
    if (isValidSizeToken(candidate)) {
      const matchText = unitMatch[0].trim();
      const remaining = normalized
        .replace(matchText, '')
        .replace(/^[\,\،\-\/\:\|\s]+|[\,\،\-\/\:\|\s]+$/g, '')
        .trim();
      return { size: candidate, remainingNote: remaining };
    }
  }

  // Pattern C: Bare 3-digit height in cm (100 - 220), e.g. "170", "175", "165"
  const heightMatch = normalized.match(/(?:^|[^\d])([0-9]{3})(?:$|[^\d])/);
  if (heightMatch) {
    const candidate = heightMatch[1];
    const num = Number(candidate);
    if (num >= 100 && num <= 220) {
      const remaining = normalized
        .replace(candidate, '')
        .replace(/^[\,\،\-\/\:\|\s]+|[\,\،\-\/\:\|\s]+$/g, '')
        .trim();
      return { size: candidate, remainingNote: remaining };
    }
  }

  // Pattern D: Bare 2-digit garment number in inches (38 - 70), e.g. "56", "58"
  const numberMatch = normalized.match(/(?:^|[^\d])([0-9]{2})(?:$|[^\d])/);
  if (numberMatch) {
    const candidate = numberMatch[1];
    const num = Number(candidate);
    if (num >= 38 && num <= 70) {
      const remaining = normalized
        .replace(candidate, '')
        .replace(/^[\,\،\-\/\:\|\s]+|[\,\،\-\/\:\|\s]+$/g, '')
        .trim();
      return { size: candidate, remainingNote: remaining };
    }
  }

  // Pattern E: Letter sizes (S, M, L, XL, XXL, 2XL, 3XL, 4XL, 5XL)
  const letterMatch = normalized.match(/\b([sSmMlLxX]{1,4}|[2-5][xX][lL])\b/);
  if (letterMatch) {
    const size = normalizeSizeToken(letterMatch[1]);
    const remaining = normalized
      .replace(letterMatch[0], '')
      .replace(/^[\,\،\-\/\:\|\s]+|[\,\،\-\/\:\|\s]+$/g, '')
      .trim();
    return { size, remainingNote: remaining };
  }

  return { size: '', remainingNote: trimmed };
}

function isNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (trimmed.endsWith(':') || trimmed.endsWith('：')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;

  const noiseKeywords = [
    'السلام عليكم',
    'صباح الخير',
    'مساء الخير',
    'قائمة',
    'كشف',
    'دفعة',
    'اسماء',
    'أسماء',
    'شكرا',
    'شكراً',
    'يعطيك العافية',
    'الله يعافيك',
    'تحياتي',
    'ملاحظة',
    'ملاحظات',
    'تفضل',
    'مرفق',
    'أرجو',
    'ارجو',
    'بالتوفيق',
  ];

  for (const kw of noiseKeywords) {
    if (trimmed.startsWith(kw)) return true;
  }

  // Conversational phrases like "هذي أسماء دفعة..." or "شكراً لكم يا غالي"
  if (/^(هذي|هذه|تفضل|أهلاً|اهلاً|مرحبا|مرحباً)\s+/i.test(trimmed)) return true;
  if (/^شكراً\s+|^شكرا\s+/i.test(trimmed)) return true;
  if (trimmed.includes('دفعة') && trimmed.includes('أسماء') && trimmed.length < 50) return true;

  return false;
}

/**
 * Parses raw WhatsApp / clipboard text of student names into structured graduation members.
 * Handles numbered lines, bulleted lines, inline sizes (e.g. 170, 175, 56, XL), inline notes,
 * and ignores common WhatsApp greeting/header lines.
 */
export function parseWhatsAppGraduationList(
  rawText: string,
  defaultSize: string = ''
): ParsedWhatsAppMember[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText.split(/[\r\n;]+/);
  const results: ParsedWhatsAppMember[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const isNumbered = /^([0-9\u0660-\u0669]+[\.\-\)\:\]]|\([0-9\u0660-\u0669]+\)|\[[0-9\u0660-\u0669]+\])/.test(line);
    let cleanedLine = line
      .replace(/^([0-9\u0660-\u0669]+[\.\-\)\:\]]|\([0-9\u0660-\u0669]+\)|\[[0-9\u0660-\u0669]+\])\s*/, '')
      .replace(/^[•\-\*\–\—\>]\s*/, '')
      .trim();

    if (!cleanedLine) continue;

    // Filter out chat headers or conversational messages if line isn't explicitly numbered
    if (!isNumbered) {
      if (isNoiseLine(cleanedLine)) {
        continue;
      }
      if (cleanedLine.length > 70) {
        continue;
      }
    }

    let name = cleanedLine;
    let sizeOrHeight = defaultSize.trim();
    let notes = '';

    // 1. Check parenthetical specifications: e.g. "سلطان العتيبي (مقاس 170) - كم ملكي" or "(175)"
    const parenMatch = name.match(/\(([^)]+)\)/);
    if (parenMatch) {
      const inside = parenMatch[1].trim();
      const extracted = extractSizeFromString(inside);
      if (extracted.size) {
        sizeOrHeight = extracted.size;
      }
      if (extracted.remainingNote) {
        notes = notes ? `${notes}، ${extracted.remainingNote}` : extracted.remainingNote;
      } else if (!extracted.size) {
        notes = notes ? `${notes}، ${inside}` : inside;
      }
      name = name.replace(parenMatch[0], ' ').trim();
    }

    // 2. Check suffix delimiters: e.g. " - 170", " - 175 سم", " - مقاس 170", " / L", " : 58", " | 170", " 170"
    const suffixMatch = name.match(
      /[\s\-\/\:\|]+(?:(?:مقاس|طول|الطول)\s*[:\-]?\s*)?([0-9\u0660-\u0669]{2,3}|[sSmMlLxX]{1,4}|[2-5][xX][lL])(?:\s*(?:سم|cm|إنش|انش))?(\s*[\-\/\:]\s*(.*))?$/i
    );
    if (suffixMatch) {
      const rawCandidate = normalizeSizeToken(suffixMatch[1]);
      if (isValidSizeToken(rawCandidate)) {
        sizeOrHeight = rawCandidate;
        if (suffixMatch[2]) {
          const extra = suffixMatch[2].replace(/^[\s\-\/\:]+/, '').trim();
          if (extra) {
            notes = notes ? `${notes}، ${extra}` : extra;
          }
        }
        name = name.substring(0, suffixMatch.index).trim();
      }
    }

    // 3. Check for explicit "مقاس 170" or "طول 170" inside the line if size not found yet
    if (!sizeOrHeight || sizeOrHeight === defaultSize.trim()) {
      const explicitMatch = name.match(
        /(?:مقاس|طول|الطول)\s*[:\-]?\s*([0-9\u0660-\u0669]{2,3}|[sSmMlLxX]{1,4}|[2-5][xX][lL])(?:\s*(?:سم|cm|إنش|انش))?/i
      );
      if (explicitMatch) {
        const rawCandidate = normalizeSizeToken(explicitMatch[1]);
        if (isValidSizeToken(rawCandidate)) {
          sizeOrHeight = rawCandidate;
          name = name.replace(explicitMatch[0], ' ').trim();
        }
      }
    }

    // 4. Check if there is a trailing note separated by dash/colon/slash, e.g. "سلطان بن فهد الراجحي - كم ملكي"
    const separatorMatch = name.match(/\s+[\-\:\/\|]\s+(.*)$/);
    if (separatorMatch) {
      let extraNote = separatorMatch[1].trim();
      // If we still don't have a size, check if this trailing segment contains a size
      if (!sizeOrHeight || sizeOrHeight === defaultSize.trim()) {
        const extracted = extractSizeFromString(extraNote);
        if (extracted.size) {
          sizeOrHeight = extracted.size;
          extraNote = extracted.remainingNote;
        }
      }
      if (extraNote) {
        notes = notes ? `${notes}، ${extraNote}` : extraNote;
      }
      name = name.substring(0, separatorMatch.index).trim();
    }

    // Strip trailing/leading punctuation
    name = name.replace(/[\,\،\-\/\:\|\.\;]+$/, '').replace(/^[\,\،\-\/\:\|\.\;]+/, '').trim();

    if (name.length >= 2) {
      results.push({
        name,
        sizeOrHeight,
        notes,
      });
    }
  }

  return results;
}
