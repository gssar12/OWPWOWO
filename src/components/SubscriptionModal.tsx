import React, { useState } from 'react';
import {
  Check,
  Crown,
  Zap,
  Clock,
  Sparkles,
  PhoneCall,
  CalendarCheck,
  Copy,
  Send,
  AlertTriangle
} from 'lucide-react';
import { TailorShop, SubscriptionPlanId } from '../types';
import { SUBSCRIPTION_PLANS, getRemainingDays } from '../utils/authStorage';
import { isShopSubscriptionExpired } from '../utils/featureFlags';
import { copyTextToClipboard } from '../utils/clipboard';
import { toast } from './ui/ToastNotification';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop;
  onSubscriptionUpdated: (updatedShop: TailorShop) => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  shop
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>(
    shop.planId || (shop.isTrial ? 'trial' : 'monthly')
  );
  const [showRequestPanel, setShowRequestPanel] = useState(false);
  const [copiedRequest, setCopiedRequest] = useState(false);

  if (!isOpen) return null;

  const remainingDays = getRemainingDays(shop.subscriptionEndDate);
  const expired = isShopSubscriptionExpired(shop);
  const currentPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === shop.planId) ||
    (shop.isTrial ? SUBSCRIPTION_PLANS[0] : SUBSCRIPTION_PLANS[1]);
  const targetPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[1];

  const handleSelectPlanToSubscribe = (planId: SubscriptionPlanId) => {
    setSelectedPlanId(planId);
    setCopiedRequest(false);
    setShowRequestPanel(true);
  };

  const renewalRequestText = [
    `طلب تجديد / ترقية اشتراك منصة غُرزة`,
    `• المشغل: ${shop.name}`,
    `• معرّف المشغل: ${shop.id}`,
    ...(shop.username ? [`• اسم المستخدم: @${shop.username}`] : []),
    `• الباقة المطلوبة: ${targetPlan.name}`,
    `• القيمة المعتمدة: ${
      targetPlan.id === 'trial'
        ? 'تجربة مجانية (14 يوماً)'
        : targetPlan.id === 'yearly'
          ? `${targetPlan.priceYearly} ريال / سنة`
          : `${targetPlan.priceMonthly} ريال / شهر`
    }`,
    `• تاريخ الانتهاء الحالي: ${shop.subscriptionEndDate || 'غير محدد'}`
  ].join('\n');

  const handleCopyRequest = async () => {
    const ok = await copyTextToClipboard(renewalRequestText);
    if (ok) {
      setCopiedRequest(true);
      toast.success('تم نسخ بيانات طلب التجديد بنجاح');
      setTimeout(() => setCopiedRequest(false), 2500);
    } else {
      toast.error('تعذر النسخ التلقائي، يمكنك نسخ النص يدوياً');
    }
  };

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(renewalRequestText)}`;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="4xl"
      mobileFullScreen
      headerTone="amber"
      icon={<Crown className="w-6 h-6 text-[#C0AA96]" />}
      title="باقات واشتراكات المشغل"
      badge={
        expired ? (
          <StatusBadge tone="rose" size="xs">
            اشتراك منتهي
          </StatusBadge>
        ) : (
          <StatusBadge tone="amber" size="xs">
            باقة سنوية موفرة
          </StatusBadge>
        )
      }
      subtitle="عرض تفاصيل باقتك الحالية والحدود المتاحة وتقديم طلب تجديد أو ترقية لإدارة المنصة"
      headerActions={
        <div className="hidden sm:block bg-[#154A52]/70 border border-white/15 rounded-2xl px-3.5 py-2 text-right">
          <div className="text-[10px] text-[#C0AA96] font-medium">الباقة الحالية:</div>
          <div className="text-xs font-black text-white">
            {shop.isTrial ? 'فترة تجريبية' : currentPlan.name}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-[#C5CDD2] mt-0.5 tabular-nums">
            <Clock className="w-3 h-3 text-[#C0AA96]" />
            <span>
              {expired
                ? `منتهي (${shop.subscriptionEndDate})`
                : `متبقي ${remainingDays} يوم (حتى ${shop.subscriptionEndDate})`}
            </span>
          </div>
        </div>
      }
      bodyClassName="p-3.5 sm:p-6 space-y-5 sm:space-y-6 bg-[#E6DBC7] dark:bg-[#131F26]"
    >
      {/* Mobile Current Plan Summary */}
      <div className="sm:hidden bg-[#F3EBD9] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
        <div>
          <span className="text-[#626B73] dark:text-[#93A1AA] block text-[10px]">الباقة الحالية:</span>
          <strong className="text-[#111820] dark:text-white">
            {shop.isTrial ? 'فترة تجريبية' : currentPlan.name}
          </strong>
        </div>
        <div className="text-left text-[#626B73] dark:text-[#C5CDD2] tabular-nums">
          <span className={`font-bold ${expired ? 'text-rose-600 dark:text-rose-400' : 'text-[#8B5128] dark:text-[#C0AA96]'}`}>
            {expired ? 'الاشتراك منتهي' : `متبقي ${remainingDays} يوم`}
          </span>
          <span className="block text-[10px] text-[#626B73] dark:text-[#93A1AA]">
            حتى {shop.subscriptionEndDate}
          </span>
        </div>
      </div>

      {expired && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/35 border border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-200 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <strong className="block font-black mb-0.5">انتهت صلاحية الاشتراك بتاريخ {shop.subscriptionEndDate}</strong>
            <span>
              يتم عرض جميع الطلبات والفواتير السابقة بشكل طبيعي، بينما يتطلب إنشاء طلبات جديدة تجديد الباقة واعتمادها من إدارة المنصة.
            </span>
          </div>
        </div>
      )}

      {!showRequestPanel ? (
        <div className="space-y-6">
          <div className="text-center max-w-lg mx-auto">
            <h3 className="text-base font-black text-[#111820] dark:text-white">خطط الاشتراك المعتمدة</h3>
            <p className="text-xs text-[#626B73] dark:text-[#93A1AA] mt-1">
              يتم اعتماد وتفعيل التجديد أو الترقية مركزياً عبر إدارة المنصة لضمان حفظ السجل والحدود على الخادم
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto items-stretch">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const isCurrent =
                (plan.id === 'trial' && shop.isTrial) ||
                (plan.id === 'yearly' && !shop.isTrial && shop.planId === 'yearly') ||
                (plan.id === 'monthly' && !shop.isTrial && (shop.planId === 'monthly' || !shop.planId));
              const isTrialPlan = plan.id === 'trial';
              const isYearlyPlan = plan.id === 'yearly';

              return (
                <div
                  key={plan.id}
                  className={`relative rounded-2xl p-4 sm:p-6 border transition-all flex flex-col justify-between ${
                    plan.isPopular
                      ? 'border-[#B87542] bg-[#B87542]/10 dark:bg-[#1B2B34] shadow-sm ring-1 ring-[#B87542]/35'
                      : 'border-[#C9B99B] dark:border-[#304750] bg-[#F3EBD9] dark:bg-[#1B2B34] hover:border-[#B87542]/50 dark:hover:border-[#E5944D]/50 shadow-xs'
                  }`}
                >
                  {plan.isPopular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-[#0F1B23] dark:bg-[#0A171D] text-[#C0AA96] border border-[#B87542]/45 text-[11px] font-black rounded-lg shadow-xs flex items-center gap-1 whitespace-nowrap max-w-[calc(100%-1.5rem)] truncate">
                      <Sparkles className="w-3 h-3 text-[#B87542] shrink-0" />
                      <span className="truncate">{plan.badge || 'الأكثر توفيراً (وفر شهرين)'}</span>
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h3 className="text-base sm:text-lg font-black text-[#111820] dark:text-white flex items-center gap-1.5">
                        {isTrialPlan ? (
                          <Clock className="w-5 h-5 text-[#226345] dark:text-[#65B58F]" />
                        ) : isYearlyPlan ? (
                          <Sparkles className="w-5 h-5 text-[#B87542] dark:text-[#C0AA96]" />
                        ) : (
                          <Crown className="w-5 h-5 text-[#B87542] dark:text-[#C0AA96]" />
                        )}
                        <span>{plan.name}</span>
                      </h3>
                      {isCurrent && (
                        <StatusBadge tone="amber" size="xs">
                          باقتك الحالية
                        </StatusBadge>
                      )}
                    </div>

                    <div className="my-3">
                      <div className="flex items-baseline gap-1.5 tabular-nums">
                        {isTrialPlan ? (
                          <>
                            <span className="text-3xl font-black text-[#226345] dark:text-[#65B58F]">مجاناً</span>
                            <span className="text-xs text-[#626B73] dark:text-[#93A1AA] font-bold">/ 14 يوماً</span>
                          </>
                        ) : isYearlyPlan ? (
                          <>
                            <span className="text-3xl font-black text-[#8B5128] dark:text-[#C0AA96]">{plan.priceYearly}</span>
                            <span className="text-xs font-bold text-[#626B73] dark:text-[#C5CDD2]">ريال</span>
                            <span className="text-xs text-[#626B73] dark:text-[#93A1AA] font-medium">/ سنوياً (365 يوم)</span>
                          </>
                        ) : (
                          <>
                            <span className="text-3xl font-black text-[#111820] dark:text-white">{plan.priceMonthly}</span>
                            <span className="text-xs font-bold text-[#626B73] dark:text-[#C5CDD2]">ريال</span>
                            <span className="text-xs text-[#626B73] dark:text-[#93A1AA] font-medium">/ شهرياً (30 يوم)</span>
                          </>
                        )}
                      </div>
                      {isYearlyPlan && (
                        <div className="text-[11px] font-bold text-[#226345] dark:text-[#65B58F] mt-1 tabular-nums">
                          يعادل 124 ريال/شهر فقط (توفير 298 ريال)
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 my-2 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-lg bg-[#ECE2CE] dark:bg-[#0C161D] text-[#111820] dark:text-[#C5CDD2] border border-[#C9B99B] dark:border-[#304750] tabular-nums">
                        {plan.maxOrdersPerMonth === 'unlimited' ? 'طلبات شهرية: غير محدودة' : `حتى ${plan.maxOrdersPerMonth} طلب/شهر`}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-[#ECE2CE] dark:bg-[#0C161D] text-[#111820] dark:text-[#C5CDD2] border border-[#C9B99B] dark:border-[#304750] tabular-nums">
                        حتى {plan.maxStaff} موظفين
                      </span>
                    </div>

                    <ul className="space-y-2 text-xs text-[#111820] dark:text-[#C5CDD2] my-4 border-t border-[#C9B99B] dark:border-[#304750] pt-3">
                      {plan.features.slice(0, 6).map((feat, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-[#226345] dark:text-[#65B58F] shrink-0 mt-0.5" />
                          <span className="leading-snug text-[11.5px]">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[#C9B99B] dark:border-[#304750]">
                    <Button
                      fullWidth
                      size="md"
                      variant={
                        isCurrent
                          ? 'primary'
                          : isYearlyPlan || plan.isPopular
                            ? 'luxury'
                            : 'success'
                      }
                      onClick={() => handleSelectPlanToSubscribe(plan.id)}
                      leftIcon={<Zap className="w-3.5 h-3.5" />}
                    >
                      {isCurrent
                        ? isTrialPlan
                          ? 'طلب تمديد التجربة'
                          : isYearlyPlan
                            ? 'طلب تجديد الاشتراك السنوي'
                            : 'طلب تجديد الاشتراك الشهري'
                        : isTrialPlan
                          ? 'طلب التجربة المجانية'
                          : isYearlyPlan
                            ? 'طلب الترقية للسنوي'
                            : 'طلب الاشتراك الشهري'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-[#F3EBD9] dark:bg-[#1B2B34] p-4 rounded-2xl border border-[#C9B99B] dark:border-[#304750] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 max-w-4xl mx-auto">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#ECE2CE] dark:bg-[#0C161D] flex items-center justify-center text-[#143C42] dark:text-[#89C4CC] shrink-0">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#111820] dark:text-white">
                  تفعيل الباقات وتعديل الصلاحيات عبر بوابة إدارة المنصة
                </div>
                <div className="text-[11px] text-[#626B73] dark:text-[#93A1AA]">
                  بعد اعتماد الطلب من الإدارة، تتحدث صلاحية الاشتراك وحدود الموظفين والطلبات تلقائياً عند تسجيل الدخول أو المزامنة.
                </div>
              </div>
            </div>
            {(shop.whatsapp || shop.phone) && (
              <span
                className="px-3 py-2 bg-[#ECE2CE] dark:bg-[#0C161D] text-[#111820] dark:text-[#C5CDD2] text-xs font-mono font-bold rounded-xl border border-[#C9B99B] dark:border-[#304750] whitespace-nowrap shrink-0 tabular-nums"
                dir="ltr"
              >
                {shop.whatsapp || shop.phone}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5 max-w-xl mx-auto bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 sm:p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C9B99B] dark:border-[#304750] pb-3">
            <div>
              <h3 className="text-base font-bold text-[#111820] dark:text-white">ملخص طلب التجديد والترقية</h3>
              <p className="text-xs text-[#626B73] dark:text-[#93A1AA]">المشغل: {shop.name}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRequestPanel(false)}
              className="text-[#8B5128] dark:text-[#C0AA96]"
            >
              تغيير الخطة
            </Button>
          </div>

          <div className="bg-[#B87542]/10 dark:bg-[#B87542]/15 border border-[#B87542]/35 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#626B73] dark:text-[#C5CDD2]">الخطة المطلوبة:</span>
              <span className="font-black text-[#111820] dark:text-white">{targetPlan.name}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#626B73] dark:text-[#C5CDD2]">مدة الصلاحية:</span>
              <span className="font-bold text-[#111820] dark:text-white">
                {targetPlan.id === 'trial'
                  ? '14 يوماً (فترة تجريبية مجانية)'
                  : targetPlan.id === 'yearly'
                    ? 'سنة كاملة (365 يوماً)'
                    : 'شهر كامل (30 يوماً)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs border-t border-[#B87542]/25 pt-2">
              <span className="font-bold text-[#111820] dark:text-[#C5CDD2]">رسوم الباقة:</span>
              <span className="text-base font-black text-[#8B5128] dark:text-[#C0AA96] tabular-nums">
                {targetPlan.id === 'trial'
                  ? '0 ريال (مجاناً)'
                  : targetPlan.id === 'yearly'
                    ? `${targetPlan.priceYearly} ريال / سنة`
                    : `${targetPlan.priceMonthly} ريال / شهر`}
              </span>
            </div>
            <pre
              dir="rtl"
              className="mt-2 p-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-[11px] font-sans text-[#111820] dark:text-[#C5CDD2] whitespace-pre-wrap leading-relaxed"
            >
              {renewalRequestText}
            </pre>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setShowRequestPanel(false)}
              className="sm:w-auto"
            >
              العودة
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={handleCopyRequest}
              leftIcon={copiedRequest ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              className="flex-1"
            >
              {copiedRequest ? 'تم نسخ بيانات الطلب بنجاح' : 'نسخ بيانات الطلب للمراجعة'}
            </Button>
            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1F8F5A] hover:bg-[#177247] text-white text-xs font-bold transition-colors flex-1 text-center"
            >
              {targetPlan.id === 'trial' ? <CalendarCheck className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              <span>إرسال عبر واتساب</span>
            </a>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
