import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flame,
  Layers,
  MessageCircle,
  PackageCheck,
  Phone,
  RefreshCw,
  Ruler,
  Scissors,
  Share2,
  Shirt,
  Star,
  XCircle,
} from 'lucide-react';
import { OrderStatus, PublicOrderTrackingData } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { fetchPublicOrderTracking } from '../utils/trackingSyncClient';
import { normalizeThobeDesign } from '../utils/thobeGeometry';
import { normalizeYalakDesign } from '../utils/yalakGeometry';
import { normalizeShirtDesign } from '../data/shirtOptions';
import { normalizePantsDesign } from '../data/pantsOptions';
import { normalizeSuitOrderDetails } from '../data/suitOptions';
import { ShirtPreviewSVG } from './ShirtPreviewSVG';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { SuitJacketPreviewSVG } from './SuitJacketPreviewSVG';
import { SuitVestPreviewSVG } from './SuitVestPreviewSVG';
import { NecktiePreviewSVG } from './NecktiePreviewSVG';
import { getWhatsAppDirectUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { GhorzahEmblem } from './AppLogo';
import {
  Button,
  SectionHeading,
  SegmentedTabs,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';
import {
  AtelierQualitySeal,
  AtelierTapeRulerTrim,
} from './ui/AtelierCraftVectors';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  getOrderRating,
  OrderCustomerRating,
  saveOrderRating,
} from '../utils/orderRatingsStorage';
import stageReceivedImg from '../assets/images/ghurza_petrol_atelier_hero_1798299651870.jpg';
import stageCuttingImg from '../assets/images/ghurza_orders_craft_4k_1798299654514.jpg';
import stageSewingImg from '../assets/images/ghurza_stage_sewing_4k_1798351353230.jpg';
import stageFittingImg from '../assets/images/ghurza_stage_fitting_4k_1798351344602.jpg';
import stageReadyImg from '../assets/images/ghurza_stage_ready_4k_1798351354552.jpg';

const TRACKING_STAGE_HERO_MAP: Record<OrderStatus, { src: string; alt: string }> = {
  received: { src: stageReceivedImg, alt: 'استقبال الطلب وتجهيز القماش في الدار' },
  cutting: { src: stageCuttingImg, alt: 'مرحلة القص على طاولة الخياط' },
  sewing: { src: stageSewingImg, alt: 'حياكة وتفصيل القطعة بدقة' },
  fitting: { src: stageFittingImg, alt: 'صالون البروفة وضبط القياسات' },
  ready: { src: stageReadyImg, alt: 'القطعة مكوية وجاهزة للاستلام' },
  delivered: { src: stageReadyImg, alt: 'تم التسليم بملبوس العافية' },
  cancelled: { src: stageReceivedImg, alt: 'تفاصيل حالة الطلب' },
};

const LazySimple2DPreview = lazyWithRetry(() =>
  import('./Simple2DPreview').then((m) => ({ default: m.Simple2DPreview }))
);
const LazyYalakPreviewStudio = lazyWithRetry(() =>
  import('./YalakPreviewStudio').then((m) => ({ default: m.YalakPreviewStudio }))
);

interface PublicOrderTrackingViewProps {
  trackingToken: string;
  onExitTracking?: () => void;
}

const TIMELINE_STAGES: Array<{
  status: OrderStatus;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    status: 'received',
    title: 'استلام الطلب والقماش',
    desc: 'تم تسجيل الطلب واعتماد المواصفات في المشغل.',
    icon: ClipboardCheck,
  },
  {
    status: 'cutting',
    title: 'مرحلة القص',
    desc: 'يقوم المعلم بقص القماش وفق القياسات المعتمدة.',
    icon: Scissors,
  },
  {
    status: 'sewing',
    title: 'الخياطة والتجميع',
    desc: 'جاري تنفيذ الحياكة والياقة والأكمام والتفاصيل.',
    icon: Layers,
  },
  {
    status: 'fitting',
    title: 'البروفة والقياس',
    desc: 'القطعة جاهزة للتجربة الأولية وضبط المقاس.',
    icon: Ruler,
  },
  {
    status: 'ready',
    title: 'جاهز للاستلام',
    desc: 'تم الكي والفحص النهائي وطلبك جاهز للاستلام.',
    icon: PackageCheck,
  },
  {
    status: 'delivered',
    title: 'تم التسليم',
    desc: 'تشرّفنا بخدمتك، ملبوس العافية.',
    icon: CheckCircle2,
  },
];

function getStatusBadgeTone(
  status: OrderStatus
): 'amber' | 'indigo' | 'sky' | 'purple' | 'emerald' | 'neutral' | 'rose' {
  switch (status) {
    case 'received':
      return 'amber';
    case 'cutting':
      return 'indigo';
    case 'sewing':
      return 'sky';
    case 'fitting':
      return 'purple';
    case 'ready':
      return 'emerald';
    case 'cancelled':
      return 'rose';
    default:
      return 'neutral';
  }
}

function formatArabicDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  try {
    return d.toLocaleString('ar-SA-u-nu-latn', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export const PublicOrderTrackingView: React.FC<PublicOrderTrackingViewProps> = ({
  trackingToken,
  onExitTracking,
}) => {
  const [tracking, setTracking] = useState<PublicOrderTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [thobeViewSide, setThobeViewSide] = useState<'front' | 'back'>('front');

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const loadTracking = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const res = await fetchPublicOrderTracking(trackingToken);
      setTracking(res.data);

      setLoading(false);
      setRefreshing(false);
    },
    [trackingToken]
  );

  useEffect(() => {
    void loadTracking(false);
  }, [loadTracking]);

  const currentStageIdx = useMemo(() => {
    if (!tracking) return 0;
    const idx = TIMELINE_STAGES.findIndex((s) => s.status === tracking.status);
    return idx >= 0 ? idx : 0;
  }, [tracking]);

  const progressPercent = useMemo(() => {
    if (!tracking) return 0;
    if (tracking.status === 'cancelled') return 0;
    return Math.round(((currentStageIdx + 1) / TIMELINE_STAGES.length) * 100);
  }, [tracking, currentStageIdx]);

  const deliveryCountdown = useMemo(() => {
    if (!tracking || tracking.status === 'cancelled') return null;
    if (tracking.status === 'delivered') {
      return { label: 'حالة التسليم', text: 'تم التسليم بنجاح', tone: 'emerald' as const };
    }
    if (tracking.status === 'ready') {
      return { label: 'حالة الاستلام', text: 'جاهز للاستلام الآن', tone: 'emerald' as const };
    }
    if (!tracking.deliveryDate) return null;
    const raw = tracking.deliveryDate.slice(0, 10);
    const target = new Date(`${raw}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
    if (diffDays === 0) {
      return { label: 'موعد التسليم', text: 'اليوم بإذن الله', tone: 'gold' as const };
    }
    if (diffDays === 1) {
      return { label: 'موعد التسليم', text: 'غداً بإذن الله', tone: 'gold' as const };
    }
    if (diffDays > 1) {
      return {
        label: 'المتبقي على التسليم',
        text: diffDays === 2 ? 'يومان' : diffDays <= 10 ? `${diffDays} أيام` : `${diffDays} يوماً`,
        tone: 'gold' as const,
      };
    }
    return { label: 'موعد التسليم', text: 'تحت المتابعة الفورية', tone: 'rose' as const };
  }, [tracking]);

  const [linkCopied, setLinkCopied] = useState(false);

  const handleShareTrackingLink = useCallback(async () => {
    if (typeof window === 'undefined' || !tracking) return;
    const url = window.location.href;
    const shareTitle = `تتبع طلب #${tracking.orderNumber} — ${tracking.shopName}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: `متابعة حالة طلب التفصيل رقم #${tracking.orderNumber}`,
          url,
        });
        return;
      } catch {
        // User cancelled or share unavailable — fall back to clipboard copy
      }
    }
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setLinkCopied(true);
      toast.success('تم نسخ رابط التتبع', 'يمكنك حفظه أو مشاركته في أي وقت');
      window.setTimeout(() => setLinkCopied(false), 2000);
    } else {
      toast.error('تعذر نسخ الرابط تلقائياً');
    }
  }, [tracking]);

  const historyByStatus = useMemo(() => {
    const map = new Map<string, { timestamp: string; notes?: string }>();
    if (!tracking?.statusHistory) return map;
    for (const item of tracking.statusHistory) {
      map.set(item.status, { timestamp: item.timestamp, notes: item.notes });
    }
    return map;
  }, [tracking]);

  const normalizedThobeDesign = useMemo(() => {
    if (
      !tracking ||
      tracking.type === 'yalak' ||
      tracking.type === 'shirt' ||
      tracking.type === 'suit' ||
      tracking.type === 'pants' ||
      tracking.type === 'necktie'
    ) {
      return undefined;
    }
    return normalizeThobeDesign(tracking.thobeDesign, tracking.garmentType);
  }, [tracking]);

  const normalizedYalakDesign = useMemo(() => {
    if (!tracking || tracking.type !== 'yalak') return undefined;
    return normalizeYalakDesign(tracking.yalakDetails);
  }, [tracking]);

  const normalizedShirtDesign = useMemo(() => {
    if (!tracking || tracking.type !== 'shirt') return undefined;
    return normalizeShirtDesign(tracking.shirtDetails);
  }, [tracking]);

  const normalizedPantsDesign = useMemo(() => {
    if (!tracking || tracking.type !== 'pants') return undefined;
    return normalizePantsDesign(tracking.pantsDetails);
  }, [tracking]);

  const normalizedSuitDetails = useMemo(() => {
    if (!tracking || tracking.type !== 'suit') return undefined;
    return normalizeSuitOrderDetails(tracking.suitDetails, tracking.status);
  }, [tracking]);

  const [savedRating, setSavedRating] = useState<OrderCustomerRating | null>(null);
  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState<string>('');
  const [isEditingRating, setIsEditingRating] = useState<boolean>(false);

  useEffect(() => {
    if (!tracking) return;
    const existing = getOrderRating(tracking.orderId, tracking.trackingToken);
    setSavedRating(existing);
    if (existing) {
      setSelectedStars(existing.rating);
      setRatingComment(existing.comment || '');
      setIsEditingRating(false);
    }
  }, [tracking?.orderId, tracking?.trackingToken]);

  const handleSubmitRating = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tracking) return;
    const saved = saveOrderRating({
      orderId: tracking.orderId,
      trackingToken: tracking.trackingToken,
      orderNumber: tracking.orderNumber,
      rating: selectedStars,
      comment: ratingComment,
    });
    setSavedRating(saved);
    setIsEditingRating(false);
    toast.success('شكراً لتقييمك!', 'تم حفظ تقييمك وإرساله لإدارة المشغل');
  };

  const handleContactWhatsApp = () => {
    if (!tracking) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      toast.info('المراسلة عبر واتساب غير متاحة دون إنترنت — يمكنك الاتصال بالمشغل هاتفياً');
      return;
    }
    const phone = tracking.shopWhatsapp || tracking.shopPhone;
    if (!phone) return;
    const msg = `السلام عليكم، أستفسر عن طلبي رقم #${tracking.orderNumber} (${tracking.garmentType})`;
    const url = getWhatsAppDirectUrl(phone, msg);
    if (url) openSafeExternalUrl(url);
  };

  if (loading) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-[#FBF3E2] dark:bg-[#141E26] flex flex-col font-sans"
      >
        <div className="h-[2px] w-full atelier-gold-hairline opacity-90" />
        <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-5">
          <div className="atelier-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-3">
              <GhorzahEmblem className="w-11 h-11 rounded-2xl shrink-0" isDark={isDark} />
              <div className="space-y-2 flex-1">
                <div className="h-5 w-48 rounded-lg atelier-skeleton" />
                <div className="h-3.5 w-72 max-w-full rounded-lg atelier-skeleton" />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-2xl atelier-skeleton" />
              ))}
            </div>
            <div className="h-3 w-full rounded-full atelier-skeleton" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 atelier-card p-5 space-y-3">
              <div className="h-5 w-40 rounded-lg atelier-skeleton" />
              <div className="h-64 rounded-2xl atelier-skeleton" />
            </div>
            <div className="lg:col-span-6 atelier-card p-5 space-y-3">
              <div className="h-5 w-44 rounded-lg atelier-skeleton" />
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-xl atelier-skeleton" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!tracking) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] bg-[#E6DBC7] dark:bg-[#192730] flex flex-col items-center justify-center p-5 font-sans"
      >
        <div className="atelier-card max-w-md w-full p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#C44B5C]/12 dark:bg-[#C44B5C]/15 border border-[#C44B5C]/30 flex items-center justify-center text-[#992F3E] dark:text-[#E28592]">
            <XCircle className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-black text-[#111820] dark:text-white">
            تعذر العثور على بيانات هذا الباركود
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6B50] dark:text-[#A9B7C0] leading-relaxed">
            قد يكون رمز التتبع غير صحيح أو لم تتم مزامنته بعد، أو تم إلغاء الطلب. يرجى التواصل مع المشغل لإعادة إرسال رابط الباركود.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <Button
              type="button"
              variant="primary"
              size="md"
              leftIcon={<RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />}
              onClick={() => void loadTracking(true)}
              className="w-full sm:w-auto"
            >
              إعادة المحاولة
            </Button>
            {onExitTracking && (
              <Button
                type="button"
                variant="outline"
                size="md"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={onExitTracking}
                className="w-full sm:w-auto"
              >
                العودة لإدارة المشغل
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const currentCfg = ORDER_STATUS_CONFIG[tracking.status];
  const isCancelled = tracking.status === 'cancelled';
  const contactPhone = tracking.shopWhatsapp || tracking.shopPhone;
  const stageHero = TRACKING_STAGE_HERO_MAP[tracking.status] || TRACKING_STAGE_HERO_MAP.received;

  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] bg-[#FBF3E2] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] flex flex-col font-sans"
    >
      {/* Top Bar matching Navbar.tsx language */}
      <header className="sticky top-0 z-30 w-full bg-[#FBF3E2]/97 dark:bg-[#1E2B33]/97 md:backdrop-blur-sm border-b border-[#DECDA6] dark:border-[#345E67] [contain:layout_style]">
        <div
          aria-hidden="true"
          className="h-[1.5px] w-full bg-gradient-to-l from-transparent via-[#E08A3C]/75 to-transparent"
        />
        <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <GhorzahEmblem className="w-9 h-9 rounded-xl shrink-0" isDark={isDark} />
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] truncate">
                {tracking.shopName}
              </span>
              {tracking.shopCity && (
                <>
                  <span className="hidden sm:inline text-[#DECDA6] dark:text-[#345E67]">·</span>
                  <span className="hidden sm:inline text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] truncate">
                    {tracking.shopCity}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleShareTrackingLink()}
              leftIcon={linkCopied ? <Check className="w-3.5 h-3.5 text-[#217860] dark:text-[#5CD1B0]" /> : <Share2 className="w-3.5 h-3.5" />}
            >
              <span className="hidden sm:inline">{linkCopied ? 'تم النسخ' : 'مشاركة الرابط'}</span>
              <span className="sm:hidden">{linkCopied ? 'نُسخ' : 'مشاركة'}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadTracking(true)}
              disabled={refreshing}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />}
            >
              <span className="hidden sm:inline">تحديث الحالة</span>
              <span className="sm:hidden">تحديث</span>
            </Button>
            {onExitTracking && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onExitTracking}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                بوابة المشغل
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
        {/* 1. Order Summary & Stage Pipeline Card with Stage-Aware 4K Atelier Showcase */}
        <section
          aria-label="ملخص حالة الطلب"
          className="relative overflow-hidden atelier-card atelier-luxe-frame atelier-copper-edge-highlight space-y-5"
        >
          {/* 4K Stage-Aware Editorial Banner (Royal Split Showcase — Crystal Clear on iPad & Laptop) */}
          <div className="atelier-royal-stage group relative w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-30 atelier-gold-hairline opacity-95"
            />

            {/* Right Editorial Status & Progress Column */}
            <div className="order-2 md:order-1 md:col-span-7 relative z-10 p-4 sm:p-6 lg:p-7 flex flex-col justify-center gap-4 min-w-0">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#264B53] to-[#112028] border border-[#F0A85E]/55 flex items-center justify-center shrink-0">
                    <AtelierQualitySeal className="w-6 h-6 text-[#F0A85E]" />
                  </span>
                  <h1 className="text-lg sm:text-2xl font-black text-[#FFFDF8] tracking-tight drop-shadow-[0_2px_8px_rgba(7,17,22,0.55)]">
                    متابعة طلب التفصيل <bdi dir="ltr" className="tabular-nums text-[#F4BC78]">#{tracking.orderNumber}</bdi>
                  </h1>
                  <StatusBadge tone={getStatusBadgeTone(tracking.status)} size="sm">
                    {currentCfg?.label || tracking.status}
                  </StatusBadge>
                  {tracking.isUrgent && !isCancelled && (
                    <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
                      مستعجل
                    </StatusBadge>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-[#DAE5EB] leading-relaxed">
                  {isCancelled
                    ? 'تم إلغاء هذا الطلب — يرجى التواصل مع المشغل لمزيد من التفاصيل.'
                    : `${TIMELINE_STAGES[currentStageIdx]?.title}: ${TIMELINE_STAGES[currentStageIdx]?.desc}`}
                </p>
              </div>

              {!isCancelled && (
                <div className="flex flex-wrap items-stretch gap-2.5 self-start">
                  <div className="inline-flex items-center gap-3 rounded-2xl bg-[#0D1C23]/84 border border-[#F0A85E]/45 px-4 py-2.5 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.68)]">
                    <div>
                      <span className="block text-[10.5px] font-bold text-[#B3C4CC]">
                        نسبة الإنجاز
                      </span>
                      <strong className="text-xl sm:text-2xl font-black text-[#F4BC78] tabular-nums leading-tight">
                        {progressPercent}%
                      </strong>
                    </div>
                  </div>
                  {deliveryCountdown && (
                    <div className="inline-flex items-center gap-2.5 rounded-2xl bg-[#0D1C23]/84 border border-[#345E67]/75 px-4 py-2.5 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.68)]">
                      <Calendar className={`w-4 h-4 shrink-0 ${
                        deliveryCountdown.tone === 'emerald'
                          ? 'text-[#5CD1B0]'
                          : deliveryCountdown.tone === 'rose'
                            ? 'text-[#E87E8B]'
                            : 'text-[#F4BC78]'
                      }`} />
                      <div>
                        <span className="block text-[10.5px] font-bold text-[#B3C4CC]">
                          {deliveryCountdown.label}
                        </span>
                        <strong className={`text-sm sm:text-base font-black leading-tight ${
                          deliveryCountdown.tone === 'emerald'
                            ? 'text-[#5CD1B0]'
                            : deliveryCountdown.tone === 'rose'
                              ? 'text-[#E87E8B]'
                              : 'text-[#FFFDF8]'
                        }`}>
                          {deliveryCountdown.text}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Left Crystal-Clear 4K Stage Photography Window */}
            <div className="order-1 md:order-2 md:col-span-5 atelier-gallery-stage relative aspect-[16/9] md:aspect-auto md:min-h-[228px] lg:min-h-[252px] overflow-hidden shrink-0">
              <img
                src={stageHero.src}
                alt={stageHero.alt}
                loading="eager"
                decoding="async"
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
            </div>
          </div>

          <div className="px-4 sm:px-6 pb-5 sm:pb-6 space-y-5">
          <StatStrip
            items={[
              {
                label: 'رقم الطلب',
                value: <bdi dir="ltr" className="tabular-nums">#{tracking.orderNumber}</bdi>,
                tone: 'amber',
              },
              {
                label: 'نوع التفصيل',
                value: tracking.garmentType,
                hint: tracking.fabricDetails,
              },
              {
                label: 'تاريخ الاستلام',
                value: <bdi dir="ltr" className="tabular-nums">{tracking.receivedDate}</bdi>,
                hint: tracking.fittingDate ? `البروفة: ${tracking.fittingDate}` : undefined,
              },
              {
                label: 'التسليم المتوقع',
                value: isCancelled ? 'ملغي' : tracking.deliveryDate ? <bdi dir="ltr" className="tabular-nums">{tracking.deliveryDate}</bdi> : 'حسب الموعد المعتمد',
                tone: isCancelled ? 'rose' : 'emerald',
              },
            ]}
          />

          {/* Numbered Horizontal Stage Stepper (Matches ThobeOrderDetailModal stage bar) */}
          {!isCancelled && (
            <div className="space-y-2.5">
              <div className="w-full bg-[#F0E2C6] dark:bg-[#141E26] rounded-full h-2.5 p-0.5 overflow-hidden border border-[#DECDA6]/70 dark:border-[#345E67]/70">
                <div
                  className="bg-gradient-to-l from-[#F0A85E] via-[#E08A3C] to-[#A65C1B] h-full rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar overscroll-x-contain py-1">
                {TIMELINE_STAGES.map((stage, idx) => {
                  const isCurrent = idx === currentStageIdx;
                  const isPassed = idx < currentStageIdx;
                  return (
                    <div
                      key={stage.status}
                      className={`flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
                        isCurrent
                          ? 'bg-[#1E2B33] text-[#FFFCF5] border-[#E08A3C]/70 dark:bg-[#A65C1B] dark:text-[#FFFCF5] dark:border-[#F0A85E]/70 shadow-xs'
                          : isPassed
                            ? 'bg-[#217860]/12 text-[#217860] dark:bg-[#5CD1B0]/14 dark:text-[#5CD1B0] border-[#217860]/30 dark:border-[#5CD1B0]/30'
                            : 'bg-[#F0E2C6]/65 dark:bg-[#1E2B33] text-[#6F6046] dark:text-[#A9B7C0] border-[#DECDA6] dark:border-[#345E67]'
                      }`}
                    >
                      <span>
                        {idx + 1}. {ORDER_STATUS_CONFIG[stage.status]?.label || stage.title}
                      </span>
                      {isPassed && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        </section>

        {/* 2. Balanced Two-Column Grid: Visual Garment Preview + Clean Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Column 1: Visual Garment Design Preview */}
          <section
            aria-label="شكل وتفاصيل التصميم"
            className="lg:col-span-6 atelier-card p-5 flex flex-col justify-between gap-4"
          >
            <SectionHeading
              title="شكل وتفاصيل التفصيل"
              subtitle={`${tracking.garmentType} · ${tracking.fabricDetails}`}
              icon={<Shirt className="w-4 h-4" />}
              actions={
                tracking.type !== 'yalak' &&
                tracking.type !== 'shirt' &&
                tracking.type !== 'suit' &&
                tracking.type !== 'pants' &&
                tracking.type !== 'necktie' ? (
                  <SegmentedTabs
                    size="sm"
                    value={thobeViewSide}
                    onChange={setThobeViewSide}
                    items={[
                      { id: 'front', label: 'الأمام' },
                      { id: 'back', label: 'الخلف' },
                    ]}
                  />
                ) : undefined
              }
            />

            <div className="relative overflow-hidden flex-1 atelier-measurement-paper bg-[#FAFAF8] dark:bg-[#1E2B33] rounded-2xl border border-[#D4DEE5] dark:border-[#334448] p-4 flex items-center justify-center min-h-[320px]">
              <AtelierTapeRulerTrim className="absolute top-0 inset-x-0 opacity-45" />
              <React.Suspense
                fallback={
                  <div className="py-16 text-xs text-[#7A6B50] dark:text-[#A9B7C0] font-bold">
                    جاري تجهيز معاينة شكل التفصيل...
                  </div>
                }
              >
                {tracking.type === 'yalak' ? (
                  <LazyYalakPreviewStudio
                    compact={false}
                    showControls={false}
                    showSummary={false}
                    initialLayerMode="yalak_only"
                    yalakDesign={normalizedYalakDesign}
                    className="w-full max-w-[300px]"
                  />
                ) : tracking.type === 'shirt' ? (
                  <ShirtPreviewSVG
                    design={normalizedShirtDesign}
                    className="w-full max-w-[270px]"
                  />
                ) : tracking.type === 'suit' && normalizedSuitDetails ? (
                  <div className={`w-full grid gap-3 items-end ${normalizedSuitDetails.hasVest && normalizedSuitDetails.vest ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
                    <div className="flex flex-col items-center gap-1.5">
                      <SuitJacketPreviewSVG design={normalizedSuitDetails.jacket.design} compact className="w-full max-w-[180px]" />
                      <StatusBadge tone={getStatusBadgeTone(normalizedSuitDetails.jacket.status)} size="xs">
                        الجاكيت: {ORDER_STATUS_CONFIG[normalizedSuitDetails.jacket.status]?.label}
                      </StatusBadge>
                    </div>
                    <div className="flex flex-col items-center gap-1.5">
                      <PantsPreviewSVG design={normalizedSuitDetails.pants.design} compact className="w-full max-w-[170px]" />
                      <StatusBadge tone={getStatusBadgeTone(normalizedSuitDetails.pants.status)} size="xs">
                        البنطال: {ORDER_STATUS_CONFIG[normalizedSuitDetails.pants.status]?.label}
                      </StatusBadge>
                    </div>
                    {normalizedSuitDetails.hasVest && normalizedSuitDetails.vest && (
                      <div className="flex flex-col items-center gap-1.5">
                        <SuitVestPreviewSVG design={normalizedSuitDetails.vest.design} compact className="w-full max-w-[165px]" />
                        <StatusBadge tone={getStatusBadgeTone(normalizedSuitDetails.vest.status)} size="xs">
                          الصديري: {ORDER_STATUS_CONFIG[normalizedSuitDetails.vest.status]?.label}
                        </StatusBadge>
                      </div>
                    )}
                  </div>
                ) : tracking.type === 'pants' ? (
                  <PantsPreviewSVG
                    design={normalizedPantsDesign}
                    className="w-full max-w-[270px]"
                  />
                ) : tracking.type === 'necktie' ? (
                  <NecktiePreviewSVG
                    design={tracking.necktieDetails}
                    className="w-full max-w-[270px]"
                  />
                ) : (
                  <LazySimple2DPreview
                    workshopType="thobe"
                    thobeOptions={normalizedThobeDesign}
                    viewSide={thobeViewSide}
                    showControls={false}
                    showSummary={false}
                    compact
                    compactLayout="showcase"
                    className="w-full max-w-[240px]"
                  />
                )}
              </React.Suspense>
            </div>

            {/* Clean Unboxed Design Specification Summary */}
            <div className="border-t border-[#D4DEE5] dark:border-[#334448] pt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                  القماش المعتمد
                </span>
                <strong className="font-bold text-[#111820] dark:text-white">
                  {tracking.fabricDetails}
                </strong>
              </div>

              {tracking.type === 'yalak' && normalizedYalakDesign ? (
                <>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      موديل اليلق
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedYalakDesign.modelName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الياقة وفتحة الأمام
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedYalakDesign.collarName} · {normalizedYalakDesign.frontOpeningName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الجيوب والحواف
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedYalakDesign.pocketName} · {normalizedYalakDesign.edgeTrimName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      اللون الأساسي
                    </span>
                    <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: normalizedYalakDesign.faceOneColor }}
                      />
                      <span>{normalizedYalakDesign.faceOneColorName}</span>
                    </strong>
                  </div>
                  {normalizedYalakDesign.isReversible && normalizedYalakDesign.faceTwoColorName && (
                    <div>
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                        الوجه الثاني
                      </span>
                      <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                        <span
                          className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: normalizedYalakDesign.faceTwoColor }}
                        />
                        <span>{normalizedYalakDesign.faceTwoColorName}</span>
                      </strong>
                    </div>
                  )}
                </>
              ) : tracking.type === 'shirt' && normalizedShirtDesign ? (
                <>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      لون القميص
                    </span>
                    <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: normalizedShirtDesign.fabricColor }}
                      />
                      <span>{normalizedShirtDesign.fabricColorName}</span>
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الياقة والأساور
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedShirtDesign.collarName} · {normalizedShirtDesign.cuffName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      إغلاق الأسورة
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedShirtDesign.cuffClosureName}
                      {normalizedShirtDesign.cuffClosure === 'cufflink' && ` (${normalizedShirtDesign.cufflinkName})`}
                    </strong>
                    {normalizedShirtDesign.cuffClosure === 'cufflink' && normalizedShirtDesign.cufflinkNote && (
                      <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                        {normalizedShirtDesign.cufflinkNote}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الردة والجيب والأزرار
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedShirtDesign.placketName || 'مرد أمامي كلاسيكي'} · {normalizedShirtDesign.pocketName} · {normalizedShirtDesign.buttonTypeName}
                    </strong>
                  </div>
                </>
              ) : tracking.type === 'suit' && normalizedSuitDetails ? (
                <>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      مكونات البدلة
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedSuitDetails.hasVest ? 'جاكيت + بنطال + صديري (3 قطع)' : 'جاكيت + بنطال (قطعتان)'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      تفاصيل الجاكيت
                    </span>
                    <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: normalizedSuitDetails.jacket.design.fabricColor }}
                      />
                      <span>
                        {normalizedSuitDetails.jacket.design.collarName} · {normalizedSuitDetails.jacket.design.frontOpeningName} · {normalizedSuitDetails.jacket.design.sleeveName}
                      </span>
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      تفاصيل البنطال
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedSuitDetails.pants.design.cutName} · {normalizedSuitDetails.pants.design.riseName || normalizedSuitDetails.pants.design.waistName} · {normalizedSuitDetails.pants.design.pleatName || 'بدون ثنيات'} · {normalizedSuitDetails.pants.design.hemName}
                    </strong>
                  </div>
                </>
              ) : tracking.type === 'pants' && normalizedPantsDesign ? (
                <>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      لون البنطال
                    </span>
                    <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: normalizedPantsDesign.fabricColor }}
                      />
                      <span>{normalizedPantsDesign.fabricColorName}</span>
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      قصة البنطلون وارتفاع الخصر
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedPantsDesign.cutName} · {normalizedPantsDesign.riseName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الثنيات ونهاية البنطلون
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedPantsDesign.pleatName} · {normalizedPantsDesign.hemName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الجيوب وخط الكي والإغلاق
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedPantsDesign.pocketName} · {normalizedPantsDesign.creaseName} · {normalizedPantsDesign.closureName}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      نوع القماش
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedPantsDesign.fabricTypeName}
                    </strong>
                  </div>
                </>
              ) : tracking.type === 'necktie' && tracking.necktieDetails ? (
                <>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      نوع الكرفتة
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {tracking.necktieDetails.tieTypeLabel}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      اللون والنقشة
                    </span>
                    <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: tracking.necktieDetails.colorHex }}
                      />
                      <span>
                        {tracking.necktieDetails.colorName} · {tracking.necktieDetails.patternName}
                      </span>
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الخامة والكمية
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {tracking.necktieDetails.material} · {tracking.necktieDetails.quantity} قطعة
                    </strong>
                  </div>
                </>
              ) : normalizedThobeDesign ? (
                <>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      لون الثوب
                    </span>
                    <strong className="inline-flex items-center gap-1.5 font-bold text-[#111820] dark:text-white">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: normalizedThobeDesign.thobeColor || '#F8FAFC' }}
                      />
                      <span>{normalizedThobeDesign.thobeColorName || 'أبيض كلاسيكي'}</span>
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      القصة والياقة
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedThobeDesign.cutName || 'سعودي'} ·{' '}
                      {normalizedThobeDesign.collarName || 'قلابي'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      الأكمام والجبزور
                    </span>
                    <strong className="font-bold text-[#111820] dark:text-white">
                      {normalizedThobeDesign.cuffName || 'سادة'} ·{' '}
                      {normalizedThobeDesign.placketName || 'مخفي'}
                    </strong>
                  </div>
                </>
              ) : null}
            </div>
          </section>

          {/* Column 2: Clean Hairline Production Timeline & Workshop Contact */}
          <section
            aria-label="سجل مراحل التفصيل"
            className="lg:col-span-6 atelier-card p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <SectionHeading
                title="سجل مراحل التنفيذ"
                subtitle={`تاريخ استلام الطلب: ${tracking.receivedDate}`}
                icon={<Clock className="w-4 h-4" />}
              />

              <ol className="divide-y divide-[#DECDA6]/70 dark:divide-[#345E67]/75">
                {TIMELINE_STAGES.map((stage, idx) => {
                  const Icon = stage.icon;
                  const isDone = !isCancelled && idx < currentStageIdx;
                  const isCurrent = !isCancelled && idx === currentStageIdx;
                  const historyItem = historyByStatus.get(stage.status);

                  return (
                    <li
                      key={stage.status}
                      className={`flex items-start gap-3.5 py-3.5 first:pt-1.5 last:pb-1.5 transition-colors ${
                        isCurrent
                          ? 'bg-gradient-to-l from-[#E08A3C]/12 via-[#F5DCBB]/25 to-transparent dark:from-[#E08A3C]/16 dark:via-[#264B53]/40 dark:to-transparent -mx-2.5 px-2.5 rounded-xl'
                          : ''
                      } ${!isDone && !isCurrent ? 'opacity-65' : ''}`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-transform ${
                          isCurrent
                            ? 'bg-gradient-to-b from-[#E08A3C] to-[#A65C1B] text-white border-[#F0A85E]/70 shadow-[0_4px_12px_-3px_rgba(166,92,27,0.45)]'
                            : isDone
                              ? 'bg-[#217860] text-white border-[#217860] dark:bg-[#217860]/85 dark:border-[#5CD1B0]/40'
                              : 'bg-[#F5E9D0]/85 dark:bg-[#141E26] text-[#7A6B50] dark:text-[#6C7B85] border-[#DECDA6] dark:border-[#345E67]'
                        }`}
                      >
                        {isDone ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                            {idx + 1}. {stage.title}
                          </span>
                          {isCurrent && (
                            <StatusBadge tone="amber" size="xs">
                              المرحلة الحالية
                            </StatusBadge>
                          )}
                          {isDone && (
                            <span className="text-[11px] font-bold text-[#217860] dark:text-[#5CD1B0]">
                              مكتملة
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 leading-relaxed">
                          {stage.desc}
                        </p>

                        {historyItem?.timestamp && (isDone || isCurrent) && (
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-1 font-semibold tabular-nums">
                            آخر تحديث: {formatArabicDateTime(historyItem.timestamp)}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Customer Rating & Feedback Card (#73) */}
            {(tracking.status === 'delivered' || tracking.status === 'ready') && (
              <div className="pt-4 border-t border-[#D4DEE5] dark:border-[#334448]">
                <div className="rounded-2xl border border-amber-300/60 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#111820] dark:text-white flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
                        <span>قيّم تجربتك مع {tracking.shopName}</span>
                      </h3>
                      <p className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0] mt-0.5">
                        رأيك يساعدنا على تطوير جودة التفصيل ودقة المواعيد
                      </p>
                    </div>
                    {savedRating && !isEditingRating && (
                      <button
                        type="button"
                        onClick={() => setIsEditingRating(true)}
                        className="text-[11px] font-black text-[#1E2B33] dark:text-[#A9B7C0] hover:underline cursor-pointer"
                      >
                        تعديل التقييم
                      </button>
                    )}
                  </div>

                  {savedRating && !isEditingRating ? (
                    <div className="rounded-xl bg-white/85 dark:bg-[#141E26] border border-amber-200/80 dark:border-[#345E67] p-3 space-y-1.5">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= savedRating.rating
                                ? 'text-amber-500 fill-amber-400'
                                : 'text-stone-300 dark:text-[#3E5358]'
                            }`}
                          />
                        ))}
                        <span className="inline-flex items-center gap-1 text-xs font-black text-amber-800 dark:text-amber-300 mr-1.5">
                          <span>تم إرسال تقييمك ({savedRating.rating}/5)</span>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        </span>
                      </div>
                      {savedRating.comment && (
                        <p className="text-xs text-[#3C464E] dark:text-[#F2F4F5]">
                          «{savedRating.comment}»
                        </p>
                      )}
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitRating} className="space-y-2.5">
                      <div className="flex items-center gap-1.5" role="radiogroup" aria-label="تقييم الطلب بالنجوم">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setSelectedStars(star)}
                            aria-label={`${star} نجوم`}
                            aria-pressed={selectedStars === star}
                            className="p-1.5 rounded-lg hover:bg-amber-200/50 dark:hover:bg-amber-500/20 transition-transform active:scale-95 cursor-pointer"
                          >
                            <Star
                              className={`w-6 h-6 transition-colors ${
                                star <= selectedStars
                                  ? 'text-amber-500 fill-amber-400'
                                  : 'text-stone-300 dark:text-[#3E5358]'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="text-xs font-black text-amber-800 dark:text-amber-300 mr-2 tabular-nums">
                          {selectedStars} / 5
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={ratingComment}
                        onChange={(e) => setRatingComment(e.target.value)}
                        placeholder="أضف ملاحظتك حول جودة القماش أو دقة التفصيل (اختياري)..."
                        className="kh-input w-full px-3 py-2 text-xs font-medium resize-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        {isEditingRating && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setIsEditingRating(false)}
                          >
                            إلغاء
                          </Button>
                        )}
                        <Button type="submit" variant="luxury" size="sm">
                          إرسال التقييم
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* Direct Workshop Contact Bar */}
            {contactPhone && (
              <div className="pt-4 border-t border-[#D4DEE5] dark:border-[#334448] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#111820] dark:text-white">
                    استفسار حول الطلب؟
                  </div>
                  <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] truncate">
                    تواصل مباشرة مع فريق {tracking.shopName}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="success"
                    size="sm"
                    leftIcon={<MessageCircle className="w-4 h-4" />}
                    onClick={handleContactWhatsApp}
                  >
                    واتساب المشغل
                  </Button>
                  {tracking.shopPhone && (
                    <a
                      href={`tel:${tracking.shopPhone.replace(/[^\d+]/g, '')}`}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E]" />
                      <span>اتصال</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="mt-auto border-t border-[#D1BC8E] dark:border-[#345E67] bg-[#F0E2C6]/90 dark:bg-[#141E26] py-4 text-center text-xs text-[#7A6B50] dark:text-[#A9B7C0]">
        <div className="max-w-6xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[#111820] dark:text-[#A9B7C0]">
            {tracking.shopName}
          </span>
          <span>متابعة الطلبات السحابية © {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
};
