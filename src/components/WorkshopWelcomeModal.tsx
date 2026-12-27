import React, { useState } from 'react';
import {
  Sparkles,
  ArrowLeft,
  ClipboardList,
  Users,
  Package,
  FileText,
  Truck,
  RotateCcw,
  Scissors,
  History,
  BookOpen,
  Compass,
  CheckCircle2,
  Plus,
  UserPlus,
  Keyboard,
  X,
  BarChart3,
  Wallet,
  Settings,
  LayoutDashboard,
  GraduationCap,
} from 'lucide-react';
import { User, TailorShop, WorkshopType, Order, InventoryFabric, AppTab } from '../types';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';
import { GuideTopicArtSVG } from './ui/GhurzahAestheticArt';

interface WorkshopWelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  shop?: TailorShop;
  workshopType?: WorkshopType;
  orders?: Order[];
  fabrics?: InventoryFabric[];
  onOpenNewOrder?: () => void;
  onOpenNewClient?: () => void;
  onNavigateTab?: (tab: AppTab) => void;
}

type GuideTab = 'welcome' | 'sections' | 'workflow';

export const WorkshopWelcomeModal: React.FC<WorkshopWelcomeModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  shop,
  onOpenNewOrder,
  onOpenNewClient,
  onNavigateTab,
}) => {
  const [dontShowAgainToday, setDontShowAgainToday] = useState(false);
  const [activeTab, setActiveTab] = useState<GuideTab>('sections');

  const handleDismiss = () => {
    if (dontShowAgainToday) {
      try {
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const shopId = shop?.id || 'default';
        const key = `khayt_welcome_dismissed_${todayStr}_${shopId}`;
        localStorage.setItem(key, 'true');
      } catch {
        // ignore storage errors
      }
    }
    onClose();
  };

  const handleNavigate = (tab: AppTab) => {
    onClose();
    if (onNavigateTab) {
      window.setTimeout(() => onNavigateTab(tab), 40);
    }
  };

  const handleQuickAction = (action?: () => void) => {
    onClose();
    if (action) {
      window.setTimeout(() => action(), 40);
    }
  };

  const sections: Array<{
    tab: AppTab;
    title: string;
    desc: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      tab: 'dashboard',
      title: 'لوحة التحكم والتنبيهات',
      desc: 'ملخص يومك وما يحتاج انتباهك الآن (تسليم اليوم، المتأخر، نقص المخزون، والمتبقي المستحق).',
      icon: LayoutDashboard,
    },
    {
      tab: 'orders',
      title: 'الطلبات وخط الإنتاج',
      desc: 'اضغط على أي طلب لتحديث مرحلته: استلام ← قص ← خياطة ← بروفة ← جاهز ← تم التسليم.',
      icon: ClipboardList,
    },
    {
      tab: 'graduation',
      title: 'طلبات لبس التخرج',
      desc: 'قسم مستقل لأطقم التخرج (روب، قبعة، وشاح مطرز) مع موعد البدء الآمن وقائمة الخريجين وملخص المقاسات.',
      icon: GraduationCap,
    },
    {
      tab: 'clients',
      title: 'العملاء والمقاسات',
      desc: 'احفظ بيانات العميل ومقاساته مرة واحدة لتنسحب تلقائياً في أي طلب قادم.',
      icon: Users,
    },
    {
      tab: 'inventory',
      title: 'المخزون والأقمشة',
      desc: 'راقب المتوفر وما قارب على النفاد، وأضف قماشاً أو سجّل حركة توريد أو صرف أو جرد.',
      icon: Package,
    },
    {
      tab: 'accounts',
      title: 'التحصيل والحسابات',
      desc: 'تابع المبيعات والمحصّل والمتبقي، وسجّل الدفعات وسندات القبض والمصروفات.',
      icon: Wallet,
    },
    {
      tab: 'invoices',
      title: 'فواتير المبيعات',
      desc: 'اعرض الفواتير وعاين الطباعة أو الإيصال الحراري وكرت الورشة في أي وقت.',
      icon: FileText,
    },
    {
      tab: 'suppliers',
      title: 'الموردون والمشتريات',
      desc: 'نظّم بيانات الموردين وأوامر الشراء والمبالغ المستحقة بسهولة.',
      icon: Truck,
    },
    {
      tab: 'tailorDeliveries',
      title: 'تسليمات الخياطين',
      desc: 'اعرف من عنده كل قطعة وموعد تسليمها مع تنبيه واضح عند التأخير.',
      icon: Scissors,
    },
    {
      tab: 'returns',
      title: 'الإرجاع والمرتجعات',
      desc: 'وثّق سبب الإرجاع أو الاستبدال وحالته وأثره المالي.',
      icon: RotateCcw,
    },
    {
      tab: 'reports',
      title: 'التقارير',
      desc: 'خلاصة المبيعات والتحصيل والمتبقي والأكثر طلباً مع إمكانية التصدير والطباعة.',
      icon: BarChart3,
    },
    {
      tab: 'activity',
      title: 'سجل النشاط',
      desc: 'سجل واضح يبيّن ماذا حدث داخل المشغل ومتى ومن قام به.',
      icon: History,
    },
    {
      tab: 'settings',
      title: 'الإعدادات والمظهر',
      desc: 'بيانات المشغل، التبديل بين الوضع النهاري والليلي، الطاقم، التنبيهات، والنسخ الاحتياطي.',
      icon: Settings,
    },
  ];

  const workflowSteps = [
    {
      step: '1',
      title: 'أضف العميل ومقاساته',
      desc: 'ماذا أضغط؟ زر «إضافة عميل جديد» ← أدخل الاسم والجوال والمقاسات ثم احفظ. ماذا سيحدث؟ تُحفظ المقاسات وتظهر جاهزة تلقائياً في كل طلب قادم.',
    },
    {
      step: '2',
      title: 'سجّل طلب التفصيل والعربون',
      desc: 'ماذا أضغط؟ زر «طلب تفصيل جديد» ← اختر القطعة والعميل والقماش والسعر والعربون وموعد التسليم. ماذا سيحدث؟ يُحسب المتبقي تلقائياً ويدخل الطلب في خط الإنتاج.',
    },
    {
      step: '3',
      title: 'تابع خط الإنتاج والتنبيهات',
      desc: 'ماذا أضغط؟ قسم «الطلبات» أو «لوحة التحكم» أو جرس التنبيهات. ماذا سيحدث؟ ترى ما يُسلّم اليوم أو تأخر أو نقص من القماش، وتنقّل الطلب بين المراحل بضغطة واحدة.',
    },
    {
      step: '4',
      title: 'حصّل المتبقي واطبع الفاتورة',
      desc: 'ماذا أضغط؟ «نقطة البيع» أو فتح الطلب ثم «طباعة الفاتورة / سند القبض». ماذا سيحدث؟ يُسجّل السداد ويتحدث المتبقي وتجهز الفاتورة أو الإيصال للمعاينة والطباعة.',
    },
  ];

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={handleDismiss}
      size="2xl"
      headerTone="navy"
      ariaLabelledBy="welcome-modal-title"
      title={shop?.name || 'دليل استخدام غُرزة'}
      subtitle="شرح مبسط لكل قسم داخل المشغل"
      icon={<BookOpen className="w-5 h-5 text-amber-400" />}
      bodyClassName="p-4 sm:p-6 space-y-5"
    >
      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="أقسام دليل الاستخدام"
        className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F0E2C6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]"
      >
        {[
          { id: 'sections' as const, label: 'دليل الأقسام', icon: Compass },
          { id: 'workflow' as const, label: 'خطوات العمل', icon: CheckCircle2 },
          { id: 'welcome' as const, label: 'اختصارات سريعة', icon: Sparkles },
        ].map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[42px] rounded-xl px-2.5 py-2 text-xs font-black flex items-center justify-center gap-1.5 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                isActive
                  ? 'bg-[#264B53] text-white border border-[#E08A3C]/70'
                  : 'text-[#7A6B50] dark:text-[#E5D7BC] hover:text-[#1E2B33] dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sections Guide */}
      {activeTab === 'sections' && (
        <div className="space-y-3">
          <p className="text-xs sm:text-sm text-[#7A6B50] dark:text-[#A6B6C0] leading-relaxed">
            أهلاً بك{currentUser?.name ? `، ${currentUser.name}` : ''}. اضغط على أي قسم للانتقال إليه مباشرة:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[54vh] overflow-y-auto ps-0.5 pe-1">
            {sections.map((sec, idx) => {
              const Icon = sec.icon;
              const wellTone = [
                'bg-[#E6ECEF] border-[#264B53]/25 text-[#1E2B33] dark:bg-[#264B53] dark:border-[#6EE7B7]/25 dark:text-[#6EE7B7]',
                'bg-[#F5DCBB] border-[#E08A3C]/45 text-[#A65C1B] dark:bg-[#352315] dark:border-[#F0A85E]/35 dark:text-[#F0A85E]',
                'bg-[#C9DDE8] border-[#264B53]/20 text-[#1E2B33] dark:bg-[#264B53] dark:border-[#7CE0CA]/25 dark:text-[#7CE0CA]',
                'bg-[#DFB1A6] border-[#B87355]/30 text-[#8E4F37] dark:bg-[#3A1718]/65 dark:border-[#B87355]/35 dark:text-[#E09F84]',
              ][idx % 4];
              return (
                <button
                  key={sec.tab}
                  type="button"
                  onClick={() => handleNavigate(sec.tab)}
                  className="text-right p-3 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] hover:border-[#E08A3C] dark:hover:border-[#F0A85E]/70 hover:bg-[#F0E2C6]/40 dark:hover:bg-[#264B53] transition-colors motion-reduce:transition-none cursor-pointer flex flex-col gap-2.5 focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                >
                  <GuideTopicArtSVG index={idx} />
                  <div className="flex items-start gap-2.5 w-full">
                    <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${wellTone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-black text-xs sm:text-[13px] text-[#1E2B33] dark:text-[#F2F4F5] leading-snug line-clamp-2">
                          {sec.title}
                        </span>
                        <ArrowLeft className="w-3.5 h-3.5 text-[#7A6B50] dark:text-[#B9AD95] shrink-0 mt-0.5" />
                      </div>
                      <p className="text-[11px] text-[#1E2B33] dark:text-[#E5D7BC] leading-relaxed">
                        {sec.desc}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Simple Workflow */}
      {activeTab === 'workflow' && (
        <div className="space-y-2.5">
          {workflowSteps.map((item) => (
            <div
              key={item.step}
              className="p-3.5 rounded-xl bg-[#FFFCF5] dark:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] flex items-start gap-3"
            >
              <StatusBadge tone="amber" size="xs" className="shrink-0 mt-0.5 tabular-nums">
                {item.step}
              </StatusBadge>
              <div className="space-y-0.5">
                <div className="font-black text-xs sm:text-sm text-[#1E2B33] dark:text-[#F2F4F5]">
                  {item.title}
                </div>
                <p className="text-xs text-[#1E2B33] dark:text-[#E5D7BC] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick Actions & Keyboard Tip */}
      {activeTab === 'welcome' && (
        <div className="space-y-4">
          <div className="text-center space-y-2 py-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F5DCBB] dark:bg-[#A65C1B]/30 border border-[#E08A3C]/60 dark:border-[#F0A85E]/45 text-[#A65C1B] dark:text-[#F0A85E] flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base sm:text-lg font-black text-[#1E2B33] dark:text-[#F2F4F5]">
              أهلاً وسهلاً بك{currentUser?.name ? `، ${currentUser.name}` : ''}
            </h3>
            <p className="text-xs sm:text-sm text-[#7A6B50] dark:text-[#B9AD95] leading-relaxed max-w-md mx-auto">
              ابدأ مباشرة بتسجيل طلب أو إضافة عميل جديد، ويمكنك الرجوع لهذا الدليل في أي وقت من القائمة.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {onOpenNewOrder && (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => handleQuickAction(onOpenNewOrder)}
                leftIcon={<Plus className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />}
                className="justify-start min-h-[44px]"
              >
                تسجيل طلب جديد
              </Button>
            )}
            {onOpenNewClient && (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => handleQuickAction(onOpenNewClient)}
                leftIcon={<UserPlus className="w-4 h-4 text-[#264B53] dark:text-[#6EE7B7]" />}
                className="justify-start min-h-[44px]"
              >
                إضافة عميل جديد
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <div className="p-3.5 rounded-xl bg-[#F5DCBB]/45 dark:bg-[#352315]/50 border border-[#E08A3C]/50 dark:border-[#F0A85E]/35 text-xs text-[#1E2B33] dark:text-[#F2F4F5] flex items-start gap-2.5">
              <Keyboard className="w-4 h-4 shrink-0 mt-0.5 text-[#A65C1B] dark:text-[#F0A85E]" />
              <div className="leading-relaxed">
                <span className="font-black">البحث الموحّد:</span> اضغط{' '}
                <kbd dir="ltr" className="px-1.5 py-0.5 rounded bg-[#FFFCF5] dark:bg-[#141E26] border border-[#E08A3C]/60 dark:border-[#F0A85E]/40 font-mono text-[11px]">
                  Ctrl + K
                </kbd>{' '}
                أو مربع البحث أعلى الشاشة للوصول السريع إلى أي طلب أو عميل أو قماش.
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F0E2C6]/70 dark:bg-[#244951] border border-[#D1BC8E] dark:border-[#345E67] text-xs text-[#1E2B33] dark:text-[#E5D7BC] leading-relaxed">
              <span className="font-black text-[#1E2B33] dark:text-[#F2F4F5]">المظهر النهاري والليلي:</span>{' '}
              اضغط أيقونة الشمس / القمر أعلى الشاشة (أو من الإعدادات) للتبديل فوراً بين الوضع النهاري الدافئ والوضع الليلي المريح للعين.
            </div>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="pt-3 border-t border-[#D1BC8E]/70 dark:border-[#345E67] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <label className="flex items-center gap-2 min-h-[44px] sm:min-h-0 text-xs text-[#52585D] dark:text-[#A6B6C0] hover:text-[#1E2B33] dark:hover:text-white cursor-pointer">
          <input
            type="checkbox"
            checked={dontShowAgainToday}
            onChange={(e) => setDontShowAgainToday(e.target.checked)}
            className="w-4 h-4 rounded border-[#B2A07F] dark:border-[#3E5358] cursor-pointer accent-amber-600"
          />
          <span>عدم إظهاره مرة أخرى اليوم</span>
        </label>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={handleDismiss}
            leftIcon={<X className="w-4 h-4" />}
            className="min-h-[44px] flex-1 sm:flex-initial"
          >
            إغلاق
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleDismiss}
            rightIcon={<ArrowLeft className="w-4 h-4" />}
            className="min-h-[44px] flex-1 sm:flex-initial"
          >
            ابدأ العمل
          </Button>
        </div>
      </div>
    </ModalShell>
  );
};
