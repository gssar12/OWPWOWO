import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit2,
  ExternalLink,
  History,
  Layers,
  LifeBuoy,
  Lock,
  MapPin,
  MessageCircle,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
  Archive,
  AlertTriangle
} from 'lucide-react';
import type {
  TailorShop,
  AdminActionLog,
  SupportTicket,
  ShopFeatures,
  ShopProductTypes,
  FinanceLedgerEntry
} from '../../types';
import type { RegisteredAccount } from '../../utils/authStorage';
import {
  getShopSubscriptionDetails,
  getWorkshopLiveStats,
  ADMIN_PLAN_CATALOG,
  resolveNormalizedPlanKey
} from '../../utils/adminStorage';
import {
  archiveWorkshopApi,
  restoreWorkshopApi,
  createSupportTicketApi
} from '../../services/adminControlApi';
import {
  Button,
  EmptyState,
  ModalShell,
  SectionCard,
  SegmentedTabs,
  Select,
  StatCard,
  StatusBadge
} from '../ui/DesignSystem';
import { AdminActionMenu } from './AdminUiPrimitives';
import { AtelierCornerCrests, AtelierTapeRulerTrim } from '../ui/AtelierCraftVectors';

type DetailTab = 'overview' | 'subscription' | 'modules' | 'staff' | 'support' | 'audit';

interface WorkshopDetailViewProps {
  shop: TailorShop;
  registeredAccounts: RegisteredAccount[];
  adminActionLogs: AdminActionLog[];
  supportTickets: SupportTicket[];
  financeLedger: FinanceLedgerEntry[];
  canEditWorkshops: boolean;
  canDeleteWorkshops: boolean;
  canArchiveWorkshops: boolean;
  canManageSubscriptions: boolean;
  canManageShopFeatures: boolean;
  canManageProductTypes: boolean;
  canSimulateWorkshop: boolean;
  canManageSupport: boolean;
  canExportBackups: boolean;
  onBack: () => void;
  onEditShop: (shop: TailorShop) => void;
  onExtendShop: (shopId: string, days: number, reason?: string) => void;
  onOpenCustomDays: (shop: TailorShop) => void;
  onOpenPlanModal: (shop: TailorShop) => void;
  onOpenPermissionsModal: (shop: TailorShop) => void;
  onToggleShopActive: (shop: TailorShop) => void;
  onSimulateShop: (shop: TailorShop) => void;
  onDeleteShop: (shopId: string, shopName: string) => void;
  onUpdateShopFeatures: (shopId: string, features: ShopFeatures) => void;
  onUpdateProductTypes: (shopId: string, nextTypes: ShopProductTypes) => void;
  onExportSingleShop: (shop: TailorShop) => void;
  onShopUpdatedFromServer: (shop: TailorShop) => void;
  onTicketCreated: (ticket: SupportTicket) => void;
  onJumpToSupportTicket: (ticketId: string) => void;
  getWhatsAppUrlForShop: (shop: TailorShop, mode: 'credentials' | 'renewal') => string;
  showToast: (msg: string) => void;
}

const GARMENT_MODULE_ITEMS: Array<{ key: keyof ShopProductTypes; label: string; desc: string }> = [
  { key: 'thobe', label: 'الأثواب الرجالية', desc: 'استقبال طلبات الأثواب، المخصص البصري، ومقاسات الثوب.' },
  { key: 'yalak', label: 'اليلك والصدرية', desc: 'وحدة تفصيل اليلك التراثي والصدرية الرجالية.' },
  { key: 'shirt', label: 'القمصان الرجالية', desc: 'إدارة طلبات ومقاسات القمصان الرسمية.' },
  { key: 'pants', label: 'البناطيل', desc: 'وحدة تفصيل البناطيل والقصّات القياسية.' },
  { key: 'suit', label: 'البدل الرسمية', desc: 'إدارة البدل الكاملة (جاكيت + بنطال + صديري).' }
];

const PLATFORM_FEATURE_ITEMS: Array<{ key: keyof ShopFeatures; label: string; desc: string }> = [
  { key: 'thobeCustomizer', label: 'المخصص البصري للثوب', desc: 'واجهة المعاينة التفاعلية لتفاصيل الياقة والأكمام والجيب.' },
  { key: 'whatsappAlerts', label: 'إشعارات وتذكير واتساب', desc: 'إرسال رسائل الجاهزية والفواتير مباشرة للعملاء.' },
  { key: 'dataExport', label: 'تصدير التقارير والبيانات', desc: 'تصدير جداول الطلبات والمالية بصيغة CSV و JSON.' },
  { key: 'staffManagement', label: 'إدارة الموظفين والصلاحيات', desc: 'إضافة الخياطين وموظفي الاستقبال وتقييد صلاحياتهم (مفعّل بالخادم).' },
  { key: 'fabricCalculator', label: 'حاسبة الأقمشة والمخزون', desc: 'احتساب استهلاك الأمتار وحركة القص والهدر.' },
  { key: 'tailorGuide', label: 'المساعد الذكي للخياط', desc: 'تفعيل المساعد الذكي داخل واجهة الورشة.' }
];

