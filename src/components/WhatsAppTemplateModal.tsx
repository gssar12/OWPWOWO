import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageCircle,
  Send,
  Copy,
  Check,
  RotateCcw,
  Receipt,
  CheckCircle2,
  Ruler,
  Inbox,
  WifiOff,
  QrCode,
} from 'lucide-react';
import { Order, Client, TailorShop } from '../types';
import { getShopProfile } from '../utils/authStorage';
import { getCurrencySymbol } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { getWhatsAppDirectUrl, getWhatsAppAppProtocolUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { useOnlineStatus } from '../utils/usePWAInstall';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';
import {
  WhatsAppTemplateKey,
  buildSmartTemplates,
  savePendingWhatsAppMessage,
} from '../utils/whatsAppStorage';
import { ensureOrderTrackingToken } from '../utils/trackingUtils';

interface WhatsAppTemplateModalProps {
  isOpen?: boolean;
  onClose: () => void;
  order?: Order | null;
  client?: Client | null;
  shop?: TailorShop | null;
  initialTemplate?: WhatsAppTemplateKey;
}

export const WhatsAppTemplateModal: React.FC<WhatsAppTemplateModalProps> = ({
  isOpen = true,
  onClose,
  order,
  client,
  shop,
  initialTemplate,
}) => {
  const effectiveShop = useMemo(() => shop || getShopProfile(), [shop]);
  const currencySymbol = getCurrencySymbol();
  const { isOnline } = useOnlineStatus();

  const defaultTemplateKey = useMemo<WhatsAppTemplateKey>(() => {
    if (initialTemplate) {
      if (initialTemplate === 'ready') return 'ready';
      if (initialTemplate === 'tracking_barcode') return 'tracking_barcode';
      if (initialTemplate === 'measurements') return 'measurements';
      if (initialTemplate === 'custom') return 'custom';
      return 'invoice_summary';
    }
    if (order?.status === 'ready') return 'ready';
    return order ? 'invoice_summary' : 'measurements';
  }, [initialTemplate, order]);

  const [selectedKey, setSelectedKey] = useState<WhatsAppTemplateKey>(defaultTemplateKey);
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  const normalizedOrder = useMemo(() => {
    if (!order) return order;
    if (order.trackingToken) return order;
    return { ...order, trackingToken: ensureOrderTrackingToken(order) };
  }, [order]);

  useEffect(() => {
    if (isOpen) {
      setSelectedKey(defaultTemplateKey);
    }
  }, [isOpen, defaultTemplateKey, order?.id]);

  const smartTemplates = useMemo(
    () =>
      buildSmartTemplates({
        order: normalizedOrder,
        client,
        shop: effectiveShop,
        tone: 'luxury',
      }),
    [normalizedOrder, client, effectiveShop]
  );

  useEffect(() => {
    setMessageText(smartTemplates[selectedKey] || '');
  }, [selectedKey, smartTemplates, isOpen]);

  const targetName = order?.clientName || client?.name || 'العميل الكريم';
  const targetPhone = order?.clientPhone || client?.phone || '';
  const financials = order
    ? calculateOrderFinancials(order)
    : { totalPrice: 0, totalPaid: 0, remainingPrice: 0, isFullyPaid: true };

  const orderTemplates: {
    key: WhatsAppTemplateKey;
    label: string;
    description: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'invoice_summary',
      label: 'فاتورة الطلب',
      description: 'كشف حساب رسمي بمواصفات الثوب والمبالغ والمتبقي',
      icon: <Receipt className="w-5 h-5" />,
    },
    {
      key: 'tracking_barcode',
      label: 'باركود التتبع والشكل',
      description: 'رابط تفاعلي يوضح للعميل المرحلة الحالية وشكل التفصيل',
      icon: <QrCode className="w-5 h-5" />,
    },
    {
      key: 'ready',
      label: 'جاهز للاستلام',
      description: 'إشعار العميل باكتمال تفصيل الثوب وجاهزيته للاستلام',
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
    {
      key: 'custom',
      label: 'رسالة خاصة',
      description: 'كتابة رسالة حرة ومباشرة خاصة بهذا العميل',
      icon: <MessageCircle className="w-5 h-5" />,
    },
  ];

  const clientTemplates: {
    key: WhatsAppTemplateKey;
    label: string;
    description: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'measurements',
      label: 'كرت المقاسات',
      description: 'إرسال جدول قياسات العميل المعتمدة للرجوع إليها',
      icon: <Ruler className="w-5 h-5" />,
    },
    {
      key: 'custom',
      label: 'رسالة خاصة',
      description: 'كتابة رسالة حرة ومباشرة للعميل',
      icon: <MessageCircle className="w-5 h-5" />,
    },
  ];

  const activeTemplates = order ? orderTemplates : clientTemplates;

  const handleSendWhatsApp = () => {
    if (!targetPhone) {
      toast.error('رقم جوال العميل غير مسجل');
      return;
    }

    if (!isOnline) {
      const url = getWhatsAppAppProtocolUrl(targetPhone, messageText);
      window.location.href = url;
      toast.info('أنت غير متصل بالإنترنت: تم فتح تطبيق واتساب مباشرة لإرسال الرسالة');
      return;
    }

    const url = getWhatsAppDirectUrl(targetPhone, messageText);
    if (!url) {
      toast.error('رقم الجوال غير صالح للمراسلة عبر واتساب');
      return;
    }
    openSafeExternalUrl(url);
    toast.success(`تم فتح محادثة واتساب مع ${targetName}`);
    onClose();
  };

  const handleCopyMessage = async () => {
    const ok = await copyTextToClipboard(messageText);
    if (ok) {
      setCopied(true);
      toast.success('تم نسخ نص الرسالة بنجاح');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('تعذر نسخ النص');
    }
  };

  const handleSaveToOutbox = () => {
    if (!targetPhone) {
      toast.error('رقم جوال العميل غير مسجل');
      return;
    }
    const currentItem = activeTemplates.find((t) => t.key === selectedKey);
    savePendingWhatsAppMessage({
      orderId: order?.id,
      orderNumber: order?.orderNumber,
      clientName: targetName,
      clientPhone: targetPhone,
      message: messageText,
      templateLabel: currentItem?.label || 'رسالة رسمية',
      workshopId: effectiveShop?.id,
    });
    toast.success('تم حفظ الرسالة في صندوق الإرسال المعلق (Outbox)');
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      portal
      zIndexClass="z-[100]"
      size="4xl"
      mobileFullScreen
      headerTone="navy"
      ariaLabelledBy="whatsapp-modal-title"
      title={`مراسلة واتساب: ${targetName}`}
      subtitle={
        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
          {order && <span className="font-bold">طلب #{order.orderNumber}</span>}
          {order && <span>•</span>}
          <span dir="ltr" className="tabular-nums font-bold">
            {targetPhone || 'بدون هاتف'}
          </span>
        </span>
      }
      badge={
        order ? (
          <StatusBadge tone={financials.remainingPrice > 0 ? 'amber' : 'emerald'} size="xs">
            {financials.remainingPrice > 0
              ? `المتبقي: ${financials.remainingPrice} ${currencySymbol}`
              : 'مدفوع بالكامل'}
          </StatusBadge>
        ) : undefined
      }
      icon={<MessageCircle className="w-5 h-5 text-emerald-400" />}
      bodyClassName="p-3.5 sm:p-6 space-y-4 sm:space-y-5 flex flex-col"
      footer={
        <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <Button
              type="button"
              variant="success"
              size="lg"
              onClick={handleSendWhatsApp}
              disabled={!targetPhone}
              leftIcon={<Send className="w-4 h-4" />}
              className="flex-1 sm:flex-initial sm:min-w-[220px]"
            >
              إرسال عبر واتساب الآن
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleCopyMessage}
              leftIcon={
                copied ? (
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )
              }
            >
              {copied ? 'تم النسخ' : 'نسخ النص'}
            </Button>

            {!isOnline && (
              <Button
                type="button"
                variant="secondary"
                onClick={handleSaveToOutbox}
                disabled={!targetPhone}
                leftIcon={<Inbox className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
              >
                <span className="hidden sm:inline">حفظ بالمعلق</span>
              </Button>
            )}
          </div>

          <Button type="button" variant="outline" onClick={onClose} className="w-full sm:w-auto">
            إغلاق
          </Button>
        </div>
      }
    >
      {/* Offline Notice */}
      {!isOnline && (
        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/35 rounded-2xl p-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex flex-col xs:flex-row items-stretch xs:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <WifiOff className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>أنت غير متصل بالإنترنت. يمكنك حفظ الرسالة للإرسال فور عودة الاتصال.</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="luxury"
            onClick={handleSaveToOutbox}
            className="shrink-0"
          >
            حفظ بالمعلق
          </Button>
        </div>
      )}

      {/* Template Picker */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-black text-[#111820] dark:text-[#C5CDD2]">
          <span>نوع الرسالة:</span>
          <span className="text-xs font-normal text-[#626B73] dark:text-[#93A1AA]">
            (يتغير نص الرسالة فوراً بالضغط على الخيار)
          </span>
        </div>

        <div
          className={`grid gap-2.5 sm:gap-3 ${
            activeTemplates.length === 2
              ? 'grid-cols-1 xs:grid-cols-2'
              : 'grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {activeTemplates.map((item) => {
            const isSelected = selectedKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSelectedKey(item.key)}
                className={`min-h-[44px] p-3 sm:p-4 rounded-2xl text-right transition-colors flex flex-col sm:flex-row items-center sm:items-start gap-2.5 sm:gap-3.5 border cursor-pointer ${
                  isSelected
                    ? 'bg-[#65B58F]/15 border-[#65B58F] ring-1 ring-[#65B58F]/30 text-[#171C20] dark:text-white'
                    : 'bg-[#F9F3E6] hover:bg-[#ECE2CE] dark:bg-[#0F1B23] dark:hover:bg-[#22353E] border-[#C9B99B] dark:border-[#304750] text-[#171C20] dark:text-[#C5CDD2]'
                }`}
              >
                <div
                  className={`p-2 sm:p-2.5 rounded-xl shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-[#226345] dark:bg-[#65B58F] text-white dark:text-[#0A171D] shadow-xs'
                      : 'bg-[#DDD0B8]/80 dark:bg-[#1D2B33] text-[#4F565B] dark:text-[#C5CDD2]'
                  }`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-right">
                  <div className="font-black text-xs sm:text-sm leading-snug">{item.label}</div>
                  <div
                    className={`hidden sm:block text-xs mt-1 leading-relaxed ${
                      isSelected
                        ? 'text-[#226345] dark:text-[#65B58F] font-medium'
                        : 'text-[#666B6E] dark:text-[#93A1AA]'
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Message Editor */}
      <div className="space-y-2 flex-1 flex flex-col min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold text-[#111820] dark:text-[#C5CDD2]">
          <span className="flex flex-wrap items-center gap-1.5">
            <span>نص الرسالة:</span>
            <span className="text-[#626B73] dark:text-[#93A1AA] font-normal text-xs">
              (جاهز للإرسال وقابل للتعديل المباشر)
            </span>
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setMessageText(smartTemplates[selectedKey] || '')}
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            title="استعادة النص الافتراضي للقالب"
          >
            إعادة ضبط النص
          </Button>
        </div>

        <textarea
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          className="kh-input flex-1 min-h-[180px] sm:min-h-[260px] !p-4 sm:!p-5 text-sm sm:text-base font-medium leading-relaxed resize-y"
          placeholder="اكتب أو عدل نص الرسالة هنا..."
        />
      </div>
    </ModalShell>
  );
};
