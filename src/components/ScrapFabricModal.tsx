import React, { useState, useEffect } from 'react';
import { AlertTriangle, Scissors, Trash2, Layers } from 'lucide-react';
import { Order } from '../types';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';

const DEFAULT_SCRAP_REASON = 'تم قص القماش والبدء بالتفصيل قبل إلغاء العميل للطلب';

interface ScrapFabricModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  onConfirmScrap: (orderId: string, reason: string) => void;
}

export const ScrapFabricModal: React.FC<ScrapFabricModalProps> = ({
  isOpen,
  onClose,
  order,
  onConfirmScrap,
}) => {
  const [reason, setReason] = useState(DEFAULT_SCRAP_REASON);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason(DEFAULT_SCRAP_REASON);
      setIsSubmitting(false);
    }
  }, [isOpen, order?.id]);

  if (!order) return null;

  const fabricName = order.inventoryFabricName || order.fabricDetails || 'قماش ثوب';
  const quantity = Number(order.inventoryUsedQuantity || order.fabricMeters || 3.5);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      onConfirmScrap(order.id, reason.trim() || 'إتلاف مخزون - قماش مقصوص لطلب ملغي');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      portal
      zIndexClass="z-[90]"
      title="إتلاف مخزون القماش"
      subtitle="تسجيل القماش المستهلك كـ هالك/تالف لعدم إمكانية إرجاعه"
      icon={<Scissors className="w-5 h-5 text-rose-200" />}
      badge={
        <StatusBadge tone="rose" size="xs">
          طلب ملغي #{order.orderNumber}
        </StatusBadge>
      }
      headerTone="rose"
      size="lg"
      mobileFullScreen
      bodyClassName="p-3.5 sm:p-6 space-y-4 bg-[#E6DBC7] dark:bg-[#131F26]"
      footer={
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 w-full">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="w-full sm:flex-1"
          >
            إلغاء والعودة
          </Button>
          <Button
            type="submit"
            form="scrap-fabric-form"
            variant="danger"
            loading={isSubmitting}
            leftIcon={<Trash2 className="w-4 h-4" />}
            className="w-full sm:flex-1"
          >
            {isSubmitting ? 'جاري الإتلاف...' : 'تأكيد إتلاف المخزون'}
          </Button>
        </div>
      }
    >
      <form id="scrap-fabric-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Context Alert Banner */}
        <div className="bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/35 rounded-2xl p-3.5 text-xs text-[#8B5128] dark:text-[#C0AA96] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#B87542] shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-bold">فائدة هذا الإجراء: </span>
            عند إلغاء العميل للطلب بعد أن باشر الخياط العمل على القماش وقصه، لا يمكن إعادة القماش للرول النظيف. يؤدي إتلاف المخزون إلى خصم الأمتار وتسجيلها كقماش تالف لضمان تطابق الجرد الفعلي للمشغل.
          </div>
        </div>

        {/* Details Card */}
        <div className="bg-[#F3EBD9] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] rounded-2xl p-4 shadow-xs space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b border-[#C9B99B] dark:border-[#304750]">
            <span className="text-[#4F565B] dark:text-[#93A1AA] font-bold">العميل:</span>
            <span className="text-[#171C20] dark:text-white font-black break-words">
              {order.clientName} ({order.clientPhone})
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b border-[#C9B99B] dark:border-[#304750]">
            <span className="text-[#4F565B] dark:text-[#93A1AA] font-bold">القماش المستخدم:</span>
            <span className="text-[#171C20] dark:text-white font-black flex items-center gap-1.5 break-words">
              <Layers className="w-3.5 h-3.5 text-[#B87542] dark:text-[#C0AA96] shrink-0" />
              <span>{fabricName}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b border-[#C9B99B] dark:border-[#304750]">
            <span className="text-[#4F565B] dark:text-[#93A1AA] font-bold">الكمية المراد إتلافها:</span>
            <span className="text-base font-black text-[#992F3E] dark:text-[#E28592] tabular-nums">
              {quantity} متر
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
            <span className="text-[#626B73] dark:text-[#93A1AA] font-bold">أثر الإتلاف:</span>
            <span className="text-[11px] font-bold text-[#111820] dark:text-[#C5CDD2]">
              خصم {quantity} متر من الرصيد وتسجيل حركة (هالك / Waste)
            </span>
          </div>
        </div>

        {/* Reason Input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#111820] dark:text-[#C5CDD2]">
            سبب الإتلاف وملاحظات الورشة:
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            className="kh-input text-xs resize-y"
            placeholder="اكتب تفاصيل حالة القماش (مثال: تم قص الصدر والياقة قبل الإلغاء)..."
          />
        </div>
      </form>
    </ModalShell>
  );
};
