import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Monitor,
  Sparkles,
  Tv,
  ClipboardList,
  Home,
} from 'lucide-react';
import { Order, TailorShop } from '../types';
import {
  CustomerDisplayState,
  buildCustomerDisplayOrderPayload,
  extractShopSummary,
  getCustomerDisplayUrl,
  publishCustomerDisplayState,
  readCustomerDisplayState,
} from '../utils/customerDisplaySync';
import { generateQrDataUrl } from '../utils/trackingUtils';
import { getCurrencySymbol } from '../utils/currency';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';
import { playAtelierSound } from '../utils/atelierAudio';
import { toast } from './ui/ToastNotification';

interface CustomerDisplayControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop;
  orders: Order[];
  onOpenInlineFullscreen: () => void;
}

export const CustomerDisplayControlModal: React.FC<CustomerDisplayControlModalProps> = ({
  isOpen,
  onClose,
  shop,
  orders,
  onOpenInlineFullscreen,
}) => {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [currentState, setCurrentState] = useState<CustomerDisplayState | null>(null);
  const [customEstimatedPrice, setCustomEstimatedPrice] = useState<string>('');

  const displayUrl = useMemo(() => getCustomerDisplayUrl(shop.id), [shop.id]);
  const currency = getCurrencySymbol();

  const recentOrders = useMemo(() => {
    return [...orders]
      .filter((o) => o.status !== 'cancelled')
      .slice(0, 6);
  }, [orders]);

  useEffect(() => {
    if (!isOpen) return;
    const latest = readCustomerDisplayState(shop.id);
    setCurrentState(latest);
    if (latest?.studio?.estimatedPrice) {
      setCustomEstimatedPrice(String(latest.studio.estimatedPrice));
    }
    let mounted = true;
    void generateQrDataUrl(displayUrl, 180).then((url) => {
      if (mounted) setQrDataUrl(url);
    });
    return () => {
      mounted = false;
    };
  }, [isOpen, shop.id, displayUrl]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(displayUrl);
      playAtelierSound('goldCelebrate');
      setCopied(true);
      toast.success('تم نسخ رابط شاشة العميل');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info('رابط شاشة العميل جاهز للنسخ اليدوي');
    }
  };

  const handlePushWelcome = () => {
    playAtelierSound('softTap');
    const next: CustomerDisplayState = {
      mode: 'welcome',
      updatedAt: new Date().toISOString(),
      shop: extractShopSummary(shop),
    };
    publishCustomerDisplayState(next);
    setCurrentState(next);
    toast.success('تم عرض شاشة الترحيب على شاشة العميل');
  };

  const handlePushOrder = (order: Order) => {
    playAtelierSound('goldCelebrate');
    const next: CustomerDisplayState = {
      mode: 'order',
      updatedAt: new Date().toISOString(),
      shop: extractShopSummary(shop),
      order: buildCustomerDisplayOrderPayload(order),
    };
    publishCustomerDisplayState(next);
    setCurrentState(next);
    toast.success('تم بث الطلب على شاشة العميل', `#${order.orderNumber} · ${order.clientName}`);
  };

  const handleApplyStudioQuote = () => {
    const parsedPrice = Number(customEstimatedPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) return;
    playAtelierSound('stitch');
    const latest = readCustomerDisplayState(shop.id);
    if (latest?.mode === 'studio' && latest.studio) {
      const next: CustomerDisplayState = {
        ...latest,
        updatedAt: new Date().toISOString(),
        studio: {
          ...latest.studio,
          estimatedPrice: parsedPrice,
        },
      };
      publishCustomerDisplayState(next);
      setCurrentState(next);
      toast.success('تم تحديث السعر التقديري على شاشة العميل');
    } else {
      toast.info('افتح المخصص البصري لتفعيل البث المباشر للتصميم مع السعر');
    }
  };

  if (!isOpen) return null;

  const activeModeLabel =
    currentState?.mode === 'studio'
      ? 'بث المخصص البصري'
      : currentState?.mode === 'order'
      ? `عرض طلب #${currentState.order?.orderNumber || ''}`
      : 'شاشة الترحيب';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="شاشة العميل الثانية المتزامنة"
      subtitle="اعرض التصميم والسعر للعميل لحظياً على شاشة ثانية أو جهاز آيباد على الكاونتر"
      icon={<Monitor className="w-5 h-5" />}
      badge={
        <StatusBadge tone="emerald" size="xs">
          {activeModeLabel}
        </StatusBadge>
      }
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <Button variant="outline" size="sm" onClick={handlePushWelcome} leftIcon={<Home className="w-3.5 h-3.5" />}>
            شاشة الترحيب
          </Button>
          <Button variant="secondary" size="sm" onClick={onClose}>
            إغلاق
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Launch Actions Card */}
        <div className="p-4 rounded-2xl bg-[#F9F3E6] dark:bg-[#0F1D26] border border-[#C9B99B] dark:border-[#304750] grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-8 space-y-3">
            <div className="space-y-1">
              <h4 className="text-sm font-black text-[#171C20] dark:text-white flex items-center gap-1.5">
                <Tv className="w-4 h-4 text-[#CC7233]" />
                تشغيل شاشة العميل الفورية
              </h4>
              <p className="text-xs text-[#525E68] dark:text-[#A6B6C0] leading-relaxed">
                افتح الشاشة في نافذة مستقلة واسحبها للشاشة الثانية، أو فعّل العرض الكامل مباشرة لتسليم الجهاز للعميل. يتزامن كل تعديل في المخصص البصري تلقائياً.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={displayUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => playAtelierSound('atelierReveal')}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#154A52] hover:bg-[#1E616B] text-white text-xs font-black border border-[#E5944D]/45 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#F0B173]" />
                <span>فتح في شاشة / نافذة مستقلة</span>
              </a>

              <Button
                variant="luxury"
                size="sm"
                onClick={() => {
                  playAtelierSound('atelierReveal');
                  onClose();
                  onOpenInlineFullscreen();
                }}
                leftIcon={<Maximize2 className="w-3.5 h-3.5" />}
              >
                معاينة ملء الشاشة هنا
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyUrl}
                leftIcon={copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              >
                {copied ? 'تم النسخ' : 'نسخ الرابط'}
              </Button>
            </div>
          </div>

          {qrDataUrl && (
            <div className="sm:col-span-4 flex flex-col items-center justify-center p-2.5 rounded-2xl bg-white border border-[#D4C6AA]">
              <img
                src={qrDataUrl}
                alt="رمز QR لفتح شاشة العميل"
                className="w-28 h-28 object-contain"
              />
              <span className="text-[10px] font-bold text-[#4F565B] mt-1">
                رابط شاشة العميل المباشر
              </span>
            </div>
          )}
        </div>

        {/* Live Estimated Price for Studio Mode */}
        <div className="p-3.5 rounded-2xl bg-[#F9F3E6]/80 dark:bg-[#122029] border border-[#C9B99B] dark:border-[#304750] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-black text-[#171C20] dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#CC7233]" />
              سعر تقديري حيّ في المخصص البصري
            </span>
            <span className="text-[11px] font-semibold text-[#525E68] dark:text-[#A6B6C0] block">
              يظهر للعميل بوضوح أثناء استعراض التصميم الحي
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="number"
              min={0}
              value={customEstimatedPrice}
              onChange={(e) => setCustomEstimatedPrice(e.target.value)}
              placeholder={`مثلاً 280 ${currency}`}
              className="w-32 h-9 px-3 rounded-xl bg-white dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#171C20] dark:text-white focus:outline-none focus:border-[#CC7233]"
            />
            <Button variant="primary" size="sm" onClick={handleApplyStudioQuote}>
              تحديث السعر
            </Button>
          </div>
        </div>

        {/* Quick-Push Recent Orders to Customer Screen */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-black text-[#4F565B] dark:text-[#CBD8E0] flex items-center gap-1.5">
            <ClipboardList className="w-3.5 h-3.5 text-[#CC7233]" />
            بث ملخص طلب وسعره على شاشة العميل بضغطة واحدة
          </h4>
          {recentOrders.length === 0 ? (
            <p className="text-xs text-[#666B6E] dark:text-[#93A1AA] py-3">
              لا توجد طلبات نشطة حالياً للبث.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pl-0.5">
              {recentOrders.map((order) => {
                const isActive =
                  currentState?.mode === 'order' && currentState.order?.orderId === order.id;
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => handlePushOrder(order)}
                    className={`p-3 rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-[#154A52]/12 dark:bg-[#154A52]/30 border-[#154A52] dark:border-[#E5944D]'
                        : 'bg-[#F9F3E6] dark:bg-[#122029] border-[#C9B99B] dark:border-[#304750] hover:border-[#CC7233]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#171C20] dark:text-white truncate">
                        #{order.orderNumber} · {order.clientName}
                      </div>
                      <div className="text-[11px] font-semibold text-[#525E68] dark:text-[#A6B6C0] truncate">
                        {order.garmentType} · {Number(order.totalPrice || 0).toLocaleString('en-US')} {currency}
                      </div>
                    </div>
                    <span className="text-[11px] font-black text-[#CC7233] dark:text-[#F0B173] shrink-0">
                      {isActive ? 'معروض الآن' : 'عرض'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
