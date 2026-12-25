import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Phone,
  Sparkles,
  Sun,
  Tag,
} from 'lucide-react';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { normalizeThobeDesign } from '../utils/thobeGeometry';
import { normalizeYalakDesign } from '../utils/yalakGeometry';
import { normalizeShirtDesign } from '../data/shirtOptions';
import { normalizePantsDesign } from '../data/pantsOptions';
import { normalizeSuitOrderDetails } from '../data/suitOptions';
import { getNecktieCategoryMeta, getNecktiePatternLabel } from '../data/necktieOptions';
import { getCurrencySymbol } from '../utils/currency';
import { useScreenWakeLock } from '../utils/systemCapabilities';
import {
  CustomerDisplayState,
  readCustomerDisplayState,
  subscribeCustomerDisplay,
} from '../utils/customerDisplaySync';
import { GhorzahEmblem } from './AppLogo';
import { StatusBadge } from './ui/DesignSystem';
import { AtelierTapeRulerTrim } from './ui/AtelierCraftVectors';
import { ShirtPreviewSVG } from './ShirtPreviewSVG';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { SuitJacketPreviewSVG } from './SuitJacketPreviewSVG';
import { SuitVestPreviewSVG } from './SuitVestPreviewSVG';
import { NecktiePreviewSVG } from './NecktiePreviewSVG';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import type { TailorShop } from '../types';

const LazySimple2DPreview = lazyWithRetry(() =>
  import('./Simple2DPreview').then((m) => ({ default: m.Simple2DPreview }))
);
const LazyYalakPreviewStudio = lazyWithRetry(() =>
  import('./YalakPreviewStudio').then((m) => ({ default: m.YalakPreviewStudio }))
);

interface CustomerFacingDisplayViewProps {
  shopId?: string;
  fallbackShop?: TailorShop;
  onExit?: () => void;
}

