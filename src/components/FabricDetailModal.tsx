import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  EyeOff,
  History,
  Layers,
  Mail,
  MapPin,
  Package,
  Palette,
  Phone,
  Ruler,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import { FabricUnit, InventoryFabric } from '../types';
import {
  formatFabricColorBadgeText,
  getFabricColorAllocationSummary,
  resolveFabricColorTrackingMode,
  roundQty,
} from '../utils/fabricColors';
import {
  FABRIC_SEASON_LABELS,
  FABRIC_UNIT_LABELS,
  FABRIC_UNIT_SHORT_LABELS,
  FabricUsageStats,
  downloadFabricBoltTagSvg,
  buildSupplierReorderText,
  getFabricCuttingYield,
  getFabricMetersEquivalent,
  getFabricReorderSuggestion,
  getFabricValuation,
  getOffcutRecommendation,
  getTextileCraftGuidance,
} from '../utils/inventoryInsights';
import type { PurchaseOrderRecord, SupplierRecord } from '../utils/workshopOperationsStorage';
import { normalizeArabicText } from '../utils/searchUtils';
import {
  THOBE_MOVEMENT_TYPE_CONFIG,
  ThobeStockMovement,
  ThobeStockMovementType,
} from '../utils/thobeInventoryStorage';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import { FabricRollMovementSVG } from './ui/GhurzahAestheticArt';
import {
  AtelierCornerCrests,
  AtelierFabricBolt,
  AtelierOrnamentalDivider,
  AtelierTextileWeaveLoupe,
  BespokeGarmentSilhouette,
  GarmentVectorType,
  inferTextileWeave,
  TextileWeaveType,
} from './ui/AtelierCraftVectors';
import {
  Button,
  ModalShell,
  SectionHeading,
  SegmentedTabs,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';

interface FabricDetailModalProps {
  isOpen: boolean;
  fabric: InventoryFabric | null;
  workshopName?: string;
  currencySymbol: string;
  usageStats?: FabricUsageStats;
  movements: ThobeStockMovement[];
  suppliers?: SupplierRecord[];
  purchases?: PurchaseOrderRecord[];
  onClose: () => void;
  onEdit: (fabric: InventoryFabric) => void;
  onOpenMovement: (
    fabricId: string,
    initialType?: ThobeStockMovementType,
    initialColorId?: string
  ) => void;
  onOpenManualCheck: (fabric: InventoryFabric) => void;
  onDelete?: (fabric: InventoryFabric) => void;
  onViewActiveOrders?: (fabric: InventoryFabric) => void;
}

const WEAVE_LABEL_AR: Record<TextileWeaveType, string> = {
  twill: 'نسيج تويل مائل',
  wool: 'صوف متعرج فاخر',
  linen: 'كتان وقطن طبيعي',
  silk: 'حرير لامع',
};

export const FabricDetailModal: React.FC<FabricDetailModalProps> = ({
  isOpen,
  fabric,
  workshopName,
  currencySymbol,
  usageStats,
  movements,
  suppliers = [],
  purchases = [],
  onClose,
  onEdit,
  onOpenMovement,
  onOpenManualCheck,
  onDelete,
  onViewActiveOrders,
}) => {
  const [selectedColorId, setSelectedColorId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'movements'>('overview');
  const [simGarment, setSimGarment] = useState<Exclude<GarmentVectorType, 'combined'>>('thobe');
  const [simQty, setSimQty] = useState<number>(3);
  const [simSizeFactor, setSimSizeFactor] = useState<0.88 | 1 | 1.15>(1);
  const [skuCopied, setSkuCopied] = useState(false);
  const [reorderCopied, setReorderCopied] = useState(false);

  useEffect(() => {
    setSelectedColorId(null);
    setDetailTab('overview');
    setSimGarment('thobe');
    setSimQty(3);
    setSimSizeFactor(1);
    setSkuCopied(false);
    setReorderCopied(false);
  }, [fabric?.id, isOpen]);

  const fabricMovements = useMemo(() => {
    if (!fabric) return [];
    return movements.filter((m) => m.fabricId === fabric.id);
  }, [movements, fabric]);

  const matchedSupplier = useMemo(() => {
    if (!fabric?.supplierName?.trim() || !suppliers.length) return null;
    const normSup = normalizeArabicText(fabric.supplierName);
    return (
      suppliers.find((s) => normalizeArabicText(s.name) === normSup) ||
      suppliers.find((s) => normalizeArabicText(s.name).includes(normSup) || normSup.includes(normalizeArabicText(s.name))) ||
      null
    );
  }, [fabric?.supplierName, suppliers]);

  const relatedPurchases = useMemo(() => {
    if (!fabric || !purchases.length) return [];
    const normFabric = normalizeArabicText(fabric.name);
    const normSupplier = fabric.supplierName ? normalizeArabicText(fabric.supplierName) : '';
    return purchases.filter((p) => {
      const pFab = normalizeArabicText(p.fabricName || '');
      const pSup = normalizeArabicText(p.supplierName || '');
      const matchesFabric = pFab && (pFab === normFabric || pFab.includes(normFabric) || normFabric.includes(pFab));
      const matchesSupplier = Boolean(normSupplier && pSup && pSup === normSupplier);
      return matchesFabric || matchesSupplier;
    });
  }, [fabric, purchases]);

  const yieldInfo = useMemo(
    () => (fabric ? getFabricCuttingYield(fabric) : null),
    [fabric]
  );

  const valuation = useMemo(
    () => (fabric ? getFabricValuation(fabric) : null),
    [fabric]
  );

  const reorder = useMemo(
    () => (fabric ? getFabricReorderSuggestion(fabric) : null),
    [fabric]
  );

  const allocation = useMemo(
    () => (fabric ? getFabricColorAllocationSummary(fabric) : null),
    [fabric]
  );

  if (!fabric) return null;

  const isOut = fabric.quantity === 0;
  const isLow = !isOut && fabric.quantity <= fabric.minAlertThreshold;
  const unitLabel = FABRIC_UNIT_LABELS[fabric.unit] || fabric.unit;
  const unitShort = FABRIC_UNIT_SHORT_LABELS[fabric.unit] || fabric.unit;
  const colorMode = resolveFabricColorTrackingMode(fabric);
  const colorList = Array.isArray(fabric.colors) ? fabric.colors : [];
  const activeColor = selectedColorId
    ? colorList.find((c) => c.id === selectedColorId) || null
    : null;

  const boltColors = activeColor
    ? [activeColor.colorHex || fabric.colorHex || '#E2E8F0']
    : colorList.length > 0
    ? (colorList.filter((c) => !c.isHidden).length > 0
        ? colorList.filter((c) => !c.isHidden)
        : colorList
      )
        .slice(0, 4)
        .map((c) => c.colorHex || fabric.colorHex || '#E2E8F0')
    : undefined;

  const activeHex = activeColor?.colorHex || fabric.colorHex || '#E08A3C';
  const textileWeave = inferTextileWeave(fabric.category, fabric.composition, fabric.season);
  const weaveLabel = WEAVE_LABEL_AR[textileWeave];

  const metaParts: string[] = [];
  if (fabric.category) metaParts.push(fabric.category);
  if (fabric.season) metaParts.push(FABRIC_SEASON_LABELS[fabric.season]);
  if (fabric.originCountry) metaParts.push(fabric.originCountry);
  if (fabric.fabricWidthCm) metaParts.push(`عرض ${fabric.fabricWidthCm} سم`);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      portal={true}
      zIndexClass="z-9999"
      size="3xl"
      mobileFullScreen={true}
      headerTone="navy"
      icon={<Package className="w-5 h-5" />}
      title={fabric.name}
      subtitle={
        metaParts.length > 0
          ? metaParts.join(' · ')
          : formatFabricColorBadgeText(fabric)
      }
      badge={
        isOut ? (
          <StatusBadge tone="rose" size="xs">نفد</StatusBadge>
        ) : isLow ? (
          <StatusBadge tone="amber" size="xs">منخفض</StatusBadge>
        ) : (
          <StatusBadge tone="emerald" size="xs">متوفر</StatusBadge>
        )
      }
      bodyClassName="p-3.5 sm:p-6 space-y-4 sm:space-y-5 bg-[#E6DBC7] dark:bg-[#131F26]"
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 w-full">
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                onClose();
                onOpenMovement(fabric.id, reorder?.needsReorder ? 'in' : 'out', activeColor?.id);
              }}
              leftIcon={<History className="w-4 h-4 text-[#F0A85E]" />}
              className="col-span-2 sm:w-auto"
            >
              تسجيل حركة
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                onClose();
                onEdit(fabric);
              }}
              leftIcon={<Edit3 className="w-4 h-4" />}
            >
              تعديل
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                onClose();
                onOpenManualCheck(fabric);
              }}
              leftIcon={<ClipboardCheck className="w-4 h-4" />}
            >
              جرد سريع
            </Button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  const text =
                    buildSupplierReorderText([fabric], currencySymbol, workshopName) ||
                    `طلب توريد قماش: ${fabric.name}\nالرصيد الحالي: ${fabric.quantity} ${unitLabel}${
                      fabric.supplierName ? `\nالمورد: ${fabric.supplierName}` : ''
                    }${fabric.skuCode ? `\nكود الصنف: #${fabric.skuCode}` : ''}`;
                  const ok = await copyTextToClipboard(text);
                  if (ok) {
                    setReorderCopied(true);
                    toast.success('تم نسخ رسالة طلب التوريد للمورد', fabric.name);
                    window.setTimeout(() => setReorderCopied(false), 2000);
                  } else {
                    toast.error('تعذر النسخ التلقائي إلى الحافظة');
                  }
                }}
                leftIcon={
                  reorderCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#1B5363] dark:text-[#9AC9D6]" />
                  )
                }
                title="نسخ رسالة إعادة طلب للمورد"
                className="min-h-[40px]"
              >
                {reorderCopied ? 'تم النسخ' : 'إعادة طلب'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  downloadFabricBoltTagSvg({
                    fabric,
                    workshopName,
                    currencySymbol,
                  });
                  toast.success('تم تنزيل بطاقة تعليق الطاقة للطباعة', fabric.name);
                }}
                leftIcon={<Download className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E]" />}
                title="تنزيل بطاقة تعليق القماش للطباعة"
                className="min-h-[40px]"
              >
                بطاقة الطاقة
              </Button>
              {onDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onDelete(fabric);
                  }}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  className="min-h-[40px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                >
                  حذف
                </Button>
              )}
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={onClose} className="min-h-[40px]">
              إغلاق
            </Button>
          </div>
        </div>
      }
    >
      {/* Bespoke Fabric Hero Specimen Stage */}
      <section className="relative overflow-hidden rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#F0E2C6] dark:bg-[#1B2B34] atelier-swatch-stage atelier-luxe-frame p-4 sm:p-5">
        <span aria-hidden="true" className="pointer-events-none absolute top-0 inset-x-8 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/70 to-transparent" />
        <AtelierCornerCrests tone="subtle" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.065] dark:opacity-[0.11] transition-colors duration-200"
          style={{
            background: `linear-gradient(120deg, ${activeHex} 0%, transparent 65%)`,
          }}
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="relative flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1 rounded-full blur-md opacity-30 transition-colors duration-200"
                  style={{ backgroundColor: activeHex }}
                />
                <AtelierFabricBolt
                  primaryColor={activeHex}
                  colors={boltColors}
                  weave={textileWeave}
                  className="relative w-28 h-[84px]"
                />
              </div>
              <div className="flex flex-col items-center gap-1">
                <AtelierTextileWeaveLoupe
                  colorHex={activeHex}
                  weave={textileWeave}
                  className="w-[74px] h-[60px]"
                />
                <span className="text-[10px] font-bold text-[#A65C1B] dark:text-[#F0A85E] leading-none">
                  {weaveLabel}
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {fabric.skuCode && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(fabric.skuCode || '');
                      if (ok) {
                        setSkuCopied(true);
                        toast.success('تم نسخ كود الصنف', `#${fabric.skuCode}`);
                        window.setTimeout(() => setSkuCopied(false), 1800);
                      } else {
                        toast.error('تعذر النسخ التلقائي إلى الحافظة');
                      }
                    }}
                    title="نسخ كود الصنف"
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline tabular-nums cursor-pointer"
                  >
                    <span>#{fabric.skuCode}</span>
                    {skuCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 opacity-60" />}
                  </button>
                )}
                <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
                  {activeColor ? activeColor.name : formatFabricColorBadgeText(fabric)}
                </span>
                {fabric.composition && (
                  <>
                    <span aria-hidden="true" className="text-stone-400">·</span>
                    <span className="text-xs text-stone-500 dark:text-[#A6B6C0]">
                      {fabric.composition}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500 dark:text-[#A6B6C0]">
                {fabric.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#E08A3C]" />
                    <span>{fabric.location}</span>
                  </span>
                )}
                {fabric.supplierName && (
                  <span className="inline-flex items-center gap-1">
                    <Store className="w-3.5 h-3.5 text-[#1B5363] dark:text-[#9AC9D6]" />
                    <span>{fabric.supplierName}</span>
                  </span>
                )}
                {(fabric.lastInventoryDate || fabric.updatedAt) && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    <span>
                      {fabric.lastInventoryDate
                        ? `آخر جرد: ${fabric.lastInventoryDate}`
                        : `آخر تحديث: ${fabric.updatedAt!.slice(0, 10)}`}
                    </span>
                  </span>
                )}
              </div>

              {colorList.length > 0 && (
                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <span className="text-[11px] text-stone-500 dark:text-[#A6B6C0]">معاينة الدرجات:</span>
                  {colorList.slice(0, 8).map((c) => {
                    const isSel = selectedColorId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedColorId((prev) => (prev === c.id ? null : c.id))}
                        title={c.name}
                        className={`atelier-thread-button inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                          isSel
                            ? 'border-[#E08A3C] bg-[#FBF3E2] dark:bg-[#1E333D] text-[#A65C1B] dark:text-[#F4DC9F]'
                            : 'border-[#D1BC8E]/70 dark:border-[#2C424B] bg-white/60 dark:bg-[#0B221C]/60 text-stone-700 dark:text-[#A9B7C0] hover:border-[#E08A3C]/60'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                            isSel
                              ? 'ring-2 ring-[#E08A3C] dark:ring-[#F0A85E] ring-offset-1 ring-offset-white dark:ring-offset-[#1B2B34]'
                              : 'ring-1 ring-inset ring-black/15 dark:ring-white/25'
                          }`}
                          style={{ backgroundColor: c.colorHex || '#FFFFFF' }}
                        />
                        <span>{c.name}</span>
                        {colorMode === 'per_color' && (
                          <span className="text-[10px] font-black opacity-85 tabular-nums">
                            ({c.quantity ?? 0}{unitShort})
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {colorList.length > 8 && (
                    <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">+{colorList.length - 8}</span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="text-right sm:text-left shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-stone-100 dark:border-[#2A404A]">
            <div className="text-[11px] font-bold text-stone-500 dark:text-[#A6B6C0]">
              {activeColor && colorMode === 'per_color'
                ? `رصيد (${activeColor.name})`
                : 'الرصيد الإجمالي'}
            </div>
            <div
              className={`text-2xl sm:text-3xl font-black tabular-nums leading-tight ${
                isOut
                  ? 'text-rose-600 dark:text-rose-400'
                  : isLow
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-stone-950 dark:text-white'
              }`}
            >
              {activeColor && colorMode === 'per_color'
                ? activeColor.quantity ?? 0
                : fabric.quantity}{' '}
              <span className="text-sm font-bold text-stone-500 dark:text-[#A6B6C0]">
                {unitLabel}
              </span>
            </div>
            <div className="text-[11px] text-stone-500 dark:text-[#A6B6C0] tabular-nums">
              حد التنبيه: {fabric.minAlertThreshold} {unitShort}
            </div>
            {(() => {
              const currentQty = activeColor && colorMode === 'per_color' ? (activeColor.quantity ?? 0) : fabric.quantity;
              const minThr = Math.max(0, Number(fabric.minAlertThreshold) || 0);
              const barMax = Math.max(currentQty, minThr * 2.5, 10);
              const fillPct = Math.min(100, Math.max(0, Math.round((currentQty / barMax) * 100)));
              const thrPct = Math.min(92, Math.max(8, Math.round((minThr / barMax) * 100)));
              return (
                <div className="mt-2.5 w-full sm:w-44" title={`المتاح ${currentQty} ${unitShort} · حد التنبيه ${minThr} ${unitShort}`}>
                  <div className="relative h-2 rounded-full bg-[#DDD0B8] dark:bg-[#0B141A] overflow-visible">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOut
                          ? 'bg-rose-500'
                          : isLow
                          ? 'bg-amber-500'
                          : 'bg-gradient-to-l from-[#124238] to-[#237B67]'
                      }`}
                      style={{ width: `${fillPct}%` }}
                    />
                    {minThr > 0 && (
                      <span
                        aria-hidden="true"
                        style={{ right: `${thrPct}%` }}
                        className="absolute top-1/2 -translate-y-1/2 translate-x-1/2 w-5 h-5 rounded-full bg-[#FBF3E2] dark:bg-[#13252C] border border-[#E08A3C] text-[#8A611C] dark:text-[#F4DC9F] shadow-xs flex items-center justify-center"
                        title={`حد التنبيه (${minThr} ${unitShort})`}
                      >
                        <Scissors className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Low / Out Reorder Suggestion Strip */}
        {reorder?.needsReorder && (
          <div className="mt-4 space-y-3">
            <div className="atelier-brass-stitch" aria-hidden="true" />
            <div
              className={`flex flex-wrap items-center justify-between gap-2 text-xs ${
                reorder.isOut
                  ? 'text-rose-800 dark:text-rose-300'
                  : 'text-amber-900 dark:text-amber-300'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {reorder.isOut ? 'نفد الرصيد — ' : 'رصيد منخفض — '}
                  يُنصح بتوريد{' '}
                  <strong className="tabular-nums">
                    {reorder.suggestedAddQty} {unitLabel}
                  </strong>{' '}
                  للوصول للحد الآمن ({reorder.targetStock} {unitShort})
                  {reorder.estimatedCost !== null && (
                    <span className="font-normal opacity-90 tabular-nums">
                      {' '}
                      · التكلفة التقديرية: {reorder.estimatedCost.toLocaleString('en-US')} {currencySymbol}
                    </span>
                  )}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenMovement(fabric.id, 'in', activeColor?.id);
                }}
              >
                توريد الآن
              </Button>
            </div>
          </div>
        )}

        {/* Active Orders Real Link (hidden when none exist) */}
        {(usageStats?.activeOrdersCount ?? 0) > 0 && (
          <div className="mt-4 space-y-2.5">
            <div className="atelier-brass-stitch" aria-hidden="true" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#1B5363] dark:text-[#9AC9D6]">
              <span className="font-bold tabular-nums">
                مطلوب لطلبات جارية: <strong>{usageStats!.activeOrdersCount}</strong>
              </span>
              {onViewActiveOrders && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onViewActiveOrders(fabric);
                  }}
                  className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-xl border border-[#1B5363]/25 dark:border-[#9AC9D6]/35 bg-[#1B5363]/8 dark:bg-[#9AC9D6]/12 font-bold hover:bg-[#1B5363]/15 dark:hover:bg-[#9AC9D6]/20 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                >
                  <span>عرض الطلبات</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Simplified 3-Metric Strip */}
      <StatStrip
        items={[
          {
            label: 'الرصيد المتاح',
            value: `${fabric.quantity} ${unitShort}`,
            tone: isOut ? 'rose' : isLow ? 'amber' : 'emerald',
            hint:
              colorMode === 'per_color'
                ? `${colorList.length} ألوان · غير موزع ${Math.max(0, allocation?.unallocatedQuantity ?? 0)} ${unitShort}`
                : `حد التنبيه: ${fabric.minAlertThreshold} ${unitShort}`,
          },
          {
            label: 'قيمة المخزون',
            value:
              valuation && valuation.costTotal !== null
                ? `${valuation.costTotal.toLocaleString('en-US')} ${currencySymbol}`
                : '—',
            tone: 'default',
            hint:
              fabric.purchasePrice !== undefined
                ? `التكلفة: ${fabric.purchasePrice} ${currencySymbol} / ${unitShort}`
                : 'سعر الشراء غير مسجل',
          },
          {
            label: 'سعر البيع',
            value:
              fabric.sellingPrice !== undefined
                ? `${fabric.sellingPrice} ${currencySymbol}`
                : '—',
            tone: valuation && valuation.marginPct !== null && valuation.marginPct > 0 ? 'sky' : 'default',
            hint:
              valuation && valuation.marginPct !== null
                ? `الهامش: ${valuation.marginPct}%`
                : `لكل ${unitLabel}`,
          },
        ]}
      />

      {/* Simplified 2-Tab Navigation */}
      <SegmentedTabs<'overview' | 'movements'>
        size="sm"
        value={detailTab}
        onChange={setDetailTab}
        items={[
          { id: 'overview', label: 'نظرة عامة' },
          { id: 'movements', label: 'الحركات', count: fabricMovements.length },
        ]}
      />

      {detailTab === 'overview' && (
        <div className="space-y-4">
          {/* Interactive Cutting & Profit Simulator */}
          {yieldInfo && (() => {
            const selectedBase =
              yieldInfo.items.find((i) => i.id === simGarment) || yieldInfo.items[0];
            const metersPerPieceAdjusted = roundQty(selectedBase.metersPerPiece * simSizeFactor);
            const neededMeters = roundQty(metersPerPieceAdjusted * simQty);
            const effectiveStockQty =
              activeColor && colorMode === 'per_color'
                ? Math.max(0, Number(activeColor.quantity ?? 0) || 0)
                : fabric.quantity;
            const availableMeters = getFabricMetersEquivalent({
              quantity: effectiveStockQty,
              unit: fabric.unit,
            }).meters;
            const deltaMeters = roundQty(availableMeters - neededMeters);
            const hasEnough = deltaMeters >= -0.001;
            const unitCost =
              fabric.purchasePrice !== undefined && Number.isFinite(Number(fabric.purchasePrice))
                ? Math.max(0, Number(fabric.purchasePrice))
                : null;
            const unitSell =
              fabric.sellingPrice !== undefined && Number.isFinite(Number(fabric.sellingPrice))
                ? Math.max(0, Number(fabric.sellingPrice))
                : null;
            const batchCost = unitCost !== null ? Math.round(neededMeters * unitCost) : null;
            const batchRetail = unitSell !== null ? Math.round(neededMeters * unitSell) : null;
            const batchProfit =
              batchCost !== null && batchRetail !== null ? batchRetail - batchCost : null;

            return (
              <section className="rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#F0E2C6] dark:bg-[#1B2B34] p-4 sm:p-5 space-y-4 atelier-luxe-frame">
                <SectionHeading
                  icon={<Scissors className="w-4 h-4" />}
                  title="حاسبة القص والربحية وطاقة القماش"
                  subtitle={
                    activeColor && colorMode === 'per_color'
                      ? `الحساب وفق رصيد درجة «${activeColor.name}» (${availableMeters} م متاح)${yieldInfo.isNarrowWidth ? ' · +15% لعرض الطاقة الضيق' : ''}`
                      : yieldInfo.isApproximate
                      ? `بناءً على تقدير تقريبي (~${yieldInfo.metersAvailable} م متاح)${yieldInfo.isNarrowWidth ? ' · مع زيادة 15% لضيق عرض الطاقة' : ''}`
                      : `بناءً على ${yieldInfo.metersAvailable} متر متاح${yieldInfo.isNarrowWidth ? ' · مع مراعاة عرض الطاقة الضيق (<130 سم)' : ''}`
                  }
                />

                {/* Garment Cutting Capacity Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {yieldInfo.items.map((item) => {
                    const remainderMeters =
                      item.count > 0
                        ? roundQty(Math.max(0, yieldInfo.metersAvailable - item.count * item.metersPerPiece))
                        : null;
                    const isPicked = simGarment === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSimGarment(item.id)}
                        className={`group rounded-xl border transition-colors p-3 flex flex-col items-center text-center gap-1.5 cursor-pointer atelier-herringbone-subtle ${
                          isPicked
                            ? 'border-[#8A6B3E] dark:border-[#C4A265] bg-[#F9F3E6] dark:bg-[#1F343E] ring-1 ring-[#E08A3C]/40'
                            : 'border-[#D1BC8E]/85 dark:border-[#2C424B] bg-[#ECE2CE] dark:bg-[#141E26] hover:border-[#E08A3C]/55 dark:hover:border-[#E08A3C]/55'
                        }`}
                      >
                        <BespokeGarmentSilhouette
                          type={item.id}
                          className="w-8 h-8 text-[#1B5363] dark:text-[#9AC9D6] transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
                          {item.label}
                        </div>
                        <div className="text-lg font-black text-[#A65C1B] dark:text-[#F0A85E] tabular-nums leading-none">
                          {item.count > 0 ? `~${item.count}` : '0'}
                        </div>
                        <div className="text-[10px] text-stone-600 dark:text-[#A9B7C0] tabular-nums leading-tight">
                          <span>{item.metersPerPiece} م / قطعة</span>
                          {remainderMeters !== null && (
                            <span className="block text-[10px] text-[#1B5363] dark:text-[#9AC9D6] font-semibold mt-0.5">
                              متبقي ~{remainderMeters} م
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Interactive Batch Calculator Bar */}
                <div className="rounded-xl border border-[#D1BC8E] dark:border-[#2C424B] bg-[#ECE2CE]/90 dark:bg-[#132128] p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="font-black text-[#1E2B33] dark:text-white inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E]" />
                        <span>محاكي قص دفعة ({selectedBase.label}):</span>
                      </span>

                      <div className="inline-flex items-center rounded-lg border border-[#D1BC8E] dark:border-[#344C56] bg-[#F9F3E6] dark:bg-[#1B2B34] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setSimQty((q) => Math.max(1, q - 1))}
                          className="w-10 h-10 flex items-center justify-center font-black hover:bg-[#E4D7BF] dark:hover:bg-[#233742] cursor-pointer"
                          aria-label="إنقاص العدد"
                        >
                          -
                        </button>
                        <span className="px-3 font-black text-[#1E2B33] dark:text-white tabular-nums">
                          {simQty} {simQty === 1 ? 'قطعة' : simQty <= 10 ? 'قطع' : 'قطعة'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSimQty((q) => Math.min(40, q + 1))}
                          className="w-10 h-10 flex items-center justify-center font-black hover:bg-[#E4D7BF] dark:hover:bg-[#233742] cursor-pointer"
                          aria-label="زيادة العدد"
                        >
                          +
                        </button>
                      </div>

                      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#D1BC8E] dark:border-[#344C56] bg-[#F9F3E6] dark:bg-[#1B2B34] p-1 text-[11px]">
                        {[
                          { factor: 0.88 as const, label: 'شبابي S' },
                          { factor: 1 as const, label: 'قياسي M' },
                          { factor: 1.15 as const, label: 'خاص XL' },
                        ].map((opt) => (
                          <button
                            key={opt.factor}
                            type="button"
                            onClick={() => setSimSizeFactor(opt.factor)}
                            className={`px-3 py-1.5 min-h-[40px] rounded-md font-bold cursor-pointer transition-colors ${
                              simSizeFactor === opt.factor
                                ? 'bg-[#1B5363] dark:bg-[#85673B] text-white'
                                : 'text-[#6E6049] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {effectiveStockQty > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onOpenMovement(fabric.id, 'out', activeColor?.id);
                        }}
                        className="w-full sm:w-auto"
                      >
                        صرف من الرصيد
                      </Button>
                    )}
                  </div>

                  <div className="atelier-brass-stitch" aria-hidden="true" />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                    <div>
                      <span className="text-[10px] text-[#5F6B75] dark:text-[#A9B7C0] block">الاحتياج المطلوب</span>
                      <strong className="text-sm font-black text-[#1E2B33] dark:text-white">
                        {neededMeters} م
                      </strong>
                      <span className="block text-[10px] text-[#5F6B75] dark:text-[#A9B7C0]">
                        ({metersPerPieceAdjusted} م / قطعة)
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#5F6B75] dark:text-[#A9B7C0] block">كفاية المخزون</span>
                      <strong
                        className={`text-sm font-black ${
                          hasEnough
                            ? 'text-[#264B53] dark:text-[#A9B7C0]'
                            : 'text-[#B94A58] dark:text-[#E87E8B]'
                        }`}
                      >
                        {hasEnough ? `يكفي (+${deltaMeters} م)` : `عجز ${Math.abs(deltaMeters)} م`}
                      </strong>
                      <span className="block text-[10px] text-[#5F6B75] dark:text-[#A9B7C0]">
                        متاح {availableMeters} م
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-[#5F6B75] dark:text-[#A9B7C0] block">التكلفة / المبيع التقديري</span>
                      <strong className="text-sm font-black text-[#1E2B33] dark:text-white">
                        {batchRetail !== null
                          ? `${batchRetail.toLocaleString('en-US')} ${currencySymbol}`
                          : batchCost !== null
                          ? `${batchCost.toLocaleString('en-US')} ${currencySymbol}`
                          : '—'}
                      </strong>
                      {batchCost !== null && batchRetail !== null && (
                        <span className="block text-[10px] text-[#5F6B75] dark:text-[#A9B7C0]">
                          تكلفة: {batchCost.toLocaleString('en-US')} {currencySymbol}
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] text-[#5F6B75] dark:text-[#A9B7C0] block">صافي هامش القماش</span>
                      <strong
                        className={`text-sm font-black ${
                          batchProfit !== null && batchProfit > 0
                            ? 'text-[#1B5363] dark:text-[#9AC9D6]'
                            : 'text-[#7A6B50] dark:text-[#A6B6C0]'
                        }`}
                      >
                        {batchProfit !== null
                          ? `+${batchProfit.toLocaleString('en-US')} ${currencySymbol}`
                          : '—'}
                      </strong>
                      {valuation?.marginPct !== null && valuation?.marginPct !== undefined && (
                        <span className="block text-[10px] text-[#264B53] dark:text-[#A9B7C0] font-bold">
                          هامش {valuation.marginPct}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Interactive Tailor Roll Cutting Ruler Diagram & Offcut Suggestion */}
                  {availableMeters > 0 && (() => {
                    const totalSpanMeters = Math.max(availableMeters, neededMeters);
                    const visualPiecesCount = Math.min(simQty, 12);
                    const perPieceWidthPct = totalSpanMeters > 0
                      ? Math.min(100 / Math.max(1, simQty), (metersPerPieceAdjusted / totalSpanMeters) * 100)
                      : 0;
                    const usedPct = Math.min(100, (neededMeters / totalSpanMeters) * 100);
                    const leftoverPct = hasEnough ? Math.max(0, 100 - usedPct) : 0;
                    const offcutInfo = hasEnough
                      ? getOffcutRecommendation(deltaMeters, fabric.fabricWidthCm)
                      : null;

                    return (
                      <div className="pt-2 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold">
                          <span className="inline-flex items-center gap-1.5 text-[#1B5363] dark:text-[#9AC9D6]">
                            <Ruler className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E]" />
                            <span>مخطط قص الطاقة بالمسطرة ({simQty} × {metersPerPieceAdjusted} م)</span>
                          </span>
                          <span className="text-[#595246] dark:text-[#A6B6C0] tabular-nums">
                            {hasEnough && offcutInfo
                              ? offcutInfo.canCutLabel
                              : `ينقص عن المطلوب ${Math.abs(deltaMeters)} م`}
                          </span>
                        </div>

                        <div
                          aria-label="مخطط توزيع القص على الطاقة"
                          className="relative h-7 w-full rounded-xl border border-[#D1BC8E] dark:border-[#2C424B] bg-[#F9F3E6] dark:bg-[#0D1820] overflow-hidden flex items-stretch"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 atelier-ruler-ticks opacity-55 z-10"
                          />
                          {simQty <= 12 ? (
                            Array.from({ length: visualPiecesCount }).map((_, idx) => (
                              <div
                                key={idx}
                                title={`قطعة #${idx + 1} (${metersPerPieceAdjusted} م)`}
                                style={{ width: `${perPieceWidthPct}%` }}
                                className={`h-full flex items-center justify-center text-[10px] font-black text-white border-l border-white/25 tabular-nums ${
                                  idx % 2 === 0
                                    ? 'bg-[#1B5363] dark:bg-[#1E6A75]'
                                    : 'bg-[#806237] dark:bg-[#6F552E]'
                                }`}
                              >
                                {perPieceWidthPct >= 7 ? `#${idx + 1}` : ''}
                              </div>
                            ))
                          ) : (
                            <div
                              style={{ width: `${usedPct}%` }}
                              className="h-full bg-[#1B5363] dark:bg-[#1E6A75] text-white text-[10px] font-black flex items-center justify-center px-2 tabular-nums"
                            >
                              {simQty} قطعة ({neededMeters} م)
                            </div>
                          )}

                          {hasEnough && leftoverPct > 0.5 && (
                            <div
                              style={{ width: `${leftoverPct}%` }}
                              title={`فضلة متبقية: ${deltaMeters} م`}
                              className="h-full bg-amber-500/20 dark:bg-amber-400/20 text-amber-900 dark:text-amber-300 text-[10px] font-bold flex items-center justify-center px-1.5 truncate tabular-nums"
                            >
                              {leftoverPct >= 14 ? `فضلة ${deltaMeters} م` : ''}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </section>
            );
          })()}

          {/* Per-Color Stock Matrix (when fabric has multiple colors) */}
          {colorList.length > 0 && (
            <section className="rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#F0E2C6] dark:bg-[#1B2B34] p-4 sm:p-5 space-y-3.5">
              <SectionHeading
                icon={<Palette className="w-4 h-4" />}
                title={`توزيع الألوان (${colorList.length})`}
                subtitle={
                  colorMode === 'per_color'
                    ? 'رصيد مستقل لكل لون مع نسبة التوزيع من الإجمالي'
                    : 'ألوان متاحة عند إنشاء الطلبات (الخصم من الإجمالي)'
                }
              />

              <div className="divide-y divide-stone-100 dark:divide-[#273B44]">
                {colorList.map((col) => {
                  const colQty = Number(col.quantity ?? 0) || 0;
                  const pct =
                    colorMode === 'per_color' && fabric.quantity > 0
                      ? Math.min(100, Math.round((colQty / fabric.quantity) * 100))
                      : 0;

                  return (
                    <div
                      key={col.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className="atelier-thread-button w-4 h-4 rounded-full ring-1 ring-inset ring-black/15 dark:ring-white/25 shrink-0"
                          style={{ backgroundColor: col.colorHex || '#FFFFFF' }}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
                            <span>{col.name}</span>
                            {col.isHidden && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                <EyeOff className="w-3 h-3" />
                                <span>مخفي</span>
                              </span>
                            )}
                          </div>
                          {colorMode === 'per_color' && (
                            <div className="mt-1 w-40 max-w-full h-1.5 rounded-full bg-stone-100 dark:bg-[#1E2B33] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  colQty <= 0 ? 'bg-rose-500' : 'bg-[#1B5363] dark:bg-[#9AC9D6]'
                                }`}
                                style={{ width: `${colQty > 0 ? Math.max(6, pct) : 0}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {colorMode === 'per_color' && (
                          <div className="text-left tabular-nums">
                            <strong
                              className={`text-sm font-black ${
                                colQty <= 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-stone-900 dark:text-white'
                              }`}
                            >
                              {colQty} {unitShort}
                            </strong>
                            <span className="block text-[10px] text-stone-400 dark:text-[#A9B7C0]">
                              {pct}% من الرصيد
                            </span>
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            onClose();
                            onOpenMovement(fabric.id, 'in', col.id);
                          }}
                        >
                          حركة
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Textile & Warehouse Specification Ledger */}
          <section className="relative overflow-hidden rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#F0E2C6] dark:bg-[#16252D] atelier-measurement-paper p-4 sm:p-5 space-y-3.5">
            <AtelierCornerCrests tone="subtle" />
            <div className="relative z-10 space-y-3.5">
              <SectionHeading
                icon={<Layers className="w-4 h-4" />}
                title="البطاقة الفنية وبيانات المستودع"
              />

              <AtelierOrnamentalDivider label={weaveLabel} />

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 text-xs">
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">التصنيف</dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5">
                    {fabric.category || 'عام'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">كود الصنف (SKU)</dt>
                  <dd className="font-mono font-bold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                    {fabric.skuCode || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">الموسم</dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5">
                    {fabric.season ? FABRIC_SEASON_LABELS[fabric.season] : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">بلد المنشأ / المصنع</dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5">
                    {fabric.originCountry || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0]">خامة النسيج / التركيب</dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5">
                    {fabric.composition || weaveLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0] flex items-center gap-1">
                    <Ruler className="w-3 h-3" />
                    <span>عرض الطاقة</span>
                  </dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                    {fabric.fabricWidthCm ? `${fabric.fabricWidthCm} سم` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0] flex items-center gap-1">
                    <Store className="w-3 h-3" />
                    <span>المورد / التاجر</span>
                  </dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5">
                    {fabric.supplierName || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0] flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>مكان التخزين / الرف</span>
                  </dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5">
                    {fabric.location || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-stone-500 dark:text-[#A9B7C0] flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    <span>آخر جرد وتحديث</span>
                  </dt>
                  <dd className="font-bold text-stone-900 dark:text-white mt-0.5 tabular-nums">
                    {fabric.lastInventoryDate || fabric.updatedAt || '—'}
                  </dd>
                </div>
              </dl>

              {(() => {
                const guide = getTextileCraftGuidance(fabric);
                return (
                  <div className="pt-3 space-y-2.5 text-xs">
                    <div className="atelier-brass-stitch" aria-hidden="true" />
                    <div className="flex items-center gap-1.5 text-[11px] font-black text-[#1B5363] dark:text-[#9AC9D6] pt-0.5">
                      <Scissors className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E]" />
                      <span>إرشادات القص والكيّ للخياط ({guide.weaveTitle})</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                      <div className="rounded-xl bg-[#ECE2CE]/80 dark:bg-[#101C22] border border-[#D1BC8E]/80 dark:border-[#293E47] p-2.5">
                        <span className="font-bold text-[#A65C1B] dark:text-[#F0A85E] block mb-0.5">طبيعة القص والانسياب</span>
                        <span className="text-stone-700 dark:text-stone-300 leading-relaxed">{guide.drapeNote}</span>
                      </div>
                      <div className="rounded-xl bg-[#ECE2CE]/80 dark:bg-[#101C22] border border-[#D1BC8E]/80 dark:border-[#293E47] p-2.5">
                        <span className="font-bold text-[#A65C1B] dark:text-[#F0A85E] block mb-0.5">الكيّ والبخار</span>
                        <span className="text-stone-700 dark:text-stone-300 leading-relaxed">{guide.ironingNote}</span>
                      </div>
                      <div className="rounded-xl bg-[#ECE2CE]/80 dark:bg-[#101C22] border border-[#D1BC8E]/80 dark:border-[#293E47] p-2.5">
                        <span className="font-bold text-[#A65C1B] dark:text-[#F0A85E] block mb-0.5">الإبرة والخيط</span>
                        <span className="text-stone-700 dark:text-stone-300 leading-relaxed">{guide.needleNote}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {fabric.notes && (
                <div className="pt-3 space-y-2 text-xs">
                  <div className="atelier-brass-stitch" aria-hidden="true" />
                  <span className="text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] block pt-1">
                    ملاحظات الخياط والمستودع
                  </span>
                  <p className="text-stone-700 dark:text-stone-200 leading-relaxed">
                    {fabric.notes}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Merged Supplier & Reorder Section inside Overview */}
          <section className="rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#F0E2C6] dark:bg-[#1B2B34] p-4 sm:p-5 space-y-3">
            <SectionHeading
              icon={<Store className="w-4 h-4" />}
              title="المورد وإعادة الطلب"
              subtitle={
                relatedPurchases.length > 0
                  ? `${relatedPurchases.length} أمر شراء مرتبط من قسم الموردين`
                  : undefined
              }
            />

            {fabric.supplierName ? (
              <div className="rounded-xl border border-[#D1BC8E]/85 dark:border-[#2C424B] bg-[#FBF6EB] dark:bg-[#141E26] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-black text-[#1E2B33] dark:text-white flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C] shrink-0" />
                    <span className="truncate">{fabric.supplierName}</span>
                  </div>
                  {matchedSupplier && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C5447] dark:text-[#A9B7C0]">
                      {matchedSupplier.phone && (
                        <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                          <Phone className="w-3.5 h-3.5 text-[#1B5363] dark:text-[#9AC9D6]" />
                          <span>{matchedSupplier.phone}</span>
                        </span>
                      )}
                      {matchedSupplier.email && (
                        <span className="inline-flex items-center gap-1" dir="ltr">
                          <Mail className="w-3.5 h-3.5 text-[#1B5363] dark:text-[#9AC9D6]" />
                          <span>{matchedSupplier.email}</span>
                        </span>
                      )}
                      {matchedSupplier.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#E08A3C]" />
                          <span>{matchedSupplier.city}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const text =
                      buildSupplierReorderText([fabric], currencySymbol, workshopName) ||
                      `طلب توريد قماش: ${fabric.name}\nالمورد: ${fabric.supplierName}\nالرصيد الحالي: ${fabric.quantity} ${unitLabel}`;
                    const ok = await copyTextToClipboard(text);
                    if (ok) {
                      setReorderCopied(true);
                      toast.success('تم نسخ رسالة إعادة الطلب للمورد');
                      window.setTimeout(() => setReorderCopied(false), 2000);
                    } else {
                      toast.error('تعذر النسخ التلقائي إلى الحافظة');
                    }
                  }}
                  leftIcon={reorderCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  className="shrink-0"
                >
                  {reorderCopied ? 'تم النسخ' : 'نسخ طلب توريد'}
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6557] dark:text-[#93A7B3]">
                <span>لم يُحدد مورد لهذا القماش بعد.</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(fabric);
                  }}
                >
                  إضافة مورد
                </Button>
              </div>
            )}

            {relatedPurchases.length > 0 && (
              <div className="divide-y divide-[#DFD2BA] dark:divide-[#273B44] rounded-xl border border-[#D1BC8E]/80 dark:border-[#2C424B] bg-[#FBF6EB] dark:bg-[#141E26] px-3.5">
                {relatedPurchases.slice(0, 3).map((po) => (
                  <div
                    key={po.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#1E2B33] dark:text-white">
                        {po.quantity} {FABRIC_UNIT_LABELS[po.unit as FabricUnit] || (po.unit === 'meter' ? 'متر' : po.unit)}
                      </span>
                      <span className="text-[#6E6557] dark:text-[#93A7B3]"> · {po.purchaseDate}</span>
                    </div>
                    <strong className="font-black text-[#1E2B33] dark:text-white">
                      {po.totalCost.toLocaleString('en-US')} {currencySymbol}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {detailTab === 'movements' && (
        <section className="rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#F0E2C6] dark:bg-[#1B2B34] p-4 sm:p-5 space-y-3">
          <SectionHeading
            title={`سجل حركات القماش (${fabricMovements.length})`}
            actions={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenMovement(fabric.id, 'in', activeColor?.id);
                }}
              >
                + حركة جديدة
              </Button>
            }
          />
          {fabricMovements.length === 0 ? (
            <div className="py-8 px-5 rounded-2xl border border-dashed border-[#E08A3C]/55 dark:border-[#345E67] bg-[#FBF3E2]/85 dark:bg-[#0F1B22]/70 text-center space-y-2.5">
              <div className="w-28 h-22 mx-auto rounded-t-[56px] rounded-b-xl bg-white dark:bg-[#13252C] border border-[#E08A3C]/30 flex items-center justify-center shadow-2xs">
                <FabricRollMovementSVG className="w-24 h-18" />
              </div>
              <p className="text-xs font-bold text-[#3D3529] dark:text-[#DCE8EC]">
                لم تُسجل حركات توريد أو صرف لهذا القماش بعد.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {(() => {
                let totalIn = 0;
                let totalOut = 0;
                let adjCount = 0;
                for (const mv of fabricMovements) {
                  const cfg = THOBE_MOVEMENT_TYPE_CONFIG[mv.type];
                  if (cfg?.direction === 'in') totalIn = roundQty(totalIn + mv.quantity);
                  else if (cfg?.direction === 'out') totalOut = roundQty(totalOut + mv.quantity);
                  else adjCount += 1;
                }
                const flowSum = Math.max(0.01, totalIn + totalOut);
                const inPct = Math.round((totalIn / flowSum) * 100);
                return (
                  <div className="rounded-xl border border-[#D1BC8E]/85 dark:border-[#2C424B] bg-[#ECE2CE]/80 dark:bg-[#132128] p-3 space-y-2 text-xs tabular-nums">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-emerald-700 dark:text-emerald-400 font-black">
                        إجمالي الوارد: +{totalIn} {unitShort}
                      </span>
                      <span className="text-rose-700 dark:text-rose-400 font-black">
                        إجمالي الصرف والاستهلاك: -{totalOut} {unitShort}
                      </span>
                      {adjCount > 0 && (
                        <span className="text-amber-800 dark:text-amber-300 font-bold">
                          تسويات جرد: {adjCount}
                        </span>
                      )}
                    </div>
                    <div className="h-2 w-full rounded-full overflow-hidden flex bg-[#DDD0B8] dark:bg-[#0B141A]">
                      <div style={{ width: `${inPct}%` }} className="h-full bg-emerald-600 dark:bg-emerald-400" />
                      <div style={{ width: `${100 - inPct}%` }} className="h-full bg-rose-500 dark:bg-rose-400" />
                    </div>
                  </div>
                );
              })()}
              <div className="divide-y divide-stone-100 dark:divide-[#273B44]">
              {fabricMovements.slice(0, 30).map((m) => {
                const cfg = THOBE_MOVEMENT_TYPE_CONFIG[m.type] || {
                  label: m.type,
                  direction: 'neutral',
                };
                return (
                  <div
                    key={m.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 font-black ${
                            cfg.direction === 'in'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : cfg.direction === 'out'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {cfg.direction === 'in' ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : cfg.direction === 'out' ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          )}
                          <span>{cfg.label}</span>
                        </span>
                        {m.fabricColorName && (
                          <span className="text-stone-600 dark:text-stone-300 font-semibold">
                            · {m.fabricColorName}
                          </span>
                        )}
                        {m.orderNumber && (
                          <span className="font-mono font-bold text-[#A65C1B] dark:text-[#F0A85E] tabular-nums">
                            #{m.orderNumber}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-[#A6B6C0]">
                        {m.reason || 'بدون بيان'} · بواسطة {m.performedBy}
                      </div>
                    </div>

                    <div className="text-left shrink-0 tabular-nums">
                      <div className="font-black text-stone-900 dark:text-white flex items-center gap-1 justify-end">
                        <span dir="ltr">
                          {cfg.direction === 'in'
                            ? `+${m.quantity}`
                            : cfg.direction === 'out'
                            ? `-${m.quantity}`
                            : `${m.quantity}`}{' '}
                          {FABRIC_UNIT_SHORT_LABELS[m.unit as FabricUnit] || m.unit}
                        </span>
                        <span className="text-stone-400 font-mono text-[11px] inline-flex items-center gap-1">
                          ({m.quantityBefore}
                          <ArrowLeft className="w-2.5 h-2.5" />
                          {m.quantityAfter})
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-stone-400 dark:text-[#A9B7C0]">
                        {m.date}
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </section>
      )}
    </ModalShell>
  );
};
