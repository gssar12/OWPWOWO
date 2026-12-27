import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Layers,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Palette,
  Phone,
  Scissors,
  Shirt,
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
import { FabricWeaveTextureOverlay } from '../utils/fabricTextureAssets';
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
      <div className="relative w-full max-w-[400px] mx-auto px-5 pt-7 pb-6 rounded-t-[200px] rounded-b-[28px] border border-[#E08A3C]/75 dark:border-[#F0A85E]/45 bg-gradient-to-b from-[#FBF3E2] via-[#F2E3C6] to-[#F0E2C6] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26] shadow-[0_18px_42px_-20px_rgba(30,43,51,0.34)] flex flex-col items-center justify-center overflow-hidden">
        {/* Faint poplin cloth wall texture */}
        <FabricWeaveTextureOverlay kind="poplin" opacity={0.11} />
        {/* Delicate inner gold arch trim */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[7px] rounded-t-[183px] rounded-b-[22px] border border-dashed border-[#E08A3C]/50 dark:border-[#F0A85E]/30"
        />
        <div className="relative z-10 w-full flex flex-col items-center justify-center">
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
                className="w-full max-w-[355px]"
              />
            ) : type === 'shirt' ? (
              <ShirtPreviewSVG
                design={normalizeShirtDesign(payload.shirtDesign)}
                className="w-full max-w-[360px]"
              />
            ) : type === 'pants' ? (
              <PantsPreviewSVG
                design={normalizePantsDesign(payload.pantsDesign)}
                className="w-full max-w-[330px]"
              />
            ) : type === 'suit' ? (
              (() => {
                const normSuit = normalizeSuitOrderDetails(payload.suitDetails);
                return (
                  <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-3 items-end justify-items-center">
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
                className="w-full max-w-[300px]"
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
                className="w-full max-w-[360px]"
              />
            )}
          </React.Suspense>
          {/* Soft elliptical floor shadow */}
          <div
            aria-hidden="true"
            className="w-44 h-3.5 mt-2 rounded-full bg-[#1E2B33]/18 dark:bg-black/45 blur-[6px]"
          />
        </div>
      </div>
    );
  };

  const renderSpecIcon = (label: string) => {
    if (label.includes('لون') || label.includes('اللون')) {
      return <Palette className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E] shrink-0" />;
    }
    if (label.includes('قماش') || label.includes('خامة') || label.includes('جيب') || label.includes('نقش')) {
      return <Layers className="w-3.5 h-3.5 text-[#264B53] dark:text-[#66BA8C] shrink-0" />;
    }
    if (label.includes('كبك') || label.includes('كم') || label.includes('حزام') || label.includes('الطرف')) {
      return <Shirt className="w-3.5 h-3.5 text-[#264B53] dark:text-[#66BA8C] shrink-0" />;
    }
    return <Scissors className="w-3.5 h-3.5 text-[#8E4F37] dark:text-[#E09F84] shrink-0" />;
  };

  const shopInfo = displayState.shop;
  const themeRoot = isDark
    ? 'dark bg-[#141E26] text-[#F5ECD7]'
    : 'bg-[#FBF3E2] text-[#1E2B33]';

  return (
    <div
      dir="rtl"
      className={`min-h-screen w-full flex flex-col font-sans transition-colors duration-300 ${themeRoot}`}
    >
      {/* Top Atelier Gold Ribbon */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-l from-[#1E2B33] via-[#E08A3C] to-[#1E2B33]"
      />

      {/* Minimal Luxury Counter Header */}
      <header className="w-full px-4 sm:px-8 py-3.5 border-b border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5]/95 dark:bg-[#141E26]/95 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <GhorzahEmblem className="w-10 h-10 rounded-xl shrink-0" isDark={isDark} />
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black tracking-tight text-[#1E2B33] dark:text-[#F2F4F5] leading-snug line-clamp-2">
              {shopInfo.name}
            </h1>
            {shopInfo.tagline && (
              <p className="text-xs font-semibold text-[#6F6046] dark:text-[#CBE5DC] leading-snug">
                {shopInfo.tagline}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E6ECEF]/60 dark:bg-[#264B53]/40 border border-[#7DC09B] dark:border-[#249A5E]/50 text-[#264B53] dark:text-[#9AE0B8] text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-[#264B53] dark:bg-[#5CD6A0]" />
            <span className="hidden sm:inline">بث مباشر للعميل</span>
            <span className="sm:hidden">مباشر</span>
          </span>

          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            aria-label="تبديل المظهر"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] flex items-center justify-center hover:border-[#E08A3C] transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-[#F0A85E]" /> : <Moon className="w-4 h-4 text-[#1E2B33]" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="ملء الشاشة"
            title="ملء الشاشة"
            className="hidden sm:flex min-w-[44px] min-h-[44px] rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#244951] items-center justify-center hover:border-[#E08A3C] transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="min-h-[44px] px-3.5 rounded-xl bg-gradient-to-b from-[#264B53] to-[#1E2B33] hover:from-[#0C6A56] hover:to-[#074A3F] border border-[#E08A3C]/60 text-white text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة للنظام</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Customer Showcase Stage */}
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-8 py-5 sm:py-7 flex flex-col justify-center">
        {/* MODE 1: LIVE STUDIO DESIGN PREVIEW */}
        {displayState.mode === 'studio' && displayState.studio && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Visual Garment Stage */}
            <div className="lg:col-span-6 relative overflow-hidden rounded-3xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] p-6 sm:p-8 flex flex-col items-center justify-center min-h-[380px] lg:min-h-[min(68dvh,600px)] shadow-lg">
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
            <div className="lg:col-span-6 flex flex-col justify-between gap-5 rounded-3xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] p-6 sm:p-8 lg:min-h-[min(68dvh,600px)] shadow-lg">
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E4F37] dark:text-[#F0A85E]">
                    <Sparkles className="w-3.5 h-3.5" />
                    تخصيص حيّ أمامك
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#1E2B33] dark:text-[#F2F4F5]">
                    {displayState.studio.title}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-[#6F6046] dark:text-[#CBE5DC]">
                    تتحدّث هذه الشاشة تلقائياً مع كل تفصيل يختاره الخياط لتعتمد التصميم بكل ثقة.
                  </p>
                </div>

                {studioSpecs.length > 0 && (
                  <div className="grid grid-cols-2 gap-3.5">
                    {studioSpecs.map((spec) => (
                      <div
                        key={spec.label}
                        className="p-3.5 sm:p-4 rounded-2xl bg-[#F0E2C6]/45 dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] flex items-start gap-2.5"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[#FFFCF5] dark:bg-[#264B53] border border-[#DECDA6] dark:border-[#245A50] flex items-center justify-center shrink-0 mt-0.5">
                          {renderSpecIcon(spec.label)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-bold text-[#6F6046] dark:text-[#CBE5DC] mb-0.5">
                            {spec.label}
                          </span>
                          <div className="flex items-center gap-2">
                            {spec.colorHex && (
                              <span
                                className="w-4 h-4 rounded-full border border-black/25 shrink-0"
                                style={{ backgroundColor: spec.colorHex }}
                              />
                            )}
                            <span className="text-base sm:text-lg lg:text-[19px] font-black text-[#1E2B33] dark:text-[#F2F4F5] truncate">
                              {spec.value}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {displayState.studio.notes && (
                  <div className="p-3.5 rounded-2xl bg-[#FDF2DF] dark:bg-[#B87355]/15 border border-[#DFAD67] dark:border-[#B87355]/40 text-xs sm:text-sm font-semibold text-[#1E2B33] dark:text-[#F2F4F5]">
                    {displayState.studio.notes}
                  </div>
                )}
              </div>

              {typeof displayState.studio.estimatedPrice === 'number' &&
              displayState.studio.estimatedPrice > 0 ? (
                <div className="p-5 rounded-2xl bg-[#1E2B33] text-white border border-[#E08A3C] flex items-center justify-between gap-4 shadow-md">
                  <div>
                    <span className="block text-xs font-bold text-[#F0A85E]">
                      السعر التقديري للتفصيل
                    </span>
                    <span className="text-xs text-white/85">
                      شامل التصميم والمواصفات المختارة
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black tabular-nums whitespace-nowrap">
                    {formatAmount(displayState.studio.estimatedPrice)}{' '}
                    <span className="text-sm font-bold text-[#F0A85E]">{currency}</span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#F0E2C6]/45 dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] flex items-center justify-between text-xs font-bold text-[#6F6046] dark:text-[#CBE5DC]">
                  <span>اختر تفاصيل الياقة، الكبك، القماش واللون مع الخياط</span>
                  <CheckCircle2 className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODE 2: ORDER CONFIRMATION & FINANCIAL SUMMARY */}
        {displayState.mode === 'order' && displayState.order && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 relative overflow-hidden rounded-3xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] p-6 flex flex-col items-center justify-center min-h-[360px] lg:min-h-[min(68dvh,600px)] shadow-lg">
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

            <div className="lg:col-span-7 flex flex-col justify-between gap-5 rounded-3xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] p-6 sm:p-8 lg:min-h-[min(68dvh,600px)] shadow-lg">
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-[#8E4F37] dark:text-[#F0A85E]">
                      ملخص طلب العميل
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-black text-[#1E2B33] dark:text-[#F2F4F5] mt-0.5">
                      {displayState.order.clientName}
                    </h2>
                    <p className="text-sm sm:text-base font-bold text-[#1E2B33] dark:text-[#CBE5DC] mt-1">
                      {displayState.order.garmentType}
                    </p>
                  </div>
                  {displayState.order.isUrgent && (
                    <StatusBadge tone="rose" size="sm">
                      طلب مستعجل
                    </StatusBadge>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F0E2C6]/45 dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67]">
                    <span className="block text-xs font-bold text-[#6F6046] dark:text-[#CBE5DC]">
                      القماش والتفاصيل
                    </span>
                    <span className="text-base sm:text-lg lg:text-[19px] font-black text-[#1E2B33] dark:text-[#F2F4F5] mt-0.5 block">
                      {displayState.order.fabricDetails || 'حسب اختيار العميل'}
                      {displayState.order.fabricMeters ? ` · ${displayState.order.fabricMeters} م` : ''}
                    </span>
                  </div>
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F0E2C6]/45 dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67]">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#6F6046] dark:text-[#CBE5DC]">
                      <Calendar className="w-3.5 h-3.5 text-[#E08A3C]" />
                      موعد التسليم المتوقع
                    </span>
                    <span className="text-base sm:text-lg lg:text-[19px] font-black text-[#1E2B33] dark:text-[#F2F4F5] mt-0.5 block tabular-nums">
                      {displayState.order.deliveryDate || 'يُحدد مع الخياط'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Large Clear Financial Summary */}
              <div className="rounded-2xl bg-[#1E2B33] text-white border border-[#E08A3C] p-5 sm:p-6 space-y-3 shadow-md">
                <div className="flex items-center justify-between text-sm sm:text-base font-bold text-white/90">
                  <span className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#F0A85E]" />
                    إجمالي قيمة الطلب
                  </span>
                  <span className="text-xl sm:text-2xl font-black tabular-nums">
                    {formatAmount(displayState.order.totalPrice)} {currency}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm font-bold text-[#9AE0B8]">
                  <span>المدفوع / العربون</span>
                  <span className="text-lg font-black tabular-nums">
                    {formatAmount(displayState.order.paidAmount)} {currency}
                  </span>
                </div>

                <div className="pt-3 border-t border-white/15 flex items-center justify-between">
                  <span className="text-base sm:text-lg font-black text-[#F0A85E]">
                    {displayState.order.remainingPrice > 0 ? 'المتبقي عند الاستلام' : 'حالة السداد'}
                  </span>
                  <span
                    className={`text-2xl sm:text-3xl font-black tabular-nums ${
                      displayState.order.remainingPrice > 0 ? 'text-white' : 'text-[#5CD6A0]'
                    }`}
                  >
                    {displayState.order.remainingPrice > 0 ? (
                      `${formatAmount(displayState.order.remainingPrice)} ${currency}`
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <CheckCircle2 className="w-6 h-6 shrink-0" />
                        <span>مسدّد بالكامل</span>
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODE 3: WELCOME / IDLE SCREEN */}
        {displayState.mode === 'welcome' && (
          <div className="max-w-2xl mx-auto w-full text-center rounded-3xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] p-8 sm:p-12 shadow-xl space-y-6 relative overflow-hidden">
            <AtelierTapeRulerTrim className="absolute top-0 inset-x-0 opacity-50" />
            <div className="w-20 h-20 mx-auto rounded-3xl bg-[#264B53]/12 dark:bg-[#141E26] border border-[#E08A3C]/65 flex items-center justify-center">
              <GhorzahEmblem className="w-14 h-14 rounded-2xl" isDark={isDark} />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E4F37] dark:text-[#E09F84]">
                <Monitor className="w-3.5 h-3.5" />
                أهلاً بكم في
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#1E2B33] dark:text-[#F2F4F5]">
                {shopInfo.name}
              </h2>
              <p className="text-sm sm:text-base font-medium text-[#6F6046] dark:text-[#CBE5DC] max-w-md mx-auto leading-relaxed">
                {shopInfo.tagline ||
                  'نعتني بأدق تفاصيل تفصيلك — ستظهر هنا معاينة التصميم والأسعار لحظياً أثناء خدمتكم.'}
              </p>
            </div>

            {(shopInfo.city || shopInfo.phone) && (
              <div className="inline-flex flex-wrap items-center justify-center gap-4 px-5 py-3 rounded-2xl bg-[#F0E2C6]/45 dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] text-xs sm:text-sm font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                {shopInfo.city && <span>{shopInfo.city}</span>}
                {shopInfo.phone && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#E08A3C]" />
                    {shopInfo.phone}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Shop Identity Arch Strip */}
      <footer className="w-full min-h-[72px] px-4 sm:px-8 py-3.5 border-t border-[#DECDA6]/80 dark:border-[#345E67] bg-[#FFFCF5]/95 dark:bg-[#141E26]/95 flex items-center">
        <div className="max-w-[1320px] mx-auto w-full flex items-center justify-center">
          <div className="inline-flex items-center gap-2.5 px-6 py-2 rounded-t-[28px] rounded-b-xl border border-[#E08A3C]/65 dark:border-[#F0A85E]/40 bg-gradient-to-b from-[#FFFCF5] to-[#F0E2C6] dark:from-[#264B53] dark:to-[#141E26] shadow-xs">
            <GhorzahEmblem className="w-6 h-6 rounded-lg shrink-0" isDark={isDark} />
            <span className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5]">
              {shopInfo.name}
            </span>
            {shopInfo.city && (
              <>
                <span aria-hidden="true" className="text-[#E08A3C]">·</span>
                <span className="text-xs font-bold text-[#6F6046] dark:text-[#CBE5DC]">
                  {shopInfo.city}
                </span>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
