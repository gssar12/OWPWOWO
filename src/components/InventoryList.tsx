import React, { useState, useEffect, useMemo, useDeferredValue, useRef, useCallback, startTransition } from 'react';
import {
  Package,
  Plus,
  AlertTriangle,
  Check,
  Edit3,
  Trash2,
  ClipboardCheck,
  Layers,
  MapPin,
  Tag,
  History,
  RefreshCw,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  SlidersHorizontal,
  RotateCcw,
  Eye,
  EyeOff,
  Palette,
  Lock,
  Download,
  Store,
  Copy,
  Sun,
  ChevronLeft,
  ChevronDown,
  MoreHorizontal,
  Minus,
  Scissors,
  X,
  Printer,
} from 'lucide-react';
import {
  AppTab,
  InventoryFabric,
  FabricUnit,
  FabricSeason,
  FabricColorTrackingMode,
  Order,
  TailorShop,
  User,
  WorkshopType,
} from '../types';
import { getCurrencySymbol, formatNumber, formatMoney } from '../utils/currency';
import { copyTextToClipboard } from '../utils/clipboard';
import { normalizeArabicText, prepareSearchMatcher } from '../utils/searchUtils';
import { useProgressiveList } from '../utils/useProgressiveList';
import {
  applyOrdersQuickFilter,
  getInventoryTabState,
  setInventoryTabState,
} from '../utils/tabViewStateStore';
import { AnimatedCounter } from './ui/AnimatedCounter';
import { AtelierColorPicker } from './ui/AtelierColorPicker';
import {
  ThobeStockMovement,
  ThobeStockMovementType,
  THOBE_MOVEMENT_TYPE_CONFIG,
  getWorkshopThobeMovements,
  recordThobeFabricMovement,
  logThobeStockAdjustmentAudit,
} from '../utils/thobeInventoryStorage';
import {
  FabricWeaveTextureOverlay,
  getFabricWeaveLabel,
  resolveFabricWeaveKind,
} from '../utils/fabricTextureAssets';
import { DynamicFabricRollMeterSVG } from './ui/GhurzahAestheticArt';
import { getWorkshopAuditSessions } from '../utils/inventoryAuditStorage';
import { getWorkshopPurchases, getWorkshopSuppliers } from '../utils/workshopOperationsStorage';
import { getStoredFabrics, getStoredOrders } from '../utils/storage';
import {
  DraftFabricColorInput,
  findFabricColorMatch,
  formatFabricColorBadgeText,
  getFabricColorAllocationSummary,
  getLinkedOrdersForFabricColor,
  normalizeInventoryFabric,
  resolveFabricColorTrackingMode,
  roundQty,
  validateFabricColorsConfiguration,
} from '../utils/fabricColors';
import {
  FABRIC_SEASON_LABELS,
  buildFabricUsageIndex,
  buildLocationRackSummary,
  buildSeasonBreakdown,
  buildSupplierReorderText,
  buildSupplierSummary,
  downloadFabricBoltTagSvg,
  downloadInventoryCsv,
  getFabricCuttingYield,
  getFabricMetersEquivalent,
  getFabricReorderSuggestion,
  getFabricValuation,
} from '../utils/inventoryInsights';
import { toast } from './ui/ToastNotification';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import {
  SegmentedTabs,
  FilterToolbar,
  EmptyState,
  ModalShell,
  Button,
  OptionTile,
  SectionCard,
  Select,
  MoneyDisplay,
} from './ui/DesignSystem';
import {
  AtelierFabricBolt,
  AtelierTextileCrest,
  AtelierPrecisionDial,
  AtelierSilkThreadArc,
  inferTextileWeave,
} from './ui/AtelierCraftVectors';
import { FabricDetailModal } from './FabricDetailModal';
import { ShelfLabelsPreviewModal } from './ShelfLabelsPreviewModal';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import fabricVaultHeroImg from '../assets/images/ghurza_fabric_vault_4k_1798299654348.jpg';
import fabricEmptyAtelierImg from '../assets/images/ghurza_empty_atelier_4k_1798351353380.jpg';

const LazyInventoryAuditModal = lazyWithRetry(() =>
  import('./InventoryAuditModal').then(m => ({ default: m.InventoryAuditModal }))
);

interface InventoryListProps {
  fabrics: InventoryFabric[];
  orders?: Order[];
  shop?: TailorShop;
  workshopId?: string;
  workshopType?: WorkshopType;
  currentUser?: User | null;
  onAddFabric: (data: Omit<InventoryFabric, 'id' | 'createdAt' | 'updatedAt'>) => InventoryFabric;
  onUpdateFabric: (id: string, data: Partial<InventoryFabric>) => void;
  onDeleteFabric: (id: string) => void;
  onManualInventory: (id: string, count: number, notes?: string) => void;
  onRefreshData?: () => void;
  onNavigateTab?: (tab: AppTab) => void;
}

const UNIT_LABELS: Record<FabricUnit, string> = {
  meter: 'متر',
  yard: 'ياردة',
  roll: 'طاقة / لفة',
  piece: 'قطعة'
};

const UNIT_SHORT_LABELS: Record<FabricUnit, string> = {
  meter: 'م',
  yard: 'ي',
  roll: 'لفة',
  piece: 'قطعة'
};

const COMMON_COLORS = [
  { name: 'أبيض ناصع', hex: '#FFFFFF', border: true },
  { name: 'أبيض طبيعي', hex: '#FAF9F6', border: true },
  { name: 'سكري فاتح', hex: '#FDFBF7', border: true },
  { name: 'كريمي هادئ', hex: '#FFFBEA', border: true },
  { name: 'رمادي فاتح', hex: '#E2E8F0', border: false },
  { name: 'رمادي داكن', hex: '#64748B', border: false },
  { name: 'أسود فاحم', hex: '#0F172A', border: false },
  { name: 'كحلي ملكي', hex: '#1E3A8A', border: false },
  { name: 'بني عودي', hex: '#78350F', border: false },
  { name: 'بيج كلاسيك', hex: '#D6C0A4', border: false },
];

const getStockHealthRatio = (fabric: InventoryFabric): number => {
  if (fabric.quantity <= 0) return 0;
  const referenceMax = Math.max(fabric.minAlertThreshold * 4, 30, fabric.quantity);
  return Math.min(100, Math.max(6, Math.round((fabric.quantity / referenceMax) * 100)));
};

const parseNumericFilter = (raw: string): number | null => {
  const cleaned = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
};

const getEffectiveUnitPrice = (f: InventoryFabric): number | null => {
  if (f.sellingPrice !== undefined && Number.isFinite(Number(f.sellingPrice))) {
    return Number(f.sellingPrice);
  }
  if (f.purchasePrice !== undefined && Number.isFinite(Number(f.purchasePrice))) {
    return Number(f.purchasePrice);
  }
  return null;
};

interface FabricTableRowProps {
  fabric: InventoryFabric;
  currencySymbol: string;
  activeOrdersCount?: number;
  onOpenDetails: (fabric: InventoryFabric) => void;
  onOpenMovement: (fabricId: string, initialType?: ThobeStockMovementType) => void;
  onOpenEdit: (fabric: InventoryFabric) => void;
  onOpenActionMenu: (fabric: InventoryFabric) => void;
  onQuickAdjust: (fabric: InventoryFabric, delta: -1 | 1) => void;
  onViewActiveOrders?: (fabric: InventoryFabric) => void;
}

