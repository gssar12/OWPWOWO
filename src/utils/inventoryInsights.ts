import {
  FabricSeason,
  FabricUnit,
  InventoryFabric,
  Order,
} from '../types';
import {
  formatFabricColorBadgeText,
  getFabricColorAllocationSummary,
  roundQty,
} from './fabricColors';
import { ThobeStockMovement } from './thobeInventoryStorage';
import { GarmentVectorType } from '../components/ui/AtelierCraftVectors';

export const FABRIC_UNIT_LABELS: Record<FabricUnit, string> = {
  meter: 'متر',
  yard: 'ياردة',
  roll: 'طاقة / لفة',
  piece: 'قطعة',
};

export const FABRIC_UNIT_SHORT_LABELS: Record<FabricUnit, string> = {
  meter: 'م',
  yard: 'ي',
  roll: 'لفة',
  piece: 'قطعة',
};

export const FABRIC_SEASON_LABELS: Record<FabricSeason, string> = {
  summer: 'صيفي',
  winter: 'شتوي',
  all_season: 'طوال العام',
};

export interface GarmentYieldEstimate {
  id: Exclude<GarmentVectorType, 'combined'>;
  label: string;
  metersPerPiece: number;
  count: number;
}

export interface FabricValuationMetrics {
  costTotal: number | null;
  retailTotal: number | null;
  unitProfit: number | null;
  marginPct: number | null;
}

export interface FabricReorderSuggestion {
  needsReorder: boolean;
  isOut: boolean;
  targetStock: number;
  suggestedAddQty: number;
  estimatedCost: number | null;
}

export interface FabricUsageStats {
  totalOrdersCount: number;
  activeOrdersCount: number;
  deliveredOrdersCount: number;
  totalOrdersConsumedQty: number;
  linkedOrders: Order[];
  lastMovement?: ThobeStockMovement;
  totalMovementsCount: number;
  recentMovements: ThobeStockMovement[];
}

const GARMENT_BASE_METERS: ReadonlyArray<{
  id: Exclude<GarmentVectorType, 'combined'>;
  label: string;
  meters: number;
}> = [
  { id: 'thobe', label: 'ثوب', meters: 3.5 },
  { id: 'shirt', label: 'قميص', meters: 2.0 },
  { id: 'pants', label: 'بنطال', meters: 1.5 },
  { id: 'suit', label: 'بدلة', meters: 3.2 },
  { id: 'yalak', label: 'يلق / سديري', meters: 2.2 },
];

/**
 * Converts available stock into approximate linear meters for cutting-capacity estimation.
 */
export function getFabricMetersEquivalent(
  fabric: Pick<InventoryFabric, 'quantity' | 'unit'>
): { meters: number; isApproximate: boolean } {
  const qty = Math.max(0, Number(fabric.quantity) || 0);
  switch (fabric.unit) {
    case 'meter':
      return { meters: qty, isApproximate: false };
    case 'yard':
      return { meters: roundQty(qty * 0.9144), isApproximate: false };
    case 'roll':
      return { meters: roundQty(qty * 25), isApproximate: true };
    case 'piece':
      return { meters: roundQty(qty * 3.5), isApproximate: true };
    default:
      return { meters: qty, isApproximate: true };
  }
}

/**
 * Estimates how many garments of each tailoring type can be cut from current stock,
 * applying a mild allowance factor when the roll width is narrower than standard (130 cm).
 */
export function getFabricCuttingYield(
  fabric: Pick<InventoryFabric, 'quantity' | 'unit' | 'fabricWidthCm'>
): {
  metersAvailable: number;
  isApproximate: boolean;
  isNarrowWidth: boolean;
  items: GarmentYieldEstimate[];
} {
  const { meters, isApproximate } = getFabricMetersEquivalent(fabric);
  const width = Number(fabric.fabricWidthCm) || 0;
  const isNarrowWidth = width > 0 && width < 130;
  const widthFactor = isNarrowWidth ? 1.15 : 1;

  const items: GarmentYieldEstimate[] = GARMENT_BASE_METERS.map((g) => {
    const req = parseFloat((g.meters * widthFactor).toFixed(2));
    const count = meters >= req ? Math.floor(meters / req) : 0;
    return {
      id: g.id,
      label: g.label,
      metersPerPiece: req,
      count,
    };
  });

  return {
    metersAvailable: meters,
    isApproximate,
    isNarrowWidth,
    items,
  };
}

