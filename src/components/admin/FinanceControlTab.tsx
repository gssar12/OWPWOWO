import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Plus,
  Download,
  RefreshCw,
  CreditCard,
  CheckCircle2,
  Clock,
  Tag,
  Edit2,
  Layers
} from 'lucide-react';
import type {
  FinanceLedgerEntry,
  FinancePaymentStatus,
  FinanceEntryType,
  PlatformPlanConfig,
  TailorShop
} from '../../types';
import {
  createFinanceLedgerEntryApi,
  updateFinanceLedgerStatusApi,
  createPlatformPlanApi,
  updatePlatformPlanApi
} from '../../services/adminControlApi';
import {
  Button,
  EmptyState,
  FilterToolbar,
  ModalShell,
  SectionCard,
  SegmentedTabs,
  Select,
  StatCard,
  StatusBadge
} from '../ui/DesignSystem';
import { AdminPageHeader } from './AdminUiPrimitives';

interface FinanceControlTabProps {
  shops: TailorShop[];
  ledgerEntries: FinanceLedgerEntry[];
  plans: PlatformPlanConfig[];
  estimatedMRR: number;
  canManageFinance: boolean;
  canManageSubscriptions: boolean;
  isLoading: boolean;
  onRefresh: () => void;
  onLedgerUpserted: (entry: FinanceLedgerEntry) => void;
  onPlanUpserted: (plan: PlatformPlanConfig) => void;
  showToast: (msg: string) => void;
}

const ENTRY_TYPE_LABELS: Record<FinanceEntryType, string> = {
  subscription: 'اشتراك جديد',
  renewal: 'تجديد اشتراك',
  upgrade: 'ترقية باقة',
  manual_invoice: 'فاتورة يدوية',
  discount: 'خصم / استثناء',
  refund: 'استرداد مبلغ'
};

const ENTRY_STATUS_META: Record<FinancePaymentStatus, { label: string; tone: 'emerald' | 'amber' | 'sky' | 'neutral' }> = {
  confirmed: { label: 'محصّل مؤكد', tone: 'emerald' },
  pending: { label: 'مستحق قيد التحصيل', tone: 'amber' },
  expected: { label: 'متوقع مستقبلياً', tone: 'sky' },
  cancelled: { label: 'ملغى', tone: 'neutral' }
};

const PAYMENT_METHOD_LABELS: Record<FinanceLedgerEntry['paymentMethod'], string> = {
  bank_transfer: 'تحويل بنكي',
  mada: 'مدى / بطاقة',
  cash: 'نقدي',
  stc_pay: 'STC Pay',
  manual: 'تسوية يدوية'
};