const FabricCardItem = React.memo<FabricTableRowProps>(({
  fabric,
  currencySymbol,
  activeOrdersCount = 0,
  onOpenDetails,
  onOpenMovement,
  onOpenEdit,
  onOpenActionMenu,
  onQuickAdjust,
  onViewActiveOrders,
}) => {
  const isLow = fabric.quantity <= fabric.minAlertThreshold && fabric.quantity > 0;
  const isOut = fabric.quantity === 0;
  const unitShort = UNIT_SHORT_LABELS[fabric.unit];
  const ratio = getStockHealthRatio(fabric);
  const colorBadgeText = useMemo(() => formatFabricColorBadgeText(fabric), [fabric]);

  const visibleColors = useMemo(() => {
    if (!Array.isArray(fabric.colors) || fabric.colors.length === 0) return [];
    const nonHidden = fabric.colors.filter((c) => !c.isHidden);
    return nonHidden.length > 0 ? nonHidden : fabric.colors;
  }, [fabric.colors]);

  const activeAccentHex = visibleColors[0]?.colorHex || fabric.colorHex || '#E5DEC9';
  const boltColors = useMemo(() => {
    if (visibleColors.length <= 1) return undefined;
    return visibleColors.slice(0, 4).map((c) => c.colorHex || activeAccentHex);
  }, [visibleColors, activeAccentHex]);
  const weaveType = useMemo(
    () => inferTextileWeave(fabric.category, fabric.composition, fabric.season),
    [fabric.category, fabric.composition, fabric.season]
  );
  const accentLum = useMemo(() => {
    const clean = activeAccentHex.replace('#', '');
    if (clean.length !== 6) return 0.5;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0.5;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }, [activeAccentHex]);
  const isVeryLightRoll = accentLum > 0.78;
  const valuation = useMemo(() => getFabricValuation(fabric), [fabric]);
  const yieldSummary = useMemo(
    () =>
      getFabricCuttingYield({
        quantity: fabric.quantity,
        unit: fabric.unit,
        fabricWidthCm: fabric.fabricWidthCm,
      }),
    [fabric.quantity, fabric.unit, fabric.fabricWidthCm]
  );
  const thobesYield = yieldSummary.items.find((i) => i.id === 'thobe')?.count ?? 0;

  return (
    <article
      onClick={() => onOpenDetails(fabric)}
      className={`content-visibility-auto group relative overflow-hidden rounded-[22px] border bg-gradient-to-b from-[#FDF9F0] via-[#FAF4E7] to-[#F4ECDC] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26] p-4 sm:p-[18px] flex flex-col justify-between gap-3.5 cursor-pointer transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(30,43,51,0.22)] dark:hover:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.55)] shadow-[0_6px_20px_-14px_rgba(23,28,32,0.16)] ${
        isOut
          ? 'border-rose-400/65 dark:border-rose-500/45 hover:border-rose-500/80'
          : isLow
          ? 'border-amber-400/70 dark:border-amber-500/45 hover:border-amber-500/80'
          : 'border-[#D5C6AA]/90 dark:border-[#345E67] hover:border-[#C5A059]/85 dark:hover:border-[#C5A059]/60'
      }`}
    >
      {/* Delicate luxury top hairline accent */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-6 h-[2px] rounded-full opacity-80 transition-opacity duration-200 group-hover:opacity-100 ${
          isOut
            ? 'bg-gradient-to-l from-transparent via-rose-500/75 to-transparent'
            : isLow
            ? 'bg-gradient-to-l from-transparent via-amber-500/75 to-transparent'
            : 'bg-gradient-to-l from-transparent via-[#C5A059]/65 to-transparent dark:via-[#E08A3C]/60'
        }`}
      />

      {/* Soft ambient fabric-color wash peeking behind the roll (zero-blur GPU radial gradient) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full opacity-[0.12] dark:opacity-[0.18] transition-opacity duration-200 group-hover:opacity-[0.18] dark:group-hover:opacity-[0.24]"
        style={{
          background: `radial-gradient(circle, ${isVeryLightRoll ? '#C5A059' : activeAccentHex} 0%, transparent 70%)`,
        }}
      />

      <div className="relative z-10 space-y-3.5">
        {/* Header: Iconic 3D Fabric Roll + Title & Status Badge */}
        <div className="flex items-start gap-3">
          {/* Real Woven Fabric Swatch Stage (distinguishes white fabrics by actual weave + dark gold rim) */}
          {(() => {
            const weaveKind = resolveFabricWeaveKind({
              name: fabric.name,
              composition: fabric.composition,
              category: fabric.category,
              origin: fabric.originCountry,
              notes: fabric.notes,
            });
            const weaveLabel = getFabricWeaveLabel(weaveKind);
            return (
              <div
                className={`relative w-[90px] h-[74px] sm:w-[98px] sm:h-[78px] rounded-2xl border flex items-center justify-center shrink-0 overflow-hidden transition-[border-color,box-shadow] duration-200 ${
                  isVeryLightRoll
                    ? 'border-[#C9B796] dark:border-[#E08A3C]/50'
                    : 'border-[#D8C9AE] dark:border-[#E08A3C]/45'
                } ring-1 ring-inset ring-white/40 dark:ring-[#F0A85E]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_8px_18px_-12px_rgba(20,30,38,0.45)]`}
                style={{ backgroundColor: activeAccentHex }}
                title={weaveLabel}
              >
                {/* Tiny lazy-loaded WebP macro weave texture (<25KB) */}
                <FabricWeaveTextureOverlay
                  kind={weaveKind}
                  opacity={isVeryLightRoll ? 0.56 : 0.44}
                />
                {/* Soft studio fold sheen & whisper-thin top specular rim (stitch-free) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/28 via-transparent to-[#141E26]/28"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-3 h-[1px] bg-gradient-to-l from-transparent via-white/70 dark:via-[#F0A85E]/55 to-transparent"
                />
                {/* Clean 3D fabric bolt resting calmly inside the swatch stage */}
                <div className="relative z-10 w-[58px] h-[44px] -mt-2.5 opacity-95 drop-shadow-[0_4px_6px_rgba(20,30,38,0.28)] transition-transform duration-300 group-hover:scale-[1.04]">
                  <AtelierFabricBolt
                    primaryColor={activeAccentHex}
                    colors={boltColors}
                    weave={weaveType}
                    className="w-full h-full"
                  />
                </div>
                <span className="absolute bottom-1.5 inset-x-1.5 text-center text-[10px] font-bold tracking-tight bg-[#141E26]/84 text-[#F6E4B8] border border-[#F0A85E]/22 rounded-lg px-1.5 py-0.5 leading-tight truncate backdrop-blur-[2px]">
                  {weaveLabel.replace('نسيج ', '')}
                </span>
              </div>
            );
          })()}

          <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-black text-[14.5px] leading-snug text-[#1E2B33] dark:text-[#F2F4F5] group-hover:text-[#1E2B33] dark:group-hover:text-[#F0A85E] transition-colors line-clamp-2">
                {fabric.name}
              </h3>
              <span
                className={`text-xs font-black px-2 py-0.5 rounded-lg border shrink-0 tabular-nums leading-tight ${
                  isOut
                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
                    : isLow
                    ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30'
                    : 'bg-[#264B53]/10 text-[#1E2B33] dark:bg-[#264B53]/12 dark:text-[#A9B7C0] border-[#264B53]/20 dark:border-[#345E67]/25'
                }`}
              >
                {isOut ? 'نفد' : isLow ? `حد ${fabric.minAlertThreshold}` : thobesYield > 0 ? `~${thobesYield} ثوب` : 'متوفر'}
              </span>
            </div>

            <div className="text-xs font-medium text-[#6F6046] dark:text-[#A9B7C0] line-clamp-1">
              {[fabric.category, fabric.season ? FABRIC_SEASON_LABELS[fabric.season] : '', fabric.originCountry]
                .filter(Boolean)
                .join(' · ') || 'قماش فاخر'}
            </div>

            {/* Color Swatches & Shelf Location Row */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                {visibleColors.length > 0 ? (
                  <span className="inline-flex items-center -space-x-1.5 space-x-reverse shrink-0">
                    {visibleColors.slice(0, 5).map((col) => (
                      <span
                        key={col.id}
                        title={col.name}
                        className="w-3.5 h-3.5 rounded-full ring-[1.5px] ring-[#FAF4E7] dark:ring-[#345E67] shadow-[0_1px_2px_rgba(0,0,0,0.28)]"
                        style={{ backgroundColor: col.colorHex || '#FFFFFF' }}
                      />
                    ))}
                  </span>
                ) : (
                  <span
                    className="w-3 h-3 rounded-full ring-1 ring-black/20 dark:ring-white/25 shrink-0"
                    style={{ backgroundColor: activeAccentHex }}
                  />
                )}
                <span className="font-bold text-[#3C352B] dark:text-[#EAE2CF]">
                  {visibleColors.length > 1 ? `${visibleColors.length} ألوان` : colorBadgeText}
                </span>
              </span>

              {fabric.location && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#EFE5D2]/85 dark:bg-[#141E26] px-2 py-0.5 text-xs font-bold text-[#5A4D3E] dark:text-[#A9B7C0] border border-[#DDD0B6] dark:border-[#345E67] shrink-0">
                  <MapPin className="w-3 h-3 text-[#B87542] dark:text-[#E08A3C] shrink-0" />
                  <span>رف {fabric.location}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Recessed Tactile Silk Stock Balance Panel */}
        <div className="rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] px-3.5 py-3 space-y-2.5 tabular-nums">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <DynamicFabricRollMeterSVG
                quantity={fabric.quantity}
                minAlertThreshold={fabric.minAlertThreshold}
                colorHex={activeAccentHex}
                size={34}
              />
              <div className="space-y-0.5 min-w-0">
                <span className="block text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                  الرصيد المتاح
                </span>
                <div
                  className={`font-black text-[18px] leading-[1.2] tracking-tight inline-flex items-baseline gap-1 ${
                    isOut
                      ? 'text-rose-600 dark:text-rose-400'
                      : isLow
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-[#1E2B33] dark:text-white'
                  }`}
                >
                  <span>{formatNumber(fabric.quantity)}</span>
                  <span className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                    {unitShort}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-left space-y-0.5 shrink-0">
              <span className="block text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                {fabric.sellingPrice !== undefined ? 'سعر البيع' : valuation.costTotal !== null && valuation.costTotal > 0 ? 'القيمة التقديرية' : 'السعر'}
              </span>
              <div className="font-black text-[14px] leading-[1.2] text-[#1E2B33] dark:text-[#F2F4F5]">
                {fabric.sellingPrice !== undefined ? (
                  <span className="inline-flex items-baseline gap-1 flex-wrap justify-end">
                    <MoneyDisplay
                      amount={fabric.sellingPrice}
                      currency={currencySymbol}
                      amountClassName="text-sm font-black"
                      unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                    />
                    <span className="text-[11px] font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                      لكل {unitShort}
                    </span>
                  </span>
                ) : valuation.costTotal !== null && valuation.costTotal > 0 ? (
                  <MoneyDisplay
                    amount={valuation.costTotal}
                    currency={currencySymbol}
                    amountClassName="text-sm font-black"
                    unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                  />
                ) : (
                  '—'
                )}
              </div>
            </div>
          </div>

          <div className="h-[6px] w-full rounded-full bg-[#F0E2C6] dark:bg-[#141E26] overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]">
            <div
              className={`h-full rounded-full transition-all duration-500 ease-out ${
                isOut
                  ? 'bg-gradient-to-l from-rose-500 to-rose-400'
                  : isLow
                  ? 'bg-gradient-to-l from-amber-500 to-amber-400'
                  : 'bg-gradient-to-l from-[#1E2B33] to-[#264B53] dark:from-[#264B53] dark:to-[#E08A3C]'
              }`}
              style={{ width: `${ratio}%` }}
            />
          </div>

          {activeOrdersCount > 0 && (
            <div className="pt-0.5 text-[11px] tabular-nums" onClick={(e) => e.stopPropagation()}>
              {onViewActiveOrders ? (
                <button
                  type="button"
                  onClick={() => onViewActiveOrders(fabric)}
                  className="inline-flex items-center gap-1 font-bold text-[#1E2B33] dark:text-[#A9B7C0] hover:text-[#A65C1B] dark:hover:text-[#F0A85E] transition-colors cursor-pointer"
                >
                  <Scissors className="w-3 h-3 shrink-0" />
                  <span>مرتبط بـ {activeOrdersCount} طلب جاري</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 font-bold text-[#1E2B33] dark:text-[#A9B7C0]">
                  <Scissors className="w-3 h-3 shrink-0" />
                  <span>{activeOrdersCount} طلب جاري</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div
        className="relative z-10 flex items-center justify-between gap-2 pt-2.5 border-t border-[#E0D1B6]/90 dark:border-[#345E67]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="inline-flex items-center rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] overflow-hidden shadow-2xs"
          role="group"
          aria-label={`تعديل سريع لرصيد ${fabric.name}`}
        >
          <button
            type="button"
            disabled={fabric.quantity <= 0}
            onClick={() => onQuickAdjust(fabric, -1)}
            title="خصم 1 سريع"
            aria-label={`خصم 1 من ${fabric.name}`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#4A4338] dark:text-[#EAE2CF] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] hover:text-rose-700 dark:hover:text-[#E87E8B] disabled:opacity-35 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
          <span className="w-px h-5 bg-[#DECDA6] dark:bg-[#345E67]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onQuickAdjust(fabric, 1)}
            title="إضافة 1 سريع"
            aria-label={`إضافة 1 إلى ${fabric.name}`}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#4A4338] dark:text-[#EAE2CF] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] hover:text-[#1E2B33] dark:hover:text-[#A9B7C0] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant={isOut || isLow ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onOpenMovement(fabric.id, isOut || isLow ? 'in' : 'out')}
            leftIcon={<History className={`w-3.5 h-3.5 ${isOut || isLow ? 'text-[#F0A85E]' : 'text-[#B87542] dark:text-[#E08A3C]'}`} />}
            className="min-h-[44px] px-3.5 text-xs"
          >
            {isOut || isLow ? 'توريد' : 'حركة'}
          </Button>

          <button
            type="button"
            onClick={() => onOpenEdit(fabric)}
            title={`تعديل ${fabric.name}`}
            aria-label={`تعديل ${fabric.name}`}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-transparent hover:border-[#DECDA6] dark:hover:border-[#345E67] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#5C5447] dark:text-[#A9B7C0] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenActionMenu(fabric)}
            title={`المزيد من الإجراءات لـ ${fabric.name}`}
            aria-label={`المزيد من الإجراءات لـ ${fabric.name}`}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#CFC0A5]/85 dark:border-[#2F4652] bg-[#FCF8EF] dark:bg-[#192B35] hover:border-[#C5A059] text-[#4A4338] dark:text-[#D2DFE6] flex items-center justify-center transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
});

const InventoryListComponent: React.FC<InventoryListProps> = ({
  fabrics,
  orders: propOrders,
  shop,
  workshopId: propWorkshopId,
  workshopType,
  currentUser,
  onAddFabric,
  onUpdateFabric,
  onDeleteFabric,
  onManualInventory,
  onRefreshData,
  onNavigateTab,
}) => {
  const workshopId = propWorkshopId || shop?.id || fabrics[0]?.workshopId || 'shop-main';
  const activeUserName = currentUser?.name || shop?.ownerName || 'معلم المشغل';
  const workshopOrders = useMemo(() => {
    if (Array.isArray(propOrders)) return propOrders;
    return getStoredOrders().filter((o) => !o.workshopId || o.workshopId === workshopId);
  }, [propOrders, workshopId]);

  const savedInventoryState = getInventoryTabState(workshopId);
  const [activeTab, setActiveTab] = useState<'fabrics' | 'movements'>(
    () => savedInventoryState?.activeTab ?? 'fabrics'
  );
  const [tableVisibleCount, setTableVisibleCount] = useState(50);
  const [searchTerm, setSearchTerm] = useState(() => savedInventoryState?.searchTerm ?? '');
  const [filterLowOnly, setFilterLowOnly] = useState(() => savedInventoryState?.filterLowOnly ?? false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'low' | 'out'>(
    () => savedInventoryState?.statusFilter ?? 'all'
  );
  const [categoryFilter, setCategoryFilter] = useState<string>(
    () => savedInventoryState?.categoryFilter ?? 'all'
  );
  const [colorFilter, setColorFilter] = useState<string>(
    () => savedInventoryState?.colorFilter ?? 'all'
  );
  const [seasonFilter, setSeasonFilter] = useState<'all' | FabricSeason>(
    () => savedInventoryState?.seasonFilter ?? 'all'
  );
  const [locationFilter, setLocationFilter] = useState<string>(
    () => savedInventoryState?.locationFilter ?? 'all'
  );
  const [supplierFilter, setSupplierFilter] = useState<string>(
    () => savedInventoryState?.supplierFilter ?? 'all'
  );
  const [qtyMin, setQtyMin] = useState<string>(() => savedInventoryState?.qtyMin ?? '');
  const [qtyMax, setQtyMax] = useState<string>(() => savedInventoryState?.qtyMax ?? '');
  const [priceMin, setPriceMin] = useState<string>(() => savedInventoryState?.priceMin ?? '');
  const [priceMax, setPriceMax] = useState<string>(() => savedInventoryState?.priceMax ?? '');
  const [showAtelierFilters, setShowAtelierFilters] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [copiedReorderList, setCopiedReorderList] = useState(false);
  const [isReorderPreviewOpen, setIsReorderPreviewOpen] = useState(false);
  const [movementTypeFilter, setMovementTypeFilter] = useState<ThobeStockMovementType | 'all'>(
    () => savedInventoryState?.movementTypeFilter ?? 'all'
  );
  const [sortBy, setSortBy] = useState<
    | 'quantity_desc'
    | 'quantity_asc'
    | 'value_desc'
    | 'price_desc'
    | 'price_asc'
    | 'orders_desc'
    | 'name'
    | 'recent'
  >(() => savedInventoryState?.sortBy ?? 'quantity_desc');
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [detailFabricId, setDetailFabricId] = useState<string | null>(null);
  const [actionMenuFabric, setActionMenuFabric] = useState<InventoryFabric | null>(null);
  const [shelfLabelsTarget, setShelfLabelsTarget] = useState<InventoryFabric[] | null>(null);
  const lastWorkshopScopeRef = useRef<string>(workshopId);

  useEffect(() => {
    if (lastWorkshopScopeRef.current !== workshopId) {
      lastWorkshopScopeRef.current = workshopId;
      const saved = getInventoryTabState(workshopId);
      setActiveTab(saved?.activeTab ?? 'fabrics');
      setSearchTerm(saved?.searchTerm ?? '');
      setFilterLowOnly(saved?.filterLowOnly ?? false);
      setStatusFilter(saved?.statusFilter ?? 'all');
      setCategoryFilter(saved?.categoryFilter ?? 'all');
      setColorFilter(saved?.colorFilter ?? 'all');
      setSeasonFilter(saved?.seasonFilter ?? 'all');
      setLocationFilter(saved?.locationFilter ?? 'all');
      setSupplierFilter(saved?.supplierFilter ?? 'all');
      setQtyMin(saved?.qtyMin ?? '');
      setQtyMax(saved?.qtyMax ?? '');
      setPriceMin(saved?.priceMin ?? '');
      setPriceMax(saved?.priceMax ?? '');
      setShowAtelierFilters(saved?.showAtelierFilters ?? false);
      setMovementTypeFilter(saved?.movementTypeFilter ?? 'all');
      setSortBy(saved?.sortBy ?? 'quantity_desc');
      return;
    }
    setInventoryTabState(
      {
        activeTab,
        viewMode: 'table',
        searchTerm,
        filterLowOnly,
        statusFilter,
        categoryFilter,
        colorFilter,
        seasonFilter,
        locationFilter,
        supplierFilter,
        qtyMin,
        qtyMax,
        priceMin,
        priceMax,
        showAtelierFilters,
        movementTypeFilter,
        sortBy,
      },
      workshopId
    );
  }, [
    workshopId,
    activeTab,
    searchTerm,
    filterLowOnly,
    statusFilter,
    categoryFilter,
    colorFilter,
    seasonFilter,
    locationFilter,
    supplierFilter,
    qtyMin,
    qtyMax,
    priceMin,
    priceMax,
    showAtelierFilters,
    movementTypeFilter,
    sortBy,
  ]);

  useEffect(() => {
    const handleFocusFabric = (e: CustomEvent<{ fabricId?: string; fabricName?: string }>) => {
      if (e.detail?.fabricName) {
        setSearchTerm(e.detail.fabricName);
        setActiveTab('fabrics');
        setFilterLowOnly(false);
        setStatusFilter('all');
        setCategoryFilter('all');
      }
      if (e.detail?.fabricId) {
        setDetailFabricId(e.detail.fabricId);
      }
    };
    window.addEventListener('ghorzah:focus-fabric' as any, handleFocusFabric);
    return () => window.removeEventListener('ghorzah:focus-fabric' as any, handleFocusFabric);
  }, []);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showPricingAndStorage, setShowPricingAndStorage] = useState(false);
  const [showTextileSpecs, setShowTextileSpecs] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [auditSessionsCount, setAuditSessionsCount] = useState(() => getWorkshopAuditSessions(workshopId).length);
  const [editingFabric, setEditingFabric] = useState<InventoryFabric | null>(null);
  const [inventoryTarget, setInventoryTarget] = useState<InventoryFabric | null>(null);
  const [manualCount, setManualCount] = useState<number | ''>(0);
  const [manualNotes, setManualNotes] = useState<string>('');
  const [fabricToDelete, setFabricToDelete] = useState<InventoryFabric | null>(null);

  // Validation, Focus & Submit Guards
  const [formModalError, setFormModalError] = useState<string | null>(null);
  const [movementModalError, setMovementModalError] = useState<string | null>(null);
  const [auditModalError, setAuditModalError] = useState<string | null>(null);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [isAddFormDirty, setIsAddFormDirty] = useState(false);
  const [showAddExitConfirm, setShowAddExitConfirm] = useState(false);
  const formNameInputRef = useRef<HTMLInputElement | null>(null);
  const movementQtyInputRef = useRef<HTMLInputElement | null>(null);
  const manualCountInputRef = useRef<HTMLInputElement | null>(null);

  // Manual Movement Modal
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [movementFabricId, setMovementFabricId] = useState('');
  const [movementColorId, setMovementColorId] = useState('');
  const [movementType, setMovementType] = useState<ThobeStockMovementType>('in');
  const [movementQty, setMovementQty] = useState<number | ''>('');
  const [movementReason, setMovementReason] = useState('');
  const [movementNotes, setMovementNotes] = useState('');

  const selectedMovementFabric = useMemo(() => {
    return fabrics.find(f => f.id === movementFabricId) || null;
  }, [fabrics, movementFabricId]);

  const selectedMovementColor = useMemo(() => {
    if (!selectedMovementFabric || !movementColorId) return null;
    return findFabricColorMatch(selectedMovementFabric, movementColorId) || null;
  }, [selectedMovementFabric, movementColorId]);

  const handleOpenMovement = useCallback((
    fabricId?: string,
    initialType: ThobeStockMovementType = 'in',
    initialColorId?: string
  ) => {
    const targetId = fabricId || (fabrics.length > 0 ? fabrics[0].id : '');
    setMovementFabricId(targetId);
    const targetFab = fabrics.find((f) => f.id === targetId);
    const targetColors = Array.isArray(targetFab?.colors) ? targetFab.colors : [];
    const firstVisibleColor =
      (initialColorId ? targetColors.find((c) => c.id === initialColorId) : undefined) ||
      targetColors.find((c) => !c.isHidden) ||
      targetColors[0];
    setMovementColorId(firstVisibleColor?.id || '');
    setMovementType(initialType);
    const shouldPrefillReorder =
      initialType === 'in' &&
      targetFab &&
      targetFab.quantity <= targetFab.minAlertThreshold;
    const reorderSuggestion = shouldPrefillReorder
      ? getFabricReorderSuggestion(targetFab)
      : null;
    if (reorderSuggestion?.needsReorder && reorderSuggestion.suggestedAddQty > 0) {
      setMovementQty(reorderSuggestion.suggestedAddQty);
      setMovementReason('إعادة توريد لتغطية حد التنبيه');
    } else {
      setMovementQty('');
      setMovementReason(
        initialType === 'out' ? 'صرف قماش للعمل في المشغل' : 'استلام طاقة جديدة من المورد'
      );
    }
    setMovementNotes('');
    setMovementModalError(null);
    setIsMovementModalOpen(true);
  }, [fabrics]);

  // Form state
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('أقمشة صيفية');
  const [formSkuCode, setFormSkuCode] = useState('');
  const [formSupplierName, setFormSupplierName] = useState('');
  const [formOriginCountry, setFormOriginCountry] = useState('');
  const [formComposition, setFormComposition] = useState('');
  const [formSeason, setFormSeason] = useState<'' | FabricSeason>('');
  const [formFabricWidthCm, setFormFabricWidthCm] = useState<number | ''>('');
  const [formColor, setFormColor] = useState('أبيض طبيعي');
  const [formColorHex, setFormColorHex] = useState('#FAF9F6');
  const [formQuantity, setFormQuantity] = useState<number | ''>(30);
  const [formUnit, setFormUnit] = useState<FabricUnit>('meter');
  const [formPurchasePrice, setFormPurchasePrice] = useState<string>('');
  const [formSellingPrice, setFormSellingPrice] = useState<string>('');
  const [formMinThreshold, setFormMinThreshold] = useState<number | ''>(5);
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Multi-Color section state
  const [formColorTrackingMode, setFormColorTrackingMode] = useState<FabricColorTrackingMode>('none');
  const [formColors, setFormColors] = useState<DraftFabricColorInput[]>([]);
  const [formColorsError, setFormColorsError] = useState<string | null>(null);

  // Quick color add inputs inside Multi-Color section
  const [quickColorName, setQuickColorName] = useState('');
  const [quickColorHex, setQuickColorHex] = useState('#FFFFFF');
  const [quickColorQty, setQuickColorQty] = useState<number | ''>('');

  // Live allocation computation inside Add/Edit modal
  const formAllocationPreview = useMemo(() => {
    const numTotal = Math.max(0, Number(formQuantity) || 0);
    if (formColorTrackingMode !== 'per_color') {
      return {
        totalQuantity: roundQty(numTotal),
        allocatedSum: 0,
        unallocatedQuantity: roundQty(numTotal),
        exceedsTotal: false,
      };
    }
    const allocatedSum = roundQty(
      formColors.reduce((sum, c) => sum + Math.max(0, Number(c.quantity || 0) || 0), 0)
    );
    const unallocatedQuantity = Number((numTotal - allocatedSum).toFixed(2));
    return {
      totalQuantity: roundQty(numTotal),
      allocatedSum,
      unallocatedQuantity,
      exceedsTotal: allocatedSum > numTotal + 0.001,
    };
  }, [formQuantity, formColorTrackingMode, formColors]);

  // Movements state
  const [movementsError, setMovementsError] = useState<string | null>(null);
  const [movements, setMovements] = useState<ThobeStockMovement[]>(() => {
    try {
      return getWorkshopThobeMovements(workshopId);
    } catch {
      return [];
    }
  });

  const reloadMovements = useCallback(() => {
    try {
      const loaded = getWorkshopThobeMovements(workshopId);
      setMovements(loaded);
      setMovementsError(null);
    } catch {
      setMovementsError('تعذر قراءة سجل حركات المخزون حالياً. حاول التحديث مرة أخرى.');
    }
  }, [workshopId]);

  useEffect(() => {
    reloadMovements();
  }, [reloadMovements]);

  useEffect(() => {
    const handleCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', handleCurr);
    return () => window.removeEventListener('currencyChange', handleCurr);
  }, []);

  const resetForm = () => {
    setFormName('');
    setFormCategory('أقمشة صيفية');
    setFormSkuCode('');
    setFormSupplierName('');
    setFormOriginCountry('');
    setFormComposition('');
    setFormSeason('');
    setFormFabricWidthCm('');
    setFormColor('أبيض طبيعي');
    setFormColorHex('#FAF9F6');
    setFormQuantity(30);
    setFormUnit('meter');
    setFormPurchasePrice('');
    setFormSellingPrice('');
    setFormMinThreshold(5);
    setFormLocation('');
    setFormNotes('');
    setFormColorTrackingMode('none');
    setFormColors([]);
    setFormColorsError(null);
    setFormModalError(null);
    setQuickColorName('');
    setQuickColorHex('#FFFFFF');
    setQuickColorQty('');
    setIsAddFormDirty(false);
    setEditingFabric(null);
    setShowPricingAndStorage(false);
    setShowTextileSpecs(false);
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const handleRequestCloseAddModal = () => {
    if (isAddFormDirty) {
      setShowAddExitConfirm(true);
    } else {
      setIsAddModalOpen(false);
      resetForm();
    }
  };

  const handleOpenEdit = useCallback((fabric: InventoryFabric) => {
    const normalized = normalizeInventoryFabric(fabric);
    const resolvedMode = resolveFabricColorTrackingMode(normalized);
    setEditingFabric(normalized);
    setFormName(normalized.name);
    setFormCategory(normalized.category || 'أقمشة صيفية');
    setFormSkuCode(normalized.skuCode || '');
    setFormSupplierName(normalized.supplierName || '');
    setFormOriginCountry(normalized.originCountry || '');
    setFormComposition(normalized.composition || '');
    setFormSeason(normalized.season || '');
    setFormFabricWidthCm(normalized.fabricWidthCm ?? '');
    setFormColor(normalized.color || 'أبيض طبيعي');
    setFormColorHex(normalized.colorHex || '#FAF9F6');
    setFormQuantity(normalized.quantity);
    setFormUnit(normalized.unit);
    setFormPurchasePrice(normalized.purchasePrice !== undefined ? String(normalized.purchasePrice) : '');
    setFormSellingPrice(normalized.sellingPrice !== undefined ? String(normalized.sellingPrice) : '');
    setFormMinThreshold(normalized.minAlertThreshold);
    setFormLocation(normalized.location || '');
    setFormNotes(normalized.notes || '');
    setFormColorTrackingMode(resolvedMode);
    setFormColors(
      Array.isArray(normalized.colors)
        ? normalized.colors.map((c) => ({
            id: c.id,
            name: c.name,
            colorHex: c.colorHex || '#FFFFFF',
            quantity: resolvedMode === 'per_color' ? roundQty(c.quantity ?? 0) : '',
            isHidden: Boolean(c.isHidden),
            createdAt: c.createdAt,
            updatedAt: c.updatedAt,
          }))
        : []
    );
    setFormColorsError(null);
    setFormModalError(null);
    setQuickColorName('');
    setQuickColorHex('#FFFFFF');
    setQuickColorQty('');
    setShowPricingAndStorage(
      Boolean(
        normalized.purchasePrice !== undefined ||
          normalized.sellingPrice !== undefined ||
          normalized.location ||
          normalized.supplierName
      )
    );
    setShowTextileSpecs(
      Boolean(
        normalized.season ||
          normalized.originCountry ||
          normalized.skuCode ||
          normalized.fabricWidthCm !== undefined ||
          normalized.composition ||
          normalized.notes
      )
    );
    setIsAddFormDirty(false);
    setIsAddModalOpen(true);
  }, []);

  const getLinkedOrdersForEditingColor = (color: DraftFabricColorInput): Order[] => {
    if (!editingFabric) return [];
    return getLinkedOrdersForFabricColor(workshopOrders, editingFabric.id, color.id, color.name);
  };

  const handleSwitchColorTrackingMode = (nextMode: FabricColorTrackingMode) => {
    setFormColorsError(null);
    if (nextMode === 'none') {
      // Prevent dropping colors if any existing color is linked to an order
      if (editingFabric && formColors.length > 0) {
        const linked = formColors.find((c) => getLinkedOrdersForEditingColor(c).length > 0);
        if (linked) {
          const msg = `لا يمكن إلغاء قائمة الألوان لأن اللون «${linked.name}» مرتبط بطلبات سابقة. يمكنك إخفاء اللون بدلاً من حذفه.`;
          setFormColorsError(msg);
          toast.error(msg);
          return;
        }
      }
      setFormColorTrackingMode('none');
      return;
    }

    if (formColorTrackingMode === 'none' && formColors.length === 0) {
      // Optionally seed an initial color row when activating multi-color for convenience
      const seedName = formColor.trim() || 'أبيض';
      const seedHex = formColorHex || '#FFFFFF';
      setFormColors([
        {
          id: `fcol-${Date.now()}-1`,
          name: seedName,
          colorHex: seedHex,
          quantity: nextMode === 'per_color' ? Math.max(0, Number(formQuantity) || 0) : '',
          isHidden: false,
        },
      ]);
    } else if (nextMode === 'per_color') {
      setFormColors((prev) =>
        prev.map((c, idx) => ({
          ...c,
          quantity:
            c.quantity === '' || c.quantity === undefined || c.quantity === null
              ? idx === 0 && prev.length === 1
                ? Math.max(0, Number(formQuantity) || 0)
                : 0
              : Math.max(0, Number(c.quantity) || 0),
        }))
      );
    } else if (nextMode === 'total_only') {
      setFormColors((prev) => prev.map((c) => ({ ...c, quantity: '' })));
    }
    setFormColorTrackingMode(nextMode);
    setIsAddFormDirty(true);
  };

  const handleAddColorRow = () => {
    setFormColorsError(null);
    const trimmed = quickColorName.trim();
    if (!trimmed) {
      setFormColorsError('اكتب اسم اللون المراد إضافته أولاً.');
      return;
    }
    if (formColorTrackingMode === 'per_color') {
      if (quickColorQty === '' || Number(quickColorQty) < 0 || !Number.isFinite(Number(quickColorQty))) {
        setFormColorsError('في وضع الكميات التفصيلية، يرجى تحديد كمية اللون (أو 0).');
        return;
      }
    }
    const newRow: DraftFabricColorInput = {
      id: `fcol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: trimmed,
      colorHex: quickColorHex || '#FFFFFF',
      quantity: formColorTrackingMode === 'per_color' ? roundQty(Number(quickColorQty)) : '',
      isHidden: false,
    };
    const nextRows = [...formColors, newRow];
    const check = validateFabricColorsConfiguration({
      totalQuantity: Math.max(0, Number(formQuantity) || 0),
      mode: formColorTrackingMode === 'none' ? 'total_only' : formColorTrackingMode,
      colors: nextRows,
    });
    if (!check.valid) {
      setFormColorsError(check.error || 'بيانات اللون غير متوافقة');
      return;
    }
    setFormColors(nextRows);
    setQuickColorName('');
    setQuickColorQty('');
    setIsAddFormDirty(true);
  };

  const handleRemoveColorRow = (index: number) => {
    setFormColorsError(null);
    const target = formColors[index];
    if (!target) return;
    const linked = getLinkedOrdersForEditingColor(target);
    if (linked.length > 0) {
      const msg = `لا يمكن حذف اللون «${target.name}» لارتباطه بـ (${linked.length}) طلبات سابقة (${linked
        .slice(0, 2)
        .map((o) => `#${o.orderNumber}`)
        .join('، ')}). يمكنك إخفاؤه من الطلبات الجديدة باستخدام زر الإخفاء.`;
      setFormColorsError(msg);
      toast.error('لا يمكن حذف لون مرتبط بطلبات سابقة', msg);
      return;
    }
    setFormColors((prev) => prev.filter((_, i) => i !== index));
    setIsAddFormDirty(true);
  };

  const handleToggleColorHidden = (index: number) => {
    setFormColors((prev) =>
      prev.map((c, i) => (i === index ? { ...c, isHidden: !c.isHidden } : c))
    );
    setIsAddFormDirty(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAction) return;
    setFormColorsError(null);
    setFormModalError(null);

    if (!formName.trim()) {
      setFormModalError('يرجى إدخال اسم القماش ومواصفاته أولاً قبل الحفظ.');
      formNameInputRef.current?.focus();
      return;
    }

    const totalQty = Number(formQuantity);
    if (formQuantity === '' || !Number.isFinite(totalQty) || totalQty < 0) {
      setFormModalError('يرجى إدخال كمية إجمالية صحيحة (صفر أو أكبر).');
      return;
    }

    const validation = validateFabricColorsConfiguration({
      totalQuantity: totalQty,
      mode: formColorTrackingMode,
      colors: formColors,
    });

    if (!validation.valid) {
      const errMsg = validation.error || 'يرجى مراجعة بيانات ألوان القماش والكميات.';
      setFormColorsError(errMsg);
      setFormModalError(errMsg);
      toast.error('تعذر حفظ القماش', validation.error);
      return;
    }

    // Also guard existing linked colors if editing (cannot delete externally)
    if (editingFabric && Array.isArray(editingFabric.colors)) {
      for (const oldCol of editingFabric.colors) {
        const stillPresent = validation.sanitizedColors.some((nc) => nc.id === oldCol.id);
        if (!stillPresent) {
          const linked = getLinkedOrdersForFabricColor(
            workshopOrders,
            editingFabric.id,
            oldCol.id,
            oldCol.name
          );
          if (linked.length > 0) {
            const errMsg = `اللون «${oldCol.name}» مرتبط بطلبات سابقة ولا يمكن حذفه؛ يرجى الإبقاء عليه أو إخفاؤه.`;
            setFormColorsError(errMsg);
            toast.error(errMsg);
            return;
          }
        }
      }
    }

    const visiblePalette = validation.sanitizedColors.filter((c) => !c.isHidden);
    const summaryColorSource = visiblePalette.length > 0 ? visiblePalette : validation.sanitizedColors;
    const resolvedSummaryColor =
      validation.mode !== 'none' && summaryColorSource.length > 0
        ? summaryColorSource.length === 1
          ? summaryColorSource[0].name
          : `${summaryColorSource.slice(0, 2).map((c) => c.name).join('، ')}${
              summaryColorSource.length > 2 ? ` +${summaryColorSource.length - 2}` : ''
            }`
        : formColor.trim() || 'أبيض طبيعي';
    const resolvedSummaryHex =
      validation.mode !== 'none' && summaryColorSource.length > 0
        ? summaryColorSource[0].colorHex || formColorHex
        : formColorHex;

    const rawPurchase = formPurchasePrice.trim();
    if (rawPurchase !== '') {
      const p = parseFloat(rawPurchase);
      if (!Number.isFinite(p) || p < 0) {
        setFormModalError('سعر التكلفة يجب أن يكون رقماً موجباً أو صفراً.');
        return;
      }
    }
    const rawSelling = formSellingPrice.trim();
    if (rawSelling !== '') {
      const s = parseFloat(rawSelling);
      if (!Number.isFinite(s) || s < 0) {
        setFormModalError('سعر البيع يجب أن يكون رقماً موجباً أو صفراً.');
        return;
      }
    }

    const parsedWidth =
      formFabricWidthCm !== '' && Number.isFinite(Number(formFabricWidthCm))
        ? Math.min(500, Math.max(0, Number(formFabricWidthCm)))
        : undefined;
    const parsedPurchase =
      rawPurchase !== '' && Number.isFinite(parseFloat(rawPurchase))
        ? Math.max(0, parseFloat(rawPurchase))
        : undefined;
    const parsedSelling =
      rawSelling !== '' && Number.isFinite(parseFloat(rawSelling))
        ? Math.max(0, parseFloat(rawSelling))
        : undefined;

    const payload: Omit<InventoryFabric, 'id' | 'createdAt' | 'updatedAt'> = {
      name: formName.trim(),
      category: formCategory,
      skuCode: formSkuCode.trim() || undefined,
      supplierName: formSupplierName.trim() || undefined,
      originCountry: formOriginCountry.trim() || undefined,
      composition: formComposition.trim() || undefined,
      season: formSeason || undefined,
      fabricWidthCm: parsedWidth,
      color: resolvedSummaryColor,
      colorHex: resolvedSummaryHex,
      colorTrackingMode: validation.mode,
      colors: validation.mode === 'none' ? undefined : validation.sanitizedColors,
      quantity: roundQty(totalQty),
      unit: formUnit,
      purchasePrice: parsedPurchase,
      sellingPrice: parsedSelling,
      minAlertThreshold: formMinThreshold === '' ? 5 : Math.max(0, Number(formMinThreshold)),
      location: formLocation.trim() || undefined,
      notes: formNotes.trim() || undefined,
    };

    setIsSubmittingAction(true);
    try {
      if (editingFabric) {
        const prevQty = roundQty(editingFabric.quantity);
        const nextQty = roundQty(payload.quantity);
        onUpdateFabric(editingFabric.id, payload);
        if (Math.abs(nextQty - prevQty) > 0.0001) {
          logThobeStockAdjustmentAudit({
            workshopId,
            fabricId: editingFabric.id,
            fabricName: payload.name,
            unit: payload.unit,
            before: prevQty,
            after: nextQty,
            reason: 'تعديل كمية الصنف من بطاقة القماش',
            performedBy: activeUserName,
          });
          reloadMovements();
        }
        toast.success(`تم تعديل بيانات قماش "${payload.name}" بنجاح`);
      } else {
        const added = onAddFabric(payload);
        if (payload.quantity > 0) {
          recordThobeFabricMovement({
            workshopId,
            fabricId: added.id,
            type: 'initial',
            quantity: payload.quantity,
            reason: 'رصيد افتتاحي عند إضافة صنف القماش',
            performedBy: activeUserName
          });
          reloadMovements();
        }
        toast.success(`تمت إضافة قماش "${payload.name}" إلى المخزون بنجاح`);
      }

      setIsAddFormDirty(false);
      setIsAddModalOpen(false);
      resetForm();
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleOpenManualCheck = useCallback((fabric: InventoryFabric) => {
    setInventoryTarget(fabric);
    setManualCount(fabric.quantity);
    setManualNotes('');
    setAuditModalError(null);
  }, []);

  const handleSaveManualCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inventoryTarget || isSubmittingAction) return;
    setAuditModalError(null);

    if (manualCount === '' || !Number.isFinite(Number(manualCount)) || Number(manualCount) < 0) {
      setAuditModalError('يرجى إدخال الرصيد الفعلي الجديد (صفر أو أكبر).');
      manualCountInputRef.current?.focus();
      return;
    }

    const finalCount = Math.max(0, roundQty(Number(manualCount) || 0));

    const alloc = getFabricColorAllocationSummary(inventoryTarget);
    if (alloc.mode === 'per_color' && finalCount + 0.0001 < alloc.allocatedSum) {
      const msg = `مجموع كميات الألوان المسجلة هو (${alloc.allocatedSum} ${UNIT_LABELS[inventoryTarget.unit]}). لا يمكن تقليل الإجمالي لأقل من مجموع الألوان؛ استخدم "تسجيل حركة" لتسوية كل لون.`;
      setAuditModalError(msg);
      toast.error('الكمية أقل من مجموع الألوان', msg);
      manualCountInputRef.current?.focus();
      return;
    }

    setIsSubmittingAction(true);
    try {
      const beforeCount = roundQty(inventoryTarget.quantity);
      onManualInventory(inventoryTarget.id, finalCount, manualNotes.trim() || undefined);

      logThobeStockAdjustmentAudit({
        workshopId,
        fabricId: inventoryTarget.id,
        fabricName: inventoryTarget.name,
        unit: inventoryTarget.unit,
        before: beforeCount,
        after: finalCount,
        reason: manualNotes.trim() || 'جرد دوري ومطابقة فعلية للأرصدة',
        performedBy: activeUserName,
        notes: manualNotes.trim() || undefined,
      });
      reloadMovements();

      toast.success(`تم تحديث رصيد قماش "${inventoryTarget.name}" إلى ${finalCount} ${UNIT_LABELS[inventoryTarget.unit]}`);
      setInventoryTarget(null);
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleDeleteConfirm = () => {
    if (!fabricToDelete) return;
    const name = fabricToDelete.name;
    onDeleteFabric(fabricToDelete.id);
    setFabricToDelete(null);
    toast.success(`تم حذف قماش "${name}" من المخزون بنجاح`);
  };

  const handleRequestDeleteFabric = useCallback((fabric: InventoryFabric) => {
    setFabricToDelete(fabric);
  }, []);

  const handleQuickAdjust = useCallback((fabric: InventoryFabric, delta: -1 | 1) => {
    const mode = resolveFabricColorTrackingMode(fabric);
    const alloc = getFabricColorAllocationSummary(fabric);
    const stepQty = delta < 0 ? Math.min(1, roundQty(fabric.quantity)) : 1;
    if (stepQty <= 0) return;

    if (delta < 0 && mode === 'per_color' && alloc.unallocatedQuantity + 0.0001 < stepQty) {
      toast.info(
        'اختر اللون المراد الخصم منه',
        `قماش «${fabric.name}» يعتمد تتبع كميات لكل لون؛ حدد اللون من نافذة الحركة للخصم بدقة.`
      );
      handleOpenMovement(fabric.id, 'out');
      return;
    }

    const res = recordThobeFabricMovement({
      workshopId,
      fabricId: fabric.id,
      type: delta > 0 ? 'in' : 'out',
      quantity: stepQty,
      reason: delta > 0 ? 'توريد يدوي سريع (+1)' : `صرف يدوي سريع (-${stepQty})`,
      performedBy: activeUserName
    });
    if (!res.success) {
      toast.error(res.error || 'تعذر تعديل رصيد القماش');
      return;
    }
    reloadMovements();
    const refreshed = getStoredFabrics().find((f) => f.id === fabric.id);
    if (refreshed) {
      onUpdateFabric(fabric.id, { quantity: refreshed.quantity, colors: refreshed.colors });
    } else if (res.newQuantity !== undefined) {
      onUpdateFabric(fabric.id, { quantity: res.newQuantity });
    }
  }, [workshopId, activeUserName, handleOpenMovement, reloadMovements, onUpdateFabric]);

  const handleRecordMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAction) return;
    setMovementModalError(null);

    if (!movementFabricId) {
      setMovementModalError('يرجى اختيار صنف القماش أولاً.');
      return;
    }
    const cleanQty = Math.max(0, roundQty(Number(movementQty) || 0));
    if (movementQty === '' || (cleanQty <= 0 && movementType !== 'adjustment')) {
      setMovementModalError('يرجى إدخال كمية صحيحة أكبر من الصفر.');
      movementQtyInputRef.current?.focus();
      return;
    }

    const fabricObj = selectedMovementFabric;
    const mode = resolveFabricColorTrackingMode(fabricObj);
    const matchedColor =
      fabricObj && movementColorId ? findFabricColorMatch(fabricObj, movementColorId) : undefined;

    if (mode === 'per_color' && !matchedColor && (movementType === 'out' || movementType === 'waste')) {
      const alloc = getFabricColorAllocationSummary(fabricObj!);
      if (alloc.unallocatedQuantity + 0.0001 < cleanQty) {
        setMovementModalError('يرجى اختيار اللون المراد الصرف منه من القائمة أعلاه.');
        return;
      }
    }

    if (!movementReason.trim()) {
      setMovementModalError('يرجى إدخال سبب أو بيان واضح للحركة.');
      return;
    }

    setIsSubmittingAction(true);
    try {
      const res = recordThobeFabricMovement({
        workshopId,
        fabricId: movementFabricId,
        colorId: matchedColor?.id,
        colorName: matchedColor?.name,
        type: movementType,
        quantity: cleanQty,
        reason: movementReason.trim(),
        performedBy: activeUserName,
        notes: movementNotes.trim() || undefined
      });

      if (!res.success) {
        const msg = res.error || 'فشلت عملية تسجيل الحركة';
        setMovementModalError(msg);
        toast.error(msg);
        return;
      }

      const refreshed = getStoredFabrics().find((f) => f.id === movementFabricId);
      if (refreshed) {
        onUpdateFabric(movementFabricId, {
          quantity: refreshed.quantity,
          colors: refreshed.colors,
        });
      } else if (res.newQuantity !== undefined) {
        onUpdateFabric(movementFabricId, { quantity: res.newQuantity });
      }

      reloadMovements();
      setIsMovementModalOpen(false);
      setMovementFabricId('');
      setMovementColorId('');
      setMovementQty('');
      setMovementReason('');
      setMovementNotes('');
      toast.success('تم توثيق حركة المخزون وتحديث الرصيد بنجاح');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const fabricUsageIndex = useMemo(
    () => buildFabricUsageIndex(fabrics, workshopOrders, movements),
    [fabrics, workshopOrders, movements]
  );

  const detailFabric = useMemo(
    () => (detailFabricId ? fabrics.find((f) => f.id === detailFabricId) || null : null),
    [detailFabricId, fabrics]
  );

  const workshopSuppliers = useMemo(
    () => getWorkshopSuppliers(workshopId),
    // Refresh suppliers whenever details modal opens to stay in sync
    [workshopId, detailFabricId]
  );

  const workshopPurchases = useMemo(
    () => getWorkshopPurchases(workshopId),
    [workshopId, detailFabricId]
  );

  const liveActionMenuFabric = useMemo(
    () => (actionMenuFabric ? fabrics.find((f) => f.id === actionMenuFabric.id) || actionMenuFabric : null),
    [actionMenuFabric, fabrics]
  );

  const handleOpenDetails = useCallback((fabric: InventoryFabric) => {
    setDetailFabricId(fabric.id);
  }, []);

  const handleViewFabricActiveOrders = useCallback(
    (fabric: InventoryFabric) => {
      if (!onNavigateTab) return;
      applyOrdersQuickFilter(
        {
          stageFilter: 'active',
          searchTerm: fabric.name,
          showFiltersPanel: false,
        },
        workshopId
      );
      onNavigateTab('orders');
    },
    [onNavigateTab, workshopId]
  );

  const {
    availableCount,
    lowOnlyCount,
    outOfStockFabrics,
    lowStockFabrics,
    totalMeters,
    totalEstimatedValue,
    totalRetailValue,
    pricedByCostCount,
    unpricedCostCount,
    nonMeterCount,
    multiColorCount,
    totalColorVariants,
    totalReorderCost,
    categories,
    fabricSearchIndex,
    categoryBreakdown,
    colorDistribution,
    vaultPalette,
    fabricColorById,
    stockReadinessPct,
    estimatedThobesReady,
    estimatedPantsReady,
    highestQtyFabric,
    lowestQtyFabric,
    highestValueFabric,
    lowestValueFabric,
  } = useMemo(() => {
    let available = 0;
    let lowOnly = 0;
    const outList: InventoryFabric[] = [];
    const lowList: InventoryFabric[] = [];
    let meters = 0;
    let estimatedValue = 0;
    let retailValue = 0;
    let costPricedCount = 0;
    let costUnpricedCount = 0;
    let otherUnitCount = 0;
    let multiColor = 0;
    let colorVariants = 0;
    let reorderCost = 0;
    const catSet = new Set<string>();
    const catStats = new Map<string, { count: number; totalQty: number }>();
    const searchMap = new Map<string, string[]>();
    const colorMap = new Map<string, string>();
    const paletteSeen = new Set<string>();
    const paletteList: Array<{ hex: string; label: string; searchKey: string }> = [];
    const colorDistMap = new Map<string, { name: string; hex: string; count: number }>();

    let maxQtyFab: InventoryFabric | null = null;
    let minQtyFab: InventoryFabric | null = null;
    let maxValFab: { fabric: InventoryFabric; value: number } | null = null;
    let minValFab: { fabric: InventoryFabric; value: number } | null = null;

    for (let i = 0; i < fabrics.length; i++) {
      const f = fabrics[i];
      if (!maxQtyFab || f.quantity > maxQtyFab.quantity) maxQtyFab = f;
      if (!minQtyFab || f.quantity < minQtyFab.quantity) minQtyFab = f;

      const unitValPrice =
        f.purchasePrice !== undefined && f.purchasePrice > 0
          ? f.purchasePrice
          : f.sellingPrice !== undefined && f.sellingPrice > 0
          ? f.sellingPrice
          : null;
      if (unitValPrice !== null) {
        const fabValue = Math.round(f.quantity * unitValPrice);
        if (!maxValFab || fabValue > maxValFab.value) maxValFab = { fabric: f, value: fabValue };
        if (!minValFab || fabValue < minValFab.value) minValFab = { fabric: f, value: fabValue };
      }

      if (f.quantity > f.minAlertThreshold) available++;
      else if (f.quantity > 0) lowOnly++;
      if (f.quantity === 0) outList.push(f);
      if (f.quantity <= f.minAlertThreshold) {
        lowList.push(f);
        const re = getFabricReorderSuggestion(f);
        if (re.estimatedCost !== null) reorderCost += re.estimatedCost;
      }
      if (f.unit === 'meter') meters += f.quantity;
      else otherUnitCount += 1;
      if (f.purchasePrice !== undefined && Number.isFinite(Number(f.purchasePrice)) && Number(f.purchasePrice) > 0) {
        estimatedValue += f.quantity * Number(f.purchasePrice);
        costPricedCount += 1;
      } else {
        costUnpricedCount += 1;
      }
      if (f.sellingPrice !== undefined && Number.isFinite(Number(f.sellingPrice)) && Number(f.sellingPrice) > 0) {
        retailValue += f.quantity * Number(f.sellingPrice);
      }

      if (Array.isArray(f.colors) && f.colors.length > 0) {
        multiColor += 1;
        colorVariants += f.colors.length;
        const seenInFabric = new Set<string>();
        for (const c of f.colors) {
          if (c.isHidden || !c.name?.trim()) continue;
          const cname = c.name.trim();
          if (seenInFabric.has(cname)) continue;
          seenInFabric.add(cname);
          const cur = colorDistMap.get(cname) || {
            name: cname,
            hex: c.colorHex || f.colorHex || '#D6C0A4',
            count: 0,
          };
          cur.count += 1;
          colorDistMap.set(cname, cur);
        }
      } else {
        colorVariants += 1;
        const cname = f.color?.trim();
        if (cname) {
          const cur = colorDistMap.get(cname) || {
            name: cname,
            hex: f.colorHex || '#D6C0A4',
            count: 0,
          };
          cur.count += 1;
          colorDistMap.set(cname, cur);
        }
      }

      const catName = f.category?.trim();
      if (catName) {
        catSet.add(catName);
        const existing = catStats.get(catName) || { count: 0, totalQty: 0 };
        existing.count += 1;
        existing.totalQty += f.quantity;
        catStats.set(catName, existing);
      }

      if (f.colorHex) {
        colorMap.set(f.id, f.colorHex);
      }

      if (Array.isArray(f.colors) && f.colors.length > 0) {
        for (const c of f.colors) {
          if (c.isHidden) continue;
          const key = `${(c.colorHex || '').toLowerCase()}|${c.name}`;
          if (!paletteSeen.has(key) && paletteList.length < 14) {
            paletteSeen.add(key);
            paletteList.push({
              hex: c.colorHex || f.colorHex || '#E2E8F0',
              label: `${c.name}`,
              searchKey: c.name,
            });
          }
        }
      } else if (f.colorHex && f.color) {
        const key = `${f.colorHex.toLowerCase()}|${f.color}`;
        if (!paletteSeen.has(key) && paletteList.length < 14) {
          paletteSeen.add(key);
          paletteList.push({
            hex: f.colorHex,
            label: `${f.color}`,
            searchKey: f.color,
          });
        }
      }

      const colorNames = Array.isArray(f.colors) ? f.colors.map((c) => c.name) : [];
      const fields: string[] = [];
      for (const val of [
        f.name,
        f.skuCode,
        f.supplierName,
        f.originCountry,
        f.composition,
        f.season ? FABRIC_SEASON_LABELS[f.season] : undefined,
        f.color,
        ...colorNames,
        f.category,
        f.location,
      ]) {
        if (val) {
          const norm = normalizeArabicText(val);
          if (norm) fields.push(norm);
        }
      }
      searchMap.set(f.id, fields);
    }

    const totalFabrics = fabrics.length;
    const breakdown = Array.from(catStats.entries())
      .map(([name, info]) => ({
        name,
        count: info.count,
        totalQty: parseFloat(info.totalQty.toFixed(1)),
        sharePct: totalFabrics > 0 ? Math.round((info.count / totalFabrics) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const colorDist = Array.from(colorDistMap.values())
      .map((item) => ({
        ...item,
        sharePct: totalFabrics > 0 ? Math.round((item.count / totalFabrics) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const readiness = totalFabrics > 0 ? Math.round((available / totalFabrics) * 100) : 100;
    const thobeCapacity = meters >= 3.5 ? Math.floor(meters / 3.5) : 0;
    const pantsCapacity = meters >= 1.5 ? Math.floor(meters / 1.5) : 0;

    return {
      availableCount: available,
      lowOnlyCount: lowOnly,
      outOfStockFabrics: outList,
      lowStockFabrics: lowList,
      totalMeters: meters,
      totalEstimatedValue: Math.round(estimatedValue),
      totalRetailValue: Math.round(retailValue),
      pricedByCostCount: costPricedCount,
      unpricedCostCount: costUnpricedCount,
      nonMeterCount: otherUnitCount,
      multiColorCount: multiColor,
      totalColorVariants: colorVariants,
      totalReorderCost: Math.round(reorderCost),
      categories: Array.from(catSet),
      fabricSearchIndex: searchMap,
      categoryBreakdown: breakdown,
      colorDistribution: colorDist,
      vaultPalette: paletteList,
      fabricColorById: colorMap,
      stockReadinessPct: readiness,
      estimatedThobesReady: thobeCapacity,
      estimatedPantsReady: pantsCapacity,
      highestQtyFabric: maxQtyFab,
      lowestQtyFabric: minQtyFab,
      highestValueFabric: maxValFab,
      lowestValueFabric: minValFab,
    };
  }, [fabrics]);

  const rackSummary = useMemo(() => buildLocationRackSummary(fabrics), [fabrics]);
  const seasonBreakdown = useMemo(() => buildSeasonBreakdown(fabrics), [fabrics]);
  const supplierSummary = useMemo(() => buildSupplierSummary(fabrics), [fabrics]);

  const deferredSearchTerm = useDeferredValue(searchTerm);

  const parsedQtyMin = useMemo(() => parseNumericFilter(qtyMin), [qtyMin]);
  const parsedQtyMax = useMemo(() => parseNumericFilter(qtyMax), [qtyMax]);
  const parsedPriceMin = useMemo(() => parseNumericFilter(priceMin), [priceMin]);
  const parsedPriceMax = useMemo(() => parseNumericFilter(priceMax), [priceMax]);

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (colorFilter !== 'all' ? 1 : 0) +
    (seasonFilter !== 'all' ? 1 : 0) +
    (locationFilter !== 'all' ? 1 : 0) +
    (supplierFilter !== 'all' ? 1 : 0) +
    (parsedQtyMin !== null ? 1 : 0) +
    (parsedQtyMax !== null ? 1 : 0) +
    (parsedPriceMin !== null ? 1 : 0) +
    (parsedPriceMax !== null ? 1 : 0) +
    (filterLowOnly ? 1 : 0);

  const hasActiveFabricFilters =
    Boolean(searchTerm.trim()) ||
    activeFilterCount > 0;

  const clearFabricFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setColorFilter('all');
    setSeasonFilter('all');
    setLocationFilter('all');
    setSupplierFilter('all');
    setQtyMin('');
    setQtyMax('');
    setPriceMin('');
    setPriceMax('');
    setFilterLowOnly(false);
  };

  const handleDownloadBoltTag = useCallback(
    (fabric: InventoryFabric) => {
      downloadFabricBoltTagSvg({
        fabric,
        workshopName: shop?.name,
        currencySymbol,
      });
      toast.success('تم تنزيل بطاقة تعليق القماش للطباعة', fabric.name);
    },
    [shop?.name, currencySymbol]
  );

  const handleCopyReorderList = useCallback(async () => {
    const text = buildSupplierReorderText(fabrics, currencySymbol, shop?.name);
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedReorderList(true);
      toast.success('تم نسخ قائمة طلب التوريد للنواقص جاهزة للإرسال');
      window.setTimeout(() => setCopiedReorderList(false), 2200);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  }, [fabrics, currencySymbol, shop?.name]);

  const filteredFabrics = useMemo(() => {
    const matcher = prepareSearchMatcher(deferredSearchTerm);
    const normColorFilter = colorFilter !== 'all' ? normalizeArabicText(colorFilter) : '';

    return fabrics
      .filter(f => {
        if (matcher.hasQuery) {
          const fields = fabricSearchIndex.get(f.id);
          if (!fields || !matcher.matchesNormalizedFields(fields)) return false;
        }

        let matchesStatus = true;
        if (statusFilter === 'available') matchesStatus = f.quantity > f.minAlertThreshold;
        else if (statusFilter === 'low') matchesStatus = f.quantity <= f.minAlertThreshold && f.quantity > 0;
        else if (statusFilter === 'out') matchesStatus = f.quantity === 0;

        const matchesCategory = categoryFilter === 'all' || (f.category || '') === categoryFilter;
        const matchesColor =
          !normColorFilter ||
          normalizeArabicText(f.color || '') === normColorFilter ||
          (Array.isArray(f.colors) &&
            f.colors.some((c) => !c.isHidden && normalizeArabicText(c.name || '') === normColorFilter));
        const matchesSeason = seasonFilter === 'all' || f.season === seasonFilter;
        const matchesLocation =
          locationFilter === 'all' || (f.location?.trim() || '') === locationFilter;
        const matchesSupplier =
          supplierFilter === 'all' || (f.supplierName?.trim() || '') === supplierFilter;
        const matchesLow = !filterLowOnly || f.quantity <= f.minAlertThreshold;

        const matchesQtyMin = parsedQtyMin === null || f.quantity >= parsedQtyMin;
        const matchesQtyMax = parsedQtyMax === null || f.quantity <= parsedQtyMax;

        const unitPrice = getEffectiveUnitPrice(f);
        const matchesPriceMin = parsedPriceMin === null || (unitPrice !== null && unitPrice >= parsedPriceMin);
        const matchesPriceMax = parsedPriceMax === null || (unitPrice !== null && unitPrice <= parsedPriceMax);

        return (
          matchesStatus &&
          matchesCategory &&
          matchesColor &&
          matchesSeason &&
          matchesLocation &&
          matchesSupplier &&
          matchesLow &&
          matchesQtyMin &&
          matchesQtyMax &&
          matchesPriceMin &&
          matchesPriceMax
        );
      })
      .sort((a, b) => {
        if (sortBy === 'quantity_desc') return b.quantity - a.quantity;
        if (sortBy === 'quantity_asc') return a.quantity - b.quantity;
        if (sortBy === 'value_desc') {
          const valA = (a.purchasePrice || a.sellingPrice || 0) * a.quantity;
          const valB = (b.purchasePrice || b.sellingPrice || 0) * b.quantity;
          return valB - valA;
        }
        if (sortBy === 'price_desc') {
          const pA = getEffectiveUnitPrice(a) ?? -1;
          const pB = getEffectiveUnitPrice(b) ?? -1;
          return pB - pA;
        }
        if (sortBy === 'price_asc') {
          const pA = getEffectiveUnitPrice(a) ?? Number.POSITIVE_INFINITY;
          const pB = getEffectiveUnitPrice(b) ?? Number.POSITIVE_INFINITY;
          return pA - pB;
        }
        if (sortBy === 'orders_desc') {
          const ordA = fabricUsageIndex.get(a.id)?.totalOrdersCount ?? 0;
          const ordB = fabricUsageIndex.get(b.id)?.totalOrdersCount ?? 0;
          return ordB - ordA;
        }
        if (sortBy === 'name') return a.name.localeCompare(b.name, 'ar');
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [
    fabrics,
    fabricSearchIndex,
    deferredSearchTerm,
    statusFilter,
    categoryFilter,
    colorFilter,
    seasonFilter,
    locationFilter,
    supplierFilter,
    filterLowOnly,
    parsedQtyMin,
    parsedQtyMax,
    parsedPriceMin,
    parsedPriceMax,
    sortBy,
    fabricUsageIndex,
  ]);

  useEffect(() => {
    setTableVisibleCount(50);
  }, [filteredFabrics.length]);

  const visibleFabrics = useMemo(
    () => filteredFabrics.slice(0, tableVisibleCount),
    [filteredFabrics, tableVisibleCount]
  );

  const filteredMovements = useMemo(() => {
    if (movementTypeFilter === 'all') return movements;
    return movements.filter((m) => m.type === movementTypeFilter);
  }, [movements, movementTypeFilter]);

  const handleExportCsv = useCallback(() => {
    downloadInventoryCsv({
      fabrics: filteredFabrics,
      usageIndex: fabricUsageIndex,
      currencySymbol,
      workshopName: shop?.name,
    });
    toast.success(`تم تصدير (${filteredFabrics.length}) صنف قماش إلى جدول بيانات`);
  }, [filteredFabrics, fabricUsageIndex, currencySymbol, shop?.name]);

  const knownSupplierNames = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const s of workshopSuppliers) {
      const name = (s.name || '').trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        list.push(name);
      }
    }
    for (const f of fabrics) {
      const name = (f.supplierName || '').trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        list.push(name);
      }
    }
    return list;
  }, [workshopSuppliers, fabrics]);

  const groupedMovementsByDate = useMemo(() => {
    const groups = new Map<string, ThobeStockMovement[]>();
    for (const m of filteredMovements) {
      const dateKey = (m.date || '').split(' ')[0].split('T')[0].trim() || 'غير مؤرخ';
      const bucket = groups.get(dateKey);
      if (bucket) bucket.push(m);
      else groups.set(dateKey, [m]);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredMovements]);

  return (
    <div className="space-y-4 sm:space-y-5 pb-6 overflow-x-hidden">
      {/* 1. Editorial Luxury Fabric Vault Hero (Royal 4K Split Panorama) */}
      <section
        aria-label="مخزون الأقمشة والخامات"
        className="atelier-royal-stage group relative rounded-[22px] sm:rounded-[26px] overflow-hidden border border-[#E08A3C]/46 ring-1 ring-inset ring-[#F0A85E]/20 text-white"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-30 atelier-gold-hairline opacity-95"
        />

        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="order-2 md:order-1 md:col-span-7 lg:col-span-7 xl:col-span-8 relative px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7 flex flex-col justify-center gap-4 min-w-0">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-[0.08]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-10 w-72 h-72 rounded-full"
              style={{ background: 'radial-gradient(circle, rgba(240,168,94,0.16) 0%, transparent 70%)' }}
            />
            <AtelierSilkThreadArc className="pointer-events-none absolute inset-x-0 bottom-0 h-16 opacity-35" />

            <div className="relative z-10 flex items-center gap-3 sm:gap-5 min-w-0">
              <div className="hidden sm:flex items-center justify-center shrink-0 rounded-2xl bg-[#13262E]/85 backdrop-blur-sm p-1.5 border border-[#F0A85E]/38 shadow-[0_8px_20px_-10px_rgba(0,0,0,0.55)]">
                <AtelierPrecisionDial
                  percentage={stockReadinessPct}
                  secondaryPercentage={
                    fabrics.length > 0
                      ? Math.max(0, Math.round(((fabrics.length - outOfStockFabrics.length) / fabrics.length) * 100))
                      : 100
                  }
                  label="الجاهزية"
                  tooltip={`جاهزية مخزون الأقمشة: ${stockReadinessPct}% من الأصناف فوق حد التنبيه (${Math.max(0, fabrics.length - lowStockFabrics.length - outOfStockFabrics.length)} من ${fabrics.length} صنف)`}
                />
              </div>

              <div className="sm:hidden w-11 h-11 rounded-2xl bg-[#13262E]/90 border border-[#F0A85E]/45 flex items-center justify-center shrink-0 text-[#F0A85E]">
                <AtelierTextileCrest className="w-6 h-6" />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="text-xs font-bold tracking-wide text-[#F4BC78]">
                  خزانة الأتيليه · {fabrics.length} صنف مسجل
                </div>

                <h1 className="text-lg sm:text-2xl lg:text-[26px] font-black text-[#FFFDF8] leading-tight tracking-tight break-words drop-shadow-[0_2px_8px_rgba(7,17,22,0.55)]">
                  مخزون الأقمشة والخامات
                </h1>

                <p className="text-xs sm:text-sm text-[#DAE5EB] leading-relaxed">
                  متابعة الأرصدة والألوان وحركة الأقمشة بوضوح
                </p>
              </div>
            </div>

            {/* Primary Actions Only: Add Fabric & Record Movement */}
            <div className="relative z-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full">
              <Button
                id="btn-add-inventory-fabric"
                type="button"
                variant="luxury"
                size="md"
                onClick={handleOpenAdd}
                leftIcon={<Plus className="w-4 h-4 stroke-[2.5] shrink-0" />}
                className="sm:order-2 min-w-0 min-h-[46px] px-3 sm:px-4 atelier-gold-sheen border border-amber-200/45 shadow-lg shadow-black/25"
              >
                <span className="truncate">إضافة قماش</span>
              </Button>

              <Button
                id="guide-inventory-movement-btn"
                type="button"
                variant="secondary"
                size="md"
                onClick={() => handleOpenMovement()}
                leftIcon={<History className="w-4 h-4 text-[#F0A85E] shrink-0" />}
                className="sm:order-1 min-w-0 min-h-[44px] px-3 sm:px-4 bg-[#162C34]/95! hover:bg-[#244951]! text-white! border-[#F0A85E]/55!"
              >
                <span className="truncate">تسجيل حركة</span>
              </Button>
            </div>
          </div>

          {/* 4K Editorial Fabric Vault Gallery Window (Uncropped on iPad & Laptop) */}
          <div className="order-1 md:order-2 md:col-span-5 lg:col-span-5 xl:col-span-4 atelier-gallery-stage relative aspect-[16/9] md:aspect-auto md:min-h-[214px] lg:min-h-[234px] overflow-hidden shrink-0">
            <img
              src={fabricVaultHeroImg}
              alt="خزانة أقمشة فاخرة مرتبة على أرفف خشبية"
              loading="eager"
              decoding="sync"
              referrerPolicy="no-referrer"
              className="atelier-photo-crisp w-full h-full object-cover object-center group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#18323B] via-[#18323B]/48 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none md:hidden absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#10222A] via-[#10222A]/45 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1E25]/22 via-transparent to-[#0D1E25]/08"
            />
            <span aria-hidden="true" className="atelier-gallery-mat z-10" />
          </div>
        </div>
      </section>

      {/* 2. Single Concise 4-Metric Strip (Separated Cards with 12px Gap) */}
      <section
        aria-label="ملخص أرصدة المخزون"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab('fabrics');
            setStatusFilter('all');
            setFilterLowOnly(false);
          }}
          aria-pressed={!filterLowOnly && statusFilter === 'all' && activeTab === 'fabrics'}
          aria-label={`عرض كل الأصناف (${fabrics.length} صنف، ${availableCount} متوفر)`}
          className="relative p-4 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] text-right space-y-2 bg-[#FFFCF5] dark:bg-[#244951] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53] transition-colors cursor-pointer overflow-hidden shadow-[0_6px_18px_-14px_rgba(23,35,32,0.18)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C]"
        >
          {!filterLowOnly && statusFilter === 'all' && activeTab === 'fabrics' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-[#E08A3C] dark:bg-[#F0A85E]" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <span>عدد الأصناف</span>
            <span className="w-8 h-8 rounded-xl bg-[#E08A3C]/12 dark:bg-[#F0A85E]/15 border border-[#E08A3C]/20 dark:border-[#F0A85E]/25 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />
            </span>
          </div>
          <div className="text-xl sm:text-[26px] font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums leading-[1.2] py-0.5 tracking-tight max-w-full overflow-hidden text-ellipsis">
            <AnimatedCounter value={fabrics.length} />
          </div>
          <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] tabular-nums">
            {availableCount} متوفر
          </div>
        </button>

        <div className="group relative overflow-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] text-right space-y-2 bg-[#FFFCF5] dark:bg-[#244951] shadow-[0_6px_18px_-14px_rgba(20,30,38,0.18)]">
          <span aria-hidden="true" className="pointer-events-none absolute top-0 inset-x-4 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/55 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <span className="truncate">إجمالي الأمتار</span>
            <span className="w-8 h-8 rounded-xl bg-[#264B53]/12 dark:bg-[#264B53]/25 border border-[#264B53]/20 dark:border-[#345E67]/35 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-1 text-xl sm:text-[26px] font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums leading-[1.2] py-0.5 tracking-tight max-w-full overflow-hidden">
            <AnimatedCounter value={totalMeters} decimals={1} />
            <span className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">م</span>
          </div>
          <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
            {nonMeterCount > 0 ? 'للأصناف بوحدة المتر فقط' : 'الرصيد المتاح'}
          </div>
        </div>

        <div
          className="group relative overflow-hidden min-w-0 p-3.5 sm:p-4 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] text-right space-y-2 bg-[#FFFCF5] dark:bg-[#244951] shadow-[0_6px_18px_-14px_rgba(20,30,38,0.18)]"
          title={
            totalRetailValue > 0
              ? `قيمة الشراء المسجلة: ${formatMoney(totalEstimatedValue, currencySymbol)} · قيمة البيع التقديرية: ${formatMoney(totalRetailValue, currencySymbol)}${
                  unpricedCostCount > 0 ? ` · ${unpricedCostCount} صنف بدون سعر شراء` : ''
                }`
              : 'مجموع (الكمية × سعر الشراء) لكل صنف مسجل له سعر شراء'
          }
        >
          <span aria-hidden="true" className="pointer-events-none absolute top-0 inset-x-4 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/55 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <span className="truncate">قيمة المخزون</span>
            <span className="w-8 h-8 rounded-xl bg-[#1E2B33]/12 dark:bg-[#264B53]/25 border border-[#1E2B33]/15 dark:border-[#345E67]/35 flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4 text-[#1E2B33] dark:text-[#F0A85E]" />
            </span>
          </div>
          <div className="flex flex-wrap items-baseline gap-1 text-xl sm:text-[26px] font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums leading-[1.2] py-0.5 tracking-tight max-w-full overflow-hidden">
            <AnimatedCounter value={totalEstimatedValue} />
            <span className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">{currencySymbol}</span>
          </div>
          <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] leading-snug tabular-nums">
            {fabrics.length === 0
              ? 'لا توجد أصناف مسعّرة'
              : pricedByCostCount === 0
              ? 'الكمية × سعر الشراء (غير مسجل بعد)'
              : unpricedCostCount > 0
              ? `الكمية × سعر الشراء (${pricedByCostCount} من ${fabrics.length} صنف)`
              : 'الكمية × سعر الشراء المسجل'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveTab('fabrics');
            setStatusFilter('all');
            setFilterLowOnly((prev) => !prev);
          }}
          aria-pressed={filterLowOnly}
          aria-label={
            filterLowOnly
              ? `تنبيهات النقص (${lowStockFabrics.length}) — التصفية مفعّلة، اضغط لإلغاء الفلتر`
              : `تنبيهات النقص (${lowStockFabrics.length}) — اضغط لعرض الأصناف الناقصة والمنخفضة فقط`
          }
          className={`relative p-4 rounded-2xl border text-right space-y-2 transition-colors cursor-pointer overflow-hidden shadow-[0_6px_18px_-14px_rgba(23,35,32,0.18)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B87355] ${
            filterLowOnly
              ? 'bg-[#F8E7D2] dark:bg-[#2B291C] border-[#B87355]/50'
              : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53]'
          }`}
        >
          {filterLowOnly && (
            <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-[#E08A3C]" />
          )}
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <span>تنبيهات النقص</span>
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                outOfStockFabrics.length > 0
                  ? 'bg-[#F7E7E1] border-[#DFB1A6] dark:bg-[#3A1A17]/60 dark:border-[#B94A58]/30'
                  : lowStockFabrics.length > 0
                  ? 'bg-[#F8E7D2] border-[#E8C58E] dark:bg-[#2B291C] dark:border-[#E08A3C]/30'
                  : fabrics.length > 0
                  ? 'bg-[#E6ECEF]/70 border-[#9CD0B5] dark:bg-[#264B53] dark:border-[#345E67]/25'
                  : 'bg-[#FBF3E2] border-[#D1BC8E] dark:bg-[#141E26] dark:border-[#345E67]'
              }`}
            >
              <AlertTriangle
                className={`w-4 h-4 ${
                  outOfStockFabrics.length > 0
                    ? 'text-[#9B2F25] dark:text-[#E87E8B]'
                    : lowStockFabrics.length > 0
                    ? 'text-[#A65C1B] dark:text-[#F0A85E]'
                    : fabrics.length > 0
                    ? 'text-[#264B53] dark:text-[#A9B7C0]'
                    : 'text-[#6F6046] dark:text-[#A9B7C0]'
                }`}
              />
            </span>
          </div>
          <div
            className={`text-2xl sm:text-[28px] font-black ghorzah-kpi-num tabular-nums leading-[1.2] py-0.5 tracking-tight ${
              outOfStockFabrics.length > 0
                ? 'text-[#9B2F25] dark:text-[#E87E8B]'
                : lowStockFabrics.length > 0
                ? 'text-[#A65C1B] dark:text-[#F0A85E]'
                : fabrics.length > 0
                ? 'text-[#264B53] dark:text-[#A9B7C0]'
                : 'text-[#6F6046] dark:text-[#A9B7C0]'
            }`}
          >
            <AnimatedCounter value={lowStockFabrics.length} />
          </div>
          <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] tabular-nums">
            {filterLowOnly
              ? 'معروض الآن · اضغط للإلغاء'
              : lowStockFabrics.length > 0
              ? outOfStockFabrics.length > 0
                ? `${outOfStockFabrics.length} نفد · اضغط للعرض`
                : 'اضغط لعرض النواقص'
              : fabrics.length > 0
              ? 'مخزون كفاية · كل الأرصدة جيدة'
              : 'ما سجلت أقمشة بعد'}
          </div>
        </button>
      </section>

      {/* 3. Simple Search, Status Filter, View Toggle & Grouped Tools */}
      {activeTab === 'fabrics' ? (
        <FilterToolbar
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          searchPlaceholder="ابحث باسم القماش، اللون، أو الرف..."
          rightSlot={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full md:w-auto">
              <SegmentedTabs<'fabrics' | 'movements'>
                size="sm"
                value={activeTab}
                onChange={setActiveTab}
                items={[
                  { id: 'fabrics', label: 'الأقمشة', count: fabrics.length },
                  { id: 'movements', label: 'الحركات', count: movements.length },
                ]}
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    setShowAtelierFilters((v) => !v);
                  }}
                  aria-expanded={showAtelierFilters}
                  aria-controls="atelier-discovery-panel"
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors min-h-[44px] whitespace-nowrap shrink-0 ${
                    showAtelierFilters || categoryFilter !== 'all' || locationFilter !== 'all' || supplierFilter !== 'all'
                      ? 'bg-[#1E2B33] dark:bg-[#E08A3C]/25 text-white dark:text-[#F0A85E] border-[#1E2B33] dark:border-[#E08A3C]/60'
                      : 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#E08A3C]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>تصفية</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowToolsMenu((v) => !v)}
                    aria-expanded={showToolsMenu}
                    aria-haspopup="menu"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors min-h-[44px] whitespace-nowrap shrink-0 bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#A9B7C0] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#E08A3C] focus-visible:outline-2 focus-visible:outline-[#B87355]"
                  >
                    <MoreHorizontal className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">أدوات</span>
                  </button>
                  {showToolsMenu && (
                    <>
                      <div
                        aria-hidden="true"
                        className="fixed inset-0 z-30"
                        onClick={() => setShowToolsMenu(false)}
                      />
                      <div
                        role="menu"
                        className="absolute left-0 mt-1.5 z-40 w-48 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] shadow-[0_14px_30px_-10px_rgba(23,35,32,0.28)] p-1.5 space-y-1 text-xs font-bold"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setShowToolsMenu(false);
                            setIsAuditModalOpen(true);
                          }}
                          className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-right text-[#1E2B33] dark:text-white hover:bg-[#ECE0C9] dark:hover:bg-[#223540] cursor-pointer"
                        >
                          <ClipboardCheck className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C] shrink-0" />
                          <span>جرد المخزون</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={fabrics.length === 0}
                          onClick={() => {
                            setShowToolsMenu(false);
                            handleExportCsv();
                          }}
                          className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-right text-[#1E2B33] dark:text-white hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] disabled:opacity-40 cursor-pointer"
                        >
                          <Download className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0" />
                          <span>تصدير الجدول</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={filteredFabrics.length === 0}
                          onClick={() => {
                            setShowToolsMenu(false);
                            setShelfLabelsTarget(filteredFabrics);
                          }}
                          className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-right text-[#1E2B33] dark:text-white hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] disabled:opacity-40 cursor-pointer"
                        >
                          <Printer className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0" />
                          <span>ملصقات الأرفف</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          }
          bottomSlot={
            <div className="pt-3 border-t border-[#DECDA6] dark:border-[#345E67] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {[
                    { id: 'all' as const, label: 'الكل', count: fabrics.length },
                    { id: 'available' as const, label: 'متوفر', count: availableCount },
                    { id: 'low' as const, label: 'منخفض', count: lowOnlyCount },
                    { id: 'out' as const, label: 'نفد', count: outOfStockFabrics.length },
                  ].map((st) => {
                    const isSel = !filterLowOnly && statusFilter === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        aria-pressed={isSel}
                        onClick={() => {
                          startTransition(() => {
                            setStatusFilter(st.id);
                            setFilterLowOnly(false);
                          });
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-[background-color,border-color,color,transform,box-shadow] duration-150 motion-reduce:transition-none active:scale-[0.975] motion-reduce:active:scale-100 cursor-pointer whitespace-nowrap shrink-0 min-h-[44px] border focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                          isSel
                            ? 'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-white border-[#E08A3C]/65 shadow-[inset_0_1px_0_rgba(240,168,94,0.24),0_4px_10px_-6px_rgba(20,30,38,0.45)]'
                            : 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#4A4338] dark:text-[#C5D4DD] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/70 hover:bg-[#FBF3E2] dark:hover:bg-[#264B53]'
                        }`}
                      >
                        <span>{st.label}</span>
                        <span
                          className={`text-xs tabular-nums ${
                            isSel ? 'text-[#F0A85E]' : 'text-[#6F6046] dark:text-[#899CA8]'
                          }`}
                        >
                          {st.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Select
                    value={sortBy}
                    onChange={(e) => {
                      const nextSort = e.target.value as typeof sortBy;
                      startTransition(() => setSortBy(nextSort));
                    }}
                    aria-label="ترتيب الأقمشة"
                    className="kh-input w-full sm:w-40 px-3 py-1.5 text-xs font-bold min-h-[44px]"
                  >
                    <option value="quantity_desc">الأكثر كمية</option>
                    <option value="quantity_asc">الأقل كمية</option>
                    <option value="value_desc">الأعلى قيمة</option>
                    <option value="name">الاسم (أبجدي)</option>
                  </Select>
                  {hasActiveFabricFilters && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearFabricFilters}
                      leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      className="min-h-[44px] shrink-0"
                    >
                      مسح
                    </Button>
                  )}
                </div>
              </div>

              {/* Folded Optional Filters Drawer (Closed by Default) */}
              {showAtelierFilters && (
                <div
                  id="atelier-discovery-panel"
                  className="pt-3 border-t border-[#DFD2BA] dark:border-[#345E67] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                >
                  <label className="space-y-1">
                    <span className="font-bold text-[#61584B] dark:text-[#A9B7C0] block">النوع</span>
                    <Select
                      value={categoryFilter}
                      onChange={(e) => {
                        const nextCategory = e.target.value;
                        startTransition(() => setCategoryFilter(nextCategory));
                      }}
                      className="kh-input w-full px-3 py-1.5 text-xs font-bold min-h-[38px]"
                    >
                      <option value="all">كل الأنواع</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </Select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-bold text-[#61584B] dark:text-[#A9B7C0] block">الرف</span>
                    <Select
                      value={locationFilter}
                      onChange={(e) => setLocationFilter(e.target.value)}
                      className="kh-input w-full px-3 py-1.5 text-xs font-bold min-h-[38px]"
                    >
                      <option value="all">كل الأرفف</option>
                      {rackSummary.map((r) => (
                        <option key={r.location} value={r.location}>{r.location}</option>
                      ))}
                    </Select>
                  </label>

                  <label className="space-y-1">
                    <span className="font-bold text-[#61584B] dark:text-[#A9B7C0] block">المورد</span>
                    <Select
                      value={supplierFilter}
                      onChange={(e) => setSupplierFilter(e.target.value)}
                      className="kh-input w-full px-3 py-1.5 text-xs font-bold min-h-[38px]"
                    >
                      <option value="all">كل الموردين</option>
                      {supplierSummary.map((s) => (
                        <option key={s.supplierName} value={s.supplierName}>{s.supplierName}</option>
                      ))}
                    </Select>
                  </label>
                </div>
              )}
            </div>
          }
        />
      ) : (
        <div className="rounded-[20px] border border-[#CFC0A5] dark:border-[#345E67] bg-[#F0E2C6] dark:bg-[#141E26] p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SegmentedTabs<'fabrics' | 'movements'>
            size="sm"
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'fabrics', label: 'الأقمشة', count: fabrics.length },
              { id: 'movements', label: 'الحركات', count: movements.length },
            ]}
          />
          <Select
            value={movementTypeFilter}
            onChange={(e) => setMovementTypeFilter(e.target.value as ThobeStockMovementType | 'all')}
            aria-label="تصفية حسب نوع الحركة"
            className="kh-input w-full sm:w-52 px-3 py-1.5 text-xs font-bold min-h-[40px]"
          >
            <option value="all">جميع الحركات</option>
            <option value="in">توريد وارد</option>
            <option value="order_consumption">استهلاك طلب تفصيل</option>
            <option value="out">صرف يدوي</option>
            <option value="adjustment">تعديل جرد</option>
            <option value="waste">تالف / هالك</option>
            <option value="return">مرتجع</option>
          </Select>
        </div>
      )}


      {/* 4. Calm Single-Line Low Stock Action Strip (also shown when low-only filter is active with 0 items) */}
      {activeTab === 'fabrics' && (lowStockFabrics.length > 0 || filterLowOnly) && (
        <div
          role="status"
          aria-live="polite"
          className={`relative overflow-hidden rounded-[18px] border px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs shadow-[0_4px_16px_-12px_rgba(217,119,6,0.28)] ${
            lowStockFabrics.length === 0 && filterLowOnly
              ? 'border-emerald-500/35 bg-gradient-to-l from-emerald-500/10 via-[#FBF6EB] to-[#F4ECDB] dark:from-emerald-500/14 dark:via-[#1B2B34] dark:to-[#244951]'
              : 'border-amber-500/40 bg-gradient-to-l from-amber-500/10 via-[#FBF6EB] to-[#F4ECDB] dark:from-amber-500/14 dark:via-[#1B2B34] dark:to-[#244951]'
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-l from-transparent to-transparent ${
              lowStockFabrics.length === 0 && filterLowOnly
                ? 'via-emerald-500/60'
                : 'via-amber-500/65'
            }`}
          />
          <button
            type="button"
            onClick={() => setFilterLowOnly((prev) => !prev)}
            className={`inline-flex items-center gap-2 font-black cursor-pointer min-w-0 tabular-nums focus-visible:outline-2 focus-visible:outline-[#E08A3C] rounded-lg ${
              lowStockFabrics.length === 0 && filterLowOnly
                ? 'text-emerald-800 dark:text-emerald-300'
                : 'text-amber-800 dark:text-amber-300'
            }`}
          >
            {lowStockFabrics.length === 0 && filterLowOnly ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">
              {filterLowOnly
                ? lowStockFabrics.length === 0
                  ? 'فلتر النواقص مفعّل — لا توجد أصناف ناقصة حالياً'
                  : `تصفية نشطة: النواقص والمنخفض فقط (${lowStockFabrics.length})`
                : `تنبيه رصيد: يوجد ${lowStockFabrics.length} ${
                    lowStockFabrics.length === 1 ? 'صنف منخفض أو نافد' : 'أصناف منخفضة أو نافدة'
                  }${outOfStockFabrics.length > 0 ? ` (${outOfStockFabrics.length} نفد)` : ''}`}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFilterLowOnly((prev) => !prev)}
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                filterLowOnly
                  ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700'
                  : 'bg-[#FAF4E8] dark:bg-[#141E26] text-amber-900 dark:text-amber-300 border-[#CFC0A5] dark:border-amber-500/35 hover:border-amber-500'
              }`}
            >
              {filterLowOnly && <X className="w-3.5 h-3.5 shrink-0" />}
              <span>{filterLowOnly ? 'إلغاء الفلتر' : 'عرض النواقص فقط'}</span>
            </button>
            {lowStockFabrics.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setIsReorderPreviewOpen(true)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border border-[#1E2B33]/30 dark:border-[#345E67]/35 bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#A9B7C0] hover:border-[#E08A3C] cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>معاينة إعادة الطلب</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyReorderList}
                  title="نسخ قائمة النواقص جاهزة للواتساب"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#A9B7C0] hover:border-[#E08A3C] cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                >
                  {copiedReorderList ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedReorderList ? 'تم النسخ' : 'نسخ طلب توريد'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 5. TAB 1: FABRICS */}
      {activeTab === 'fabrics' && (
        filteredFabrics.length === 0 ? (
          <section
            role="status"
            aria-live="polite"
            className="group relative rounded-[26px] overflow-hidden border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFDFA] to-[#F7ECDA] dark:from-[#1F3A42] dark:to-[#13232A] shadow-[0_16px_38px_-18px_rgba(14,28,34,0.28)]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-20 atelier-gold-hairline opacity-85"
            />
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
              <div className="md:col-span-5 atelier-gallery-stage relative aspect-[4/3] sm:aspect-[16/10] md:aspect-auto md:min-h-[296px] bg-gradient-to-br from-[#EDE3CF] to-[#E2D4BA] dark:from-[#122028] dark:to-[#141E26] overflow-hidden">
                <img
                  src={fabricEmptyAtelierImg}
                  alt="طاولة تفصيل فاخرة مع قماش ثوب أبيض ومقص نحاسي"
                  loading="eager"
                  decoding="sync"
                  referrerPolicy="no-referrer"
                  className="atelier-photo-crisp w-full h-full object-cover object-center group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D1E25]/22 via-transparent to-transparent"
                />
                <span aria-hidden="true" className="atelier-gallery-mat z-10" />
              </div>
              <div className="md:col-span-7 p-6 sm:p-10 text-center md:text-right space-y-4">
                <div
                  className={`inline-flex items-center justify-center w-12 h-12 rounded-2xl border mx-auto md:mx-0 ${
                    filterLowOnly && lowStockFabrics.length === 0
                      ? 'bg-emerald-500/12 dark:bg-emerald-500/15 border-emerald-500/25 dark:border-emerald-500/30'
                      : 'bg-[#E08A3C]/12 dark:bg-[#E08A3C]/15 border-[#E08A3C]/25 dark:border-[#E08A3C]/30'
                  }`}
                >
                  {filterLowOnly && lowStockFabrics.length === 0 ? (
                    <Check className="w-6 h-6 text-emerald-700 dark:text-emerald-300" />
                  ) : (
                    <AtelierTextileCrest className="w-7 h-7 text-[#E08A3C] dark:text-[#E08A3C]" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-lg sm:text-xl font-black text-[#1E2B33] dark:text-white">
                    {filterLowOnly && lowStockFabrics.length === 0
                      ? 'كل أرصدة الأقمشة مستقرة فوق حد التنبيه'
                      : hasActiveFabricFilters
                      ? 'لم يتم العثور على أقمشة تطابق البحث'
                      : 'خزانة الأقمشة جاهزة لأول طاقة قماش'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#61584B] dark:text-[#A9B7C0] leading-relaxed max-w-md mx-auto md:mx-0">
                    {filterLowOnly && lowStockFabrics.length === 0
                      ? 'لا توجد أصناف ناقصة أو منخفضة حالياً. يمكنك إلغاء الفلتر لعرض كامل المخزون.'
                      : hasActiveFabricFilters
                      ? 'جرب تعديل كلمات البحث أو إلغاء الفلاتر لعرض جميع الأصناف.'
                      : 'أضف أول قماش بألوانه وتفاصيله ليُخصم تلقائياً عند تسجيل وتفصيل الطلبات.'}
                  </p>
                </div>
                <div className="pt-1 flex justify-center md:justify-start">
                  {hasActiveFabricFilters ? (
                    <Button
                      variant="outline"
                      size="md"
                      onClick={clearFabricFilters}
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                      className="min-h-[44px]"
                    >
                      إلغاء الفلتر وعرض جميع الأقمشة
                    </Button>
                  ) : (
                    <Button
                      variant="luxury"
                      size="md"
                      onClick={handleOpenAdd}
                      leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
                      className="min-h-[44px] atelier-gold-sheen"
                    >
                      إضافة قماش جديد
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <div key="view-cards" id="guide-inventory-list-area" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
              {visibleFabrics.map((fabric) => (
                <FabricCardItem
                  key={fabric.id}
                  fabric={fabric}
                  currencySymbol={currencySymbol}
                  activeOrdersCount={fabricUsageIndex.get(fabric.id)?.activeOrdersCount ?? 0}
                  onOpenDetails={handleOpenDetails}
                  onOpenMovement={handleOpenMovement}
                  onOpenEdit={handleOpenEdit}
                  onOpenActionMenu={setActionMenuFabric}
                  onQuickAdjust={handleQuickAdjust}
                  onViewActiveOrders={onNavigateTab ? handleViewFabricActiveOrders : undefined}
                />
              ))}
            </div>

            {filteredFabrics.length > visibleFabrics.length && (
              <div className="pt-1 flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTableVisibleCount((c) => c + 50)}
                >
                  عرض المزيد ({filteredFabrics.length - visibleFabrics.length} صنف متبقي)
                </Button>
              </div>
            )}
          </div>
        )
      )}

      {/* 6. TAB 2: STOCK MOVEMENTS AUDIT LOG */}
      {activeTab === 'movements' && (
        <div key="tab-movements" className="atelier-view-enter relative bg-[#F0E2C6] dark:bg-[#141E26] rounded-[22px] border border-[#CFC0A5] dark:border-[#345E67] overflow-hidden shadow-[0_6px_24px_-14px_rgba(23,28,32,0.16)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-l from-transparent via-[#E08A3C]/55 to-transparent dark:via-[#E08A3C]/55"
          />
          <div className="p-4 sm:p-6 border-b border-[#DFD2BA] dark:border-[#243943] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-l from-[#ECE0C9]/85 via-[#F5EDDC]/85 to-[#EFE4CE]/70 dark:from-[#1A2D37] dark:via-[#16262E] dark:to-[#1E2B33]">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#E08A3C]/12 dark:bg-[#E08A3C]/15 border border-[#E08A3C]/25 dark:border-[#E08A3C]/30 flex items-center justify-center shrink-0">
                <History className="w-4.5 h-4.5 text-[#E08A3C] dark:text-[#E08A3C]" />
              </span>
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white">
                  سجل حركة المخزون
                </h3>
                <p className="text-xs text-[#61584B] dark:text-[#A9B7C0] mt-0.5">
                  توثيق كامل لعمليات التوريد، الصرف، استهلاك الطلبات، والتسويات
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => handleOpenMovement()}
                leftIcon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
                className="min-h-[44px]"
              >
                <span>تسجيل حركة جديدة</span>
              </Button>
              <button
                type="button"
                onClick={reloadMovements}
                className="min-w-[44px] min-h-[44px] text-[#5C5447] hover:text-[#1E2B33] hover:bg-[#E7DAC3] dark:text-[#A9B7C0] dark:hover:text-white dark:hover:bg-[#22353E] rounded-xl transition-colors cursor-pointer flex items-center justify-center"
                title="تحديث السجل"
                aria-label="تحديث السجل"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {movementsError && (
            <div
              role="alert"
              className="mx-4 mt-4 sm:mx-6 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-rose-800 dark:text-rose-200"
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{movementsError}</span>
              </span>
              <button
                type="button"
                onClick={reloadMovements}
                className="min-h-[44px] px-3.5 rounded-lg border border-rose-300 dark:border-rose-500/40 bg-white/80 dark:bg-[#1A2B34] hover:bg-rose-100 dark:hover:bg-rose-500/25 cursor-pointer transition-colors"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {filteredMovements.length > 0 ? (
            <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 bg-[#FBF6EB]/70 dark:bg-[#121F27]/65">
              {filteredMovements.map((m) => {
                const cfg = THOBE_MOVEMENT_TYPE_CONFIG[m.type] || THOBE_MOVEMENT_TYPE_CONFIG.adjustment;
                const isInbound = cfg.direction === 'in';
                const isOutbound = cfg.direction === 'out';
                const linkedFabric = fabrics.find((f) => f.id === m.fabricId);
                const swatchHex = fabricColorById.get(m.fabricId);

                return (
                  <article
                    key={m.id}
                    className="group rounded-2xl border border-[#DDD0B6] dark:border-[#283C47] bg-gradient-to-b from-[#FEFCF7] to-[#F7F0E2] dark:from-[#1E2B33] dark:to-[#141E26] p-3.5 flex flex-col justify-between gap-2.5 shadow-[0_4px_14px_-10px_rgba(23,28,32,0.16)] hover:border-[#C5A059]/70 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-12 h-9 rounded-lg border border-[#D8C9AE] dark:border-[#2A404B] bg-[#EFE5D2]/85 dark:bg-[#101C23] flex items-center justify-center shrink-0 overflow-hidden">
                          <AtelierFabricBolt
                            primaryColor={swatchHex || linkedFabric?.colorHex || '#DECDA6'}
                            weave={
                              linkedFabric
                                ? inferTextileWeave(linkedFabric.category, linkedFabric.composition, linkedFabric.season)
                                : 'twill'
                            }
                            className="w-11 h-8"
                            showCore={true}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {linkedFabric ? (
                              <button
                                type="button"
                                onClick={() => handleOpenDetails(linkedFabric)}
                                className="font-black text-xs text-[#1E2B33] dark:text-white hover:text-[#1E2B33] dark:hover:text-[#F0A85E] cursor-pointer text-right truncate transition-colors"
                              >
                                {m.fabricName}
                              </button>
                            ) : (
                              <span className="font-black text-xs text-[#1E2B33] dark:text-white truncate">
                                {m.fabricName}
                              </span>
                            )}
                          </div>
                        <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-[#1E2B33] dark:text-[#A9B7C0] tabular-nums">
                            {(m.date || '').split(' ')[0].split('T')[0].trim() || 'غير مؤرخ'}
                          </span>
                          {m.fabricColorName && <span>· {m.fabricColorName}</span>}
                          {m.orderNumber && (
                            <span className="font-mono font-bold text-[#1E2B33] dark:text-[#A9B7C0] tabular-nums">
                              · طلب #{m.orderNumber}
                            </span>
                          )}
                        </div>
                        </div>
                      </div>

                      <span
                        className={`text-[10.5px] font-black px-2 py-0.5 rounded-md border shrink-0 ${
                          isInbound
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : m.type === 'waste'
                            ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : isOutbound
                            ? 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30'
                            : 'bg-[#264B53]/10 text-[#1E2B33] dark:text-[#A9B7C0] border-[#264B53]/25 dark:border-[#345E67]/30'
                        }`}
                      >
                        {cfg.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#DECDA6] dark:border-[#345E67] tabular-nums">
                      <span
                        dir="ltr"
                        className={`font-black ${
                          isInbound
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isOutbound
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-[#1E2B33] dark:text-[#A9B7C0]'
                        }`}
                      >
                        {isInbound ? '+' : isOutbound ? '-' : ''}
                        {m.quantity} {UNIT_SHORT_LABELS[m.unit as FabricUnit] || m.unit}
                      </span>
                      <span className="text-[11px] font-bold text-[#6E6557] dark:text-[#8CA0AC] flex items-center gap-1">
                        <span>{m.quantityBefore}</span>
                        <ArrowLeft className="w-3 h-3 opacity-60" />
                        <span className="text-[#1E2B33] dark:text-white">{m.quantityAfter}</span>
                      </span>
                    </div>

                    <div className="text-[11px] text-[#4A4338] dark:text-[#CBD8E0] flex items-center justify-between gap-2">
                      <span className="font-semibold truncate">{m.reason}</span>
                      <span className="text-[#6E6557] dark:text-[#8CA0AC] shrink-0">
                        {m.performedBy || '—'}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<History className="w-7 h-7 text-[#E08A3C] dark:text-[#E08A3C]" />}
              title="لا توجد حركات مخزون مطابقة"
              description="سجل التوريد أو الصرف أو التعديل عند حركة الأقمشة ليظهر هنا تلقائياً."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {movementTypeFilter !== 'all' && (
                    <Button
                      variant="outline"
                      size="md"
                      onClick={() => setMovementTypeFilter('all')}
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                      className="min-h-[42px]"
                    >
                      عرض كل الحركات
                    </Button>
                  )}
                  <Button
                    variant="luxury"
                    size="md"
                    onClick={() => handleOpenMovement()}
                    leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
                    className="min-h-[42px]"
                  >
                    تسجيل أول حركة
                  </Button>
                </div>
              }
              className="border-0 rounded-none py-12 bg-[#FBF6EB]/70 dark:bg-[#244951]/60"
            />
          )}
        </div>
      )}

      {/* 1. Record Stock Movement Modal */}
      <ModalShell
        isOpen={isMovementModalOpen}
        onClose={() => setIsMovementModalOpen(false)}
        portal={true}
        zIndexClass="z-9999"
        size="xl"
        mobileFullScreen={true}
        headerTone="navy"
        icon={<History className="w-5 h-5" />}
        title="تسجيل حركة مخزون جديدة"
        subtitle="توثيق توريد وارد، صرف يدوي، تالف، أو تسوية رصيد الأقمشة"
        bodyClassName="p-4 sm:p-6"
        footer={
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
            <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">
              الموثّق: <strong className="text-stone-800 dark:text-stone-200">{activeUserName}</strong>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setIsMovementModalOpen(false)}
                className="flex-1 sm:flex-none"
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                form="record-movement-form"
                variant="primary"
                size="md"
                loading={isSubmittingAction}
                leftIcon={<Check className="w-4 h-4 stroke-[2.5]" />}
                className="flex-1 sm:flex-none"
              >
                تأكيد وتسجيل الحركة
              </Button>
            </div>
          </div>
        }
      >
        <form id="record-movement-form" onSubmit={handleRecordMovement} noValidate className="space-y-4 text-xs focus:outline-none">
          {movementModalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{movementModalError}</span>
            </div>
          )}
          {/* Fabric Picker */}
          <div className="space-y-1.5">
            <label className="font-bold text-stone-800 dark:text-stone-200 text-xs flex flex-wrap items-center justify-between gap-1.5">
              <span>صنف القماش المراد تسجيل الحركة له <span className="text-rose-600 dark:text-rose-400">*</span></span>
              {selectedMovementFabric && (
                <span className="text-[11px] font-normal text-stone-500 dark:text-[#A9B7C0]">
                  الرصيد المسجل: <strong className="font-black text-amber-800 dark:text-amber-300 tabular-nums">{selectedMovementFabric.quantity} {UNIT_LABELS[selectedMovementFabric.unit]}</strong>
                </span>
              )}
            </label>
            <Select
              value={movementFabricId}
              onChange={(e) => {
                const nextFabId = e.target.value;
                setMovementFabricId(nextFabId);
                const nextFab = fabrics.find((f) => f.id === nextFabId);
                const nextCols = Array.isArray(nextFab?.colors) ? nextFab.colors : [];
                const firstVisible = nextCols.find((c) => !c.isHidden) || nextCols[0];
                setMovementColorId(firstVisible?.id || '');
              }}
              className="kh-input w-full p-3 font-bold text-sm min-h-[46px]"
              required
            >
              <option value="">-- اختر صنف القماش من المخزون --</option>
              {fabrics.map(f => (
                <option key={f.id} value={f.id}>
                  {f.name} ({formatFabricColorBadgeText(f)}) - متوفر: {f.quantity} {UNIT_LABELS[f.unit]} {f.location ? `· رف: ${f.location}` : ''}
                </option>
              ))}
            </Select>

            {selectedMovementFabric && Array.isArray(selectedMovementFabric.colors) && selectedMovementFabric.colors.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <label className="block font-bold text-stone-800 dark:text-stone-200 text-xs">
                  لون القماش {resolveFabricColorTrackingMode(selectedMovementFabric) === 'per_color' ? '(مرتبط برصيد اللون)' : '(اختياري للتوثيق)'}
                </label>
                <Select
                  value={movementColorId}
                  onChange={(e) => setMovementColorId(e.target.value)}
                  className="kh-input w-full p-2.5 font-bold text-xs min-h-[42px]"
                >
                  <option value="">
                    {resolveFabricColorTrackingMode(selectedMovementFabric) === 'per_color'
                      ? `-- رصيد عام غير موزع (متاح: ${Math.max(0, getFabricColorAllocationSummary(selectedMovementFabric).unallocatedQuantity)} ${UNIT_LABELS[selectedMovementFabric.unit]}) --`
                      : '-- جميع الألوان / بدون تحديد --'}
                  </option>
                  {selectedMovementFabric.colors.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                      {col.isHidden ? ' (مخفي)' : ''}
                      {resolveFabricColorTrackingMode(selectedMovementFabric) === 'per_color'
                        ? ` — متاح: ${col.quantity ?? 0} ${UNIT_LABELS[selectedMovementFabric.unit]}`
                        : ''}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {selectedMovementFabric && (
              <div className="p-3 bg-[#F9F3E6] dark:bg-[#1E2B33] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-3 text-xs atelier-woven-label">
                <div className="flex items-center gap-3">
                  <AtelierFabricBolt
                    primaryColor={selectedMovementColor?.colorHex || selectedMovementFabric.colorHex || '#FAF9F6'}
                    colors={
                      !selectedMovementColor && Array.isArray(selectedMovementFabric.colors) && selectedMovementFabric.colors.length > 1
                        ? selectedMovementFabric.colors.filter((c) => !c.isHidden).slice(0, 4).map((c) => c.colorHex || '#E2E8F0')
                        : undefined
                    }
                    weave={inferTextileWeave(selectedMovementFabric.category, selectedMovementFabric.composition, selectedMovementFabric.season)}
                    className="w-16 h-12 shrink-0"
                  />
                  <div>
                    <div className="font-bold text-stone-900 dark:text-white">
                      {selectedMovementFabric.name}
                      {selectedMovementColor ? ` · ${selectedMovementColor.name}` : ''}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">
                      {selectedMovementFabric.category || 'عام'} · {selectedMovementColor?.name || formatFabricColorBadgeText(selectedMovementFabric)}
                      {selectedMovementFabric.location ? ` · مكان الرف: ${selectedMovementFabric.location}` : ''}
                    </div>
                  </div>
                </div>
                <div className="text-left shrink-0 space-y-0.5">
                  <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">
                    {selectedMovementColor && resolveFabricColorTrackingMode(selectedMovementFabric) === 'per_color'
                      ? `رصيد اللون (${selectedMovementColor.name}) / الإجمالي`
                      : 'الرصيد المتاح'}
                  </div>
                  <div className="font-black text-sm text-stone-900 dark:text-white tabular-nums">
                    {selectedMovementColor && resolveFabricColorTrackingMode(selectedMovementFabric) === 'per_color' ? (
                      <>
                        <span>{selectedMovementColor.quantity ?? 0}</span>
                        <span className="text-stone-400 mx-1">/</span>
                        <span>{selectedMovementFabric.quantity}</span>
                      </>
                    ) : (
                      selectedMovementFabric.quantity
                    )}{' '}
                    <span className="text-[11px] font-bold text-stone-600 dark:text-stone-300">
                      {UNIT_LABELS[selectedMovementFabric.unit]}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Movement Type */}
          <div className="space-y-1.5">
            <label className="block font-bold text-stone-800 dark:text-stone-200 text-xs">
              نوع الحركة المخزنية <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'in', label: 'توريد وارد (+)', sub: 'زيادة الرصيد من مورد' },
                { id: 'out', label: 'صرف يدوي (-)', sub: 'سحب قماش للتفصيل' },
                { id: 'waste', label: 'تالف / هالك (-)', sub: 'عيب نسيجي أو هالك قص' },
                { id: 'adjustment', label: 'تسوية رصيد (=)', sub: 'مطابقة فعلية بالجرد' },
              ].map(t => {
                const isSelected = movementType === t.id;
                return (
                  <OptionTile
                    key={t.id}
                    selected={isSelected}
                    tone="amber"
                    onClick={() => {
                      setMovementType(t.id as ThobeStockMovementType);
                      if (!movementReason || movementReason.startsWith('استلام') || movementReason.startsWith('صرف') || movementReason.startsWith('هالك') || movementReason.startsWith('تسوية')) {
                        if (t.id === 'in') setMovementReason('استلام طاقة جديدة من المورد');
                        else if (t.id === 'out') setMovementReason('صرف قماش للعمل في المشغل');
                        else if (t.id === 'waste') setMovementReason('هالك قص أو عيب نسيجي');
                        else if (t.id === 'adjustment') setMovementReason('تسوية جرد دوري ومطابقة الرصيد');
                      }
                    }}
                    className="p-3 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className={`font-black text-xs ${isSelected ? 'text-amber-950 dark:text-amber-200' : 'text-stone-900 dark:text-white'}`}>
                        {t.label}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
                    </div>
                    <span className="text-[10px] text-stone-500 dark:text-[#A9B7C0] mt-1 leading-tight">{t.sub}</span>
                  </OptionTile>
                );
              })}
            </div>
          </div>

          {/* Quantity Input & Quick Chips */}
          <div className="space-y-1.5">
            <label className="font-bold text-stone-800 dark:text-stone-200 text-xs flex flex-wrap items-center justify-between gap-1.5">
              <span>
                الكمية المراد تسجيلها {selectedMovementFabric ? `(${UNIT_LABELS[selectedMovementFabric.unit]})` : ''} <span className="text-rose-600 dark:text-rose-400">*</span>
              </span>
              {movementType === 'in' && <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">+ إضافة للرصيد</span>}
              {(movementType === 'out' || movementType === 'waste') && <span className="text-[11px] text-rose-700 dark:text-rose-400 font-bold">- خصم من الرصيد</span>}
              {movementType === 'adjustment' && <span className="text-[11px] text-amber-700 dark:text-amber-400 font-bold">= الرصيد الفعلي الجديد</span>}
            </label>
            <div className="relative">
              <input
                ref={movementQtyInputRef}
                type="number"
                step="0.25"
                min="0"
                value={movementQty}
                onChange={(e) => {
                  setMovementModalError(null);
                  setMovementQty(e.target.value === '' ? '' : parseFloat(e.target.value));
                }}
                placeholder="مثال: 3.5 أو 10 أو 25"
                className="kh-input w-full p-3 font-black text-base text-center min-h-[46px]"
                required
              />
              {selectedMovementFabric && (
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 dark:text-[#A9B7C0]">
                  {UNIT_LABELS[selectedMovementFabric.unit]}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] ml-1">كميات سريعة:</span>
              {[
                { label: '+0.5 م', val: 0.5 },
                { label: '+1 م', val: 1 },
                { label: '+3.5 م (ثوب)', val: 3.5 },
                { label: '+10 م', val: 10 },
                { label: '+25 م (طاقة)', val: 25 },
              ].map(chip => (
                <button
                  key={chip.val}
                  type="button"
                  onClick={() => {
                    const current = Number(movementQty) || 0;
                    setMovementQty(parseFloat((current + chip.val).toFixed(2)));
                  }}
                  className="min-h-[44px] px-3 py-1.5 bg-stone-100 dark:bg-[#22353E] hover:bg-stone-200 dark:hover:bg-[#283E48] text-stone-700 dark:text-stone-200 border border-stone-200/80 dark:border-[#3E5358] rounded-xl text-xs font-bold cursor-pointer transition-colors"
                >
                  {chip.label}
                </button>
              ))}
              {movementQty !== '' && (
                <button
                  type="button"
                  onClick={() => setMovementQty('')}
                  className="min-h-[44px] px-3 py-1.5 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-bold cursor-pointer mr-auto"
                >
                  تفريغ
                </button>
              )}
            </div>

            {/* Smart Reorder Quantity Suggestion when Restocking Low/Out Fabric */}
            {movementType === 'in' &&
              selectedMovementFabric &&
              selectedMovementFabric.quantity <= selectedMovementFabric.minAlertThreshold && (() => {
                const suggestion = getFabricReorderSuggestion(selectedMovementFabric);
                if (!suggestion.needsReorder || suggestion.suggestedAddQty <= 0) return null;
                return (
                  <div className="mt-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMovementModalError(null);
                        setMovementQty(suggestion.suggestedAddQty);
                        if (!movementReason.trim()) {
                          setMovementReason('إعادة توريد لتغطية حد التنبيه');
                        }
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/15 text-amber-900 dark:text-amber-200 text-xs font-bold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>كمية إعادة الطلب المقترحة (حد التنبيه {selectedMovementFabric.minAlertThreshold} {UNIT_SHORT_LABELS[selectedMovementFabric.unit]}):</span>
                      </span>
                      <span className="tabular-nums font-black text-[#1E2B33] dark:text-[#A9B7C0] shrink-0">
                        +{suggestion.suggestedAddQty} {UNIT_SHORT_LABELS[selectedMovementFabric.unit]}
                      </span>
                    </button>
                    <p className="text-[10.5px] text-[#6E6557] dark:text-[#8CA0AC] px-1">
                      معاينة مسبقة قابلة للتعديل — لن يُحفظ أي سجل حتى تضغط «تأكيد وتسجيل الحركة».
                    </p>
                  </div>
                );
              })()}
          </div>

          {/* Projected Balance Live Preview */}
          {selectedMovementFabric && movementQty !== '' && Number(movementQty) >= 0 && (() => {
            const qtyNum = Number(movementQty);
            if (qtyNum === 0 && movementType !== 'adjustment') return null;

            const isPerColor =
              resolveFabricColorTrackingMode(selectedMovementFabric) === 'per_color' &&
              Boolean(selectedMovementColor);
            const curColorQty = selectedMovementColor ? roundQty(selectedMovementColor.quantity ?? 0) : 0;

            let projected = selectedMovementFabric.quantity;
            let projectedColor = curColorQty;

            if (movementType === 'in') {
              projected = selectedMovementFabric.quantity + qtyNum;
              if (isPerColor) projectedColor = curColorQty + qtyNum;
            } else if (movementType === 'out' || movementType === 'waste') {
              projected = selectedMovementFabric.quantity - qtyNum;
              if (isPerColor) projectedColor = curColorQty - qtyNum;
            } else if (movementType === 'adjustment') {
              if (isPerColor) {
                projectedColor = qtyNum;
                projected = selectedMovementFabric.quantity + (qtyNum - curColorQty);
              } else {
                projected = qtyNum;
              }
            }

            const isNegative = projected < 0 || (isPerColor && projectedColor < 0);

            return (
              <div className={`p-3 rounded-2xl border space-y-1.5 ${
                isNegative
                  ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/35 text-rose-950 dark:text-rose-200'
                  : 'bg-amber-50/70 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-950 dark:text-amber-200'
              }`}>
                {isPerColor && selectedMovementColor && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold">رصيد اللون ({selectedMovementColor.name}) بعد الحركة:</span>
                    <div className="font-mono flex items-center gap-1.5 font-black text-sm tabular-nums">
                      <span className="text-stone-500 dark:text-[#A9B7C0]">{curColorQty}</span>
                      <ArrowLeft className="w-3.5 h-3.5 text-stone-400" />
                      <span className={projectedColor < 0 ? 'text-rose-700 dark:text-rose-300 font-black' : 'text-emerald-700 dark:text-emerald-300 font-black'}>
                        {parseFloat(projectedColor.toFixed(2))} {UNIT_LABELS[selectedMovementFabric.unit]}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold">إجمالي القماش بعد تأكيد الحركة:</span>
                  <div className="font-mono flex items-center gap-1.5 font-black text-sm tabular-nums">
                    <span className="text-stone-500 dark:text-[#A9B7C0]">{selectedMovementFabric.quantity}</span>
                    <ArrowLeft className="w-3.5 h-3.5 text-stone-400" />
                    <span className={projected < 0 ? 'text-rose-700 dark:text-rose-300 font-black' : 'text-emerald-700 dark:text-emerald-300 font-black'}>
                      {parseFloat(projected.toFixed(2))} {UNIT_LABELS[selectedMovementFabric.unit]}
                    </span>
                  </div>
                </div>
                {isNegative && (
                  <div className="mt-1 text-[11px] text-rose-700 dark:text-rose-300 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>تحذير: الكمية المصروفة تتجاوز الرصيد المتاح!</span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Movement Reason */}
          <div className="space-y-1.5">
            <label className="block font-bold text-stone-800 dark:text-stone-200 text-xs">
              سبب أو بيان الحركة <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={movementReason}
              onChange={(e) => setMovementReason(e.target.value)}
              placeholder="مثال: توريد طاقة جديدة من المورد / قص ثوب..."
              className="kh-input w-full p-2.5 text-xs min-h-[42px]"
              required
            />
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="text-[10px] font-bold text-stone-400 dark:text-[#A9B7C0]">اقتراحات:</span>
              {[
                'توريد طاقة جديدة من المورد',
                'صرف قماش للقص',
                'هالك قص وعيوب نسيج',
                'تسوية جرد دوري للمشغل'
              ].map(reasonSuggestion => (
                <button
                  key={reasonSuggestion}
                  type="button"
                  onClick={() => setMovementReason(reasonSuggestion)}
                  className="px-2 py-0.5 bg-stone-100 dark:bg-[#22353E] hover:bg-stone-200 dark:hover:bg-[#283E48] text-stone-600 dark:text-stone-300 rounded-lg text-[10px] font-medium cursor-pointer"
                >
                  {reasonSuggestion}
                </button>
              ))}
            </div>
          </div>

          {/* Additional Notes */}
          <div className="space-y-1.5">
            <label className="block font-bold text-stone-800 dark:text-stone-200 text-xs">
              ملاحظات إضافية أو رقم المرجع (اختياري)
            </label>
            <input
              type="text"
              value={movementNotes}
              onChange={(e) => setMovementNotes(e.target.value)}
              placeholder="رقم فاتورة المورد، اسم الموزع، سبب التلف، تفاصيل إضافية..."
              className="kh-input w-full p-2.5 text-xs min-h-[42px]"
            />
            {knownSupplierNames.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-[10px] font-bold text-stone-400 dark:text-[#A9B7C0]">المورد:</span>
                {(selectedMovementFabric?.supplierName
                  ? [
                      selectedMovementFabric.supplierName,
                      ...knownSupplierNames.filter((n) => n !== selectedMovementFabric.supplierName),
                    ]
                  : knownSupplierNames
                )
                  .slice(0, 4)
                  .map((supName) => (
                    <button
                      key={supName}
                      type="button"
                      onClick={() => {
                        const tag = `المورد: ${supName}`;
                        setMovementNotes((prev) =>
                          prev.includes(tag) ? prev : prev.trim() ? `${prev.trim()} — ${tag}` : tag
                        );
                      }}
                      className="px-2 py-0.5 bg-[#264B53]/10 dark:bg-[#264B53]/12 hover:bg-[#264B53]/15 text-[#1E2B33] dark:text-[#A9B7C0] rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      {supName}
                    </button>
                  ))}
              </div>
            )}
          </div>
        </form>
      </ModalShell>

      {/* 2. Add / Edit Fabric Modal — Clean Single-Screen Fast Form */}
      <ModalShell
        isOpen={isAddModalOpen}
        onClose={handleRequestCloseAddModal}
        closeOnBackdropClick={false}
        portal={true}
        zIndexClass="z-9999"
        size="xl"
        mobileFullScreen={true}
        headerTone="navy"
        icon={<Package className="w-5 h-5" />}
        title={editingFabric ? `تعديل: ${editingFabric.name}` : 'إضافة قماش جديد'}
        subtitle={
          editingFabric
            ? 'عدّل الأساسيات أو الألوان واحفظ مباشرة'
            : 'أدخل الأساسيات واحفظ فوراً — والتفاصيل الإضافية اختيارية'
        }
        bodyClassName="p-4 sm:p-6"
        footer={
          <div className="flex items-center justify-between gap-2.5 w-full">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleRequestCloseAddModal}
              className="min-h-[48px] px-5"
            >
              إلغاء
            </Button>

            <Button
              type="submit"
              form="add-fabric-form"
              variant="primary"
              size="md"
              loading={isSubmittingAction}
              leftIcon={<Check className="w-4 h-4 stroke-[2.5]" />}
              className="min-h-[48px] flex-1 sm:flex-initial sm:px-8 text-sm font-black"
            >
              {editingFabric ? 'حفظ التعديلات' : 'حفظ وإضافة القماش'}
            </Button>
          </div>
        }
      >
        <form
          id="add-fabric-form"
          onSubmit={handleFormSubmit}
          noValidate
          className="space-y-4 text-xs focus:outline-none"
        >
          {formModalError && (
            <div role="alert" className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formModalError}</span>
            </div>
          )}

          {/* Compact Live Summary Header */}
          <div className="rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <AtelierFabricBolt
                primaryColor={formColorHex || '#E2E8F0'}
                colors={
                  formColorTrackingMode !== 'none' && formColors.length > 0
                    ? formColors.filter((c) => !c.isHidden).slice(0, 4).map((c) => c.colorHex || formColorHex || '#E2E8F0')
                    : undefined
                }
                weave={inferTextileWeave(formCategory, formComposition, formSeason)}
                className="w-16 h-12 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-black text-stone-950 dark:text-white truncate">
                  {formName.trim() || 'قماش جديد'}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-[#A6B6C0] truncate">
                  {formCategory}
                  {' · '}
                  {formColorTrackingMode === 'none'
                    ? formColor.trim() || 'أبيض طبيعي'
                    : `${formColors.length} ${formColors.length === 1 ? 'لون' : 'ألوان'}`}
                </div>
              </div>
            </div>

            <div className="text-left shrink-0 tabular-nums space-y-0.5">
              <div className="text-lg font-black text-stone-950 dark:text-white leading-tight">
                {formQuantity === '' ? '0' : formQuantity}{' '}
                <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                  {UNIT_LABELS[formUnit]}
                </span>
              </div>
              {formUnit === 'meter' && Number(formQuantity) >= 3.5 && (
                <div className="text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0]">
                  ~{Math.floor(Number(formQuantity) / 3.5)} ثوب
                </div>
              )}
              {(() => {
                const q = Math.max(0, Number(formQuantity) || 0);
                const cost = formPurchasePrice.trim() !== '' ? parseFloat(formPurchasePrice) : NaN;
                const sell = formSellingPrice.trim() !== '' ? parseFloat(formSellingPrice) : NaN;
                const hasCost = Number.isFinite(cost) && cost >= 0;
                const hasSell = Number.isFinite(sell) && sell >= 0;
                if (!hasCost && !hasSell) return null;
                const unitVal = hasCost ? cost : sell;
                const totalVal = Math.round(q * unitVal * 100) / 100;
                const marginPct = hasCost && hasSell && sell > 0 ? Math.round(((sell - cost) / sell) * 100) : null;
                return (
                  <div className="text-[10.5px] font-bold text-[#61584B] dark:text-[#A9B7C0] flex flex-wrap justify-end gap-x-1.5">
                    {q > 0 && (
                      <span>
                        {hasCost ? 'القيمة' : 'قيمة البيع'}: {formatMoney(totalVal, currencySymbol)}
                      </span>
                    )}
                    {marginPct !== null && (
                      <span className={marginPct >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                        · هامش {marginPct}%
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Group 1: Essentials & Stock (Always visible, cleanly grouped) */}
          <SectionCard padding="md" className="bg-[#F9F3E6] dark:bg-[#1E2B33] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 space-y-1.5">
                <label className="block font-black text-xs text-stone-800 dark:text-stone-200">
                  اسم القماش <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <input
                  ref={formNameInputRef}
                  type="text"
                  value={formName}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    setFormModalError(null);
                    setIsAddFormDirty(true);
                  }}
                  placeholder="مثال: قطن تيبو ياباني أو سميراميس"
                  className="kh-input w-full px-3.5 py-2.5 font-bold text-sm min-h-[48px]"
                  required
                />
              </div>

              <div className="sm:col-span-5 space-y-1.5">
                <label className="block font-black text-xs text-stone-800 dark:text-stone-200">
                  التصنيف
                </label>
                <Select
                  value={formCategory}
                  onChange={(e) => {
                    setFormCategory(e.target.value);
                    setIsAddFormDirty(true);
                  }}
                  className="kh-input w-full px-3 py-2.5 font-bold text-sm min-h-[48px]"
                >
                  <option value="أقمشة صيفية">أقمشة صيفية</option>
                  <option value="أقمشة شتوية">أقمشة شتوية</option>
                  <option value="أقمشة عبايات">أقمشة عبايات</option>
                  <option value="أقطان طبيعية">أقطان طبيعية</option>
                  <option value="مخلوط سلك">مخلوط سلك</option>
                  <option value="سميراميس">سميراميس</option>
                  <option value="صوف إنجليزي">صوف إنجليزي</option>
                </Select>
              </div>
            </div>

            {/* Quantity + Unit + Alert Threshold grouped together */}
            <div className="pt-3 border-t border-stone-200/80 dark:border-[#2B3E46] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5 space-y-1.5">
                  <label className="block font-black text-xs text-stone-800 dark:text-stone-200">
                    الكمية المتوفرة <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
                      placeholder="0"
                      value={formQuantity}
                      onChange={(e) => {
                        setFormColorsError(null);
                        setFormModalError(null);
                        setIsAddFormDirty(true);
                        const val = e.target.value;
                        if (val === '') {
                          setFormQuantity('');
                        } else {
                          const parsed = parseFloat(val);
                          setFormQuantity(isNaN(parsed) ? '' : Math.max(0, parsed));
                        }
                      }}
                      className="kh-input w-full pl-14 pr-3 py-2.5 font-black text-xl text-center tabular-nums min-h-[50px]"
                      required
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500 dark:text-[#A9B7C0] pointer-events-none">
                      {UNIT_SHORT_LABELS[formUnit]}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-4 space-y-1.5">
                  <label className="block font-black text-xs text-stone-800 dark:text-stone-200">
                    وحدة القياس
                  </label>
                  <Select
                    value={formUnit}
                    onChange={(e) => {
                      setFormUnit(e.target.value as FabricUnit);
                      setIsAddFormDirty(true);
                    }}
                    className="kh-input w-full px-3 py-2.5 font-bold text-sm min-h-[50px]"
                  >
                    <option value="meter">متر</option>
                    <option value="yard">ياردة</option>
                    <option value="roll">طاقة / لفة</option>
                    <option value="piece">قطعة</option>
                  </Select>
                </div>

                <div className="sm:col-span-3 space-y-1.5">
                  <label className="block font-bold text-xs text-stone-600 dark:text-[#A6B6C0]">
                    تنبيه النقص ({UNIT_SHORT_LABELS[formUnit]})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    placeholder="5"
                    value={formMinThreshold}
                    onChange={(e) => {
                      setIsAddFormDirty(true);
                      const val = e.target.value;
                      if (val === '') {
                        setFormMinThreshold('');
                      } else {
                        const parsed = parseFloat(val);
                        setFormMinThreshold(isNaN(parsed) ? '' : Math.max(0, parsed));
                      }
                    }}
                    className="kh-input w-full px-3 py-2.5 font-bold text-sm text-center tabular-nums min-h-[50px]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {[5, 10, 25, 30, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setFormColorsError(null);
                      setFormModalError(null);
                      setIsAddFormDirty(true);
                      setFormQuantity((prev) => roundQty((Number(prev) || 0) + preset));
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#ECE2CE] dark:bg-[#192830] hover:border-[#8A6B3E] text-stone-800 dark:text-stone-200 font-black text-xs tabular-nums cursor-pointer transition-colors"
                  >
                    +{preset}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setFormQuantity(0);
                    setIsAddFormDirty(true);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-[#345E67] text-stone-500 dark:text-[#A9B7C0] hover:text-rose-600 text-xs font-bold cursor-pointer mr-auto"
                >
                  تصفير
                </button>
              </div>
            </div>
          </SectionCard>

          {/* Group 2: Colors (Clean Segmented Control + Streamlined Picker) */}
          <SectionCard padding="md" className="bg-[#F9F3E6] dark:bg-[#1E2B33] space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <h4 className="font-black text-xs sm:text-sm text-stone-900 dark:text-white">
                  اللون والألوان المتوفرة
                </h4>
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#ECE2CE] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#2C424B]">
                {[
                  { id: 'none' as FabricColorTrackingMode, label: 'لون واحد' },
                  { id: 'total_only' as FabricColorTrackingMode, label: 'عدة ألوان' },
                  { id: 'per_color' as FabricColorTrackingMode, label: 'كمية لكل لون' },
                ].map((m) => {
                  const active = formColorTrackingMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSwitchColorTrackingMode(m.id)}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1E2B33] dark:bg-[#E08A3C] text-white dark:text-[#141E26] shadow-2xs'
                          : 'text-stone-600 dark:text-[#A6B6C0] hover:text-stone-900 dark:hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {formColorTrackingMode === 'none' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <AtelierColorPicker
                    variant="swatch"
                    value={formColorHex}
                    onChange={(hex) => {
                      setFormColorHex(hex);
                      setIsAddFormDirty(true);
                    }}
                    colorName={formColor}
                    onColorNameChange={(name) => {
                      setFormColor(name);
                      setIsAddFormDirty(true);
                    }}
                    ariaLabel="اختيار درجة اللون"
                    title="اختيار درجة اللون"
                  />
                  <input
                    type="text"
                    value={formColor}
                    onChange={(e) => {
                      setFormColor(e.target.value);
                      setIsAddFormDirty(true);
                    }}
                    placeholder="اسم اللون (مثال: أبيض طبيعي)"
                    className="kh-input flex-1 px-3.5 py-2.5 font-bold text-sm min-h-[48px]"
                    required
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">
                    ألوان سريعة:
                  </span>
                  {COMMON_COLORS.map((c) => {
                    const isSelected = formColorHex.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.name}
                        aria-label={c.name}
                        onClick={() => {
                          setFormColor(c.name);
                          setFormColorHex(c.hex);
                          setIsAddFormDirty(true);
                        }}
                        className={`w-8 h-8 rounded-full border transition-transform cursor-pointer flex items-center justify-center ${
                          isSelected
                            ? 'ring-2 ring-[#E08A3C] ring-offset-2 ring-offset-[#FAFAF8] dark:ring-offset-[#1E2B33] border-stone-600 scale-110'
                            : 'border-stone-300 dark:border-[#3E5358] hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {isSelected && (
                          <Check
                            className={`w-3.5 h-3.5 ${
                              c.hex === '#0F172A' || c.hex === '#1E3A8A' || c.hex === '#78350F' || c.hex === '#64748B'
                                ? 'text-white'
                                : 'text-stone-900'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {formColorTrackingMode === 'per_color' ? (
                  <div
                    className={`p-3 rounded-xl border space-y-2 ${
                      formAllocationPreview.exceedsTotal
                        ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-500/40'
                        : 'bg-white dark:bg-[#192830] border-stone-200 dark:border-[#334448]'
                    }`}
                  >
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div>
                        <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">إجمالي القماش</span>
                        <strong className="text-sm font-black text-stone-900 dark:text-white tabular-nums">
                          {formAllocationPreview.totalQuantity} {UNIT_SHORT_LABELS[formUnit]}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">مجموع الألوان</span>
                        <strong
                          className={`text-sm font-black tabular-nums ${
                            formAllocationPreview.exceedsTotal
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {formAllocationPreview.allocatedSum} {UNIT_SHORT_LABELS[formUnit]}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] block">
                          {formAllocationPreview.unallocatedQuantity < 0 ? 'تجاوز غير مسموح' : 'غير موزع'}
                        </span>
                        <strong
                          className={`text-sm font-black tabular-nums ${
                            formAllocationPreview.unallocatedQuantity < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {formAllocationPreview.unallocatedQuantity} {UNIT_SHORT_LABELS[formUnit]}
                        </strong>
                      </div>
                    </div>
                    {formAllocationPreview.exceedsTotal && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-rose-200 dark:border-rose-500/30 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                        <span>مجموع كميات الألوان لا يجوز أن يتجاوز إجمالي القماش.</span>
                        <button
                          type="button"
                          onClick={() => {
                            setFormQuantity(formAllocationPreview.allocatedSum);
                            setIsAddFormDirty(true);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 text-xs font-bold cursor-pointer"
                        >
                          ضبط الإجمالي لـ {formAllocationPreview.allocatedSum}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] font-medium text-stone-600 dark:text-[#A6B6C0]">
                    تظهر جميع الألوان عند إنشاء الطلب، ويُخصم الاستهلاك من الإجمالي ({formAllocationPreview.totalQuantity} {UNIT_LABELS[formUnit]}) مباشرة.
                  </p>
                )}

                {formColors.length > 0 && (
                  <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5">
                    {formColors.map((col, idx) => {
                      const linkedOrders = getLinkedOrdersForEditingColor(col);
                      const isLockedByOrders = linkedOrders.length > 0;
                      return (
                        <div
                          key={col.id || idx}
                          className={`p-2.5 rounded-xl border flex flex-wrap sm:flex-nowrap items-center gap-2 ${
                            col.isHidden
                              ? 'bg-stone-100/70 dark:bg-[#142027] border-stone-200/70 dark:border-[#2B3E46] opacity-75'
                              : 'bg-white dark:bg-[#192830] border-stone-200 dark:border-[#334448]'
                          }`}
                        >
                          <AtelierColorPicker
                            variant="swatch"
                            size="sm"
                            value={col.colorHex || '#FFFFFF'}
                            onChange={(hex) => {
                              setFormColors((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, colorHex: hex } : item))
                              );
                              setIsAddFormDirty(true);
                            }}
                            colorName={col.name}
                            onColorNameChange={(name) => {
                              setFormColorsError(null);
                              setFormColors((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, name } : item))
                              );
                              setIsAddFormDirty(true);
                            }}
                            title="تغيير درجة اللون"
                          />

                          <div className="flex-1 min-w-[120px] space-y-0.5">
                            <input
                              type="text"
                              value={col.name}
                              onChange={(e) => {
                                setFormColorsError(null);
                                const val = e.target.value;
                                setFormColors((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                                );
                                setIsAddFormDirty(true);
                              }}
                              placeholder="اسم اللون"
                              className="kh-input w-full px-3 py-1.5 text-xs font-bold min-h-[42px]"
                              required
                            />
                            {(col.isHidden || isLockedByOrders) && (
                              <div className="flex items-center gap-2 text-[10px] font-bold">
                                {col.isHidden && (
                                  <span className="text-amber-700 dark:text-amber-400">مخفي عن الطلبات</span>
                                )}
                                {isLockedByOrders && (
                                  <span className="inline-flex items-center gap-0.5 text-stone-500 dark:text-[#A9B7C0]">
                                    <Lock className="w-2.5 h-2.5" />
                                    مرتبط بـ {linkedOrders.length} طلب
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {formColorTrackingMode === 'per_color' && (
                            <div className="w-24 sm:w-28 shrink-0">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.25"
                                min="0"
                                value={col.quantity ?? 0}
                                onChange={(e) => {
                                  setFormColorsError(null);
                                  const raw = e.target.value;
                                  const nextVal = raw === '' ? '' : Math.max(0, parseFloat(raw) || 0);
                                  setFormColors((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, quantity: nextVal } : item
                                    )
                                  );
                                  setIsAddFormDirty(true);
                                }}
                                placeholder="الكمية"
                                className="kh-input w-full px-2 py-1.5 text-xs font-black text-center tabular-nums min-h-[42px]"
                                required
                              />
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleColorHidden(idx)}
                              title={col.isHidden ? 'إظهار اللون للطلبات' : 'إخفاء اللون عن الطلبات الجديدة'}
                              className={`w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                                col.isHidden
                                  ? 'bg-amber-100 dark:bg-amber-500/20 border-amber-300 text-amber-800 dark:text-amber-300'
                                  : 'bg-stone-50 dark:bg-[#22353E] border-stone-200 dark:border-[#334448] text-stone-600 dark:text-stone-300 hover:bg-stone-100'
                              }`}
                            >
                              {col.isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveColorRow(idx)}
                              title={
                                isLockedByOrders
                                  ? 'لا يمكن حذف لون مرتبط بطلبات سابقة (استخدم الإخفاء)'
                                  : 'حذف اللون'
                              }
                              className={`w-10 h-10 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                                isLockedByOrders
                                  ? 'bg-stone-100 dark:bg-[#1B2B33] border-stone-200 dark:border-[#334448] text-stone-400 cursor-not-allowed'
                                  : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100'
                              }`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Quick Add Color Row */}
                <div className="p-3 rounded-xl border border-dashed border-stone-300 dark:border-[#3E5358] bg-white/80 dark:bg-[#192830]/70 space-y-2.5">
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <AtelierColorPicker
                      variant="swatch"
                      value={quickColorHex}
                      onChange={(hex) => setQuickColorHex(hex)}
                      colorName={quickColorName}
                      onColorNameChange={(name) => {
                        setFormColorsError(null);
                        setQuickColorName(name);
                      }}
                      title="انتقاء اللون"
                    />
                    <input
                      type="text"
                      value={quickColorName}
                      onChange={(e) => {
                        setFormColorsError(null);
                        setQuickColorName(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddColorRow();
                        }
                      }}
                      placeholder="اسم لون جديد (مثال: كحلي، سكري...)"
                      className="kh-input flex-1 min-w-[140px] px-3 py-2 text-xs font-bold min-h-[44px]"
                    />
                    {formColorTrackingMode === 'per_color' && (
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.25"
                        min="0"
                        value={quickColorQty}
                        onChange={(e) => {
                          setFormColorsError(null);
                          setQuickColorQty(
                            e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0)
                          );
                        }}
                        placeholder={`الكمية (${UNIT_SHORT_LABELS[formUnit]})`}
                        className="kh-input w-28 px-2.5 py-2 text-xs font-black text-center tabular-nums min-h-[44px]"
                      />
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={handleAddColorRow}
                      leftIcon={<Plus className="w-4 h-4" />}
                      className="shrink-0 min-h-[44px]"
                    >
                      إضافة لون
                    </Button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-stone-400 dark:text-[#A9B7C0] ml-1">اختيار سريع:</span>
                    {COMMON_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.name}
                        aria-label={c.name}
                        onClick={() => {
                          setQuickColorName(c.name);
                          setQuickColorHex(c.hex);
                        }}
                        className="w-7 h-7 rounded-full border border-stone-300 dark:border-[#3E5358] hover:scale-110 transition-transform cursor-pointer"
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>

                {formColorsError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formColorsError}</span>
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          {/* Group 3: Collapsible Pricing, Storage & Supplier */}
          <SectionCard padding="none" className="bg-[#F9F3E6] dark:bg-[#1E2B33] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowPricingAndStorage((v) => !v)}
              aria-expanded={showPricingAndStorage}
              className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-stone-100/60 dark:hover:bg-[#15242D] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Tag className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0" />
                <div className="min-w-0">
                  <span className="font-black text-xs sm:text-sm text-stone-900 dark:text-white block">
                    التسعير والتخزين والمورد (اختياري)
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-[#A9B7C0] truncate block">
                    {formPurchasePrice || formSellingPrice || formLocation || formSupplierName
                      ? [
                          formPurchasePrice ? `شراء ${formPurchasePrice}` : '',
                          formSellingPrice ? `بيع ${formSellingPrice}` : '',
                          formLocation ? `رف ${formLocation}` : '',
                          formSupplierName || '',
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : 'سعر الشراء والبيع، موقع الرف، واسم المورد'}
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-stone-500 shrink-0 transition-transform duration-200 ${
                  showPricingAndStorage ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showPricingAndStorage && (
              <div className="px-4 pb-4 pt-3 border-t border-stone-200/80 dark:border-[#2B3E46] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">سعر الشراء للوحدة</label>
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={formPurchasePrice}
                        onChange={(e) => {
                          setFormPurchasePrice(e.target.value);
                          setIsAddFormDirty(true);
                        }}
                        placeholder="اختياري"
                        className="kh-input w-full px-3 py-2.5 font-bold min-h-[46px]"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400 dark:text-[#A9B7C0]">
                        {currencySymbol}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">سعر البيع المقترح</label>
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        min="0"
                        value={formSellingPrice}
                        onChange={(e) => {
                          setFormSellingPrice(e.target.value);
                          setIsAddFormDirty(true);
                        }}
                        placeholder="اختياري"
                        className="kh-input w-full px-3 py-2.5 font-bold min-h-[46px]"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400 dark:text-[#A9B7C0]">
                        {currencySymbol}
                      </span>
                    </div>
                    {(() => {
                      const buy = parseFloat(formPurchasePrice);
                      const sell = parseFloat(formSellingPrice);
                      if (Number.isFinite(buy) && Number.isFinite(sell) && sell > 0) {
                        const pct = Math.round(((sell - buy) / sell) * 100);
                        return (
                          <span className={`text-[11px] font-bold block tabular-nums ${pct >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            هامش الربح: {pct}% ({(sell - buy).toFixed(1)} {currencySymbol})
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">مكان التخزين / الرف</label>
                    <input
                      type="text"
                      value={formLocation}
                      onChange={(e) => {
                        setFormLocation(e.target.value);
                        setIsAddFormDirty(true);
                      }}
                      placeholder="مثال: الرف A-2"
                      className="kh-input w-full px-3 py-2.5 min-h-[46px]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">المورد / التاجر</label>
                    <input
                      type="text"
                      list="ghorzah-suppliers-datalist"
                      value={formSupplierName}
                      onChange={(e) => {
                        setFormSupplierName(e.target.value);
                        setIsAddFormDirty(true);
                      }}
                      placeholder="اسم المورد أو التاجر"
                      className="kh-input w-full px-3 py-2.5 min-h-[46px]"
                    />
                    <datalist id="ghorzah-suppliers-datalist">
                      {knownSupplierNames.map((sup) => (
                        <option key={sup} value={sup} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>
            )}
          </SectionCard>

          {/* Group 4: Collapsible Textile Specs & Notes */}
          <SectionCard padding="none" className="bg-[#F9F3E6] dark:bg-[#1E2B33] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTextileSpecs((v) => !v)}
              aria-expanded={showTextileSpecs}
              className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-stone-100/60 dark:hover:bg-[#15242D] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <SlidersHorizontal className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E] shrink-0" />
                <div className="min-w-0">
                  <span className="font-black text-xs sm:text-sm text-stone-900 dark:text-white block">
                    مواصفات النسيج والملاحظات (اختياري)
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-[#A9B7C0] truncate block">
                    {formSeason || formOriginCountry || formSkuCode || formFabricWidthCm || formComposition || formNotes
                      ? [
                          formSeason ? FABRIC_SEASON_LABELS[formSeason] : '',
                          formOriginCountry || '',
                          formFabricWidthCm ? `عرض ${formFabricWidthCm} سم` : '',
                          formSkuCode || '',
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'تم إضافة مواصفات وملاحظات'
                      : 'الموسم، بلد المنشأ، عرض الطاقة، كود SKU، والملاحظات'}
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-stone-500 shrink-0 transition-transform duration-200 ${
                  showTextileSpecs ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showTextileSpecs && (
              <div className="px-4 pb-4 pt-3 border-t border-stone-200/80 dark:border-[#2B3E46] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">الموسم</label>
                    <Select
                      value={formSeason}
                      onChange={(e) => {
                        setFormSeason(e.target.value as '' | FabricSeason);
                        setIsAddFormDirty(true);
                      }}
                      className="kh-input w-full px-3 py-2.5 font-bold min-h-[46px]"
                    >
                      <option value="">غير محدد</option>
                      <option value="summer">صيفي</option>
                      <option value="winter">شتوي</option>
                      <option value="all_season">طوال العام</option>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">عرض الطاقة (سم)</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="500"
                      step="1"
                      value={formFabricWidthCm}
                      onChange={(e) => {
                        setIsAddFormDirty(true);
                        const val = e.target.value;
                        setFormFabricWidthCm(val === '' ? '' : Math.min(500, Math.max(0, parseFloat(val) || 0)));
                      }}
                      placeholder="150"
                      className="kh-input w-full px-3 py-2.5 font-bold min-h-[46px]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">بلد المنشأ</label>
                    <input
                      type="text"
                      value={formOriginCountry}
                      onChange={(e) => {
                        setFormOriginCountry(e.target.value);
                        setIsAddFormDirty(true);
                      }}
                      placeholder="اليابان، إيطاليا، سويسرا..."
                      className="kh-input w-full px-3 py-2.5 min-h-[46px]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-stone-800 dark:text-stone-200">كود الصنف (SKU)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={formSkuCode}
                      onChange={(e) => {
                        setFormSkuCode(e.target.value);
                        setIsAddFormDirty(true);
                      }}
                      placeholder="TYB-JP-001"
                      className="kh-input w-full px-3 py-2.5 font-mono text-xs font-bold min-h-[46px]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-stone-800 dark:text-stone-200">خامة النسيج / التركيب</label>
                  <input
                    type="text"
                    value={formComposition}
                    onChange={(e) => {
                      setFormComposition(e.target.value);
                      setIsAddFormDirty(true);
                    }}
                    placeholder="مثال: قطن طبيعي 100%، بوليستر معالج ربع واقف..."
                    className="kh-input w-full px-3 py-2.5 min-h-[46px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-stone-800 dark:text-stone-200">ملاحظات إضافية</label>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => {
                      setFormNotes(e.target.value);
                      setIsAddFormDirty(true);
                    }}
                    placeholder="تعليمات الغسيل، تفاصيل الطاقة، ملاحظات التفصيل..."
                    className="kh-input w-full px-3 py-2.5 min-h-[46px]"
                  />
                </div>
              </div>
            )}
          </SectionCard>
        </form>
      </ModalShell>

      {/* 3. Manual Inventory Check Modal */}
      <ModalShell
        isOpen={Boolean(inventoryTarget)}
        onClose={() => setInventoryTarget(null)}
        portal={true}
        zIndexClass="z-9999"
        size="md"
        headerTone="navy"
        icon={<ClipboardCheck className="w-5 h-5" />}
        title={inventoryTarget ? `جرد قماش: ${inventoryTarget.name}` : 'جرد قماش'}
        bodyClassName="p-4 sm:p-6"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setInventoryTarget(null)}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              form="manual-inventory-form"
              variant="primary"
              size="md"
              loading={isSubmittingAction}
              leftIcon={<Check className="w-4 h-4 stroke-[2.5]" />}
            >
              تأكيد وتحديث الرصيد
            </Button>
          </div>
        }
      >
        {inventoryTarget && (
          <form id="manual-inventory-form" onSubmit={handleSaveManualCheck} noValidate className="space-y-4 text-xs focus:outline-none">
            {auditModalError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{auditModalError}</span>
              </div>
            )}

            <div className="p-3.5 bg-[#F9F3E6] dark:bg-[#1E2B33] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-3 atelier-woven-label">
              <div className="flex items-center gap-3 min-w-0">
                <AtelierFabricBolt
                  primaryColor={inventoryTarget.colorHex || '#E2E8F0'}
                  colors={
                    Array.isArray(inventoryTarget.colors) && inventoryTarget.colors.length > 1
                      ? inventoryTarget.colors.filter((c) => !c.isHidden).slice(0, 4).map((c) => c.colorHex || '#E2E8F0')
                      : undefined
                  }
                  weave={inferTextileWeave(inventoryTarget.category, inventoryTarget.composition, inventoryTarget.season)}
                  className="w-16 h-12 shrink-0"
                />
                <div className="min-w-0">
                  <span className="text-stone-500 dark:text-[#A9B7C0] text-xs block">الرصيد المسجل بالنظام حالياً:</span>
                  <div className="text-[11px] text-stone-400 dark:text-[#7D8797] mt-0.5 break-words">
                    {formatFabricColorBadgeText(inventoryTarget)} {inventoryTarget.location ? `· رف: ${inventoryTarget.location}` : ''}
                  </div>
                </div>
              </div>
              <strong className="font-black text-stone-900 dark:text-white text-lg tabular-nums shrink-0">
                {inventoryTarget.quantity} <span className="text-xs font-bold text-stone-600 dark:text-stone-300">{UNIT_LABELS[inventoryTarget.unit]}</span>
              </strong>
            </div>

            {resolveFabricColorTrackingMode(inventoryTarget) === 'per_color' && (() => {
              const alloc = getFabricColorAllocationSummary(inventoryTarget);
              return (
                <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/35 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                  مجموع الألوان المسجلة: <span className="tabular-nums">{alloc.allocatedSum} {UNIT_LABELS[inventoryTarget.unit]}</span>. لا يمكن أن يقل الإجمالي عن مجموع الألوان؛ لجرد لون محدد استخدم «تسجيل حركة ← تسوية رصيد».
                </div>
              );
            })()}

            <div className="space-y-1.5">
              <label className="block font-bold text-stone-800 dark:text-stone-200 text-xs">
                الرصيد الفعلي بعد العد والقياس ({UNIT_LABELS[inventoryTarget.unit]}) <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <input
                ref={manualCountInputRef}
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0"
                placeholder="0"
                value={manualCount}
                onChange={(e) => {
                  setAuditModalError(null);
                  const val = e.target.value;
                  if (val === '') {
                    setManualCount('');
                  } else {
                    const parsed = parseFloat(val);
                    setManualCount(isNaN(parsed) ? '' : Math.max(0, parsed));
                  }
                }}
                className="kh-input w-full p-3 font-black text-xl text-center min-h-[48px] border-amber-400 dark:border-amber-500/60"
                required
                autoFocus
              />

              <div className="flex flex-wrap items-center gap-1.5 justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setManualCount(prev => Math.max(0, parseFloat(((Number(prev) || 0) - 1).toFixed(2))))}
                  className="px-3 py-1.5 text-xs font-bold bg-stone-100 dark:bg-[#22353E] hover:bg-stone-200 dark:hover:bg-[#283E48] text-stone-700 dark:text-stone-200 rounded-lg cursor-pointer"
                >
                  -1
                </button>
                <button
                  type="button"
                  onClick={() => setManualCount(prev => parseFloat(((Number(prev) || 0) + 1).toFixed(2)))}
                  className="px-3 py-1.5 text-xs font-bold bg-stone-100 dark:bg-[#22353E] hover:bg-stone-200 dark:hover:bg-[#283E48] text-stone-700 dark:text-stone-200 rounded-lg cursor-pointer"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => setManualCount(prev => parseFloat(((Number(prev) || 0) + 5).toFixed(2)))}
                  className="px-3 py-1.5 text-xs font-bold bg-stone-100 dark:bg-[#22353E] hover:bg-stone-200 dark:hover:bg-[#283E48] text-stone-700 dark:text-stone-200 rounded-lg cursor-pointer"
                >
                  +5
                </button>
                <button
                  type="button"
                  onClick={() => setManualCount(prev => parseFloat(((Number(prev) || 0) + 25).toFixed(2)))}
                  className="px-3 py-1.5 text-xs font-bold bg-stone-100 dark:bg-[#22353E] hover:bg-stone-200 dark:hover:bg-[#283E48] text-stone-700 dark:text-stone-200 rounded-lg cursor-pointer"
                >
                  +25 طاقة
                </button>
              </div>
            </div>

            {/* Difference Box */}
            {(() => {
              const diff = parseFloat(((Number(manualCount) || 0) - inventoryTarget.quantity).toFixed(2));
              const hasDiff = Math.abs(diff) > 0.01;
              return (
                <div className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
                  !hasDiff
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/35'
                    : diff > 0
                      ? 'bg-[#1E2B33]/10 dark:bg-[#264B53]/30 text-[#1E2B33] dark:text-[#A9B7C0] border-[#1E2B33]/25 dark:border-[#345E67]/35'
                      : 'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/35'
                }`}>
                  <span>فارق الجرد:</span>
                  <span className="font-mono font-black tabular-nums">
                    {!hasDiff ? 'مطابق تماماً (لا فارق)' : diff > 0 ? `+${diff} فائض` : `${diff} عجز`} {UNIT_LABELS[inventoryTarget.unit]}
                  </span>
                </div>
              );
            })()}

            <div className="space-y-1">
              <label className="block font-bold text-stone-700 dark:text-stone-200">ملاحظات الجرد (اختياري)</label>
              <input
                type="text"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="سبب الفارق إن وجد (مثال: عجز قص / هالك / زيادة توريد)"
                className="kh-input w-full p-2.5 font-medium min-h-[42px]"
              />
            </div>
          </form>
        )}
      </ModalShell>

      {/* 4. Delete Fabric Confirmation Modal */}
      <ConfirmDialogModal
        isOpen={Boolean(fabricToDelete)}
        title="تأكيد حذف القماش"
        description={
          fabricToDelete
            ? `هل أنت متأكد من حذف صنف قماش "${fabricToDelete.name}" من المخزون نهائياً؟`
            : ''
        }
        confirmLabel="نعم، احذف القماش"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setFabricToDelete(null)}
      />

      {/* 4b. Unsaved Add/Edit Fabric Exit Guard */}
      <ConfirmDialogModal
        isOpen={showAddExitConfirm}
        title="تجاهل التعديلات غير المحفوظة؟"
        description="لقد أدخلت بيانات في بطاقة القماش ولم تقم بحفظها بعد. هل تريد الإغلاق وتجاهل التغييرات؟"
        confirmLabel="تجاهل وإغلاق"
        cancelLabel="متابعة التعديل"
        variant="warning"
        onConfirm={() => {
          setShowAddExitConfirm(false);
          setIsAddFormDirty(false);
          setIsAddModalOpen(false);
          resetForm();
        }}
        onCancel={() => setShowAddExitConfirm(false)}
      />

      {/* 5. Continuous Stocktaking & Variance Reconciliation Modal */}
      {isAuditModalOpen && (
        <React.Suspense fallback={null}>
          <LazyInventoryAuditModal
            isOpen={isAuditModalOpen}
            onClose={() => setIsAuditModalOpen(false)}
            fabrics={fabrics}
            shop={shop}
            workshopId={workshopId}
            workshopType={workshopType}
            currentUser={currentUser}
            onAuditCompleted={() => {
              reloadMovements();
              setAuditSessionsCount(getWorkshopAuditSessions(workshopId).length);
              if (onRefreshData) {
                onRefreshData();
              }
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('inventoryUpdated'));
              }
            }}
          />
        </React.Suspense>
      )}

      {/* 6. Rich Fabric Detail Inspection Modal */}
      <FabricDetailModal
        isOpen={Boolean(detailFabric)}
        fabric={detailFabric}
        workshopName={shop?.name}
        currencySymbol={currencySymbol}
        usageStats={detailFabric ? fabricUsageIndex.get(detailFabric.id) : undefined}
        movements={movements}
        suppliers={workshopSuppliers}
        purchases={workshopPurchases}
        onClose={() => setDetailFabricId(null)}
        onEdit={handleOpenEdit}
        onOpenMovement={handleOpenMovement}
        onOpenManualCheck={handleOpenManualCheck}
        onDelete={handleRequestDeleteFabric}
        onViewActiveOrders={onNavigateTab ? handleViewFabricActiveOrders : undefined}
      />

      {/* 6a. Pre-filled Low-Stock Reorder Preview Modal (Preview Only — No Auto-Save) */}
      <ModalShell
        isOpen={isReorderPreviewOpen}
        onClose={() => setIsReorderPreviewOpen(false)}
        portal={true}
        zIndexClass="z-9999"
        size="xl"
        mobileFullScreen={true}
        headerTone="navy"
        icon={<ClipboardCheck className="w-5 h-5" />}
        title="معاينة إعادة طلب النواقص"
        subtitle="معاينة مسبقة قابلة للمراجعة فقط — لن يُحفظ أي سجل أو طلب تلقائياً"
        bodyClassName="p-4 sm:p-6 space-y-4"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsReorderPreviewOpen(false)}
              className="min-h-[44px]"
            >
              إغلاق المعاينة
            </Button>
            {lowStockFabrics.length > 0 && (
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleCopyReorderList}
                leftIcon={copiedReorderList ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                className="min-h-[44px]"
              >
                {copiedReorderList ? 'تم نسخ القائمة' : 'نسخ قائمة التوريد'}
              </Button>
            )}
          </div>
        }
      >
        {lowStockFabrics.length === 0 ? (
          <EmptyState
            icon={<Check className="w-7 h-7 text-emerald-600 dark:text-emerald-300" />}
            title="لا توجد أصناف بحاجة لإعادة طلب"
            description="جميع الأقمشة حالياً فوق حد التنبيه المسجل."
          />
        ) : (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 dark:bg-amber-500/12 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-amber-900 dark:text-amber-200 tabular-nums">
              <span className="font-bold">
                عدد الأصناف الناقصة: <strong>{lowStockFabrics.length}</strong>
                {outOfStockFabrics.length > 0 ? ` (منها ${outOfStockFabrics.length} نفد بالكامل)` : ''}
              </span>
              {totalReorderCost > 0 && (
                <span className="font-black">
                  التكلفة التقديرية: ~{formatMoney(totalReorderCost, currencySymbol)}
                </span>
              )}
            </div>

            <div className="divide-y divide-[#DECDA6] dark:divide-[#345E67] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] overflow-hidden bg-[#FFFCF5] dark:bg-[#244951]">
              {lowStockFabrics.map((fab) => {
                const suggestion = getFabricReorderSuggestion(fab);
                const unitShort = UNIT_SHORT_LABELS[fab.unit];
                const isOut = fab.quantity === 0;
                return (
                  <div
                    key={fab.id}
                    className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm text-[#1E2B33] dark:text-white truncate">
                          {fab.name}
                        </span>
                        <span
                          className={`text-[10.5px] font-black px-2 py-0.5 rounded-md ${
                            isOut
                              ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {isOut ? 'نفد' : 'منخفض'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          المتبقي: <strong>{fab.quantity} {unitShort}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>حد التنبيه: {fab.minAlertThreshold} {unitShort}</span>
                        {fab.supplierName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>المورد: {fab.supplierName}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 tabular-nums">
                      <div className="text-right sm:text-left">
                        <div className="font-black text-[#1E2B33] dark:text-[#A9B7C0]">
                          مقترح: +{suggestion.suggestedAddQty} {unitShort}
                        </div>
                        {suggestion.estimatedCost !== null && (
                          <div className="text-[10.5px] text-[#7A6B50] dark:text-[#A9B7C0]">
                            ~{formatMoney(suggestion.estimatedCost, currencySymbol)}
                          </div>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setIsReorderPreviewOpen(false);
                          handleOpenMovement(fab.id, 'in');
                        }}
                        className="min-h-[38px] whitespace-nowrap"
                      >
                        تعبئة توريد
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </ModalShell>

      {/* 6b. In-App Printable Shelf & Bolt Labels Preview Modal (manual print only) */}
      <ShelfLabelsPreviewModal
        isOpen={Boolean(shelfLabelsTarget)}
        fabrics={shelfLabelsTarget || []}
        workshopName={shop?.name}
        currencySymbol={currencySymbol}
        onClose={() => setShelfLabelsTarget(null)}
      />

      {/* 7. Mobile-First Quick Actions Sheet */}
      <ModalShell
        isOpen={Boolean(liveActionMenuFabric)}
        onClose={() => setActionMenuFabric(null)}
        portal={true}
        zIndexClass="z-9999"
        size="sm"
        headerTone="navy"
        icon={<SlidersHorizontal className="w-5 h-5" />}
        title={liveActionMenuFabric ? liveActionMenuFabric.name : 'إجراءات القماش'}
        subtitle={
          liveActionMenuFabric
            ? `الرصيد الحالي: ${liveActionMenuFabric.quantity} ${UNIT_LABELS[liveActionMenuFabric.unit]}`
            : undefined
        }
        bodyClassName="p-3.5 sm:p-4"
      >
        {liveActionMenuFabric && (
          <div className="space-y-2.5">
            {/* Quick +1 / -1 Stock Adjust Row */}
            <div className="p-3 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">
                  تعديل سريع للرصيد
                </div>
                <div className="text-sm font-black text-stone-950 dark:text-white tabular-nums">
                  {liveActionMenuFabric.quantity} {UNIT_LABELS[liveActionMenuFabric.unit]}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={liveActionMenuFabric.quantity <= 0}
                  onClick={() => handleQuickAdjust(liveActionMenuFabric, -1)}
                  className="min-h-[44px] min-w-[52px] font-black"
                >
                  -1
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleQuickAdjust(liveActionMenuFabric, 1)}
                  className="min-h-[44px] min-w-[52px] font-black"
                >
                  +1
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  const target = liveActionMenuFabric;
                  setActionMenuFabric(null);
                  handleOpenDetails(target);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] hover:border-[#E08A3C] flex items-center justify-between gap-2 text-xs font-bold text-[#1E2B33] dark:text-white cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Eye className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0]" />
                  <span>عرض التفاصيل الكاملة وحاسبة القص</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-stone-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = liveActionMenuFabric;
                  setActionMenuFabric(null);
                  handleOpenMovement(target.id);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] hover:border-[#E08A3C] flex items-center justify-between gap-2 text-xs font-bold text-[#1E2B33] dark:text-white cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <History className="w-4 h-4 text-[#E08A3C] dark:text-[#F0A85E]" />
                  <span>تسجيل حركة مخزون (توريد / صرف / تالف)</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-stone-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = liveActionMenuFabric;
                  setActionMenuFabric(null);
                  handleOpenManualCheck(target);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] hover:border-[#E08A3C] flex items-center justify-between gap-2 text-xs font-bold text-[#1E2B33] dark:text-white cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <ClipboardCheck className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />
                  <span>جرد ومطابقة الرصيد</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-stone-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = liveActionMenuFabric;
                  setActionMenuFabric(null);
                  handleOpenEdit(target);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] hover:border-[#E08A3C] flex items-center justify-between gap-2 text-xs font-bold text-[#1E2B33] dark:text-white cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Edit3 className="w-4 h-4 text-stone-600 dark:text-stone-300" />
                  <span>تعديل البيانات والألوان</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-stone-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = liveActionMenuFabric;
                  setActionMenuFabric(null);
                  handleDownloadBoltTag(target);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] hover:border-[#E08A3C] flex items-center justify-between gap-2 text-xs font-bold text-[#1E2B33] dark:text-white cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Download className="w-4 h-4 text-[#1E2B33] dark:text-[#A9B7C0]" />
                  <span>تنزيل بطاقة الطاقة للطباعة</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-stone-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = liveActionMenuFabric;
                  setActionMenuFabric(null);
                  handleRequestDeleteFabric(target);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/70 dark:bg-rose-950/25 hover:bg-rose-100/80 dark:hover:bg-rose-950/45 flex items-center justify-between gap-2 text-xs font-bold text-rose-700 dark:text-rose-300 cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Trash2 className="w-4 h-4" />
                  <span>حذف القماش من المخزون</span>
                </span>
                <ChevronLeft className="w-4 h-4 opacity-70" />
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
};

export const InventoryList = React.memo(InventoryListComponent);
