import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calendar,
  Download,
  FileCode2,
  FileSpreadsheet,
  Braces,
  MoreHorizontal,
  Printer,
  TrendingUp,
  Wallet,
  CreditCard,
  Building2,
  Coins,
  FileCheck2,
  ArrowUpLeft,
} from 'lucide-react';
import { computeFloatingMenuPosition, FloatingMenuPosition } from '../../utils/floatingMenuPosition';
import {
  Order,
  Client,
  InventoryFabric,
  WorkshopType,
  TailorShop,
} from '../../types';
import {
  ReportPeriodPreset,
  DateRange,
  getDateRangeForPreset,
  filterOrdersByDateRange,
  computeSalesSummary,
  computeProductSplitSummary,
} from '../../utils/reportCalculations';
import {
  exportOrdersDetailedCSV,
  exportClientsDetailedCSV,
  exportFabricsInventoryCSV,
  exportPaymentVouchersCSV,
  exportReceivablesDetailedCSV,
  exportExpensesDetailedCSV,
} from '../../utils/exportUtils';
import {
  computeFinancialSnapshot,
  exportWorkshopReportExcelXls,
  exportWorkshopReportHtml,
  exportWorkshopReportJson,
  ReportSectionsSelection,
} from '../../utils/reportPrintAndExport';
import {
  filterExpensesByDateRange,
  getWorkshopExpenses,
} from '../../utils/workshopExpensesStorage';
import { toast } from '../ui/ToastNotification';
import {
  Button,
  EmptyState,
  MoneyDisplay,
  PageHeader,
  SectionCard,
  SegmentedTabs,
  StatStrip,
} from '../ui/DesignSystem';
import {
  GarmentMiniGlyph,
  StitchSeparatorBand,
} from '../ui/GhurzahAestheticArt';
import accountingLedgerHeroImg from '../../assets/images/ghurza_ledger_reports_4k_1798299660395.jpg';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const LazyReportPrintPreviewModal = lazyWithRetry(() =>
  import('./ReportPrintPreviewModal').then((m) => ({
    default: m.ReportPrintPreviewModal,
  }))
);

export interface WorkshopReportsCenterProps {
  workshopType: WorkshopType;
  orders: Order[];
  clients?: Client[];
  fabrics?: InventoryFabric[];
  shop?: TailorShop;
  onOpenOrder?: (order: Order) => void;
  onOpenClient?: (client: Client) => void;
  onNavigateTab?: (tab: string) => void;
  headerModeTabs?: React.ReactNode;
}

const PERIOD_PRESETS: { id: ReportPeriodPreset; label: string }[] = [
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'هذا الأسبوع' },
  { id: 'month', label: 'هذا الشهر' },
  { id: 'quarter', label: 'آخر 3 أشهر' },
  { id: 'year', label: 'هذه السنة' },
  { id: 'all', label: 'الكل' },
  { id: 'custom', label: 'مخصص' },
];

const PRODUCT_META: {
  key: 'thobe' | 'yalak' | 'suit' | 'shirt' | 'pants' | 'necktie';
  label: string;
  barClass: string;
}[] = [
  { key: 'thobe', label: 'الأثواب', barClass: 'bg-gradient-to-l from-[#264B53] to-[#E08A3C] dark:from-[#264B53] dark:to-[#F0A85E]' },
  { key: 'yalak', label: 'اليلك / السديري', barClass: 'bg-gradient-to-l from-[#264B53] to-[#F0A85E] dark:from-[#2B8A5B] dark:to-[#F0A85E]' },
  { key: 'suit', label: 'البدل', barClass: 'bg-gradient-to-l from-[#1B5F70] to-[#E08A3C] dark:from-[#4C98B0] dark:to-[#F0A85E]' },
  { key: 'shirt', label: 'القمصان', barClass: 'bg-gradient-to-l from-[#264B53] to-[#A9B7C0] dark:from-[#345E67] dark:to-[#F0A85E]' },
  { key: 'pants', label: 'البناطيل', barClass: 'bg-gradient-to-l from-[#A65C1B] to-[#E08A3C] dark:from-[#B87355] dark:to-[#F0A85E]' },
  { key: 'necktie', label: 'ربطات العنق', barClass: 'bg-gradient-to-l from-[#7A6B50] to-[#E08A3C] dark:from-[#CFC5AE] dark:to-[#F0A85E]' },
];