export const FinanceControlTab: React.FC<FinanceControlTabProps> = ({
  shops,
  ledgerEntries,
  plans,
  estimatedMRR,
  canManageFinance,
  canManageSubscriptions,
  isLoading,
  onRefresh,
  onLedgerUpserted,
  onPlanUpserted,
  showToast
}) => {
  const [subTab, setSubTab] = useState<'ledger' | 'plans'>('ledger');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FinancePaymentStatus>('all');

  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [entryShopId, setEntryShopId] = useState('');
  const [entryType, setEntryType] = useState<FinanceEntryType>('subscription');
  const [entryStatus, setEntryStatus] = useState<FinancePaymentStatus>('confirmed');
  const [entryGrossAmount, setEntryGrossAmount] = useState('150');
  const [entryDiscount, setEntryDiscount] = useState('0');
  const [entryMethod, setEntryMethod] = useState<FinanceLedgerEntry['paymentMethod']>('bank_transfer');
  const [entryRef, setEntryRef] = useState('');
  const [entryReason, setEntryReason] = useState('');
  const [isSavingEntry, setIsSavingEntry] = useState(false);

  const [editingPlan, setEditingPlan] = useState<PlatformPlanConfig | null>(null);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planName, setPlanName] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [planPrice, setPlanPrice] = useState('150');
  const [planMonthlyEq, setPlanMonthlyEq] = useState('150');
  const [planDurationDays, setPlanDurationDays] = useState('30');
  const [planTrialDays, setPlanTrialDays] = useState('7');
  const [planMaxStaff, setPlanMaxStaff] = useState('10');
  const [planMaxOrders, setPlanMaxOrders] = useState('unlimited');
  const [planIsActive, setPlanIsActive] = useState(true);
  const [isSavingPlan, setIsSavingPlan] = useState(false);

  const financeSummary = useMemo(() => {
    let confirmedCollected = 0;
    let pendingDue = 0;
    let totalDiscounts = 0;
    let refundedTotal = 0;
    ledgerEntries.forEach((e) => {
      if (e.paymentStatus === 'confirmed') confirmedCollected += e.netAmount;
      if (e.paymentStatus === 'pending') pendingDue += e.netAmount;
      if (e.type === 'refund') refundedTotal += e.netAmount;
      if (e.paymentStatus !== 'cancelled') totalDiscounts += e.discountAmount;
    });
    return { confirmedCollected, pendingDue, totalDiscounts, refundedTotal };
  }, [ledgerEntries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledgerEntries.filter((e) => {
      if (statusFilter !== 'all' && e.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        e.invoiceNumber.toLowerCase().includes(q) ||
        e.workshopName.toLowerCase().includes(q) ||
        (e.referenceCode || '').toLowerCase().includes(q) ||
        (e.reason || '').toLowerCase().includes(q)
      );
    });
  }, [ledgerEntries, search, statusFilter]);

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetShop = shops.find((s) => s.id === entryShopId);
    if (!targetShop) {
      showToast('يرجى اختيار الورشة المرتبطة بالقيد المالي.');
      return;
    }
    const gross = Math.max(0, Number(entryGrossAmount) || 0);
    const disc = Math.max(0, Number(entryDiscount) || 0);
    setIsSavingEntry(true);
    const res = await createFinanceLedgerEntryApi({
      workshopId: targetShop.id,
      workshopName: targetShop.name,
      planId: targetShop.planId,
      planName: targetShop.planName || targetShop.planId,
      type: entryType,
      paymentStatus: entryStatus,
      grossAmount: gross,
      discountAmount: disc,
      paymentMethod: entryMethod,
      periodLabel: new Date().toISOString().slice(0, 7),
      reason: entryReason.trim() || ENTRY_TYPE_LABELS[entryType],
      referenceCode: entryRef.trim() || undefined
    });
    setIsSavingEntry(false);
    if (res.success && res.data) {
      onLedgerUpserted(res.data);
      setIsEntryModalOpen(false);
      setEntryRef('');
      setEntryReason('');
      showToast('تم تسجيل القيد المالي وتوثيقه بنجاح.');
    } else {
      showToast(res.error || 'تعذر تسجيل القيد المالي.');
    }
  };

  const handleTransitionStatus = async (entryId: string, nextStatus: FinancePaymentStatus) => {
    const res = await updateFinanceLedgerStatusApi(entryId, nextStatus);
    if (res.success && res.data) {
      onLedgerUpserted(res.data);
      showToast('تم تحديث حالة القيد المالي بنجاح.');
    } else {
      showToast(res.error || 'تعذر تحديث حالة القيد.');
    }
  };

  const handleExportCsv = () => {
    const headers = ['رقم الفاتورة', 'التاريخ', 'الورشة', 'النوع', 'الحالة', 'الإجمالي', 'الخصم', 'الصافي', 'الوسيلة', 'المرجع', 'السبب'];
    const rows = filteredEntries.map((e) => [
      e.invoiceNumber,
      e.recordedAt,
      e.workshopName,
      ENTRY_TYPE_LABELS[e.type],
      ENTRY_STATUS_META[e.paymentStatus].label,
      e.grossAmount,
      e.discountAmount,
      e.netAmount,
      PAYMENT_METHOD_LABELS[e.paymentMethod] || e.paymentMethod,
      e.referenceCode || '',
      (e.reason || '').replace(/[\n\r,]/g, ' ')
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ghurza_finance_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`تم تصدير (${filteredEntries.length}) قيد مالي إلى CSV.`);
  };

  const openPlanEditor = (plan: PlatformPlanConfig | null) => {
    setEditingPlan(plan);
    if (plan) {
      setPlanName(plan.name);
      setPlanDescription(plan.description);
      setPlanPrice(String(plan.price));
      setPlanMonthlyEq(String(plan.monthlyEquivalent));
      setPlanDurationDays(String(plan.durationDays));
      setPlanTrialDays(String(plan.trialDays));
      setPlanMaxStaff(String(plan.maxStaff));
      setPlanMaxOrders(plan.maxOrdersMonthly === 'unlimited' ? 'unlimited' : String(plan.maxOrdersMonthly));
      setPlanIsActive(plan.isActive);
    } else {
      setPlanName('');
      setPlanDescription('');
      setPlanPrice('199');
      setPlanMonthlyEq('199');
      setPlanDurationDays('30');
      setPlanTrialDays('7');
      setPlanMaxStaff('15');
      setPlanMaxOrders('unlimited');
      setPlanIsActive(true);
    }
    setIsPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planName.trim()) {
      showToast('يرجى إدخال اسم الباقة.');
      return;
    }
    const maxOrdersVal = planMaxOrders.trim().toLowerCase() === 'unlimited'
      ? ('unlimited' as const)
      : Math.max(1, Number(planMaxOrders) || 50);
    const payload: Partial<PlatformPlanConfig> & { name: string } = {
      name: planName.trim(),
      description: planDescription.trim(),
      price: Math.max(0, Number(planPrice) || 0),
      monthlyEquivalent: Math.max(0, Number(planMonthlyEq) || 0),
      durationDays: Math.max(1, Number(planDurationDays) || 30),
      trialDays: Math.max(0, Number(planTrialDays) || 0),
      maxStaff: Math.max(1, Number(planMaxStaff) || 5),
      maxOrdersMonthly: maxOrdersVal,
      isActive: planIsActive
    };
    setIsSavingPlan(true);
    const res = editingPlan
      ? await updatePlatformPlanApi(editingPlan.id, payload)
      : await createPlatformPlanApi(payload);
    setIsSavingPlan(false);
    if (res.success && res.data) {
      onPlanUpserted(res.data);
      setIsPlanModalOpen(false);
      showToast(editingPlan ? `تم تحديث الباقة "${res.data.name}"` : `تم إنشاء الباقة "${res.data.name}" بنجاح`);
    } else {
      showToast(res.error || 'تعذر حفظ الباقة على الخادم.');
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<Wallet className="w-5 h-5" />}
        title="المالية والباقات"
        description="متابعة الإيرادات المحصّلة والمستحقة والمتوقعة (MRR)، توثيق الفواتير، وإدارة كتالوج الباقات."
        secondaryActions={
          <>
            <Button variant="outline" size="sm" loading={isLoading} onClick={onRefresh} leftIcon={<RefreshCw className="w-3.5 h-3.5 text-sky-400" />}>
              تحديث
            </Button>
            {subTab === 'ledger' && (
              <Button variant="outline" size="sm" onClick={handleExportCsv} leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}>
                تصدير CSV
              </Button>
            )}
          </>
        }
        primaryAction={
          subTab === 'ledger' && canManageFinance ? (
            <Button
              variant="luxury"
              size="sm"
              onClick={() => {
                if (!entryShopId && shops[0]) setEntryShopId(shops[0].id);
                setIsEntryModalOpen(true);
              }}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              تسجيل دفعة / فاتورة
            </Button>
          ) : subTab === 'plans' && canManageSubscriptions ? (
            <Button variant="luxury" size="sm" onClick={() => openPlanEditor(null)} leftIcon={<Plus className="w-4 h-4" />}>
              إضافة باقة جديدة
            </Button>
          ) : undefined
        }
        bottomSlot={
          <SegmentedTabs<'ledger' | 'plans'>
            size="sm"
            value={subTab}
            onChange={setSubTab}
            items={[
              { id: 'ledger', label: 'السجل المالي والإيرادات', icon: <Wallet className="w-3.5 h-3.5" />, count: ledgerEntries.length || undefined },
              { id: 'plans', label: 'كتالوج الباقات الديناميكي', icon: <Layers className="w-3.5 h-3.5" />, count: plans.length || undefined }
            ]}
          />
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="إيراد محصّل ومؤكد فعلياً"
          value={<span className="tabular-nums text-emerald-400">{financeSummary.confirmedCollected.toLocaleString()} ر.س</span>}
          tone="emerald"
          icon={<CheckCircle2 className="w-4 h-4" />}
          hint="دفعات اشتراك مؤكدة في السجل المالي"
        />
        <StatCard
          label="فواتير مستحقة قيد التحصيل"
          value={<span className="tabular-nums text-amber-300">{financeSummary.pendingDue.toLocaleString()} ر.س</span>}
          tone="amber"
          icon={<Clock className="w-4 h-4" />}
          hint="بانتظار تأكيد السداد والتحصيل"
        />
        <StatCard
          label="الإيراد الشهري المتوقع (MRR)"
          value={<span className="tabular-nums text-sky-300">{estimatedMRR.toLocaleString()} ر.س</span>}
          tone="sky"
          icon={<CreditCard className="w-4 h-4" />}
          hint="تقديري بناءً على الاشتراكات المدفوعة السارية"
        />
        <StatCard
          label="إجمالي الخصومات والاستردادات"
          value={<span className="tabular-nums text-rose-300">{(financeSummary.totalDiscounts + financeSummary.refundedTotal).toLocaleString()} ر.س</span>}
          tone="rose"
          icon={<Tag className="w-4 h-4" />}
          hint={`خصومات: ${financeSummary.totalDiscounts.toLocaleString()} · مسترد: ${financeSummary.refundedTotal.toLocaleString()}`}
        />
      </div>

      {subTab === 'ledger' ? (
        <>
          <FilterToolbar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="ابحث باسم الورشة، رقم الفاتورة، رقم المرجع، أو السبب..."
            rightSlot={
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="kh-input !w-auto text-xs"
              >
                <option value="all">كافة الحالات ({ledgerEntries.length})</option>
                <option value="confirmed">محصّل مؤكد</option>
                <option value="pending">قيد التحصيل</option>
                <option value="expected">متوقع مستقبلياً</option>
                <option value="cancelled">ملغى</option>
              </Select>
            }
          />

          {filteredEntries.length === 0 ? (
            <SectionCard padding="lg">
              <EmptyState
                icon={<Wallet className="w-6 h-6 text-amber-400" />}
                title="لا توجد قيود مالية مسجلة بعد"
                description="سجّل دفعة اشتراك أو فاتورة يدوية للبدء في تتبع الإيراد المحصّل المؤكد والمستحقات."
              />
            </SectionCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredEntries.map((entry) => {
                const st = ENTRY_STATUS_META[entry.paymentStatus];
                return (
                  <SectionCard key={entry.id} padding="md" className="flex flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-sm text-amber-300 truncate">{entry.invoiceNumber}</div>
                        <div className="font-black text-white text-sm truncate mt-0.5">{entry.workshopName}</div>
                        {entry.referenceCode && (
                          <div className="text-[10px] text-[#93A1AA] font-mono">مرجع: {entry.referenceCode}</div>
                        )}
                      </div>
                      <StatusBadge tone={st.tone} size="xs" className="shrink-0">{st.label}</StatusBadge>
                    </div>

                    <div className="rounded-xl bg-[#0F1B23] border border-[#283B45] p-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[#C5CDD2]">{ENTRY_TYPE_LABELS[entry.type]}</div>
                        <div className="text-[10px] text-[#93A1AA] truncate">
                          {PAYMENT_METHOD_LABELS[entry.paymentMethod] || entry.paymentMethod}
                          {entry.reason ? ` · ${entry.reason}` : ''}
                        </div>
                      </div>
                      <div className="text-left tabular-nums shrink-0">
                        <div className="font-black text-sm text-emerald-400">{entry.netAmount.toLocaleString()} ر.س</div>
                        {entry.discountAmount > 0 && (
                          <div className="text-[10px] text-amber-300">خصم {entry.discountAmount.toLocaleString()}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#22353E] text-[11px]">
                      <span className="text-[#93A1AA] font-mono tabular-nums">{entry.recordedAt.slice(0, 10)}</span>
                      {canManageFinance && (
                        <div className="flex items-center gap-1.5">
                          {(entry.paymentStatus === 'pending' || entry.paymentStatus === 'expected') && (
                            <Button variant="outline" size="sm" onClick={() => void handleTransitionStatus(entry.id, 'confirmed')}>
                              تأكيد التحصيل
                            </Button>
                          )}
                          {entry.paymentStatus !== 'cancelled' && (
                            <Button variant="outline" size="sm" onClick={() => void handleTransitionStatus(entry.id, 'cancelled')}>
                              إلغاء
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </SectionCard>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {plans.map((plan) => (
            <SectionCard key={plan.id} padding="md" className="flex flex-col justify-between gap-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-base text-white">{plan.name}</span>
                    {plan.isSystemDefault && <StatusBadge tone="amber" size="xs">أساسية</StatusBadge>}
                  </div>
                  <span className="text-[10px] font-mono text-[#93A1AA]">{plan.id}</span>
                </div>
                <StatusBadge tone={plan.isActive ? 'emerald' : 'neutral'} size="xs" className="shrink-0">
                  {plan.isActive ? 'نشطة' : 'معطلة'}
                </StatusBadge>
              </div>

              <div className="text-xs text-[#93A1AA] line-clamp-2">
                {plan.description || '—'}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0F1B23] border border-[#283B45] p-3 text-xs tabular-nums">
                <div>
                  <div className="text-[10px] text-[#93A1AA]">السعر الإجمالي</div>
                  <div className="font-black text-sm text-emerald-400">{plan.price.toLocaleString()} ر.س</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#93A1AA]">المكافئ الشهري</div>
                  <div className="font-bold text-white">{plan.monthlyEquivalent.toLocaleString()} ر.س/شهر</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#93A1AA]">المدة / التجربة</div>
                  <div className="font-bold text-amber-300">{plan.durationDays} يوم / {plan.trialDays} ي تجربة</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#93A1AA]">الحدود</div>
                  <div className="text-[#C5CDD2]">{plan.maxStaff} موظف · {plan.maxOrdersMonthly === 'unlimited' ? 'مفتوحة' : `${plan.maxOrdersMonthly} طلب`}</div>
                </div>
              </div>

              {canManageSubscriptions && (
                <div className="pt-1 border-t border-[#22343E] flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openPlanEditor(plan)}
                    leftIcon={<Edit2 className="w-3.5 h-3.5 text-amber-400" />}
                    className="w-full"
                  >
                    تعديل الباقة
                  </Button>
                </div>
              )}
            </SectionCard>
          ))}
        </div>
      )}

      <ModalShell
        isOpen={isEntryModalOpen}
        onClose={() => setIsEntryModalOpen(false)}
        title="تسجيل قيد مالي / دفعة اشتراك"
        icon={<Wallet className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-4 sm:p-6 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="md" onClick={() => setIsEntryModalOpen(false)}>إلغاء</Button>
            <Button type="submit" form="kh-new-finance-entry" variant="luxury" size="md" loading={isSavingEntry}>
              حفظ القيد المالي
            </Button>
          </div>
        }
      >
        <form id="kh-new-finance-entry" onSubmit={(e) => void handleSaveEntry(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">الورشة *</label>
            <Select value={entryShopId} onChange={(e) => setEntryShopId(e.target.value)} className="kh-input" required>
              <option value="">اختر الورشة...</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.planName || s.planId})</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">نوع القيد</label>
              <Select value={entryType} onChange={(e) => setEntryType(e.target.value as FinanceEntryType)} className="kh-input">
                <option value="subscription">اشتراك جديد</option>
                <option value="renewal">تجديد اشتراك</option>
                <option value="upgrade">ترقية باقة</option>
                <option value="manual_invoice">فاتورة يدوية</option>
                <option value="discount">خصم / استثناء</option>
                <option value="refund">استرداد مبلغ</option>
              </Select>
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">حالة التحصيل</label>
              <Select value={entryStatus} onChange={(e) => setEntryStatus(e.target.value as FinancePaymentStatus)} className="kh-input">
                <option value="confirmed">محصّل مؤكد</option>
                <option value="pending">مستحق قيد التحصيل</option>
                <option value="expected">متوقع مستقبلياً</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">المبلغ الإجمالي (ر.س) *</label>
              <input type="number" min="0" step="0.01" required value={entryGrossAmount} onChange={(e) => setEntryGrossAmount(e.target.value)} className="kh-input font-mono" />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">قيمة الخصم (ر.س)</label>
              <input type="number" min="0" step="0.01" value={entryDiscount} onChange={(e) => setEntryDiscount(e.target.value)} className="kh-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">وسيلة الدفع</label>
              <Select value={entryMethod} onChange={(e) => setEntryMethod(e.target.value as FinanceLedgerEntry['paymentMethod'])} className="kh-input">
                <option value="bank_transfer">تحويل بنكي</option>
                <option value="mada">مدى / بطاقة</option>
                <option value="stc_pay">STC Pay</option>
                <option value="cash">نقدي</option>
                <option value="manual">تسوية يدوية</option>
              </Select>
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">رقم المرجع / الإيصال</label>
              <input type="text" value={entryRef} onChange={(e) => setEntryRef(e.target.value)} placeholder="اختياري..." className="kh-input font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">البيان والسبب المحاسبي</label>
            <textarea rows={2} value={entryReason} onChange={(e) => setEntryReason(e.target.value)} className="kh-input resize-none" />
          </div>
        </form>
      </ModalShell>

      <ModalShell
        isOpen={isPlanModalOpen}
        onClose={() => setIsPlanModalOpen(false)}
        title={editingPlan ? `تعديل الباقة: ${editingPlan.name}` : 'إنشاء باقة اشتراك جديدة'}
        icon={<Layers className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-4 sm:p-6 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="md" onClick={() => setIsPlanModalOpen(false)}>إلغاء</Button>
            <Button type="submit" form="kh-plan-editor-form" variant="luxury" size="md" loading={isSavingPlan}>
              حفظ الباقة
            </Button>
          </div>
        }
      >
        <form id="kh-plan-editor-form" onSubmit={(e) => void handleSavePlan(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">اسم الباقة *</label>
            <input type="text" required value={planName} onChange={(e) => setPlanName(e.target.value)} className="kh-input" />
          </div>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">وصف الباقة</label>
            <textarea rows={2} value={planDescription} onChange={(e) => setPlanDescription(e.target.value)} className="kh-input resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">السعر الإجمالي (ر.س)</label>
              <input type="number" min="0" value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} className="kh-input font-mono" />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">المكافئ الشهري (ر.س)</label>
              <input type="number" min="0" value={planMonthlyEq} onChange={(e) => setPlanMonthlyEq(e.target.value)} className="kh-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">مدة الاشتراك (أيام)</label>
              <input type="number" min="1" value={planDurationDays} onChange={(e) => setPlanDurationDays(e.target.value)} className="kh-input font-mono" />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">فترة التجربة (أيام)</label>
              <input type="number" min="0" value={planTrialDays} onChange={(e) => setPlanTrialDays(e.target.value)} className="kh-input font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">حد الموظفين الافتراضي</label>
              <input type="number" min="1" value={planMaxStaff} onChange={(e) => setPlanMaxStaff(e.target.value)} className="kh-input font-mono" />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">حد الطلبات الشهرية (أو unlimited)</label>
              <input type="text" value={planMaxOrders} onChange={(e) => setPlanMaxOrders(e.target.value)} className="kh-input font-mono" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={planIsActive} onChange={(e) => setPlanIsActive(e.target.checked)} className="accent-amber-500" />
              <span className="font-bold text-white">باقة نشطة ومتاحة للتعيين</span>
            </label>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