/**
 * Computes purchase valuation, retail valuation, and unit margin when prices exist.
 */
export function getFabricValuation(
  fabric: Pick<InventoryFabric, 'quantity' | 'purchasePrice' | 'sellingPrice'>
): FabricValuationMetrics {
  const qty = Math.max(0, Number(fabric.quantity) || 0);
  const cost =
    fabric.purchasePrice !== undefined && Number.isFinite(Number(fabric.purchasePrice))
      ? Math.max(0, Number(fabric.purchasePrice))
      : null;
  const sell =
    fabric.sellingPrice !== undefined && Number.isFinite(Number(fabric.sellingPrice))
      ? Math.max(0, Number(fabric.sellingPrice))
      : null;

  const costTotal = cost !== null ? Math.round(qty * cost) : null;
  const retailTotal = sell !== null ? Math.round(qty * sell) : null;
  const unitProfit = cost !== null && sell !== null ? parseFloat((sell - cost).toFixed(2)) : null;
  const marginPct =
    cost !== null && sell !== null && sell > 0
      ? Math.round(((sell - cost) / sell) * 100)
      : null;

  return { costTotal, retailTotal, unitProfit, marginPct };
}

/**
 * Computes recommended reorder quantity & estimated restock cost when below threshold.
 */
export function getFabricReorderSuggestion(
  fabric: Pick<InventoryFabric, 'quantity' | 'minAlertThreshold' | 'purchasePrice'>
): FabricReorderSuggestion {
  const qty = Math.max(0, Number(fabric.quantity) || 0);
  const threshold = Math.max(0, Number(fabric.minAlertThreshold) || 0);
  const isOut = qty === 0;
  const needsReorder = qty <= threshold;

  const targetStock = Math.max(threshold * 3, threshold + 15, 25);
  const suggestedAddQty = needsReorder ? roundQty(Math.max(1, targetStock - qty)) : 0;
  const unitCost =
    fabric.purchasePrice !== undefined && Number.isFinite(Number(fabric.purchasePrice))
      ? Math.max(0, Number(fabric.purchasePrice))
      : null;
  const estimatedCost =
    needsReorder && unitCost !== null ? Math.round(suggestedAddQty * unitCost) : null;

  return {
    needsReorder,
    isOut,
    targetStock,
    suggestedAddQty,
    estimatedCost,
  };
}

function getOrderLinkedQuantityForFabric(order: Order, fabricId: string): number {
  let total = 0;
  if (order.fabricSource === 'inventory' && order.inventoryFabricId === fabricId) {
    total += Number(order.inventoryUsedQuantity ?? order.fabricMeters ?? 0) || 0;
  }
  if (order.suitDetails) {
    const pieces = [
      order.suitDetails.jacket,
      order.suitDetails.pants,
      order.suitDetails.vest,
    ];
    for (const piece of pieces) {
      if (piece && piece.fabricSource === 'inventory' && piece.inventoryFabricId === fabricId) {
        total += Number(piece.fabricMeters ?? 0) || 0;
      }
    }
  }
  return roundQty(total);
}

function orderUsesFabric(order: Order, fabricId: string): boolean {
  if (!order || !fabricId) return false;
  if (order.fabricSource === 'inventory' && order.inventoryFabricId === fabricId) return true;
  if (order.suitDetails) {
    const { jacket, pants, vest } = order.suitDetails;
    if (jacket?.fabricSource === 'inventory' && jacket.inventoryFabricId === fabricId) return true;
    if (pants?.fabricSource === 'inventory' && pants.inventoryFabricId === fabricId) return true;
    if (vest?.fabricSource === 'inventory' && vest.inventoryFabricId === fabricId) return true;
  }
  return false;
}

