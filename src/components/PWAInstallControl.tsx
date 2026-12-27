import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Smartphone,
  Download,
  Share,
  PlusSquare,
  Monitor,
  CheckCircle2,
  WifiOff,
  Wifi,
  X,
  Copy,
  Check,
  MoreVertical,
  Tablet,
  Laptop,
  RefreshCw,
} from 'lucide-react';
import { usePWAInstall, useOnlineStatus, usePWAUpdate } from '../utils/usePWAInstall';
import {
  flushPendingTrackingSync,
  getPendingTrackingSyncCount,
} from '../utils/trackingSyncClient';
import {
  flushPendingProfileSync,
  getPendingProfileSyncCount,
} from '../utils/authStorage';
import {
  flushPendingAdminSyncQueue,
  getPendingAdminSyncCount,
} from '../utils/adminStorage';
import { getPendingWhatsAppMessages } from '../utils/whatsAppStorage';
import { TailorLogoMark } from './AppLogo';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import { Button } from './ui/DesignSystem';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'menu' | 'login' | 'admin';
  onActionComplete?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'navbar',
  onActionComplete,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem('ghorzah_navbar_install_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [guideTab, setGuideTab] = useState<'ios' | 'android' | 'desktop'>(() => {
    if (typeof window === 'undefined') return 'ios';
    const ua = window.navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) return 'ios';
    if (/android/.test(ua)) return 'android';
    return 'desktop';
  });

  useEffect(() => {
    if (!showGuideModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuideModal]);

  if ((isInstalled || (variant === 'navbar' && isDismissed)) && variant !== 'menu') {
    return null;
  }

  const handleOpenModalOrInstall = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        toast.success('تم تثبيت تطبيق «غرزة» على جهازك بنجاح');
        onActionComplete?.();
        return;
      }
    }
    if (isIOS) {
      setGuideTab('ios');
    } else if (typeof window !== 'undefined' && /android/i.test(window.navigator.userAgent)) {
      setGuideTab('android');
    }
    setShowGuideModal(true);
  };

  const handleDirectInstallClick = async () => {
    const accepted = await install();
    if (accepted) {
      toast.success('تم تثبيت تطبيق «غرزة» على جهازك بنجاح');
      setShowGuideModal(false);
      onActionComplete?.();
    }
  };

  const handleCopyAppLink = async () => {
    const ok = await copyTextToClipboard(window.location.origin);
    if (ok) {
      setCopiedUrl(true);
      toast.success('تم نسخ رابط تطبيق «غرزة» بنجاح');
      setTimeout(() => setCopiedUrl(false), 2500);
    } else {
      toast.info('يرجى نسخ الرابط من شريط العنوان أعلى المتصفح');
    }
  };

  const modalContent =
    showGuideModal && typeof document !== 'undefined'
      ? createPortal(
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#141E26]/82 p-3 sm:p-5 modal-backdrop-animate select-text"
            onClick={() => setShowGuideModal(false)}
          >
            <div
              className="w-full max-w-lg rounded-3xl bg-[#F0E2C6] dark:bg-[#1D2B33] border border-[#D1BC8E] dark:border-[#345E67] shadow-2xl overflow-hidden text-right flex flex-col max-h-[92dvh] modal-content-animate"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 1. Top Header Banner */}
              <div className="relative bg-[#1E2B33] dark:bg-[#141E26] px-5 py-5 sm:px-6 sm:py-6 border-b border-[#B87542]/30 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="absolute top-3 left-3 sm:top-4 sm:left-4 min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-[#C5CDD2] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-4">
                  {/* Home Screen App Icon Preview */}
                  <div className="flex flex-col items-center shrink-0">
                    <div className="w-16 h-16 rounded-2xl bg-[#192730] border-2 border-[#B87542]/70 shadow-lg flex items-center justify-center">
                      <TailorLogoMark className="w-10 h-10" isDark={true} />
                    </div>
                    <span className="text-[11px] font-bold text-[#C0AA96] mt-1.5">
                      غرزة
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 pl-10">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#B87542]/20 border border-[#B87542]/40 text-[#C0AA96] text-[11px] font-bold mb-1.5">
                      <WifiOff className="w-3 h-3" />
                      <span>يعمل بشاشة كاملة وبدون إنترنت</span>
                    </span>
                    <h3 className="text-lg sm:text-xl font-black text-white leading-snug">
                      تثبيت تطبيق «غرزة» على جهازك
                    </h3>
                    <p className="text-xs text-[#C5CDD2] mt-1 leading-relaxed">
                      ثبّت النظام على الشاشة الرئيسية للآيباد أو الجوال أو الكمبيوتر للوصول السريع بضغطة واحدة.
                    </p>
                  </div>
                </div>
              </div>

              {/* 2. Scrollable Content Area */}
              <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-5 bg-[#ECE2CE] dark:bg-[#192730]">
                {/* Direct 1-Click Install Banner (when supported by browser) */}
                {isInstallable && (
                  <div className="p-4 rounded-2xl bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/40 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
                    <div className="text-right">
                      <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                        متصفحك يدعم التثبيت المباشر!
                      </div>
                      <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                        اضغط الزر لتثبيت أيقونة تطبيق «غرزة» فوراً على جهازك.
                      </div>
                    </div>
                    <Button
                      variant="luxury"
                      size="md"
                      leftIcon={<Download className="w-4 h-4" />}
                      onClick={handleDirectInstallClick}
                      className="w-full sm:w-auto shrink-0"
                    >
                      تثبيت الآن
                    </Button>
                  </div>
                )}

                {/* Device Type Tabs */}
                <div>
                  <div className="text-xs font-black text-[#7A6B50] dark:text-[#A9B7C0] mb-2">
                    اختر نوع جهازك لعرض خطوات التثبيت:
                  </div>
                  <div className="grid grid-cols-1 xs:grid-cols-3 gap-1.5 sm:gap-2 bg-[#DDD0B8]/80 dark:bg-[#1E2B33] p-1.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67]">
                    <button
                      type="button"
                      onClick={() => setGuideTab('ios')}
                      className={`min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-black transition-colors cursor-pointer ${
                        guideTab === 'ios'
                          ? 'bg-[#143C42] dark:bg-[#224A4F] text-white border border-[#B87542]/45 shadow-sm'
                          : 'text-[#7A6B50] dark:text-[#A9B7C0] hover:bg-[#F9F3E6]/80 dark:hover:bg-[#1D2B33] hover:text-[#1E2B33] dark:hover:text-white'
                      }`}
                    >
                      <Tablet className="w-3.5 h-3.5 shrink-0" />
                      <span>آيباد / آيفون</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuideTab('android')}
                      className={`min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-black transition-colors cursor-pointer ${
                        guideTab === 'android'
                          ? 'bg-[#143C42] dark:bg-[#224A4F] text-white border border-[#B87542]/45 shadow-sm'
                          : 'text-[#7A6B50] dark:text-[#A9B7C0] hover:bg-[#F9F3E6]/80 dark:hover:bg-[#1D2B33] hover:text-[#1E2B33] dark:hover:text-white'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      <span>أندرويد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuideTab('desktop')}
                      className={`min-h-[42px] flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-black transition-colors cursor-pointer ${
                        guideTab === 'desktop'
                          ? 'bg-[#143C42] dark:bg-[#224A4F] text-white border border-[#B87542]/45 shadow-sm'
                          : 'text-[#7A6B50] dark:text-[#A9B7C0] hover:bg-[#F9F3E6]/80 dark:hover:bg-[#1D2B33] hover:text-[#1E2B33] dark:hover:text-white'
                      }`}
                    >
                      <Laptop className="w-3.5 h-3.5 shrink-0" />
                      <span>كمبيوتر</span>
                    </button>
                  </div>
                </div>

                {/* Organized Step Cards */}
                {guideTab === 'ios' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          1
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            اضغط زر «المشاركة» في متصفح Safari
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            موجود في شريط المتصفح السفلي (آيفون) أو العلوي (آيباد)
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/35 flex items-center justify-center shrink-0 text-[#8B5128] dark:text-[#C0AA96]">
                        <Share className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          2
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            اختر «إضافة إلى الشاشة الرئيسية»
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            مرّر القائمة للأسفل واختر Add to Home Screen
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/35 flex items-center justify-center shrink-0 text-[#8B5128] dark:text-[#C0AA96]">
                        <PlusSquare className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          3
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            اضغط «إضافة» (Add) في أعلى الزاوية
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            ستظهر أيقونة «غرزة» فوراً على شاشة جهازك الرئيسية
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#65B58F]/15 border border-[#65B58F]/35 flex items-center justify-center shrink-0 text-[#226345] dark:text-[#65B58F]">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                )}

                {guideTab === 'android' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          1
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            افتح قائمة متصفح Chrome العلوية
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            اضغط على النقاط الثلاث (⋮) في أعلى زاوية المتصفح
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/35 flex items-center justify-center shrink-0 text-[#8B5128] dark:text-[#C0AA96]">
                        <MoreVertical className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          2
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            اختر «تثبيت التطبيق» (Install App)
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            أو اختر «الإضافة إلى الشاشة الرئيسية»
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/35 flex items-center justify-center shrink-0 text-[#8B5128] dark:text-[#C0AA96]">
                        <Download className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          3
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            أكّد الضغط على «تثبيت»
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            سيتم تثبيت تطبيق «غرزة» مع دعم العمل بدون إنترنت
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#65B58F]/15 border border-[#65B58F]/35 flex items-center justify-center shrink-0 text-[#226345] dark:text-[#65B58F]">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                )}

                {guideTab === 'desktop' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          1
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            اضغط أيقونة التثبيت في شريط العنوان
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            توجد أعلى متصفح Chrome أو Edge بجوار علامة النجمة (☆)
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/35 flex items-center justify-center shrink-0 text-[#8B5128] dark:text-[#C0AA96]">
                        <Monitor className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-[#F9F3E6] dark:bg-[#1D2B33] p-3.5 rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-2xs gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-[#143C42] dark:bg-[#22353E] text-[#C0AA96] border border-[#B87542]/35 text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                          2
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                            اضغط «تثبيت» (Install)
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                            سيفتح النظام في نافذة مستقلة ويُضاف إلى سطح المكتب وشريط المهام
                          </div>
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-[#65B58F]/15 border border-[#65B58F]/35 flex items-center justify-center shrink-0 text-[#226345] dark:text-[#65B58F]">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Copy Direct Link Box */}
                <div className="p-3.5 rounded-2xl bg-[#F9F3E6] dark:bg-[#1D2B33] border border-[#D1BC8E] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-[#1E2B33] dark:text-white">
                      تود إرسال رابط التطبيق لجهاز الآيباد أو الجوال؟
                    </div>
                    <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5 break-words">
                      انسخ الرابط وافتحه في Safari أو Chrome لتثبيته مباشرة
                    </div>
                  </div>
                  <Button
                    variant={copiedUrl ? 'success' : 'secondary'}
                    size="sm"
                    onClick={handleCopyAppLink}
                    leftIcon={copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5 text-[#B87542] dark:text-[#C0AA96]" />}
                    className="min-h-[40px]"
                  >
                    {copiedUrl ? 'تم النسخ' : 'نسخ الرابط'}
                  </Button>
                </div>
              </div>

              {/* 3. Footer */}
              <div className="px-5 py-3.5 bg-[#F0E2C6] dark:bg-[#1E2B33] border-t border-[#D1BC8E] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                  <span className="w-2 h-2 rounded-full bg-[#65B58F] shrink-0" />
                  <span>التخزين المحلي للعمل بدون إنترنت مفعّل</span>
                </div>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setShowGuideModal(false);
                    onActionComplete?.();
                  }}
                >
                  تم، إغلاق النافذة
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {variant === 'navbar' && (
        <div className="relative flex items-center shrink-0">
          <button
            type="button"
            id="btn-pwa-install"
            onClick={handleOpenModalOrInstall}
            className="flex items-center gap-1 px-2 sm:px-2.5 md:px-3 h-9 sm:h-10 rounded-xl bg-[#B87542]/12 dark:bg-[#B87542]/15 hover:bg-[#B87542]/20 dark:hover:bg-[#B87542]/25 text-[#8B5128] dark:text-[#C0AA96] border border-[#B87542]/40 shadow-2xs transition-[transform,background-color] duration-150 cursor-pointer active:scale-95 shrink-0 group"
            title="تثبيت تطبيق غرزة على شاشة جهازك (يعمل بدون إنترنت وبشاشة كاملة)"
          >
            <Download className="w-3.5 h-3.5 text-[#B87542] dark:text-[#C0AA96] shrink-0 group-hover:scale-110 transition-transform" />
            <span className="hidden md:inline text-[11px] sm:text-xs font-black whitespace-nowrap">
              تثبيت التطبيق
            </span>
            <span className="hidden sm:inline md:hidden text-[11px] font-black whitespace-nowrap">
              تثبيت
            </span>
          </button>
          
          {/* Close/dismiss icon so users entering via web don't get cluttered */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsDismissed(true);
              try {
                sessionStorage.setItem('ghorzah_navbar_install_dismissed', 'true');
              } catch {}
            }}
            className="w-5 h-5 -mr-1 text-[#7A6B50] hover:text-[#1E2B33] dark:text-[#A9B7C0] dark:hover:text-white flex items-center justify-center rounded-full hover:bg-[#DDD0B8]/80 dark:hover:bg-[#22353E] transition-colors cursor-pointer shrink-0"
            title="إخفاء زر التثبيت من الشريط العلوي"
            aria-label="إخفاء زر التثبيت"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {variant === 'login' && (
        <button
          type="button"
          id="btn-pwa-install-login"
          onClick={handleOpenModalOrInstall}
          className="w-full min-h-[50px] lg:min-h-[44px] px-4 py-3 lg:py-2.5 rounded-2xl lg:rounded-xl bg-[#F4EEE3]/90 hover:bg-[#ECE3D3] dark:bg-[#244951] dark:hover:bg-[#264B53] border border-[#DFD2BC] hover:border-[#C6A276] dark:border-[#345E67] dark:hover:border-[#E08A3C] text-[#0E2C33] dark:text-[#F2F4F5] transition-all duration-150 flex items-center justify-between gap-2.5 cursor-pointer group active:scale-[0.985]"
          title="تثبيت تطبيق غرزة على جهازك"
        >
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 lg:w-7 lg:h-7 rounded-xl lg:rounded-lg bg-white dark:bg-[#141E26] border border-[#E2D6C1] dark:border-[#345E67] flex items-center justify-center shrink-0 group-hover:border-[#C6A276] dark:group-hover:border-[#E08A3C] transition-colors">
              <Smartphone className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-[#9A7142] dark:text-[#F0A85E]" />
            </span>
            <span className="text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5] truncate">
              تثبيت تطبيق «غرزة» على الجهاز
            </span>
          </span>
          <span className="text-[11px] font-medium text-[#7A6344] dark:text-[#A9B7C0] whitespace-nowrap shrink-0">
            يعمل بدون إنترنت
          </span>
        </button>
      )}

      {variant === 'admin' && (
        <button
          type="button"
          id="btn-pwa-install-admin"
          onClick={handleOpenModalOrInstall}
          className="w-full min-h-[42px] py-2 px-3 rounded-xl bg-[#B87542]/15 hover:bg-[#B87542]/25 text-[#C0AA96] border border-[#B87542]/40 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-[#C0AA96] shrink-0" />
          <span>تثبيت تطبيق «غرزة»</span>
        </button>
      )}

      {variant === 'menu' && (
        <button
          type="button"
          onClick={handleOpenModalOrInstall}
          className="w-full min-h-[42px] flex items-center justify-between px-3 py-2 text-xs text-[#1E2B33] dark:text-[#C0AA96] bg-[#B87542]/12 dark:bg-[#B87542]/15 hover:bg-[#B87542]/20 dark:hover:bg-[#B87542]/25 border border-[#B87542]/40 rounded-xl text-right font-black transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-[#B87542] dark:text-[#C0AA96] shrink-0" />
            <span>تثبيت تطبيق «غرزة» على الجهاز</span>
          </div>
          <span className="px-1.5 py-0.5 rounded-md bg-[#143C42] dark:bg-[#B1531B] text-white text-[10px] font-black">
            PWA
          </span>
        </button>
      )}

      {modalContent}
    </>
  );
};

export const OfflineStatusBanner: React.FC = () => {
  const { isOnline, justRestored } = useOnlineStatus();
  const [isCardExpanded, setIsCardExpanded] = useState(false);
  const [showRestoredBanner, setShowRestoredBanner] = useState(false);
  const [pendingCounts, setPendingCounts] = useState(() => ({
    sync:
      getPendingTrackingSyncCount() +
      getPendingProfileSyncCount() +
      getPendingAdminSyncCount(),
    whatsapp: getPendingWhatsAppMessages().length,
  }));
  const prevOnlineRef = useRef<boolean | null>(null);

  useEffect(() => {
    const refreshCounts = () => {
      setPendingCounts({
        sync:
          getPendingTrackingSyncCount() +
          getPendingProfileSyncCount() +
          getPendingAdminSyncCount(),
        whatsapp: getPendingWhatsAppMessages().length,
      });
    };

    refreshCounts();
    window.addEventListener('offlineSyncQueueChanged', refreshCounts);
    window.addEventListener('pendingWhatsAppChange', refreshCounts);
    window.addEventListener('storage', refreshCounts);
    return () => {
      window.removeEventListener('offlineSyncQueueChanged', refreshCounts);
      window.removeEventListener('pendingWhatsAppChange', refreshCounts);
      window.removeEventListener('storage', refreshCounts);
    };
  }, []);

  useEffect(() => {
    if (!isOnline && (prevOnlineRef.current === true || prevOnlineRef.current === null)) {
      setIsCardExpanded(true);
      setShowRestoredBanner(false);
    } else if (isOnline) {
      setIsCardExpanded(false);
    }
    prevOnlineRef.current = isOnline;
  }, [isOnline]);

  // Auto-collapse expanded detail card into compact persistent pill after 6 seconds
  useEffect(() => {
    if (!isOnline && isCardExpanded) {
      const timer = setTimeout(() => {
        setIsCardExpanded(false);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, isCardExpanded]);

  // Handle connection restored: flush queued sync items and show brief restore toast
  useEffect(() => {
    if (justRestored) {
      setShowRestoredBanner(true);
      void Promise.allSettled([
        flushPendingTrackingSync(),
        flushPendingProfileSync(),
        flushPendingAdminSyncQueue(),
      ]);
      const timer = setTimeout(() => {
        setShowRestoredBanner(false);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [justRestored]);

  if (isOnline && !showRestoredBanner) {
    return null;
  }

  const totalPending = pendingCounts.sync + pendingCounts.whatsapp;

  return (
    <div className="fixed bottom-4 md:bottom-6 left-3 md:left-6 z-40 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200 max-w-[calc(100vw-4.5rem)] sm:max-w-sm">
      {!isOnline ? (
        isCardExpanded ? (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-[#1E2B33] border border-[#B87542]/70 px-3.5 py-2.5 text-xs font-bold text-white shadow-2xl relative">
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#B87542] shrink-0" />
            <WifiOff className="w-4 h-4 text-[#C0AA96] shrink-0" />
            <div className="min-w-0 flex-1 pr-0.5">
              <div className="font-black text-[#C0AA96]">
                وضع العمل دون اتصال (Offline)
              </div>
              <div className="text-[10px] text-[#C5CDD2] truncate">
                {totalPending > 0
                  ? `محفوظ محلياً · ${totalPending} عنصر بانتظار المزامنة التلقائية`
                  : 'بيانات المشغل محفوظة محلياً وتعمل بكامل الكفاءة'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCardExpanded(false)}
              className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-[#C5CDD2] hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              title="تصغير التنبيه"
              aria-label="تصغير التنبيه"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCardExpanded(true)}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-xl bg-[#1E2B33]/95 hover:bg-[#142630] border border-[#B87542]/65 px-3 py-1.5 text-[11px] font-black text-[#F0E2C6] shadow-xl cursor-pointer transition-colors"
            title="النظام يعمل محلياً دون اتصال بالإنترنت"
          >
            <span className="inline-flex rounded-full h-2 w-2 bg-[#E09B64] shrink-0" />
            <WifiOff className="w-3.5 h-3.5 text-[#E09B64] shrink-0" />
            <span>بدون نت · العمل محلياً</span>
            {totalPending > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#B87542]/30 text-[#F7D7BA] text-[10px] tabular-nums">
                {totalPending}
              </span>
            )}
          </button>
        )
      ) : (
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-[#143C42] border border-[#65B58F]/50 px-3.5 py-2 text-xs font-black text-white shadow-2xl">
          <Wifi className="w-4 h-4 text-[#65B58F] shrink-0" />
          <CheckCircle2 className="w-3.5 h-3.5 text-[#65B58F] shrink-0" />
          <span className="truncate">
            عاد الاتصال بالإنترنت — نظام «غرزة» متصل الآن
          </span>
          <button
            type="button"
            onClick={() => setShowRestoredBanner(false)}
            className="w-5 h-5 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            title="إغلاق التنبيه"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
};

export const PWAUpdateBanner: React.FC = () => {
  const { updateAvailable, applyUpdate, dismissUpdate } = usePWAUpdate();
  const [applying, setApplying] = useState(false);

  if (!updateAvailable) return null;

  const handleApply = () => {
    setApplying(true);
    applyUpdate();
  };

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className="fixed bottom-4 md:bottom-6 right-3 md:right-6 z-40 max-w-[calc(100vw-1.5rem)] sm:max-w-md no-print"
    >
      <div className="flex items-center gap-3 rounded-2xl bg-[#1E2B33] border border-[#E08A3C]/70 px-3.5 py-2.5 text-white shadow-2xl">
        <span className="w-9 h-9 rounded-xl bg-[#E08A3C]/18 border border-[#E08A3C]/45 text-[#F0A85E] flex items-center justify-center shrink-0">
          <RefreshCw className={`w-4 h-4 ${applying ? 'animate-spin' : ''}`} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-black text-[#FFF7EA]">
            يتوفر تحديث جديد لنظام «غُرزة»
          </div>
          <div className="text-[10.5px] text-[#C5CDD2] leading-snug">
            تحديث سلس بدون فقدان بياناتك أو طلباتك المحفوظة
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="luxury"
            size="sm"
            loading={applying}
            onClick={handleApply}
            className="!min-h-[34px] !px-3 !text-[11px]"
          >
            تحديث
          </Button>
          <button
            type="button"
            onClick={dismissUpdate}
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-[#C5CDD2] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="لاحقاً"
            aria-label="تأجيل التحديث"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