function formatArDate(val?: string | null): string {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString('ar-SA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const WorkshopDetailView: React.FC<WorkshopDetailViewProps> = ({
  shop,
  registeredAccounts,
  adminActionLogs,
  supportTickets,
  financeLedger,
  canEditWorkshops,
  canDeleteWorkshops,
  canArchiveWorkshops,
  canManageSubscriptions,
  canManageShopFeatures,
  canManageProductTypes,
  canSimulateWorkshop,
  canManageSupport,
  canExportBackups,
  onBack,
  onEditShop,
  onExtendShop,
  onOpenCustomDays,
  onOpenPlanModal,
  onOpenPermissionsModal,
  onToggleShopActive,
  onSimulateShop,
  onDeleteShop,
  onUpdateShopFeatures,
  onUpdateProductTypes,
  onExportSingleShop,
  onShopUpdatedFromServer,
  onTicketCreated,
  onJumpToSupportTicket,
  getWhatsAppUrlForShop,
  showToast
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [archiveReason, setArchiveReason] = useState('');
  const [isArchiving, setIsArchiving] = useState(false);

  const [isQuickTicketOpen, setIsQuickTicketOpen] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('technical');
  const [ticketPriority, setTicketPriority] = useState<SupportTicket['priority']>('medium');
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);

  const liveStats = useMemo(() => getWorkshopLiveStats(shop.id), [shop.id]);
  const subDetails = useMemo(() => getShopSubscriptionDetails(shop.subscriptionEndDate), [shop.subscriptionEndDate]);
  const planMeta = useMemo(() => {
    const key = resolveNormalizedPlanKey(shop);
    return ADMIN_PLAN_CATALOG.find((p) => p.id === key);
  }, [shop]);

  const shopStaff = useMemo(
    () => registeredAccounts.filter((u) => u.shopId === shop.id),
    [registeredAccounts, shop.id]
  );

  const shopTickets = useMemo(
    () => supportTickets.filter((t) => t.workshopId === shop.id),
    [supportTickets, shop.id]
  );

  const shopLogs = useMemo(
    () => adminActionLogs.filter((l) => l.targetShopId === shop.id || l.targetShopName === shop.name),
    [adminActionLogs, shop.id, shop.name]
  );

  const shopFinance = useMemo(
    () => financeLedger.filter((f) => f.workshopId === shop.id),
    [financeLedger, shop.id]
  );

  const isArchived = Boolean(shop.archivedAt);
  const isSuspended = shop.isActive === false && !isArchived;
  const isExpired = !isArchived && !isSuspended && subDetails.status === 'expired';
  const isExpiring = !isArchived && !isSuspended && subDetails.status === 'expiring';

  const lifecycleStage = isArchived
    ? 'archived'
    : isSuspended
    ? 'suspended'
    : isExpired
    ? 'expired'
    : shop.isTrial
    ? 'trial'
    : isExpiring
    ? 'expiring'
    : 'active';

  const lifecycleBadge = useMemo(() => {
    switch (lifecycleStage) {
      case 'archived':
        return { label: 'مؤرشف (محفوظ بأمان)', tone: 'neutral' as const };
      case 'suspended':
        return { label: 'موقوف إدارياً', tone: 'rose' as const };
      case 'expired':
        return { label: 'اشتراك منتهي', tone: 'rose' as const };
      case 'expiring':
        return { label: `ينتهي خلال ${subDetails.daysRemaining} يوم`, tone: 'amber' as const };
      case 'trial':
        return { label: 'فترة تجريبية نشطة', tone: 'sky' as const };
      default:
        return { label: 'نشط ومفعّل', tone: 'emerald' as const };
    }
  }, [lifecycleStage, subDetails.daysRemaining]);

  const featuresState: ShopFeatures = {
    thobeCustomizer: shop.featuresEnabled?.thobeCustomizer !== false,
    whatsappAlerts: shop.featuresEnabled?.whatsappAlerts !== false,
    dataExport: shop.featuresEnabled?.dataExport !== false,
    staffManagement: shop.featuresEnabled?.staffManagement !== false,
    fabricCalculator: shop.featuresEnabled?.fabricCalculator !== false,
    tailorGuide: shop.featuresEnabled?.tailorGuide !== false
  };

  const productTypesState: ShopProductTypes = {
    thobe: shop.availableProductTypes?.thobe !== false,
    yalak: Boolean(shop.availableProductTypes?.yalak),
    shirt: Boolean(shop.availableProductTypes?.shirt),
    pants: Boolean(shop.availableProductTypes?.pants),
    suit: Boolean(shop.availableProductTypes?.suit)
  };

  const getAvailabilityReason = (enabledFlag: boolean): { ok: boolean; reason: string } => {
    if (isArchived) return { ok: false, reason: 'معطّل لأن الورشة مؤرشفة بالكامل ولا يمكن الدخول إليها.' };
    if (isSuspended) return { ok: false, reason: `معطّل مؤقتاً لأن الورشة موقوفة إدارياً${shop.suspensionReason ? ` (${shop.suspensionReason})` : ''}.` };
    if (isExpired) return { ok: false, reason: 'مقيّد لأن صلاحية اشتراك الورشة منتهية وتحتاج تجديداً.' };
    if (!enabledFlag) return { ok: false, reason: 'تم إيقاف هذه الميزة يدوياً من مصفوفة صلاحيات الورشة.' };
    return { ok: true, reason: 'متاحة وتعمل بشكل طبيعي للورشة.' };
  };

  const handleArchiveConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archiveReason.trim()) {
      showToast('يرجى كتابة سبب الأرشفة لتوثيقه في سجل التدقيق.');
      return;
    }
    setIsArchiving(true);
    const res = await archiveWorkshopApi(shop.id, archiveReason.trim());
    setIsArchiving(false);
    if (res.success && res.data) {
      onShopUpdatedFromServer(res.data);
      setIsArchiveModalOpen(false);
      setArchiveReason('');
      showToast(`تمت أرشفة الورشة "${shop.name}" بأمان وحظر تسجيل الدخول إليها.`);
    } else {
      showToast(res.error || 'تعذر أرشفة الورشة.');
    }
  };

  const handleRestoreWorkshop = async () => {
    setIsArchiving(true);
    const res = await restoreWorkshopApi(shop.id, 'استعادة تشغيل الورشة من الأرشيف عبر ملف الورشة');
    setIsArchiving(false);
    if (res.success && res.data) {
      onShopUpdatedFromServer(res.data);
      showToast(`تمت استعادة وتفعيل الورشة "${shop.name}" بنجاح.`);
    } else {
      showToast(res.error || 'تعذر استعادة الورشة.');
    }
  };

  const handleQuickCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim()) {
      showToast('يرجى إدخال عنوان تذكرة الدعم.');
      return;
    }
    setIsCreatingTicket(true);
    const res = await createSupportTicketApi({
      workshopId: shop.id,
      workshopName: shop.name,
      subject: ticketSubject.trim(),
      description: ticketDescription.trim(),
      category: ticketCategory,
      priority: ticketPriority
    });
    setIsCreatingTicket(false);
    if (res.success && res.data) {
      onTicketCreated(res.data);
      setIsQuickTicketOpen(false);
      setTicketSubject('');
      setTicketDescription('');
      showToast('تم فتح تذكرة الدعم وربطها بالورشة.');
    } else {
      showToast(res.error || 'تعذر فتح تذكرة الدعم.');
    }
  };

  const confirmedPaidTotal = useMemo(
    () => shopFinance.filter((e) => e.paymentStatus === 'confirmed').reduce((sum, e) => sum + e.netAmount, 0),
    [shopFinance]
  );

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Top Breadcrumb & Action Bar */}
      <SectionCard
        padding="lg"
        className="relative z-20 overflow-visible flex flex-col gap-4 atelier-luxe-frame bg-gradient-to-l from-[#1C2D37] via-[#17252E] to-[#121F27] border-[#354E5A]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full overflow-hidden rounded-2xl"
        >
          <div className="absolute inset-0 atelier-twill-weave opacity-40" />
          <div className="absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-l from-transparent via-[#E5944D]/60 to-transparent" />
          <div className="absolute -top-14 -start-14 w-44 h-44 rounded-full bg-[#E5944D]/[0.07] blur-2xl" />
          <AtelierCornerCrests tone="subtle" className="inset-2.5 opacity-60" />
          <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-6 opacity-40" />
        </div>

        <div className="relative z-30 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E5944D] hover:text-amber-300 cursor-pointer transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى قائمة الورش</span>
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <div className="atelier-medallion w-12 h-12 rounded-2xl flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-[#E5944D]" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-black text-white truncate">{shop.name}</h2>
                  <StatusBadge tone={lifecycleBadge.tone} size="xs">
                    {lifecycleBadge.label}
                  </StatusBadge>
                  <StatusBadge tone="amber" size="xs">
                    {shop.planName || planMeta?.name || shop.planId}
                  </StatusBadge>
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#93A1AA] mt-1">
                  <span className="font-mono text-[#C5CDD2]">{shop.id}</span>
                  {shop.ownerName && (
                    <>
                      <span>·</span>
                      <span>المالك: <strong className="text-white">{shop.ownerName}</strong></span>
                    </>
                  )}
                  {shop.city && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-amber-400" />
                        {shop.city}
                      </span>
                    </>
                  )}
                  {shop.phone && (
                    <>
                      <span>·</span>
                      <span dir="ltr" className="font-mono tabular-nums inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-emerald-400" />
                        {shop.phone}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canArchiveWorkshops && isArchived ? (
              <Button
                variant="success"
                size="sm"
                loading={isArchiving}
                onClick={() => void handleRestoreWorkshop()}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                استعادة من الأرشيف
              </Button>
            ) : (
              <>
                {canSimulateWorkshop && !isArchived && (
                  <Button
                    variant="luxury"
                    size="sm"
                    onClick={() => onSimulateShop(shop)}
                    leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                  >
                    دخول إداري موثّق
                  </Button>
                )}
                {canEditWorkshops && !isArchived && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onEditShop(shop)}
                    leftIcon={<Edit2 className="w-3.5 h-3.5 text-amber-400" />}
                  >
                    تعديل البيانات
                  </Button>
                )}
              </>
            )}

            <AdminActionMenu
              compact={false}
              triggerLabel="إجراءات الورشة"
              items={[
                {
                  id: 'change-plan',
                  label: 'تغيير الباقة',
                  icon: <CreditCard className="w-3.5 h-3.5 text-amber-400" />,
                  hidden: !canManageSubscriptions,
                  onClick: () => onOpenPlanModal(shop)
                },
                {
                  id: 'extend-sub',
                  label: 'تخصيص مدة الاشتراك',
                  icon: <Calendar className="w-3.5 h-3.5 text-sky-400" />,
                  hidden: !canManageSubscriptions,
                  onClick: () => onOpenCustomDays(shop)
                },
                {
                  id: 'whatsapp',
                  label: 'مراسلة واتساب',
                  icon: <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />,
                  hidden: !(shop.whatsapp || shop.phone),
                  href: getWhatsAppUrlForShop(shop, 'renewal')
                },
                {
                  id: 'export-json',
                  label: 'تصدير نسخة الورشة (JSON)',
                  icon: <Download className="w-3.5 h-3.5 text-[#93A1AA]" />,
                  hidden: !canExportBackups,
                  onClick: () => onExportSingleShop(shop)
                },
                {
                  id: 'toggle-active',
                  label: shop.isActive === false ? 'إعادة تفعيل الورشة' : 'إيقاف الورشة مؤقتاً',
                  icon:
                    shop.isActive === false ? (
                      <PlayCircle className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5 text-rose-400" />
                    ),
                  hidden: !canEditWorkshops || isArchived,
                  danger: shop.isActive !== false,
                  onClick: () => onToggleShopActive(shop)
                },
                {
                  id: 'archive',
                  label: 'أرشفة الورشة بأمان',
                  icon: <Archive className="w-3.5 h-3.5 text-amber-400" />,
                  hidden: !canArchiveWorkshops || isArchived,
                  danger: true,
                  onClick: () => setIsArchiveModalOpen(true)
                },
                {
                  id: 'delete',
                  label: 'حذف الورشة نهائياً',
                  icon: <Trash2 className="w-3.5 h-3.5 text-rose-400" />,
                  hidden: !canDeleteWorkshops,
                  danger: true,
                  onClick: () => onDeleteShop(shop.id, shop.name)
                }
              ]}
            />
          </div>
        </div>

        {isArchived && (
          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <Archive className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                هذه الورشة مؤرشفة منذ <strong className="tabular-nums">{formatArDate(shop.archivedAt)}</strong>
                {shop.archiveReason ? ` — السبب: ${shop.archiveReason}` : ''}. تسجيل الدخول محظور مع الحفاظ الكامل على البيانات والسجل المالي.
              </span>
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div className="relative z-10 pt-2.5 border-t border-[#2E434E]">
          <SegmentedTabs<DetailTab>
            size="sm"
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'overview', label: 'نظرة عامة ودورة الحياة', icon: <Building2 className="w-3.5 h-3.5" /> },
              { id: 'subscription', label: 'الاشتراك والسجل', icon: <CreditCard className="w-3.5 h-3.5" /> },
              { id: 'modules', label: 'الوحدات والمزايا', icon: <Sliders className="w-3.5 h-3.5" /> },
              { id: 'staff', label: 'المستخدمون والكوادر', icon: <Users className="w-3.5 h-3.5" />, count: shopStaff.length },
              { id: 'support', label: 'تذاكر الدعم', icon: <LifeBuoy className="w-3.5 h-3.5" />, count: shopTickets.length || undefined },
              { id: 'audit', label: 'التدقيق والبيانات', icon: <History className="w-3.5 h-3.5" />, count: shopLogs.length || undefined }
            ]}
          />
        </div>
      </SectionCard>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="إجمالي الطلبات المسجلة"
          value={<span className="tabular-nums">{liveStats.ordersCount.toLocaleString()}</span>}
          tone="amber"
          className="atelier-stagger-1"
          icon={<Layers className="w-4 h-4" />}
          hint={`${liveStats.urgentOrdersCount} مستعجل · ${liveStats.clientsCount} عميل`}
        />
        <StatCard
          label="مبيعات الورشة التشغيلية"
          value={<span className="tabular-nums text-emerald-400">{liveStats.totalRevenue.toLocaleString()} ر.س</span>}
          tone="emerald"
          className="atelier-stagger-2"
          icon={<CreditCard className="w-4 h-4" />}
          hint={`إيراد اشتراك مؤكد: ${confirmedPaidTotal.toLocaleString()} ر.س`}
        />
        <StatCard
          label="صلاحية الاشتراك"
          value={
            <span className={`tabular-nums ${subDetails.daysRemaining < 0 ? 'text-rose-400' : subDetails.daysRemaining <= 7 ? 'text-amber-300' : 'text-emerald-400'}`}>
              {subDetails.daysRemaining < 0 ? `منتهي (${Math.abs(subDetails.daysRemaining)} ي)` : `${subDetails.daysRemaining} يوم`}
            </span>
          }
          tone={subDetails.daysRemaining < 0 ? 'rose' : subDetails.daysRemaining <= 7 ? 'amber' : 'emerald'}
          className="atelier-stagger-3"
          icon={<Calendar className="w-4 h-4" />}
          hint={`ينتهي في: ${shop.subscriptionEndDate}`}
        />
        <StatCard
          label="الكوادر والتذاكر"
          value={<span className="tabular-nums">{shopStaff.length} موظف</span>}
          tone="sky"
          className="atelier-stagger-4"
          icon={<Users className="w-4 h-4" />}
          hint={`الحد الأقصى: ${shop.maxStaffAllowed || planMeta?.maxStaffDefault || 10} · ${shopTickets.filter((t) => t.status !== 'closed' && t.status !== 'resolved').length} تذكرة مفتوحة`}
        />
      </div>

      {/* TAB 1: OVERVIEW & LIFECYCLE */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <SectionCard padding="lg" className="lg:col-span-7 space-y-4">
            <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3">البيانات الأساسية والهوية التجارية</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { label: 'اسم الورشة', value: shop.name },
                { label: 'اسم المالك', value: shop.ownerName || '—' },
                { label: 'اسم المستخدم للدخول', value: shop.username ? `@${shop.username}` : '—', mono: true },
                { label: 'المدينة والعنوان', value: [shop.city, shop.address].filter(Boolean).join(' — ') || '—' },
                { label: 'رقم الجوال', value: shop.phone || '—', mono: true },
                { label: 'رقم واتساب', value: shop.whatsapp || shop.phone || '—', mono: true },
                { label: 'السجل التجاري', value: shop.commercialReg || '—', mono: true },
                { label: 'الرقم الضريبي', value: shop.taxNumber || '—', mono: true },
                { label: 'تاريخ بداية الاشتراك', value: shop.subscriptionStartDate || '—', mono: true },
                { label: 'تاريخ إنشاء الحساب', value: formatArDate(shop.createdAt), mono: true }
              ].map((row) => (
                <div key={row.label} className="p-3 rounded-xl bg-[#0F1B23] border border-[#334448]">
                  <div className="text-[10px] font-bold text-[#93A1AA]">{row.label}</div>
                  <div className={`text-xs font-bold text-white mt-1 ${row.mono ? 'font-mono tabular-nums' : ''}`}>
                    {row.value}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard padding="lg" className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3">دورة حياة الورشة وسجل المراحل</h3>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                { id: 'trial', label: '1. تجربة مبدئية', active: lifecycleStage === 'trial' },
                { id: 'active', label: '2. نشط مدفوع', active: lifecycleStage === 'active' },
                { id: 'expiring', label: '3. قرب الانتهاء', active: lifecycleStage === 'expiring' },
                { id: 'expired', label: '4. منتهي الصلاحية', active: lifecycleStage === 'expired' },
                { id: 'suspended', label: '5. موقوف إدارياً', active: lifecycleStage === 'suspended' },
                { id: 'archived', label: '6. مؤرشف محفوظ', active: lifecycleStage === 'archived' }
              ].map((step) => (
                <div
                  key={step.id}
                  className={`p-2.5 rounded-xl border font-bold flex items-center justify-between ${
                    step.active
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                      : 'bg-[#0F1B23] border-[#334448] text-[#93A1AA]'
                  }`}
                >
                  <span>{step.label}</span>
                  {step.active && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#334448] space-y-2">
              <div className="text-[11px] font-black text-[#C5CDD2]">أحداث دورة الحياة المسجلة</div>
              {(shop.lifecycleHistory && shop.lifecycleHistory.length > 0) ? (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
                  {shop.lifecycleHistory.map((ev) => (
                    <div key={ev.id} className="p-2.5 rounded-xl bg-[#0F1B23] border border-[#334448] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-amber-300">{ev.fromStage} ← {ev.toStage}</span>
                        <span className="text-[10px] text-[#93A1AA] tabular-nums">{formatArDate(ev.timestamp)}</span>
                      </div>
                      <div className="text-[11px] text-[#C5CDD2]">{ev.reason}</div>
                      <div className="text-[10px] text-[#93A1AA]">بواسطة: {ev.actor}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#0F1B23] border border-[#334448] text-[11px] text-[#93A1AA]">
                  لا توجد انتقالات إضافية مسجلة بعد — سيتم توثيق كل تغيير في الحالة أو الأرشفة تلقائياً هنا.
                </div>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {/* TAB 2: SUBSCRIPTION & HISTORY */}
      {activeTab === 'subscription' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <SectionCard padding="lg" className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3">تحكم الاشتراك والباقة</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-[#22353E]">
                <span className="text-[#93A1AA]">الباقة الحالية</span>
                <strong className="text-amber-300">{shop.planName || planMeta?.name || shop.planId}</strong>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#22353E]">
                <span className="text-[#93A1AA]">تاريخ البداية</span>
                <span className="font-mono tabular-nums text-white">{shop.subscriptionStartDate}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#22353E]">
                <span className="text-[#93A1AA]">تاريخ الانتهاء</span>
                <span className="font-mono tabular-nums text-white">{shop.subscriptionEndDate}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#22353E]">
                <span className="text-[#93A1AA]">التجديد التلقائي</span>
                <StatusBadge tone={shop.autoRenew ? 'emerald' : 'neutral'} size="xs">
                  {shop.autoRenew ? 'مفعّل' : 'يدوي'}
                </StatusBadge>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#93A1AA]">الحصص المسموحة</span>
                <span className="tabular-nums text-white font-bold">
                  {shop.maxStaffAllowed || planMeta?.maxStaffDefault || 10} موظف ·{' '}
                  {shop.maxOrdersMonthly === 'unlimited' || planMeta?.maxOrdersDefault === 'unlimited'
                    ? 'طلبات مفتوحة'
                    : `${shop.maxOrdersMonthly || planMeta?.maxOrdersDefault || 50} طلب/شهر`}
                </span>
              </div>
            </div>

            {canManageSubscriptions && (
              <div className="pt-3 border-t border-[#334448] flex flex-wrap gap-2">
                <Button variant="luxury" size="sm" onClick={() => onOpenPlanModal(shop)}>
                  تغيير الباقة
                </Button>
                <Button variant="outline" size="sm" onClick={() => onExtendShop(shop.id, 30, 'تمديد سريع +30 يوم من ملف الورشة')}>
                  +30 يوم
                </Button>
                <Button variant="outline" size="sm" onClick={() => onExtendShop(shop.id, 365, 'تجديد سنوي +365 يوم من ملف الورشة')}>
                  +سنة كاملة
                </Button>
                <Button variant="outline" size="sm" onClick={() => onOpenCustomDays(shop)}>
                  تخصيص مدة / تاريخ
                </Button>
              </div>
            )}
          </SectionCard>

          <SectionCard padding="lg" className="lg:col-span-7 space-y-4">
            <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3">
              سجل تغييرات الاشتراك ({shop.subscriptionHistory?.length || 0})
            </h3>
            {(!shop.subscriptionHistory || shop.subscriptionHistory.length === 0) ? (
              <EmptyState
                icon={<Clock className="w-5 h-5 text-amber-400" />}
                title="لا توجد تعديلات سابقة مسجلة في تاريخ الاشتراك"
                description="كل عملية تغيير باقة أو تمديد أو تعديل تاريخ سيتم توثيقها هنا بالمنفّذ والسبب."
                className="!bg-[#0F1B23]"
              />
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1 text-xs">
                {shop.subscriptionHistory.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-[#0F1B23] border border-[#334448] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-black text-white">{item.action}</span>
                      <span className="text-[10px] font-mono text-[#93A1AA] tabular-nums">{formatArDate(item.timestamp)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#C5CDD2] tabular-nums">
                      {item.previousEndDate && item.newEndDate && (
                        <span>الانتهاء: {item.previousEndDate} ← <strong className="text-amber-300">{item.newEndDate}</strong></span>
                      )}
                      {item.previousPlanId && item.newPlanId && (
                        <span>· الباقة: {item.previousPlanId} ← <strong className="text-emerald-300">{item.newPlanId}</strong></span>
                      )}
                    </div>
                    {item.reason && (
                      <div className="text-[11px] text-[#93A1AA]">السبب: {item.reason}</div>
                    )}
                    <div className="text-[10px] text-amber-300/80">المنفّذ: {item.actor}</div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* TAB 3: MODULES & FEATURES */}
      {activeTab === 'modules' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SectionCard padding="lg" className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#334448] pb-3">
              <div>
                <h3 className="text-sm font-black text-white">وحدات التفصيل والمنتجات</h3>
                <p className="text-[11px] text-[#93A1AA] mt-0.5">التحكم بأنواع الملابس المفعّلة للورشة</p>
              </div>
              {canManageShopFeatures && (
                <Button variant="outline" size="sm" onClick={() => onOpenPermissionsModal(shop)}>
                  إعدادات متقدمة والحصص
                </Button>
              )}
            </div>
            <div className="space-y-2.5">
              {GARMENT_MODULE_ITEMS.map((mod) => {
                const enabled = Boolean(productTypesState[mod.key]);
                const diag = getAvailabilityReason(enabled);
                return (
                  <div key={mod.key} className="p-3 rounded-xl bg-[#0F1B23] border border-[#334448] flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-white">{mod.label}</span>
                        <StatusBadge tone={diag.ok ? 'emerald' : 'rose'} size="xs">
                          {diag.ok ? 'مفعّل' : 'غير متاح'}
                        </StatusBadge>
                      </div>
                      <p className="text-[11px] text-[#93A1AA]">{mod.desc}</p>
                      {!diag.ok && (
                        <p className="text-[10px] text-amber-300 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{diag.reason}</span>
                        </p>
                      )}
                    </div>
                    <Button
                      variant={enabled ? 'outline' : 'luxury'}
                      size="sm"
                      disabled={!canManageProductTypes || (mod.key === 'thobe' && enabled && !productTypesState.yalak && !productTypesState.shirt && !productTypesState.pants && !productTypesState.suit)}
                      onClick={() => {
                        const next = { ...productTypesState, [mod.key]: !enabled };
                        onUpdateProductTypes(shop.id, next);
                      }}
                    >
                      {enabled ? 'تعطيل' : 'تفعيل'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard padding="lg" className="space-y-4">
            <div className="border-b border-[#334448] pb-3">
              <h3 className="text-sm font-black text-white">مزايا النظام والخدمات</h3>
              <p className="text-[11px] text-[#93A1AA] mt-0.5">يُفرض الإيقاف على الواجهة والخادم مع بيان سبب عدم التوفر</p>
            </div>
            <div className="space-y-2.5">
              {PLATFORM_FEATURE_ITEMS.map((feat) => {
                const enabled = Boolean(featuresState[feat.key]);
                const diag = getAvailabilityReason(enabled);
                return (
                  <div key={String(feat.key)} className="p-3 rounded-xl bg-[#0F1B23] border border-[#334448] flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-white">{feat.label}</span>
                        <StatusBadge tone={diag.ok ? 'emerald' : 'rose'} size="xs">
                          {diag.ok ? 'متاحة' : 'موقوفة'}
                        </StatusBadge>
                      </div>
                      <p className="text-[11px] text-[#93A1AA]">{feat.desc}</p>
                      {!diag.ok && (
                        <p className="text-[10px] text-amber-300 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{diag.reason}</span>
                        </p>
                      )}
                    </div>
                    <Button
                      variant={enabled ? 'outline' : 'luxury'}
                      size="sm"
                      disabled={!canManageShopFeatures}
                      onClick={() => {
                        const next = { ...featuresState, [feat.key]: !enabled };
                        onUpdateShopFeatures(shop.id, next);
                      }}
                    >
                      {enabled ? 'تعطيل' : 'تفعيل'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        </div>
      )}

      {/* TAB 4: STAFF */}
      {activeTab === 'staff' && (
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <h3 className="text-sm font-black text-white">المستخدمون والموظفون المرتبطون بالورشة ({shopStaff.length})</h3>
            <span className="text-xs text-[#93A1AA] tabular-nums">
              الحد المسموح: {shop.maxStaffAllowed || planMeta?.maxStaffDefault || 10}
            </span>
          </div>
          {shopStaff.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5 text-amber-400" />}
              title="لا توجد حسابات موظفين مسجلة لهذه الورشة"
              className="!bg-[#0F1B23]"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {shopStaff.map((u) => (
                <div key={u.id} className="p-3.5 rounded-xl bg-[#0F1B23] border border-[#334448] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-black text-white flex items-center gap-2">
                      <span className="truncate">{u.name}</span>
                      <StatusBadge tone={u.isActive !== false ? 'emerald' : 'rose'} size="xs">
                        {u.isActive !== false ? 'نشط' : 'معلق'}
                      </StatusBadge>
                    </div>
                    <div className="text-[11px] text-[#93A1AA] mt-1 font-mono">
                      @{u.username} · {u.role === 'owner' ? 'مالك الورشة' : u.role === 'tailor' ? 'خياط' : 'استقبال'}
                    </div>
                  </div>
                  <span dir="ltr" className="text-[11px] font-mono tabular-nums text-[#C5CDD2] shrink-0">
                    {u.phone || '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      {/* TAB 5: SUPPORT TICKETS */}
      {activeTab === 'support' && (
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <h3 className="text-sm font-black text-white">تذاكر الدعم المرتبطة بالورشة ({shopTickets.length})</h3>
            {canManageSupport && (
              <Button
                variant="luxury"
                size="sm"
                onClick={() => setIsQuickTicketOpen(true)}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                فتح تذكرة للورشة
              </Button>
            )}
          </div>
          {shopTickets.length === 0 ? (
            <EmptyState
              icon={<LifeBuoy className="w-5 h-5 text-amber-400" />}
              title="لا توجد تذاكر دعم مفتوحة لهذه الورشة"
              description="يمكنك فتح تذكرة متابعة فنية أو مالية وربطها مباشرة بملف الورشة."
              className="!bg-[#0F1B23]"
            />
          ) : (
            <div className="space-y-2.5 text-xs">
              {shopTickets.map((t) => (
                <div key={t.id} className="p-3.5 rounded-xl bg-[#0F1B23] border border-[#334448] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] text-amber-300">{t.ticketNumber || t.id}</span>
                      <span className="font-black text-white">{t.subject}</span>
                      <StatusBadge
                        tone={t.status === 'resolved' || t.status === 'closed' ? 'emerald' : t.priority === 'urgent' ? 'rose' : 'amber'}
                        size="xs"
                      >
                        {t.status === 'open' ? 'مفتوحة' : t.status === 'in_progress' ? 'قيد المعالجة' : t.status === 'waiting_shop' ? 'بانتظار الورشة' : t.status === 'resolved' ? 'تم الحل' : 'مغلقة'}
                      </StatusBadge>
                    </div>
                    <p className="text-[11px] text-[#93A1AA] line-clamp-1">{t.description || '—'}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => onJumpToSupportTicket(t.id)}>
                    فتح في مركز الدعم
                  </Button>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      {/* TAB 6: AUDIT & DATA FOOTPRINT */}
      {activeTab === 'audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <SectionCard padding="lg" className="lg:col-span-8 space-y-4">
            <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3">
              سجل العمليات والتدقيق الخاص بالورشة ({shopLogs.length})
            </h3>
            {shopLogs.length === 0 ? (
              <EmptyState
                icon={<History className="w-5 h-5 text-amber-400" />}
                title="لا توجد عمليات إدارية مسجلة لهذه الورشة بعد"
                className="!bg-[#0F1B23]"
              />
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1 text-xs">
                {shopLogs.map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-[#0F1B23] border border-[#334448] space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-amber-300">{log.action}</span>
                      <span dir="ltr" className="text-[10px] font-mono text-[#93A1AA] tabular-nums">{log.timestamp}</span>
                    </div>
                    {log.details && <div className="text-[11px] text-[#C5CDD2] leading-relaxed">{log.details}</div>}
                    {log.adminUser && <div className="text-[10px] text-[#93A1AA]">المنفّذ: {log.adminUser}</div>}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard padding="lg" className="lg:col-span-4 space-y-4">
            <h3 className="text-sm font-black text-white border-b border-[#334448] pb-3">إدارة البيانات والإجراءات الحساسة</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-[#22353E]">
                <span className="text-[#93A1AA]">إجمالي الطلبات</span>
                <strong className="tabular-nums text-white">{liveStats.ordersCount}</strong>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#22353E]">
                <span className="text-[#93A1AA]">العملاء المسجلون</span>
                <strong className="tabular-nums text-white">{liveStats.clientsCount}</strong>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[#93A1AA]">أصناف الأقمشة</span>
                <strong className="tabular-nums text-white">{liveStats.fabricsCount}</strong>
              </div>
            </div>

            <div className="pt-2 border-t border-[#334448] space-y-2">
              {canExportBackups && (
                <Button
                  variant="outline"
                  size="sm"
                  fullWidth
                  onClick={() => onExportSingleShop(shop)}
                  leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
                >
                  تصدير نسخة احتياطية للورشة (JSON)
                </Button>
              )}
              {canDeleteWorkshops && (
                <Button
                  variant="danger"
                  size="sm"
                  fullWidth
                  onClick={() => onDeleteShop(shop.id, shop.name)}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  حذف الورشة نهائياً (غير قابل للاسترجاع)
                </Button>
              )}
              {!canDeleteWorkshops && (
                <div className="text-[11px] text-[#93A1AA] flex items-center gap-1.5 pt-1">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>الحذف النهائي محصور بصلاحية DELETE_WORKSHOPS</span>
                </div>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {/* Safe Archive Modal */}
      <ModalShell
        isOpen={isArchiveModalOpen}
        onClose={() => setIsArchiveModalOpen(false)}
        title={`أرشفة آمنة للورشة: ${shop.name}`}
        subtitle="إيقاف الدخول ومنع العمليات مع الاحتفاظ الكامل بالسجلات التاريخية والمالية وإمكانية الاستعادة لاحقاً"
        icon={<Archive className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-4 sm:p-6 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="md" onClick={() => setIsArchiveModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-archive-shop-form"
              variant="luxury"
              size="md"
              loading={isArchiving}
              leftIcon={<ShieldCheck className="w-4 h-4" />}
            >
              تأكيد الأرشفة الآمنة
            </Button>
          </div>
        }
      >
        <form id="kh-archive-shop-form" onSubmit={(e) => void handleArchiveConfirm(e)} className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 text-amber-200 leading-relaxed">
            الأرشفة الآمنة أفضل من الحذف النهائي: سيتم تعطيل دخول كافة حسابات الورشة فوراً، وإبقاؤها قابلة للاستعادة في أي وقت دون فقدان الطلبات أو القيود المالية.
          </div>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1.5">سبب الأرشفة (إلزامي للتدقيق) *</label>
            <textarea
              rows={3}
              required
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
              placeholder="مثال: بناءً على طلب مالك الورشة بإيقاف النشاط موسمياً..."
              className="kh-input resize-none"
            />
          </div>
        </form>
      </ModalShell>

      {/* Quick Create Support Ticket Modal */}
      <ModalShell
        isOpen={isQuickTicketOpen}
        onClose={() => setIsQuickTicketOpen(false)}
        title={`فتح تذكرة دعم للورشة: ${shop.name}`}
        icon={<LifeBuoy className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-4 sm:p-6 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="md" onClick={() => setIsQuickTicketOpen(false)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-quick-ticket-form"
              variant="luxury"
              size="md"
              loading={isCreatingTicket}
            >
              إنشاء التذكرة
            </Button>
          </div>
        }
      >
        <form id="kh-quick-ticket-form" onSubmit={(e) => void handleQuickCreateTicket(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">عنوان المشكلة أو الطلب *</label>
            <input
              type="text"
              required
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder="مثال: استفسار حول تفعيل وحدة البدل أو تجديد الباقة"
              className="kh-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">التصنيف</label>
              <Select
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value as SupportTicket['category'])}
                className="kh-input"
              >
                <option value="technical">فني / تشغيل</option>
                <option value="subscription">اشتراك وتجديد</option>
                <option value="billing">فوترة ومدفوعات</option>
                <option value="measurements">مقاسات وتفصيل</option>
                <option value="inventory">مخزون وأقمشة</option>
                <option value="other">استفسار عام</option>
              </Select>
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">الأولوية</label>
              <Select
                value={ticketPriority}
                onChange={(e) => setTicketPriority(e.target.value as SupportTicket['priority'])}
                className="kh-input"
              >
                <option value="low">منخفضة</option>
                <option value="medium">متوسطة</option>
                <option value="high">عالية</option>
                <option value="urgent">عاجلة</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">التفاصيل</label>
            <textarea
              rows={3}
              value={ticketDescription}
              onChange={(e) => setTicketDescription(e.target.value)}
              placeholder="وصف واضح للحالة..."
              className="kh-input resize-none"
            />
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