function formatAmount(val: number): string {
  const n = Number.isFinite(val) ? val : 0;
  return n.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export const CustomerFacingDisplayView: React.FC<CustomerFacingDisplayViewProps> = ({
  shopId,
  fallbackShop,
  onExit,
}) => {
  // Always keep counter customer screen awake while open (#5 + #17)
  useScreenWakeLock(true);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.documentElement.classList.contains('dark');
  });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [displayState, setDisplayState] = useState<CustomerDisplayState>(() => {
    const stored = readCustomerDisplayState(shopId || fallbackShop?.id);
    if (stored) return stored;
    return {
      mode: 'welcome',
      updatedAt: new Date().toISOString(),
      shop: {
        id: shopId || fallbackShop?.id || 'default',
        name: fallbackShop?.name || 'دار غُرزة للتفصيل الرجالي',
        tagline: fallbackShop?.tagline || 'أناقة التفصيل ودقة المقاسات',
        city: fallbackShop?.city,
        phone: fallbackShop?.phone,
        whatsapp: fallbackShop?.whatsapp,
      },
    };
  });

  useEffect(() => {
    const initial = readCustomerDisplayState(shopId || fallbackShop?.id);
    if (initial) {
      setDisplayState(initial);
    }
    return subscribeCustomerDisplay(shopId || fallbackShop?.id, (nextState) => {
      setDisplayState(nextState);
    });
  }, [shopId, fallbackShop?.id]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // ignore fullscreen restrictions
    }
  };

  const currency = getCurrencySymbol();

  const studioSpecs = useMemo(() => {
    const s = displayState.studio;
    if (!s) return [];
    const specs: Array<{ label: string; value: string; colorHex?: string }> = [];

    if (s.garmentType === 'thobe' && s.thobeDesign) {
      const d = normalizeThobeDesign(s.thobeDesign);
      if (d.cutName) specs.push({ label: 'القصة', value: d.cutName });
      if (d.collarName) specs.push({ label: 'الياقة', value: d.collarName });
      if (d.cuffName) specs.push({ label: 'الكبك', value: d.cuffName });
      if (d.pocketName) specs.push({ label: 'الجيب', value: d.pocketName });
      if (d.placketName) specs.push({ label: 'الجبزور', value: d.placketName });
      if (d.thobeColorName) {
        specs.push({ label: 'اللون', value: d.thobeColorName, colorHex: d.thobeColor });
      }
    } else if (s.garmentType === 'yalak' && s.yalakDesign) {
      const d = normalizeYalakDesign(s.yalakDesign);
      if (d.modelName) specs.push({ label: 'الموديل', value: d.modelName });
      if (d.collarName) specs.push({ label: 'الياقة', value: d.collarName });
      if (d.frontOpeningName) specs.push({ label: 'الأمام', value: d.frontOpeningName });
      if (d.pocketName) specs.push({ label: 'الجيوب', value: d.pocketName });
      if (d.faceOneColorName) {
        specs.push({ label: 'اللون', value: d.faceOneColorName, colorHex: d.faceOneColor });
      }
      if (d.isReversible && d.faceTwoColorName) {
        specs.push({ label: 'الوجه الثاني', value: d.faceTwoColorName, colorHex: d.faceTwoColor });
      }
    } else if (s.garmentType === 'shirt' && s.shirtDesign) {
      const d = normalizeShirtDesign(s.shirtDesign);
      if (d.collarName) specs.push({ label: 'الياقة', value: d.collarName });
      if (d.cuffName) specs.push({ label: 'الأساور', value: d.cuffName });
      if (d.pocketName) specs.push({ label: 'الجيب', value: d.pocketName });
      if (d.fabricTypeName) specs.push({ label: 'القماش', value: d.fabricTypeName });
      if (d.fabricColorName) {
        specs.push({ label: 'اللون', value: d.fabricColorName, colorHex: d.fabricColor });
      }
    } else if (s.garmentType === 'pants' && s.pantsDesign) {
      const d = normalizePantsDesign(s.pantsDesign);
      if (d.cutName) specs.push({ label: 'القصة', value: d.cutName });
      if (d.waistName || d.waistClosureName) {
        specs.push({ label: 'الخصر', value: d.waistName || d.waistClosureName });
      }
      if (d.pocketName) specs.push({ label: 'الجيوب', value: d.pocketName });
      if (d.hemName) specs.push({ label: 'الفتحة السفلية', value: d.hemName });
      if (d.fabricColorName) {
        specs.push({ label: 'اللون', value: d.fabricColorName, colorHex: d.fabricColor });
      }
    } else if (s.garmentType === 'suit' && s.suitDetails) {
      const d = normalizeSuitOrderDetails(s.suitDetails);
      specs.push({ label: 'ياقة الجاكيت', value: d.jacket.design.collarName });
      specs.push({ label: 'أزرار الجاكيت', value: d.jacket.design.buttonName });
      specs.push({ label: 'قصة البنطال', value: d.pants.design.cutName });
      specs.push({ label: 'الصديري', value: d.hasVest ? 'مشمول (3 قطع)' : 'قطعتان' });
      specs.push({
        label: 'اللون',
        value: d.jacket.design.fabricColorName,
        colorHex: d.jacket.design.fabricColor,
      });
    } else if (s.garmentType === 'necktie' && s.necktieDesign) {
      const catMeta = getNecktieCategoryMeta(s.necktieDesign.tieType);
      specs.push({ label: 'النوع', value: catMeta?.label || 'كرفتة' });
      specs.push({ label: 'النقشة', value: getNecktiePatternLabel(s.necktieDesign.pattern) || 'سادة' });
      specs.push({ label: 'الخامة', value: s.necktieDesign.material || 'حرير' });
      specs.push({
        label: 'اللون',
        value: s.necktieDesign.colorName || 'كلاسيكي',
        colorHex: s.necktieDesign.colorHex,
      });
    }
    return specs;
  }, [displayState.studio]);

  const renderGarmentPreview = (
    type: string,
    payload: {
      thobeDesign?: CustomerDisplayState['order'] extends infer O
        ? O extends { thobeDesign?: infer T }
          ? T
          : never
        : never;
      yalakDesign?: CustomerDisplayState['studio'] extends infer S
        ? S extends { yalakDesign?: infer Y }
          ? Y
          : never
        : never;
      shirtDesign?: CustomerDisplayState['studio'] extends infer S
        ? S extends { shirtDesign?: infer Sh }
          ? Sh
          : never
        : never;
      pantsDesign?: CustomerDisplayState['studio'] extends infer S
        ? S extends { pantsDesign?: infer P }
          ? P
          : never
        : never;
      suitDetails?: CustomerDisplayState['studio'] extends infer S
        ? S extends { suitDetails?: infer Su }
          ? Su
          : never
        : never;
      necktieDesign?: {
        tieType?: string;
        tieTypeLabel?: string;
        colorHex?: string;
        colorName?: string;
        pattern?: string;
        patternName?: string;
        material?: string;
      } | null;
    }
  ) => {
    return (
      <React.Suspense
        fallback={
          <div className="py-20 text-center text-xs font-bold opacity-75">
            جاري تجهيز المعاينة البصرية...
          </div>
        }
      >
        {type === 'yalak' ? (
          <LazyYalakPreviewStudio
            compact={false}
            showControls={false}
            showSummary={false}
            initialLayerMode="yalak_only"
            yalakDesign={normalizeYalakDesign(payload.yalakDesign)}
            className="w-full max-w-[340px]"
          />
        ) : type === 'shirt' ? (
          <ShirtPreviewSVG
            design={normalizeShirtDesign(payload.shirtDesign)}
            className="w-full max-w-[310px]"
          />
        ) : type === 'pants' ? (
          <PantsPreviewSVG
            design={normalizePantsDesign(payload.pantsDesign)}
            className="w-full max-w-[300px]"
          />
        ) : type === 'suit' ? (
          (() => {
            const normSuit = normalizeSuitOrderDetails(payload.suitDetails);
            return (
              <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-4 items-end justify-items-center">
                <SuitJacketPreviewSVG design={normSuit.jacket.design} compact className="w-full max-w-[200px]" />
                <PantsPreviewSVG design={normSuit.pants.design} compact className="w-full max-w-[185px]" />
                {normSuit.hasVest && normSuit.vest && (
                  <SuitVestPreviewSVG design={normSuit.vest.design} compact className="w-full max-w-[175px]" />
                )}
              </div>
            );
          })()
        ) : type === 'necktie' ? (
          <NecktiePreviewSVG
            design={payload.necktieDesign}
            className="w-full max-w-[280px]"
          />
        ) : (
          <LazySimple2DPreview
            workshopType="thobe"
            thobeOptions={normalizeThobeDesign(payload.thobeDesign)}
            viewSide="front"
            showControls={false}
            showSummary={false}
            compact
            compactLayout="showcase"
            className="w-full max-w-[260px]"
          />
        )}
      </React.Suspense>
    );
  };

  const shopInfo = displayState.shop;
  const themeRoot = isDark
    ? 'dark bg-[#0A141A] text-white'
    : 'bg-[#ECE3D1] text-[#111820]';

  return (
    <div
      dir="rtl"
      className={`min-h-screen w-full flex flex-col font-sans transition-colors duration-300 ${themeRoot}`}
    >
      {/* Top Atelier Gold Ribbon */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-l from-[#154A52] via-[#E5944D] to-[#154A52]"
      />

      {/* Minimal Luxury Counter Header */}
      <header className="w-full px-4 sm:px-8 py-3.5 border-b border-[#C9B99B]/70 dark:border-[#243944] bg-[#F7F1E4]/95 dark:bg-[#0F1C24]/95 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <GhorzahEmblem className="w-10 h-10 rounded-xl shrink-0" isDark={isDark} />
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black tracking-tight truncate">
              {shopInfo.name}
            </h1>
            {shopInfo.tagline && (
              <p className="text-[11px] sm:text-xs font-semibold text-[#5C666E] dark:text-[#9BB0BC] truncate">
                {shopInfo.tagline}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="hidden sm:inline">بث مباشر للعميل</span>
            <span className="sm:hidden">مباشر</span>
          </span>

          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            aria-label="تبديل المظهر"
            className="w-9 h-9 rounded-xl border border-[#C9B99B] dark:border-[#2B434F] bg-[#F9F3E6] dark:bg-[#172730] flex items-center justify-center hover:border-[#CC7233] transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#F0B173]" /> : <Moon className="w-4 h-4 text-[#154A52]" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="ملء الشاشة"
            title="ملء الشاشة"
            className="hidden sm:flex w-9 h-9 rounded-xl border border-[#C9B99B] dark:border-[#2B434F] bg-[#F9F3E6] dark:bg-[#172730] items-center justify-center hover:border-[#CC7233] transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="h-9 px-3 rounded-xl bg-[#154A52] hover:bg-[#1D606A] text-white text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة للنظام</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Customer Showcase Stage */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col justify-center">
        {/* MODE 1: LIVE STUDIO DESIGN PREVIEW */}
        {displayState.mode === 'studio' && displayState.studio && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Visual Garment Stage */}
            <div className="lg:col-span-6 relative overflow-hidden rounded-3xl border border-[#C9B99B] dark:border-[#29404C] bg-[#FAF6ED] dark:bg-[#101F28] p-6 sm:p-8 flex flex-col items-center justify-center min-h-[380px] shadow-lg">
              <AtelierTapeRulerTrim className="absolute top-0 inset-x-0 opacity-45" />
              <div className="mb-3">
                <StatusBadge tone="amber" size="sm">
                  معاينة التصميم المباشر
                </StatusBadge>
              </div>
              {renderGarmentPreview(displayState.studio.garmentType, {
                thobeDesign: displayState.studio.thobeDesign,
                yalakDesign: displayState.studio.yalakDesign,
                shirtDesign: displayState.studio.shirtDesign,
                pantsDesign: displayState.studio.pantsDesign,
                suitDetails: displayState.studio.suitDetails,
                necktieDesign: displayState.studio.necktieDesign,
              })}
            </div>

            {/* Specifications & Live Quote */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-5 rounded-3xl border border-[#C9B99B] dark:border-[#29404C] bg-[#F7F1E4] dark:bg-[#112029] p-6 sm:p-8 shadow-lg">
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#CC7233] dark:text-[#F0B173]">
                    <Sparkles className="w-3.5 h-3.5" />
                    تخصيص حيّ أمامك
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                    {displayState.studio.title}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-[#525E68] dark:text-[#A5B7C2]">
                    تتحدّث هذه الشاشة تلقائياً مع كل تفصيل يختاره الخياط لتعتمد التصميم بكل ثقة.
                  </p>
                </div>

                {studioSpecs.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {studioSpecs.map((spec) => (
                      <div
                        key={spec.label}
                        className="p-3.5 rounded-2xl bg-[#EFE6D4] dark:bg-[#0B161C] border border-[#D4C6AA] dark:border-[#233944]"
                      >
                        <span className="block text-[11px] font-bold text-[#647078] dark:text-[#8CA1AE] mb-1">
                          {spec.label}
                        </span>
                        <div className="flex items-center gap-2">
                          {spec.colorHex && (
                            <span
                              className="w-4 h-4 rounded-full border border-black/25 shrink-0"
                              style={{ backgroundColor: spec.colorHex }}
                            />
                          )}
                          <span className="text-sm sm:text-base font-black truncate">
                            {spec.value}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {displayState.studio.notes && (
                  <div className="p-3.5 rounded-2xl bg-[#CC7233]/10 border border-[#CC7233]/30 text-xs sm:text-sm font-semibold">
                    {displayState.studio.notes}
                  </div>
                )}
              </div>

              {typeof displayState.studio.estimatedPrice === 'number' &&
              displayState.studio.estimatedPrice > 0 ? (
                <div className="p-5 rounded-2xl bg-[#154A52] text-white border border-[#E5944D]/55 flex items-center justify-between gap-4">
                  <div>
                    <span className="block text-xs font-bold text-[#F0B173]">
                      السعر التقديري للتفصيل
                    </span>
                    <span className="text-[11px] text-white/75">
                      شامل التصميم والمواصفات المختارة
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black tabular-nums whitespace-nowrap">
                    {formatAmount(displayState.studio.estimatedPrice)}{' '}
                    <span className="text-sm font-bold text-[#F0B173]">{currency}</span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#EFE6D4] dark:bg-[#0B161C] border border-[#D4C6AA] dark:border-[#233944] flex items-center justify-between text-xs font-bold text-[#525E68] dark:text-[#A5B7C2]">
                  <span>اختر تفاصيل الياقة، الكبك، القماش واللون مع الخياط</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODE 2: ORDER CONFIRMATION & FINANCIAL SUMMARY */}
        {displayState.mode === 'order' && displayState.order && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 relative overflow-hidden rounded-3xl border border-[#C9B99B] dark:border-[#29404C] bg-[#FAF6ED] dark:bg-[#101F28] p-6 flex flex-col items-center justify-center min-h-[360px] shadow-lg">
              <AtelierTapeRulerTrim className="absolute top-0 inset-x-0 opacity-45" />
              <div className="mb-3 flex items-center gap-2">
                <StatusBadge tone="amber" size="sm">
                  #{displayState.order.orderNumber}
                </StatusBadge>
                <StatusBadge tone="emerald" size="sm">
                  {ORDER_STATUS_CONFIG[displayState.order.status]?.label || displayState.order.status}
                </StatusBadge>
              </div>
              {renderGarmentPreview(displayState.order.type, {
                thobeDesign: displayState.order.thobeDesign,
                yalakDesign: displayState.order.yalakDetails,
                shirtDesign: displayState.order.shirtDetails,
                pantsDesign: displayState.order.pantsDetails,
                suitDetails: displayState.order.suitDetails,
                necktieDesign: displayState.order.necktieDetails,
              })}
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between gap-5 rounded-3xl border border-[#C9B99B] dark:border-[#29404C] bg-[#F7F1E4] dark:bg-[#112029] p-6 sm:p-8 shadow-lg">
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-[#CC7233] dark:text-[#F0B173]">
                      ملخص طلب العميل
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-black mt-0.5">
                      {displayState.order.clientName}
                    </h2>
                    <p className="text-sm sm:text-base font-bold text-[#4F565B] dark:text-[#CBD8E0] mt-1">
                      {displayState.order.garmentType}
                    </p>
                  </div>
                  {displayState.order.isUrgent && (
                    <StatusBadge tone="rose" size="sm">
                      طلب مستعجل
                    </StatusBadge>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#EFE6D4] dark:bg-[#0B161C] border border-[#D4C6AA] dark:border-[#233944]">
                    <span className="block text-[11px] font-bold text-[#647078] dark:text-[#8CA1AE]">
                      القماش والتفاصيل
                    </span>
                    <span className="text-sm font-black mt-0.5 block">
                      {displayState.order.fabricDetails || 'حسب اختيار العميل'}
                      {displayState.order.fabricMeters ? ` · ${displayState.order.fabricMeters} م` : ''}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#EFE6D4] dark:bg-[#0B161C] border border-[#D4C6AA] dark:border-[#233944]">
                    <span className="flex items-center gap-1 text-[11px] font-bold text-[#647078] dark:text-[#8CA1AE]">
                      <Calendar className="w-3.5 h-3.5 text-[#CC7233]" />
                      موعد التسليم المتوقع
                    </span>
                    <span className="text-base font-black mt-0.5 block tabular-nums">
                      {displayState.order.deliveryDate || 'يُحدد مع الخياط'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Large Clear Financial Summary */}
              <div className="rounded-2xl bg-[#0F242B] text-white border border-[#E5944D]/50 p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between text-sm sm:text-base font-bold text-white/85">
                  <span className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#F0B173]" />
                    إجمالي قيمة الطلب
                  </span>
                  <span className="text-xl sm:text-2xl font-black tabular-nums">
                    {formatAmount(displayState.order.totalPrice)} {currency}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm font-bold text-emerald-300">
                  <span>المدفوع / العربون</span>
                  <span className="text-lg font-black tabular-nums">
                    {formatAmount(displayState.order.paidAmount)} {currency}
                  </span>
                </div>

                <div className="pt-3 border-t border-white/15 flex items-center justify-between">
                  <span className="text-base sm:text-lg font-black text-[#F0B173]">
                    {displayState.order.remainingPrice > 0 ? 'المتبقي عند الاستلام' : 'حالة السداد'}
                  </span>
                  <span
                    className={`text-2xl sm:text-3xl font-black tabular-nums ${
                      displayState.order.remainingPrice > 0 ? 'text-white' : 'text-emerald-400'
                    }`}
                  >
                    {displayState.order.remainingPrice > 0
                      ? `${formatAmount(displayState.order.remainingPrice)} ${currency}`
                      : 'مسدّد بالكامل ✓'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODE 3: WELCOME / IDLE SCREEN */}
        {displayState.mode === 'welcome' && (
          <div className="max-w-2xl mx-auto w-full text-center rounded-3xl border border-[#C9B99B] dark:border-[#29404C] bg-[#F7F1E4] dark:bg-[#112029] p-8 sm:p-12 shadow-xl space-y-6 relative overflow-hidden">
            <AtelierTapeRulerTrim className="absolute top-0 inset-x-0 opacity-50" />
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#154A52]/12 dark:bg-[#154A52]/30 border border-[#E5944D]/45 flex items-center justify-center">
              <GhorzahEmblem className="w-14 h-14 rounded-2xl" isDark={isDark} />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#CC7233] dark:text-[#F0B173]">
                <Monitor className="w-3.5 h-3.5" />
                أهلاً بكم في
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
                {shopInfo.name}
              </h2>
              <p className="text-sm sm:text-base font-medium text-[#525E68] dark:text-[#A5B7C2] max-w-md mx-auto leading-relaxed">
                {shopInfo.tagline ||
                  'نعتني بأدق تفاصيل تفصيلك — ستظهر هنا معاينة التصميم والأسعار لحظياً أثناء خدمتكم.'}
              </p>
            </div>

            {(shopInfo.city || shopInfo.phone) && (
              <div className="inline-flex flex-wrap items-center justify-center gap-4 px-5 py-3 rounded-2xl bg-[#EFE6D4] dark:bg-[#0B161C] border border-[#D4C6AA] dark:border-[#233944] text-xs sm:text-sm font-bold">
                {shopInfo.city && <span>{shopInfo.city}</span>}
                {shopInfo.phone && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#CC7233]" />
                    {shopInfo.phone}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
