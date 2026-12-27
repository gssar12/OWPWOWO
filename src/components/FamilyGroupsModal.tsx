import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Image as ImageIcon,
  Layers,
  Plus,
  Search,
  Trash2,
  Users,
  ArrowRight,
  Edit3,
} from 'lucide-react';
import { Order, OrderStatus, TailorShop } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import {
  FAMILY_GROUPS_CHANGE_EVENT,
  FAMILY_OCCASION_LABELS,
  FamilyGroupOccasion,
  FamilyOrderGroup,
  buildFamilyGroupWhatsAppSummary,
  computeFamilyGroupSummary,
  deleteFamilyGroup,
  generateFamilyGroupInvoicePng,
  getFamilyGroups,
  upsertFamilyGroup,
} from '../utils/familyGroupStorage';
import { getCurrencySymbol } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';
import { FamilyThreeThobesSVG } from './ui/GhurzahAestheticArt';
import { playAtelierSound } from '../utils/atelierAudio';
import { toast } from './ui/ToastNotification';

interface FamilyGroupsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop;
  activeBranchId?: string;
  orders: Order[];
  onViewOrder?: (order: Order) => void;
  onBatchUpdateOrderStatus?: (orderIds: string[], status: OrderStatus) => void;
}

export const FamilyGroupsModal: React.FC<FamilyGroupsModalProps> = ({
  isOpen,
  onClose,
  shop,
  activeBranchId,
  orders,
  onViewOrder,
  onBatchUpdateOrderStatus,
}) => {
  const [groups, setGroups] = useState<FamilyOrderGroup[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'form' | 'detail'>('list');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState<FamilyGroupOccasion>('wedding');
  const [leadClientName, setLeadClientName] = useState('');
  const [leadClientPhone, setLeadClientPhone] = useState('');
  const [targetDeliveryDate, setTargetDeliveryDate] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [orderSearch, setOrderSearch] = useState('');

  const currency = getCurrencySymbol();

  const reload = () => {
    setGroups(getFamilyGroups(shop.id));
  };

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteId(null);
      return;
    }
    reload();
  }, [isOpen, shop.id]);

  useEffect(() => {
    const onChange = () => reload();
    window.addEventListener(FAMILY_GROUPS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(FAMILY_GROUPS_CHANGE_EVENT, onChange);
  }, [shop.id]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  const selectableOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders
      .filter((o) => o.status !== 'cancelled')
      .filter((o) => {
        if (!q) return true;
        return (
          (o.orderNumber || '').toLowerCase().includes(q) ||
          (o.clientName || '').toLowerCase().includes(q) ||
          (o.clientPhone || '').toLowerCase().includes(q) ||
          (o.garmentType || '').toLowerCase().includes(q)
        );
      });
  }, [orders, orderSearch]);

  const openCreateForm = () => {
    setEditingId(undefined);
    setName('');
    setOccasion('wedding');
    setLeadClientName('');
    setLeadClientPhone('');
    setTargetDeliveryDate('');
    setDiscountAmount('');
    setNotes('');
    setSelectedOrderIds([]);
    setOrderSearch('');
    setViewMode('form');
  };

  const openEditForm = (group: FamilyOrderGroup) => {
    setEditingId(group.id);
    setName(group.name);
    setOccasion(group.occasion);
    setLeadClientName(group.leadClientName);
    setLeadClientPhone(group.leadClientPhone || '');
    setTargetDeliveryDate(group.targetDeliveryDate || '');
    setDiscountAmount(group.discountAmount ? String(group.discountAmount) : '');
    setNotes(group.notes || '');
    setSelectedOrderIds(group.orderIds);
    setOrderSearch('');
    setViewMode('form');
  };

  const toggleOrderSelection = (orderId: string) => {
    playAtelierSound('softTap');
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleSaveGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('يرجى إدخال اسم المجموعة أو العائلة');
      return;
    }
    if (!leadClientName.trim()) {
      toast.error('يرجى إدخال اسم مسؤول المجموعة');
      return;
    }
    if (selectedOrderIds.length === 0) {
      toast.error('اختر طلباً واحداً على الأقل لربطه بالمجموعة');
      return;
    }

    playAtelierSound('goldCelebrate');
    const saved = upsertFamilyGroup(shop.id, {
      id: editingId,
      branchId: activeBranchId && activeBranchId !== 'all' ? activeBranchId : undefined,
      name,
      occasion,
      leadClientName,
      leadClientPhone,
      targetDeliveryDate,
      discountAmount: Number(discountAmount || 0),
      notes,
      orderIds: selectedOrderIds,
    });
    setGroups(getFamilyGroups(shop.id));
    setSelectedGroupId(saved.id);
    setViewMode('detail');
    toast.success(
      editingId ? 'تم تحديث بيانات المجموعة' : 'تم إنشاء مجموعة الطلبات بنجاح',
      `${saved.name} (${saved.orderIds.length} طلبات)`
    );
  };

  const handleDelete = (group: FamilyOrderGroup) => {
    playAtelierSound('snip');
    const next = deleteFamilyGroup(shop.id, group.id);
    setGroups(next);
    setConfirmDeleteId(null);
    if (selectedGroupId === group.id) {
      setSelectedGroupId(null);
      setViewMode('list');
    }
    toast.info('تم حذف المجموعة وفك ارتباط الطلبات', 'الطلبات الأصلية ما زالت محفوظة بالكامل');
  };

  const handleCopyWhatsApp = async (group: FamilyOrderGroup) => {
    const text = buildFamilyGroupWhatsAppSummary(group, orders, shop);
    try {
      await navigator.clipboard.writeText(text);
      playAtelierSound('goldCelebrate');
      toast.success('تم نسخ ملخص المجموعة لواتساب');
    } catch {
      toast.info('تعذر النسخ التلقائي');
    }
  };

  const handleExportGroupPng = async (group: FamilyOrderGroup) => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    try {
      const { dataUrl, blob } = await generateFamilyGroupInvoicePng(group, orders, shop);
      const fileName = `group-invoice-${group.id.slice(-6)}.png`;
      const isMobileShareEnv =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
      if (
        isMobileShareEnv &&
        blob &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function'
      ) {
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `فاتورة مجموعة ${group.name}`,
            files: [file],
          });
          playAtelierSound('goldCelebrate');
          return;
        }
      }
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      playAtelierSound('goldCelebrate');
      toast.success('تم تصدير الفاتورة الموحدة كصورة PNG');
    } catch {
      toast.error('تعذر تصدير الفاتورة الموحدة');
    } finally {
      setIsExportingPng(false);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      zIndexClass="z-[130]"
      title={
        viewMode === 'form'
          ? editingId
            ? 'تعديل مجموعة الطلبات'
            : 'إنشاء مجموعة طلبات عائلة / مناسبة'
          : viewMode === 'detail' && activeGroup
          ? activeGroup.name
          : 'طلبات العائلة والمناسبات'
      }
      subtitle="ربط طلبات العائلة أو المناسبة تحت فاتورة موحدة ومتابعة نسبة الجاهزية الجماعية"
      icon={<Users className="w-5 h-5" />}
      badge={
        <StatusBadge tone="amber" size="xs">
          {groups.length} {groups.length === 1 ? 'مجموعة' : 'مجموعات'}
        </StatusBadge>
      }
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <div>
            {viewMode !== 'list' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setViewMode('list')}
                leftIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                عودة للمجموعات
              </Button>
            ) : groups.length > 0 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateForm}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                مجموعة جديدة
              </Button>
            ) : null}
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            إغلاق
          </Button>
        </div>
      }
    >
      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {groups.length === 0 ? (
            <div className="py-10 px-6 text-center rounded-2xl border border-dashed border-[#E08A3C]/60 dark:border-[#E08A3C]/40 bg-[#FBF3E2]/85 dark:bg-[#141E26]/60 space-y-3.5">
              <div className="w-[144px] h-[112px] mx-auto rounded-t-[72px] rounded-b-2xl bg-gradient-to-b from-[#FFFFFF] to-[#F5ECDB] dark:from-[#12262D] dark:to-[#0C1A20] border border-[#E08A3C]/35 shadow-sm flex items-center justify-center">
                <FamilyThreeThobesSVG className="w-[124px] h-[94px]" />
              </div>
              <h4 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white">
                لا توجد مجموعات عائلية أو مناسبات بعد
              </h4>
              <p className="text-xs text-[#7A6B50] dark:text-[#B0C4CD] max-w-sm mx-auto leading-relaxed">
                اربط طلبات الأب والأبناء أو العريس وإخوته تحت مجموعة واحدة لإصدار فاتورة موحدة ومتابعة الجاهزية الجماعية.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateForm}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                className="min-h-[44px] px-5"
              >
                إنشاء أول مجموعة الآن
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[56vh] overflow-y-auto pl-0.5">
              {groups.map((group) => {
                const s = computeFamilyGroupSummary(group, orders);
                return (
                  <div
                    key={group.id}
                    className="p-4 rounded-2xl bg-[#F9F3E6] dark:bg-[#122029] border border-[#D1BC8E] dark:border-[#345E67] space-y-3 hover:border-[#E08A3C]/60 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge tone="amber" size="xs">
                            {FAMILY_OCCASION_LABELS[group.occasion]}
                          </StatusBadge>
                          <h4 className="text-sm font-black text-[#1E2B33] dark:text-white truncate">
                            {group.name}
                          </h4>
                        </div>
                        <p className="text-xs font-semibold text-[#7A6B50] dark:text-[#A6B6C0] mt-1">
                          المسؤول: {group.leadClientName}
                          {group.targetDeliveryDate ? ` · التسليم: ${group.targetDeliveryDate}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setSelectedGroupId(group.id);
                            setViewMode('detail');
                          }}
                        >
                          التفاصيل ({s.ordersCount})
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleExportGroupPng(group)}
                          leftIcon={<ImageIcon className="w-3.5 h-3.5 text-[#E08A3C]" />}
                          title="تصدير الفاتورة الموحدة PNG"
                        >
                          فاتورة PNG
                        </Button>
                        {confirmDeleteId === group.id ? (
                          <Button variant="danger" size="sm" onClick={() => handleDelete(group)}>
                            تأكيد
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmDeleteId(group.id)}
                            aria-label="حذف المجموعة"
                            className="px-2.5 text-rose-600 dark:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Progress & Combined Financial Strip */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#7A6B50] dark:text-[#CBD8E0]">
                        <span>
                          الجاهزية: {s.readyOrDeliveredCount} من {s.ordersCount} ({s.progressPercent}%)
                        </span>
                        <span className="tabular-nums">
                          الصافي: {s.netTotal.toLocaleString('en-US')} {currency} · المتبقي:{' '}
                          <strong className={s.remainingAmount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                            {s.remainingAmount.toLocaleString('en-US')} {currency}
                          </strong>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#DDD0B8] dark:bg-[#0B151B] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-[#1B5363] to-[#E08A3C] transition-all duration-300"
                          style={{ width: `${s.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT FORM VIEW */}
      {viewMode === 'form' && (
        <form onSubmit={handleSaveGroup} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#CBD8E0] mb-1">
                اسم المجموعة / العائلة *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً: زواج آل راشد أو عيد عائلة أبو فهد"
                className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#CBD8E0] mb-1">
                نوع المناسبة
              </label>
              <select
                value={occasion}
                onChange={(e) => setOccasion(e.target.value as FamilyGroupOccasion)}
                className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              >
                {Object.entries(FAMILY_OCCASION_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#CBD8E0] mb-1">
                مسؤول المجموعة / ولي الأمر *
              </label>
              <input
                type="text"
                required
                value={leadClientName}
                onChange={(e) => setLeadClientName(e.target.value)}
                placeholder="اسم الشخص المسؤول عن السداد والاستلام"
                className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#CBD8E0] mb-1">
                رقم الجوال
              </label>
              <input
                type="tel"
                value={leadClientPhone}
                onChange={(e) => setLeadClientPhone(e.target.value)}
                placeholder="05XXXXXXXX"
                className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#CBD8E0] mb-1">
                موعد التسليم المستهدف
              </label>
              <input
                type="date"
                value={targetDeliveryDate}
                onChange={(e) => setTargetDeliveryDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#CBD8E0] mb-1">
                خصم المجموعة ({currency}) — اختياري
              </label>
              <input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                placeholder="0"
                className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>
          </div>

          {/* Multi-select orders picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-black text-[#1E2B33] dark:text-white flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#E08A3C]" />
                اختر الطلبات المرتبطة ({selectedOrderIds.length} محدد)
              </label>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#7A6B50] absolute right-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="بحث برقم الطلب أو العميل..."
                  className="w-full h-8 pr-8 pl-2.5 rounded-lg bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-[11px] font-semibold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
              {selectableOrders.map((order) => {
                const isSelected = selectedOrderIds.includes(order.id);
                const fin = calculateOrderFinancials(order);
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => toggleOrderSelection(order.id)}
                    className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#1B5363]/12 dark:bg-[#1B5363]/30 border-[#1B5363] dark:border-[#E08A3C]'
                        : 'bg-[#F9F3E6] dark:bg-[#122029] border-[#D1BC8E] dark:border-[#345E67] hover:border-[#E08A3C]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#1E2B33] dark:text-white truncate">
                        #{order.orderNumber} · {order.clientName}
                      </div>
                      <div className="text-[11px] font-semibold text-[#7A6B50] dark:text-[#A6B6C0] truncate">
                        {order.garmentType} · {fin.totalPrice} {currency}
                      </div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-[#1B5363] border-[#1B5363] text-white'
                          : 'border-[#D1BC8E] dark:border-[#345E67]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D1BC8E] dark:border-[#345E67]">
            <Button type="button" variant="outline" size="sm" onClick={() => setViewMode('list')}>
              إلغاء
            </Button>
            <Button type="submit" variant="primary" size="sm">
              {editingId ? 'حفظ التعديلات' : 'حفظ وإنشاء المجموعة'}
            </Button>
          </div>
        </form>
      )}

      {/* DETAIL VIEW */}
      {viewMode === 'detail' && activeGroup && (() => {
        const s = computeFamilyGroupSummary(activeGroup, orders);
        return (
          <div className="space-y-4">
            {/* Financial & Progress Overview */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-2xl bg-[#F9F3E6] dark:bg-[#122029] border border-[#D1BC8E] dark:border-[#345E67]">
                <span className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                  عدد الطلبات
                </span>
                <span className="text-lg font-black text-[#1E2B33] dark:text-white tabular-nums">
                  {s.ordersCount}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#F9F3E6] dark:bg-[#122029] border border-[#D1BC8E] dark:border-[#345E67]">
                <span className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                  الصافي الإجمالي
                </span>
                <span className="text-lg font-black text-[#1E2B33] dark:text-white tabular-nums">
                  {s.netTotal.toLocaleString('en-US')} {currency}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#F9F3E6] dark:bg-[#122029] border border-[#D1BC8E] dark:border-[#345E67]">
                <span className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                  إجمالي المدفوع
                </span>
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {s.totalPaid.toLocaleString('en-US')} {currency}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#F9F3E6] dark:bg-[#122029] border border-[#D1BC8E] dark:border-[#345E67]">
                <span className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                  المتبقي
                </span>
                <span className="text-lg font-black text-rose-600 dark:text-rose-400 tabular-nums">
                  {s.remainingAmount.toLocaleString('en-US')} {currency}
                </span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F9F3E6]/80 dark:bg-[#0F1C24] border border-[#D1BC8E] dark:border-[#345E67]">
              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleExportGroupPng(activeGroup)}
                  leftIcon={<ImageIcon className="w-3.5 h-3.5" />}
                >
                  {isExportingPng ? 'جاري التصدير...' : 'الفاتورة الموحدة PNG'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyWhatsApp(activeGroup)}
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                >
                  نسخ ملخص واتساب
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEditForm(activeGroup)}
                  leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                >
                  تعديل / إضافة طلبات
                </Button>
              </div>

              {onBatchUpdateOrderStatus && s.linkedOrders.length > 0 && (
                <Button
                  variant="luxury"
                  size="sm"
                  onClick={() => {
                    playAtelierSound('goldCelebrate');
                    onBatchUpdateOrderStatus(
                      s.linkedOrders.map((o) => o.id),
                      'ready'
                    );
                    toast.success('تم تحديث حالة جميع طلبات المجموعة إلى «جاهز للاستلام»');
                  }}
                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                >
                  تجهيز الكل دفعة واحدة
                </Button>
              )}
            </div>

            {/* Linked Orders List */}
            <div className="space-y-2 max-h-[38vh] overflow-y-auto pl-0.5">
              {s.linkedOrders.map((order) => {
                const fin = calculateOrderFinancials(order);
                return (
                  <div
                    key={order.id}
                    className="p-3 rounded-xl bg-[#F9F3E6] dark:bg-[#122029] border border-[#D1BC8E] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-[#1E2B33] dark:text-white">
                          #{order.orderNumber} · {order.clientName}
                        </span>
                        <StatusBadge
                          tone={
                            order.status === 'ready' || order.status === 'delivered'
                              ? 'emerald'
                              : 'amber'
                          }
                          size="xs"
                        >
                          {ORDER_STATUS_CONFIG[order.status]?.label || order.status}
                        </StatusBadge>
                      </div>
                      <p className="text-[11px] font-semibold text-[#7A6B50] dark:text-[#A6B6C0] flex items-center gap-2 mt-0.5">
                        <span>{order.garmentType}</span>
                        {order.deliveryDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {order.deliveryDate}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-xs font-black tabular-nums text-[#1E2B33] dark:text-white">
                        {fin.totalPrice.toLocaleString('en-US')} {currency}
                      </span>
                      {onViewOrder && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            onClose();
                            onViewOrder(order);
                          }}
                        >
                          فتح الطلب
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </ModalShell>
  );
};