/**
 * Indexes linked customer orders and recent movements per fabric ID for fast card/table/detail lookup.
 */
export function buildFabricUsageIndex(
  fabrics: InventoryFabric[],
  orders: Order[],
  movements: ThobeStockMovement[]
): Map<string, FabricUsageStats> {
  const index = new Map<string, FabricUsageStats>();
  for (const fab of fabrics) {
    index.set(fab.id, {
      totalOrdersCount: 0,
      activeOrdersCount: 0,
      deliveredOrdersCount: 0,
      totalOrdersConsumedQty: 0,
      linkedOrders: [],
      lastMovement: undefined,
      totalMovementsCount: 0,
      recentMovements: [],
    });
  }

  for (const order of orders) {
    if (!order || order.status === 'cancelled') continue;
    for (const fab of fabrics) {
      if (!orderUsesFabric(order, fab.id)) continue;
      const entry = index.get(fab.id);
      if (!entry) continue;
      entry.totalOrdersCount += 1;
      if (order.status === 'delivered') entry.deliveredOrdersCount += 1;
      else entry.activeOrdersCount += 1;
      entry.totalOrdersConsumedQty = roundQty(
        entry.totalOrdersConsumedQty + getOrderLinkedQuantityForFabric(order, fab.id)
      );
      entry.linkedOrders.push(order);
    }
  }

  for (const entry of index.values()) {
    entry.linkedOrders.sort((a, b) =>
      String(b.receivedDate || b.createdAt || '').localeCompare(
        String(a.receivedDate || a.createdAt || '')
      )
    );
  }

  for (const mov of movements) {
    const entry = index.get(mov.fabricId);
    if (!entry) continue;
    entry.totalMovementsCount += 1;
    if (!entry.lastMovement) {
      entry.lastMovement = mov;
    }
    if (entry.recentMovements.length < 8) {
      entry.recentMovements.push(mov);
    }
  }

  for (const entry of index.values()) {
    entry.recentMovements.reverse();
  }

  return index;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const neutralized =
    str && !/^-\d+(\.\d+)?$/.test(str) && /^[=+\-@\t\r]/.test(str)
      ? `'${str}`
      : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildInventoryCsvContent({
  fabrics,
  usageIndex,
  currencySymbol,
}: {
  fabrics: InventoryFabric[];
  usageIndex: Map<string, FabricUsageStats>;
  currencySymbol: string;
}): string {
  const headers = [
    'كود الصنف',
    'اسم القماش',
    'التصنيف',
    'الموسم',
    'بلد المنشأ',
    'الخامة / التركيب',
    'عرض الطاقة (سم)',
    'الألوان / اللون الأساسي',
    'نمط تتبع الألوان',
    'الكمية المتوفرة',
    'الوحدة',
    'حد التنبيه',
    'حالة المخزون',
    `سعر الشراء (${currencySymbol})`,
    `سعر البيع (${currencySymbol})`,
    `قيمة التكلفة (${currencySymbol})`,
    'الطلبات المرتبطة',
    'المورد',
    'مكان التخزين / الرف',
    'آخر جرد',
    'ملاحظات',
  ];

  const rows = fabrics.map((f) => {
    const alloc = getFabricColorAllocationSummary(f);
    const valuation = getFabricValuation(f);
    const usage = usageIndex.get(f.id);
    const statusText =
      f.quantity === 0 ? 'نفد' : f.quantity <= f.minAlertThreshold ? 'منخفض' : 'متوفر';
    const modeText =
      alloc.mode === 'per_color'
        ? 'ألوان بكميات تفصيلية'
        : alloc.mode === 'total_only'
        ? 'ألوان بدون كميات'
        : 'لون واحد';
    return [
      f.skuCode || '',
      f.name,
      f.category || '',
      f.season ? FABRIC_SEASON_LABELS[f.season] : '',
      f.originCountry || '',
      f.composition || '',
      f.fabricWidthCm ?? '',
      formatFabricColorBadgeText(f),
      modeText,
      f.quantity,
      FABRIC_UNIT_LABELS[f.unit] || f.unit,
      f.minAlertThreshold,
      statusText,
      f.purchasePrice ?? '',
      f.sellingPrice ?? '',
      valuation.costTotal ?? '',
      usage?.totalOrdersCount ?? 0,
      f.supplierName || '',
      f.location || '',
      f.lastInventoryDate || '',
      f.notes || '',
    ].map(escapeCsvCell);
  });

  return '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}

export function downloadInventoryCsv({
  fabrics,
  usageIndex,
  currencySymbol,
  workshopName,
}: {
  fabrics: InventoryFabric[];
  usageIndex: Map<string, FabricUsageStats>;
  currencySymbol: string;
  workshopName?: string;
}): void {
  const csv = buildInventoryCsvContent({ fabrics, usageIndex, currencySymbol });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  const cleanShop = (workshopName || 'ghorzah').replace(/[^\u0600-\u06FFa-zA-Z0-9_-]/g, '_');
  link.href = url;
  link.download = `inventory-${cleanShop}-${datePart}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export interface TextileCraftGuidance {
  weaveTitle: string;
  drapeNote: string;
  ironingNote: string;
  needleNote: string;
}

export function getTextileCraftGuidance(
  fabric: Pick<InventoryFabric, 'category' | 'composition' | 'season' | 'fabricWidthCm'>
): TextileCraftGuidance {
  const hay = `${fabric.category || ''} ${fabric.composition || ''}`.toLowerCase();
  const isNarrow = Boolean(fabric.fabricWidthCm && fabric.fabricWidthCm < 130);

  if (hay.includes('صوف') || hay.includes('جوخ') || hay.includes('كشمير') || fabric.season === 'winter') {
    return {
      weaveTitle: 'نسيج شتوي متماسك',
      drapeNote: isNarrow ? 'عرض ضيق — يُراعى مطابقة خطوط النسج عند القص (+15%)' : 'ثبات عالٍ للكتف والصدر مع قصّة واقفة',
      ironingNote: 'كي بالبخار غير المباشر مع قطعة حماية قطنية',
      needleNote: 'إبرة مقاس 80/12 – 90/14 وخيط حريري متوسط السماكة',
    };
  }
  if (hay.includes('كتان') || hay.includes('قطن') || hay.includes('لينن')) {
    return {
      weaveTitle: 'ألياف طبيعية مسامية',
      drapeNote: 'يُنصح بترك سماحية غسيل أولي (1.5 – 2.5%) في الطول والكم',
      ironingNote: 'كي على درجة متوسطة مع رذاذ ماء قبل القص',
      needleNote: 'إبرة مقاس 75/11 حادة لغرزة نظيفة بدون شد',
    };
  }
  if (hay.includes('حرير') || hay.includes('سلك') || hay.includes('سميراميس') || hay.includes('تترون')) {
    return {
      weaveTitle: 'انسيابية حريرية ناعمة',
      drapeNote: isNarrow ? 'عرض ضيق — التثبيت بدبابيس دقيقة لمنع الانزلاق' : 'طايح مرن يناسب التفصيل الرسمي واليومي',
      ironingNote: 'كي على حرارة منخفضة مع حشوة ياقات خفيفة',
      needleNote: 'إبرة دقيقة 70/10 لمنع تنسيل الخيوط',
    };
  }
  return {
    weaveTitle: 'نسيج تويل متوازن',
    drapeNote: isNarrow ? 'عرض ضيق (< 130 سم) — يُنصح بزيادة الأمتار التقديرية' : 'توازن ممتاز في القص والثبات للارتداء اليومي',
    ironingNote: 'كي بخار متوسط الحرارة وتثبيت الحشوة بالتدريج',
    needleNote: 'إبرة قياسية 75/11 بشد خيط متوازن',
  };
}

export interface RackLocationSummary {
  location: string;
  count: number;
  totalMeters: number;
  lowCount: number;
  outCount: number;
  costValue: number;
}

export function buildLocationRackSummary(fabrics: InventoryFabric[]): RackLocationSummary[] {
  const byLoc = new Map<string, RackLocationSummary>();
  for (const f of fabrics) {
    const loc = f.location?.trim();
    if (!loc) continue;
    const cur = byLoc.get(loc) || {
      location: loc,
      count: 0,
      totalMeters: 0,
      lowCount: 0,
      outCount: 0,
      costValue: 0,
    };
    cur.count += 1;
    const eq = getFabricMetersEquivalent(f);
    cur.totalMeters = roundQty(cur.totalMeters + eq.meters);
    if (f.quantity === 0) cur.outCount += 1;
    else if (f.quantity <= f.minAlertThreshold) cur.lowCount += 1;
    if (f.purchasePrice) cur.costValue += Math.round(f.quantity * f.purchasePrice);
    byLoc.set(loc, cur);
  }
  return Array.from(byLoc.values()).sort((a, b) => b.count - a.count);
}

export function buildSupplierReorderText(
  fabrics: InventoryFabric[],
  currencySymbol: string,
  workshopName?: string
): string {
  const lowItems = fabrics.filter((f) => f.quantity <= f.minAlertThreshold);
  if (lowItems.length === 0) return '';

  const header = `طلب توريد أقمشة — ${workshopName || 'المشغل'}\nالتاريخ: ${new Date().toISOString().slice(0, 10)}\n${'—'.repeat(28)}`;
  let totalEstCost = 0;

  const lines = lowItems.map((f, idx) => {
    const re = getFabricReorderSuggestion(f);
    const unitLabel = FABRIC_UNIT_SHORT_LABELS[f.unit] || f.unit;
    if (re.estimatedCost) totalEstCost += re.estimatedCost;
    const details = [
      f.skuCode ? `#${f.skuCode}` : null,
      formatFabricColorBadgeText(f),
      f.supplierName ? `المورد: ${f.supplierName}` : null,
      f.location ? `رف: ${f.location}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    return `${idx + 1}. ${f.name} (${details})\n   الحالي: ${f.quantity} ${unitLabel} · المطلوب: +${re.suggestedAddQty} ${unitLabel}${
      re.estimatedCost ? ` (~${re.estimatedCost.toLocaleString('en-US')} ${currencySymbol})` : ''
    }`;
  });

  const footer =
    totalEstCost > 0
      ? `\n${'—'.repeat(28)}\nالتكلفة التقديرية الإجمالية: ~${totalEstCost.toLocaleString('en-US')} ${currencySymbol}`
      : '';

  return `${header}\n${lines.join('\n')}${footer}`;
}

export interface OffcutSuggestion {
  leftoverMeters: number;
  canCutLabel: string;
  fittingGarments: Array<{ id: Exclude<GarmentVectorType, 'combined'>; label: string; count: number }>;
  isRemnant: boolean;
}

export function getOffcutRecommendation(
  leftoverMeters: number,
  fabricWidthCm?: number
): OffcutSuggestion {
  const safeLeft = Math.max(0, roundQty(leftoverMeters));
  if (safeLeft <= 0.05) {
    return {
      leftoverMeters: 0,
      canCutLabel: 'استهلاك كامل بدون فضلة',
      fittingGarments: [],
      isRemnant: false,
    };
  }

  const widthFactor = fabricWidthCm && fabricWidthCm > 0 && fabricWidthCm < 130 ? 1.15 : 1;
  const fittingGarments = GARMENT_BASE_METERS.map((g) => {
    const req = g.meters * widthFactor;
    const count = safeLeft >= req ? Math.floor(safeLeft / req) : 0;
    return { id: g.id, label: g.label, count };
  }).filter((g) => g.count > 0);

  if (fittingGarments.length > 0) {
    const top = fittingGarments
      .slice(0, 2)
      .map((g) => `${g.count} ${g.label}`)
      .join(' أو ');
    return {
      leftoverMeters: safeLeft,
      canCutLabel: `الفضلة تكفي لـ ${top}`,
      fittingGarments,
      isRemnant: false,
    };
  }

  return {
    leftoverMeters: safeLeft,
    canCutLabel:
      safeLeft >= 0.7
        ? 'فضلة مناسبة للياقات والأساور والبطانة'
        : 'فضلة عينة / ترقيع دقيقة',
    fittingGarments: [],
    isRemnant: true,
  };
}

export interface SeasonBreakdownItem {
  season: FabricSeason;
  label: string;
  count: number;
  totalMeters: number;
  sharePct: number;
}

export function buildSeasonBreakdown(fabrics: InventoryFabric[]): SeasonBreakdownItem[] {
  const seasons: FabricSeason[] = ['summer', 'winter', 'all_season'];
  const total = fabrics.length;
  return seasons
    .map((season) => {
      const matched = fabrics.filter((f) => f.season === season);
      const totalMeters = matched.reduce((acc, f) => roundQty(acc + getFabricMetersEquivalent(f).meters), 0);
      return {
        season,
        label: FABRIC_SEASON_LABELS[season],
        count: matched.length,
        totalMeters,
        sharePct: total > 0 ? Math.round((matched.length / total) * 100) : 0,
      };
    })
    .filter((s) => s.count > 0);
}

export interface SupplierSummaryItem {
  supplierName: string;
  count: number;
  totalMeters: number;
  lowCount: number;
  costValue: number;
}

export function buildSupplierSummary(fabrics: InventoryFabric[]): SupplierSummaryItem[] {
  const bySup = new Map<string, SupplierSummaryItem>();
  for (const f of fabrics) {
    const sup = f.supplierName?.trim();
    if (!sup) continue;
    const cur = bySup.get(sup) || {
      supplierName: sup,
      count: 0,
      totalMeters: 0,
      lowCount: 0,
      costValue: 0,
    };
    cur.count += 1;
    cur.totalMeters = roundQty(cur.totalMeters + getFabricMetersEquivalent(f).meters);
    if (f.quantity <= f.minAlertThreshold) cur.lowCount += 1;
    if (f.purchasePrice) cur.costValue += Math.round(f.quantity * f.purchasePrice);
    bySup.set(sup, cur);
  }
  return Array.from(bySup.values()).sort((a, b) => b.count - a.count);
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildFabricBoltTagSvg({
  fabric,
  workshopName,
  currencySymbol,
}: {
  fabric: InventoryFabric;
  workshopName?: string;
  currencySymbol: string;
}): string {
  const unitShort = FABRIC_UNIT_SHORT_LABELS[fabric.unit] || fabric.unit;
  const shopTitle = escapeXml((workshopName || 'مشغل غرزة').slice(0, 32));
  const fabName = escapeXml(fabric.name.slice(0, 34));
  const meta = escapeXml(
    [
      fabric.category,
      fabric.season ? FABRIC_SEASON_LABELS[fabric.season] : null,
      fabric.originCountry,
      fabric.fabricWidthCm ? `عرض ${fabric.fabricWidthCm} سم` : null,
    ]
      .filter(Boolean)
      .join(' · ')
  );
  const comp = escapeXml(fabric.composition || 'نسيج تفصيل فاخر');
  const rack = escapeXml(fabric.location || 'مستودع رئيسي');
  const sku = escapeXml(fabric.skuCode || fabric.id.slice(-6).toUpperCase());
  const priceLine =
    fabric.sellingPrice !== undefined
      ? escapeXml(`${fabric.sellingPrice} ${currencySymbol} / ${unitShort}`)
      : escapeXml(`${fabric.quantity} ${unitShort}`);

  const visibleColors =
    Array.isArray(fabric.colors) && fabric.colors.length > 0
      ? fabric.colors.filter((c) => !c.isHidden).slice(0, 6)
      : [{ name: fabric.color || 'أساسي', colorHex: fabric.colorHex || '#D6C0A4' }];

  const swatchesSvg = visibleColors
    .map((c, idx) => {
      const cx = 420 - idx * 34;
      const fill = escapeXml(c.colorHex || '#E2E8F0');
      return `<circle cx="${cx}" cy="242" r="11" fill="${fill}" stroke="#9E4F1B" stroke-width="1.5"/>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="520" height="310" viewBox="0 0 520 310" direction="rtl">
  <defs>
    <linearGradient id="brass" x1="0" y1="0" x2="520" y2="310" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E5944D"/>
      <stop offset="50%" stop-color="#CC7233"/>
      <stop offset="100%" stop-color="#8F4314"/>
    </linearGradient>
    <pattern id="weave" width="12" height="12" patternUnits="userSpaceOnUse">
      <path d="M0 12L12 0" stroke="#9E4F1B" stroke-opacity="0.06" stroke-width="0.9"/>
    </pattern>
  </defs>
  <rect width="520" height="310" rx="22" fill="#F3EBD9"/>
  <rect width="520" height="310" rx="22" fill="url(#weave)"/>
  <rect x="12" y="12" width="496" height="286" rx="16" fill="none" stroke="url(#brass)" stroke-width="2"/>
  <rect x="18" y="18" width="484" height="274" rx="12" fill="none" stroke="#C9B99B" stroke-dasharray="4 3" stroke-width="1"/>
  <circle cx="44" cy="44" r="7" fill="#E6DBC7" stroke="#9E4F1B" stroke-width="1.5"/>
  <rect x="18" y="18" width="484" height="58" rx="12" fill="#11333B"/>
  <text x="480" y="47" text-anchor="start" fill="#F5C794" font-family="Cairo, Tajawal, sans-serif" font-size="14" font-weight="800">${shopTitle}</text>
  <text x="480" y="65" text-anchor="start" fill="#DCE5EC" font-family="Cairo, Tajawal, sans-serif" font-size="11">بطاقة تعريف طاقة القماش · مواصفات المشغل</text>
  <text x="72" y="53" text-anchor="end" fill="#F5C794" font-family="monospace" font-size="15" font-weight="700">#${sku}</text>
  <text x="476" y="114" text-anchor="start" fill="#111820" font-family="Cairo, Tajawal, sans-serif" font-size="22" font-weight="900">${fabName}</text>
  <text x="476" y="140" text-anchor="start" fill="#595246" font-family="Cairo, Tajawal, sans-serif" font-size="13" font-weight="600">${meta || comp}</text>
  <line x1="40" y1="158" x2="480" y2="158" stroke="#C9B99B" stroke-width="1" stroke-dasharray="3 3"/>
  <text x="476" y="185" text-anchor="start" fill="#763913" font-family="Cairo, Tajawal, sans-serif" font-size="11" font-weight="700">الخامة والنسج</text>
  <text x="476" y="205" text-anchor="start" fill="#171C20" font-family="Cairo, Tajawal, sans-serif" font-size="14" font-weight="800">${comp}</text>
  <text x="240" y="185" text-anchor="start" fill="#763913" font-family="Cairo, Tajawal, sans-serif" font-size="11" font-weight="700">الرف / المستودع</text>
  <text x="240" y="205" text-anchor="start" fill="#171C20" font-family="Cairo, Tajawal, sans-serif" font-size="14" font-weight="800">${rack}</text>
  <text x="476" y="247" text-anchor="start" fill="#763913" font-family="Cairo, Tajawal, sans-serif" font-size="12" font-weight="800">الدرجات:</text>
  ${swatchesSvg}
  <text x="44" y="248" text-anchor="end" fill="#154A52" font-family="Cairo, Tajawal, sans-serif" font-size="16" font-weight="900">${priceLine}</text>
  <text x="260" y="280" text-anchor="middle" fill="#857862" font-family="Cairo, Tajawal, sans-serif" font-size="10">الرصيد عند الطباعة: ${fabric.quantity} ${escapeXml(unitShort)} · حد التنبيه: ${fabric.minAlertThreshold} ${escapeXml(unitShort)}</text>
</svg>`;
}

export function downloadFabricBoltTagSvg({
  fabric,
  workshopName,
  currencySymbol,
}: {
  fabric: InventoryFabric;
  workshopName?: string;
  currencySymbol: string;
}): void {
  const svg = buildFabricBoltTagSvg({ fabric, workshopName, currencySymbol });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const cleanSku = (fabric.skuCode || fabric.name || 'fabric')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9_-]/g, '_')
    .slice(0, 40);
  link.href = url;
  link.download = `fabric-tag-${cleanSku}.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