const WorkshopReportsCenterComponent: React.FC<WorkshopReportsCenterProps> = ({
  workshopType,
  orders,
  clients = [],
  fabrics = [],
  shop,
  headerModeTabs,
}) => {
  // Re-render when active currency changes
  const [, setCurrencyVersion] = useState(0);
  useEffect(() => {
    const handleCurr = () => setCurrencyVersion((v) => v + 1);
    window.addEventListener('currencyChange', handleCurr);
    return () => window.removeEventListener('currencyChange', handleCurr);
  }, []);

  // Re-render when expenses update
  const [expensesVersion, setExpensesVersion] = useState(0);
  useEffect(() => {
    const onExp = () => setExpensesVersion((v) => v + 1);
    window.addEventListener('expensesUpdated', onExp);
    return () => window.removeEventListener('expensesUpdated', onExp);
  }, []);

  // Period filter state
  const [periodPreset, setPeriodPreset] = useState<ReportPeriodPreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // «المزيد» menu & print preview state
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const moreDropdownRef = useRef<HTMLDivElement | null>(null);
  const [moreMenuPos, setMoreMenuPos] = useState<FloatingMenuPosition | null>(null);

  const updateMoreMenuPosition = useCallback(() => {
    if (!moreMenuRef.current || typeof window === 'undefined') return;
    const rect = moreMenuRef.current.getBoundingClientRect();
    setMoreMenuPos(
      computeFloatingMenuPosition({
        anchorRect: rect,
        menuWidth: 272,
        menuHeight: 460,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        margin: 12,
        gap: 8,
        align: 'left',
      })
    );
  }, []);

  useEffect(() => {
    if (!isMoreOpen) {
      setMoreMenuPos(null);
      return;
    }
    updateMoreMenuPosition();
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const inTrigger = moreMenuRef.current?.contains(target);
      const inMenu = moreDropdownRef.current?.contains(target);
      if (!inTrigger && !inMenu) {
        setIsMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMoreOpen(false);
    };
    let rafId: number | null = null;
    const scheduleMoreMenuPos = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateMoreMenuPosition();
      });
    };
    window.addEventListener('resize', scheduleMoreMenuPos, { passive: true });
    window.addEventListener('scroll', scheduleMoreMenuPos, { capture: true, passive: true });
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', scheduleMoreMenuPos);
      window.removeEventListener('scroll', scheduleMoreMenuPos, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isMoreOpen, updateMoreMenuPosition]);

  const activeDateRange = useMemo<DateRange>(() => {
    return getDateRangeForPreset(periodPreset, customFrom, customTo);
  }, [periodPreset, customFrom, customTo]);

  const filteredOrders = useMemo(() => {
    return filterOrdersByDateRange(orders, activeDateRange);
  }, [orders, activeDateRange]);

  const filteredExpenses = useMemo(() => {
    const all = getWorkshopExpenses(shop?.id);
    if (periodPreset === 'all') return all;
    return filterExpensesByDateRange(all, activeDateRange.from, activeDateRange.to);
  }, [shop?.id, periodPreset, activeDateRange, expensesVersion]);

  const salesSummary = useMemo(() => {
    return computeSalesSummary(filteredOrders);
  }, [filteredOrders]);

  const financialSnapshot = useMemo(() => {
    return computeFinancialSnapshot(filteredOrders, filteredExpenses);
  }, [filteredOrders, filteredExpenses]);

  const productSplit = useMemo(() => {
    return computeProductSplitSummary(filteredOrders);
  }, [filteredOrders]);

  // Sort garment types by order count descending, ignoring zeros
  const demandItems = useMemo(() => {
    const rows = PRODUCT_META.map((meta) => {
      const segment = productSplit[meta.key];
      return {
        ...meta,
        ordersCount: segment.ordersCount,
        totalSales: segment.totalSales,
      };
    })
      .filter((r) => r.ordersCount > 0)
      .sort((a, b) => b.ordersCount - a.ordersCount);

    const totalCount = rows.reduce((sum, r) => sum + r.ordersCount, 0);
    return rows.map((r) => ({
      ...r,
      countShare: totalCount > 0 ? Math.round((r.ordersCount / totalCount) * 100) : 0,
    }));
  }, [productSplit]);

  const topRequested = demandItems[0] || null;

  // Collection bar percentages derived strictly from real sales summary
  const collectionBreakdown = useMemo(() => {
    if (salesSummary.totalSales <= 0) {
      return { paidPct: 0, remainingPct: 0 };
    }
    const paidPct = Math.min(100, Math.max(0, salesSummary.collectionRate));
    const remainingPct = Math.max(0, 100 - paidPct);
    return { paidPct, remainingPct };
  }, [salesSummary.totalSales, salesSummary.collectionRate]);

  // Payment method rows for the financial breakdown card
  const paymentMethodRows = useMemo(() => {
    const m = financialSnapshot.methodTotals;
    const total = m.cash.amount + m.card.amount + m.transfer.amount + m.installments.amount;
    const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
    return [
      {
        key: 'cash',
        label: 'نقداً (كاش)',
        amount: m.cash.amount,
        count: m.cash.count,
        share: pct(m.cash.amount),
        icon: Coins,
        barClass: 'bg-gradient-to-l from-[#264B53] to-[#3B717D]',
      },
      {
        key: 'card',
        label: 'شبكة / مدى',
        amount: m.card.amount,
        count: m.card.count,
        share: pct(m.card.amount),
        icon: CreditCard,
        barClass: 'bg-gradient-to-l from-[#C87129] to-[#F0A85E]',
      },
      {
        key: 'transfer',
        label: 'تحويل بنكي',
        amount: m.transfer.amount,
        count: m.transfer.count,
        share: pct(m.transfer.amount),
        icon: Building2,
        barClass: 'bg-gradient-to-l from-[#1D6F56] to-[#39A584]',
      },
      {
        key: 'installments',
        label: 'أقساط (تمارا / تابي)',
        amount: m.installments.amount,
        count: m.installments.count,
        share: pct(m.installments.amount),
        icon: Wallet,
        barClass: 'bg-gradient-to-l from-[#8E4F37] to-[#D48A6A]',
      },
    ];
  }, [financialSnapshot.methodTotals]);

  const reportPeriodLabel = useMemo(() => {
    if (periodPreset === 'all') return 'جميع الفترات';
    const presetLabel = PERIOD_PRESETS.find((p) => p.id === periodPreset)?.label;
    if (periodPreset === 'custom') {
      return `${activeDateRange.from} إلى ${activeDateRange.to}`;
    }
    return presetLabel
      ? `${presetLabel} (${activeDateRange.from} – ${activeDateRange.to})`
      : `${activeDateRange.from} إلى ${activeDateRange.to}`;
  }, [periodPreset, activeDateRange]);

  const defaultPrintSections = useMemo<Partial<ReportSectionsSelection>>(
    () => ({
      summaryAndMethods: true,
      productBreakdown: true,
      ordersList: true,
      paymentsLedger: true,
      receivablesList: true,
      expensesLedger: filteredExpenses.length > 0,
      inventorySummary: fabrics.length > 0,
    }),
    [filteredExpenses.length, fabrics.length]
  );

  const exportPayload = useMemo(
    () => ({
      shop,
      workshopType,
      reportTitle: 'التقرير المالي والتشغيلي للمشغل',
      periodLabel: reportPeriodLabel,
      orders: filteredOrders,
      clients,
      fabrics,
      expenses: filteredExpenses,
      sections: defaultPrintSections,
    }),
    [shop, workshopType, reportPeriodLabel, filteredOrders, clients, fabrics, filteredExpenses, defaultPrintSections]
  );

  const canExport = shop?.featuresEnabled?.dataExport !== false;

  const menuItemCls =
    'w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold text-right text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] flex items-center gap-2.5 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]';

  return (
    <div className="space-y-4 sm:space-y-5 pb-6 max-w-full overflow-x-clip">
      <PageHeader
        icon={<BarChart3 className="w-5 h-5 sm:w-6 sm:h-6" />}
        title="التقارير والتصدير الفاخر"
        subtitle="إجابات واضحة عن المبيعات والتحصيل مع تقارير رسمية منسّقة للطباعة و Excel"
        tone="navy"
        backdropImage={accountingLedgerHeroImg}
        backdropAlt="تقارير المبيعات والتحصيل ودفاتر الأتيليه"
        backdropPositionClass="object-[0%_78%]"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="luxury"
              size="md"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={() => setIsPrintPreviewOpen(true)}
              className="min-h-[44px]"
            >
              <span className="sm:hidden">طباعة PDF</span>
              <span className="hidden sm:inline">معاينة وطباعة A4</span>
            </Button>

            {canExport && (
              <Button
                variant="outline"
                size="md"
                leftIcon={<FileSpreadsheet className="w-4 h-4 text-[#6EE7B7]" />}
                onClick={() => {
                  exportWorkshopReportExcelXls(exportPayload);
                  toast.success('تم تحميل تقرير Excel المنسّق بنجاح', 'مرتب بالجداول والإجماليات باللغة العربية');
                }}
                className="min-h-[44px] bg-[#1E2B33]/92! hover:bg-[#264B53]! text-white! border-[#6EE7B7]/40!"
              >
                <span className="sm:hidden">Excel</span>
                <span className="hidden sm:inline">تحميل Excel</span>
              </Button>
            )}

            <div className="relative" ref={moreMenuRef}>
              <Button
                variant="outline"
                size="md"
                aria-haspopup="menu"
                aria-expanded={isMoreOpen}
                leftIcon={<MoreHorizontal className="w-4 h-4 text-[#F0A85E]" />}
                onClick={() => setIsMoreOpen((v) => !v)}
                className="min-h-[44px] bg-[#1E2B33]/95! hover:bg-[#264B53]! text-white! border-[#E08A3C]/55!"
              >
                المزيد
              </Button>

              {isMoreOpen &&
                moreMenuPos &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={moreDropdownRef}
                    dir="rtl"
                    role="menu"
                    aria-label="أدوات التقرير والتصدير"
                    style={{
                      position: 'fixed',
                      top: moreMenuPos.top,
                      left: moreMenuPos.left,
                      maxHeight: moreMenuPos.maxHeight,
                    }}
                    className="w-[272px] max-w-[calc(100vw-24px)] z-[140] overflow-y-auto overscroll-contain rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] shadow-[0_20px_48px_-12px_rgba(20,30,38,0.45)] dark:shadow-[0_20px_48px_-10px_rgba(0,0,0,0.78)] p-2 space-y-1 animate-in fade-in"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMoreOpen(false);
                        setIsPrintPreviewOpen(true);
                      }}
                      className={menuItemCls}
                    >
                      <Printer className="w-4 h-4 text-[#E08A3C] shrink-0" />
                      <span>معاينة وتخصيص التقرير (A4 / PDF)</span>
                    </button>

                    {canExport && (
                      <>
                        <div className="my-1.5 border-t border-[#F0E2C6] dark:border-[#345E67]" />
                        <div className="px-3 py-1 text-[11px] font-extrabold text-[#6F6046] dark:text-[#A9B7C0]">
                          التقارير الشاملة المنسّقة
                        </div>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportWorkshopReportExcelXls(exportPayload);
                            toast.success('تم تصدير تقرير Excel المنسّق');
                          }}
                          className={menuItemCls}
                        >
                          <FileSpreadsheet className="w-4 h-4 text-[#217860] dark:text-[#5CD1B0] shrink-0" />
                          <span>تقرير Excel منسّق (.xls)</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportWorkshopReportHtml(exportPayload);
                            toast.success('تم تحميل التقرير التفاعلي (HTML)');
                          }}
                          className={menuItemCls}
                        >
                          <FileCode2 className="w-4 h-4 text-[#E08A3C] shrink-0" />
                          <span>تقرير ويب تفاعلي فاخر (HTML)</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportWorkshopReportJson(exportPayload);
                            toast.success('تم تصدير التقرير بصيغة JSON');
                          }}
                          className={menuItemCls}
                        >
                          <Braces className="w-4 h-4 text-[#6F6046] dark:text-[#B3C2CB] shrink-0" />
                          <span>أرشيف بيانات (JSON)</span>
                        </button>

                        <div className="my-1.5 border-t border-[#D1BC8E]/70 dark:border-[#345E67]" />
                        <div className="px-3 py-1 text-[11px] font-extrabold text-[#6F6046] dark:text-[#A9B7C0]">
                          جداول محاسبية تفصيلية (CSV)
                        </div>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportOrdersDetailedCSV(filteredOrders, shop?.name);
                            toast.success('تم تصدير ملف الطلبات CSV');
                          }}
                          className={menuItemCls}
                        >
                          <Download className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
                          <span>الطلبات والمبيعات (CSV)</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportPaymentVouchersCSV(filteredOrders, shop?.name);
                            toast.success('تم تصدير سندات القبض CSV');
                          }}
                          className={menuItemCls}
                        >
                          <Download className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
                          <span>سندات القبض (CSV)</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportReceivablesDetailedCSV(filteredOrders, shop?.name);
                            toast.success('تم تصدير المتبقي عند العملاء CSV');
                          }}
                          className={menuItemCls}
                        >
                          <Download className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
                          <span>الذمم المتبقية (CSV)</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportExpensesDetailedCSV(filteredExpenses, shop?.name);
                            toast.success('تم تصدير المصروفات CSV');
                          }}
                          className={menuItemCls}
                        >
                          <Download className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
                          <span>المصروفات التشغيلية (CSV)</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportClientsDetailedCSV(clients, shop?.name);
                            toast.success('تم تصدير العملاء CSV');
                          }}
                          className={menuItemCls}
                        >
                          <Download className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
                          <span>سجل العملاء (CSV)</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setIsMoreOpen(false);
                            exportFabricsInventoryCSV(fabrics, shop?.name);
                            toast.success('تم تصدير المخزون CSV');
                          }}
                          className={menuItemCls}
                        >
                          <Download className="w-4 h-4 text-[#6F6046] dark:text-[#A9B7C0] shrink-0" />
                          <span>المخزون والأقمشة (CSV)</span>
                        </button>
                      </>
                    )}
                  </div>,
                  document.body
                )}
            </div>
          </div>
        }
        bottomSlot={
          <div className="space-y-3">
            {headerModeTabs}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F5EBD6]">
                <Calendar className="w-3.5 h-3.5 text-[#F0A85E] shrink-0" />
                <span>الفترة:</span>
                <span className="font-normal text-[#DCE5EC] truncate">
                  {reportPeriodLabel}
                </span>
              </div>
              <SegmentedTabs
                size="sm"
                items={PERIOD_PRESETS}
                value={periodPreset}
                onChange={setPeriodPreset}
              />
              {periodPreset === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-md pt-1">
                  <label className="space-y-1 text-xs font-bold text-[#F5ECD7]">
                    <span>من تاريخ</span>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => setCustomFrom(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs sm:text-sm font-medium text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C] focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-bold text-[#F5ECD7]">
                    <span>إلى تاريخ</span>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => setCustomTo(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs sm:text-sm font-medium text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C] focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        }
      />

      {/* Friendly empty-period notice when data exists outside current filter */}
      {filteredOrders.length === 0 && orders.length > 0 && (
        <SectionCard padding="sm" className="border-[#E08A3C]/50 bg-[#FBF3E2] dark:bg-[#244951]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
              لا توجد طلبات مسجّلة خلال هذه الفترة.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPeriodPreset('all')}
              className="min-h-[44px] self-start sm:self-auto"
            >
              عرض كل الفترات
            </Button>
          </div>
        </SectionCard>
      )}

      {/* Owner's 4 Core Questions — Single Unified Summary Strip */}
      <StatStrip
        items={[
          {
            label: 'كم بعت؟',
            value: <MoneyDisplay amount={salesSummary.totalSales} amountClassName="font-black" unitClassName="text-xs font-bold opacity-80" />,
            hint: `${salesSummary.ordersCount} طلب`,
            tone: 'sky',
          },
          {
            label: 'كم حصّلت؟',
            value: <MoneyDisplay amount={salesSummary.totalPaid} amountClassName="font-black" unitClassName="text-xs font-bold opacity-80" />,
            hint:
              salesSummary.totalSales > 0
                ? `${collectionBreakdown.paidPct}% من المبيعات`
                : undefined,
            tone: 'emerald',
          },
          {
            label: 'كم المتبقي؟',
            value: <MoneyDisplay amount={salesSummary.totalRemaining} amountClassName="font-black" unitClassName="text-xs font-bold opacity-80" />,
            hint: salesSummary.totalRemaining > 0 ? 'مستحق عند العملاء' : 'كل المبيعات محصّلة',
            tone: salesSummary.totalRemaining > 0 ? 'amber' : 'default',
          },
          {
            label: 'وش الأكثر طلباً؟',
            value: topRequested ? topRequested.label : 'لا يوجد بعد',
            hint: topRequested ? `${topRequested.ordersCount} طلب` : undefined,
            tone: 'default',
          },
        ]}
      />

      {/* Decorative tailoring stitch band above charts */}
      <StitchSeparatorBand className="my-0.5" />

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* Chart 1: Collection Progress (المحصّل مقابل المتبقي) */}
        <SectionCard className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                نسبة التحصيل
              </h2>
              <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
                مقارنة بين ما حصّلته وما زال عند العملاء
              </p>
            </div>
            <span className="text-lg sm:text-2xl font-black text-[#264B53] dark:text-[#F0A85E] tabular-nums shrink-0">
              {salesSummary.totalSales > 0 ? `${collectionBreakdown.paidPct}%` : '—'}
            </span>
          </div>

          {salesSummary.totalSales > 0 ? (
            <div className="space-y-3.5 pt-1">
              <div
                className="w-full h-5 rounded-full overflow-hidden bg-[#F0E2C6] dark:bg-[#141E26] flex"
                role="img"
                aria-label={`تم تحصيل ${collectionBreakdown.paidPct}% والمتبقي ${collectionBreakdown.remainingPct}%`}
              >
                {collectionBreakdown.paidPct > 0 && (
                  <div
                    className="h-full bg-gradient-to-l from-[#264B53] via-[#264B53] to-[#E08A3C] dark:from-[#264B53] dark:via-[#E08A3C] dark:to-[#F0A85E] transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${collectionBreakdown.paidPct}%` }}
                  />
                )}
                {collectionBreakdown.remainingPct > 0 && (
                  <div
                    className="h-full bg-[#B87355]/80 dark:bg-[#B87355]/80 transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${collectionBreakdown.remainingPct}%` }}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F0E2C6]/45 dark:bg-[#141E26] px-3.5 py-2.5 border border-[#D1BC8E] dark:border-[#345E67]">
                  <span className="flex items-center gap-2 font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#264B53] dark:bg-[#5CD1B0] shrink-0" />
                    المحصّل
                  </span>
                  <MoneyDisplay
                    amount={salesSummary.totalPaid}
                    amountClassName="font-black text-[#264B53] dark:text-[#5CD1B0]"
                    unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F0E2C6]/45 dark:bg-[#141E26] px-3.5 py-2.5 border border-[#D1BC8E] dark:border-[#345E67]">
                  <span className="flex items-center gap-2 font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B87355] shrink-0" />
                    المتبقي
                  </span>
                  <MoneyDisplay
                    amount={salesSummary.totalRemaining}
                    amountClassName="font-black text-[#8E4F37] dark:text-[#E09F84]"
                    unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                  />
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<TrendingUp className="w-6 h-6" />}
              title="لا توجد مبيعات في هذه الفترة"
              description="عند تسجيل طلبات جديدة ستظهر نسبة التحصيل هنا تلقائياً."
              className="py-6"
            />
          )}
        </SectionCard>

        {/* Chart 2: Most Requested Garment Types */}
        <SectionCard className="space-y-4">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5]">
              وش الأكثر طلباً؟
            </h2>
            <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
              توزيع الطلبات حسب نوع التفصيل خلال الفترة المختارة
            </p>
          </div>

          {demandItems.length > 0 ? (
            <ul className="space-y-3 pt-1">
              {demandItems.map((item) => (
                <li key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="inline-flex items-center gap-2 font-bold text-[#1E2B33] dark:text-[#F2F4F5] min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[#FBF3E2] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] inline-flex items-center justify-center shrink-0">
                        <GarmentMiniGlyph
                          kind={item.key === 'necktie' ? 'suit' : item.key}
                          className="w-4 h-4"
                        />
                      </span>
                      <span className="leading-snug">{item.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                        {item.ordersCount} طلب
                      </span>
                      <span className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] min-w-[3ch] text-left">
                        {item.countShare}%
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full overflow-hidden bg-[#F0E2C6] dark:bg-[#141E26]">
                    <div
                      className={`h-full rounded-full ${item.barClass} transition-[width] duration-500 motion-reduce:transition-none`}
                      style={{ width: `${Math.max(4, item.countShare)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<BarChart3 className="w-6 h-6" />}
              title="لا توجد طلبات لعرضها"
              description="اختر فترة أخرى أو أضف طلبات جديدة لمعرفة أكثر الأصناف طلباً."
              className="py-6"
            />
          )}
        </SectionCard>
      </div>

      {/* Payment Channels Breakdown + Luxury Export Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Payment Methods & Net Cashflow Card */}
        <SectionCard className="lg:col-span-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                قنوات الدفع والتدفق الصافي
              </h2>
              <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
                تفصيل المقبوضات حسب طريقة السداد خلال الفترة
              </p>
            </div>
            <span className="text-xs font-extrabold text-[#264B53] dark:text-[#F0A85E] tabular-nums shrink-0">
              {financialSnapshot.payments.length} سند
            </span>
          </div>

          <div className="space-y-3">
            {paymentMethodRows.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-bold text-[#1E2B33] dark:text-[#F2F4F5] min-w-0">
                      <Icon className="w-3.5 h-3.5 text-[#E08A3C] shrink-0" />
                      <span className="truncate">{row.label}</span>
                      <span className="text-[11px] font-semibold text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums">
                        ({row.count})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-2 shrink-0 tabular-nums">
                      <MoneyDisplay
                        amount={row.amount}
                        amountClassName="font-black text-[#1E2B33] dark:text-[#F2F4F5]"
                        unitClassName="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]"
                      />
                      <span className="text-[11px] font-bold text-[#6F6046] dark:text-[#A9B7C0] min-w-[3ch] text-left">
                        {row.share}%
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden bg-[#F0E2C6] dark:bg-[#141E26]">
                    <div
                      className={`h-full rounded-full ${row.barClass} transition-[width] duration-500`}
                      style={{ width: `${row.share > 0 ? Math.max(4, row.share) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2.5 border-t border-[#E5D6B7] dark:border-[#345E67] grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#FBF4E5] dark:bg-[#141E26] border border-[#DFCEAD] dark:border-[#2C474F] px-3 py-2">
              <div className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">المصروفات</div>
              <div className="mt-0.5">
                <MoneyDisplay
                  amount={financialSnapshot.totalExpenses}
                  amountClassName="font-black text-[#A62639] dark:text-[#F08A98]"
                  unitClassName="text-[10.5px] font-bold opacity-75"
                />
              </div>
            </div>
            <div className="rounded-xl bg-[#FBF4E5] dark:bg-[#141E26] border border-[#DFCEAD] dark:border-[#2C474F] px-3 py-2">
              <div className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">صافي التدفق</div>
              <div className="mt-0.5">
                <MoneyDisplay
                  amount={financialSnapshot.netCashFlow}
                  amountClassName={`font-black ${
                    financialSnapshot.netCashFlow >= 0
                      ? 'text-[#1D6F56] dark:text-[#5CD1B0]'
                      : 'text-[#A62639] dark:text-[#F08A98]'
                  }`}
                  unitClassName="text-[10.5px] font-bold opacity-75"
                />
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Luxury Export & Download Center Card */}
        <SectionCard className="lg:col-span-7 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#E08A3C]" />
                <span>مركز تحميل التقارير المنسّقة</span>
              </h2>
              <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
                حمّل تقاريرك بهوية غُرزة الملكية مع الشعار والإجماليات وجاهزية الطباعة على الجوال والكمبيوتر
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Tile 1: A4 Royal Print / PDF */}
            <button
              type="button"
              onClick={() => setIsPrintPreviewOpen(true)}
              className="group text-right rounded-2xl p-3.5 border border-[#DEC89B] dark:border-[#345E67] bg-gradient-to-br from-[#141E26] via-[#1E2B33] to-[#264B53] text-[#FFFCF5] hover:border-[#F0A85E] transition-all cursor-pointer active:scale-[0.99] shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#F0A85E]/18 border border-[#F0A85E]/45 text-[#F0A85E] inline-flex items-center justify-center shrink-0">
                  <Printer className="w-4.5 h-4.5" />
                </span>
                <ArrowUpLeft className="w-4 h-4 text-[#F0A85E] opacity-75 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
              <div className="mt-3 font-black text-sm text-[#FFFCF5]">تقرير رسمي للطباعة و PDF</div>
              <p className="mt-1 text-[11.5px] text-[#CBD6DC] leading-relaxed">
                تصميم A4 فاخر بشعار المشغل، مؤشرات التحصيل، إجماليات كل جدول، وخانة التوقيع والختم.
              </p>
            </button>

            {/* Tile 2: Excel Native RTL Styled Workbook */}
            {canExport && (
              <button
                type="button"
                onClick={() => {
                  exportWorkshopReportExcelXls(exportPayload);
                  toast.success('تم تحميل ملف Excel المنسّق بنجاح', 'يفتح بوضوح تام في Excel و Google Sheets');
                }}
                className="group text-right rounded-2xl p-3.5 border border-[#D8C59E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#192831] hover:border-[#217860] dark:hover:border-[#5CD1B0]/60 transition-all cursor-pointer active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-[#E7F6F1] dark:bg-[#217860]/25 border border-[#B2DEC9] dark:border-[#5CD1B0]/35 text-[#1D6F56] dark:text-[#5CD1B0] inline-flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4.5 h-4.5" />
                  </span>
                  <ArrowUpLeft className="w-4 h-4 text-[#7A6B50] dark:text-[#A9B7C0] group-hover:text-[#1D6F56] dark:group-hover:text-[#5CD1B0] transition-colors" />
                </div>
                <div className="mt-3 font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5]">ملف Excel منسّق (.xls)</div>
                <p className="mt-1 text-[11.5px] text-[#6F6046] dark:text-[#A9B7C0] leading-relaxed">
                  جداول عربية من اليمين لليسار بألوان غُرزة وتنسيق أرقام محاسبي وإجماليات جاهزة للجمع.
                </p>
              </button>
            )}

            {/* Tile 3: Standalone Mobile-Friendly Interactive HTML */}
            {canExport && (
              <button
                type="button"
                onClick={() => {
                  exportWorkshopReportHtml(exportPayload);
                  toast.success('تم تحميل التقرير التفاعلي (HTML)', 'يمكنك فتحه مباشرة على الجوال ومشاركته عبر واتساب');
                }}
                className="group text-right rounded-2xl p-3.5 border border-[#D8C59E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#192831] hover:border-[#E08A3C] transition-all cursor-pointer active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-[#FBF1DF] dark:bg-[#E08A3C]/20 border border-[#E5C287] dark:border-[#E08A3C]/40 text-[#B46218] dark:text-[#F0A85E] inline-flex items-center justify-center shrink-0">
                    <FileCode2 className="w-4.5 h-4.5" />
                  </span>
                  <ArrowUpLeft className="w-4 h-4 text-[#7A6B50] dark:text-[#A9B7C0] group-hover:text-[#E08A3C] transition-colors" />
                </div>
                <div className="mt-3 font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5]">تقرير ويب تفاعلي للجوال (HTML)</div>
                <p className="mt-1 text-[11.5px] text-[#6F6046] dark:text-[#A9B7C0] leading-relaxed">
                  ملف مستقل يُفتح بجمالية عالية على أي جوال أو كمبيوتر مع زر مباشر لحفظه كـ PDF.
                </p>
              </button>
            )}

            {/* Tile 4: Orders & Payments CSV Quick Pack */}
            {canExport && (
              <div className="rounded-2xl p-3.5 border border-[#D8C59E] dark:border-[#345E67] bg-[#FBF4E5]/70 dark:bg-[#16232B] flex flex-col justify-between gap-2.5">
                <div>
                  <div className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5]">تصدير الجداول التفصيلية (CSV)</div>
                  <p className="mt-0.5 text-[11px] text-[#6F6046] dark:text-[#A9B7C0]">
                    ملفات منفصلة للمحاسبة أو الأرشفة السريعة
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      exportOrdersDetailedCSV(filteredOrders, shop?.name);
                      toast.success('تم تصدير جدول الطلبات CSV');
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFCF5] dark:bg-[#244951] border border-[#D1BC8E] dark:border-[#345E67] text-[11.5px] font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:border-[#E08A3C] transition-colors cursor-pointer"
                  >
                    الطلبات
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportPaymentVouchersCSV(filteredOrders, shop?.name);
                      toast.success('تم تصدير سندات القبض CSV');
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFCF5] dark:bg-[#244951] border border-[#D1BC8E] dark:border-[#345E67] text-[11.5px] font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:border-[#E08A3C] transition-colors cursor-pointer"
                  >
                    السندات
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportReceivablesDetailedCSV(filteredOrders, shop?.name);
                      toast.success('تم تصدير الذمم CSV');
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFCF5] dark:bg-[#244951] border border-[#D1BC8E] dark:border-[#345E67] text-[11.5px] font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:border-[#E08A3C] transition-colors cursor-pointer"
                  >
                    الذمم
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportWorkshopReportJson(exportPayload);
                      toast.success('تم تصدير أرشيف JSON');
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFCF5] dark:bg-[#244951] border border-[#D1BC8E] dark:border-[#345E67] text-[11.5px] font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:border-[#E08A3C] transition-colors cursor-pointer"
                  >
                    JSON
                  </button>
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      {/* A4 Print Preview Modal */}
      {isPrintPreviewOpen && (
        <React.Suspense fallback={null}>
          <LazyReportPrintPreviewModal
            isOpen={isPrintPreviewOpen}
            onClose={() => setIsPrintPreviewOpen(false)}
            payload={exportPayload}
            defaultSections={defaultPrintSections}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export const WorkshopReportsCenter = React.memo(WorkshopReportsCenterComponent);
