import React, { useEffect, useMemo, useState } from 'react';
import {
  Truck,
  Plus,
  Trash2,
  Package,
  RotateCcw,
  History,
  FileText,
  Scissors,
  Printer,
  Wallet,
  Eye,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Phone,
  MapPin,
  Copy,
  Check,
  Search,
  Users,
  ShoppingBag,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  CreditCard,
} from 'lucide-react';
import { Client, InventoryFabric, Order, OrderStatus, TailorShop, User } from '../types';
import { getShopProfile } from '../utils/authStorage';
import { getCurrencySymbol } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { buildSupplierSummary, buildSupplierReorderText } from '../utils/inventoryInsights';
import { getWorkshopExpenses, EXPENSE_CATEGORY_LABELS } from '../utils/workshopExpensesStorage';
import { getWorkshopThobeMovements, THOBE_MOVEMENT_TYPE_CONFIG } from '../utils/thobeInventoryStorage';
import { getWorkshopAuditSessions } from '../utils/inventoryAuditStorage';
import { getWorkshopStaffAccounts } from '../utils/authStorage';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import {
  ActivityCategory,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
  ReturnRecord,
  ReturnRecordStatus,
  ReturnRecordType,
  SupplierRecord,
  TailorDeliveryAssignment,
  addWorkshopPurchase,
  addWorkshopReturn,
  addWorkshopSupplier,
  clearWorkshopActivityLog,
  deleteWorkshopPurchase,
  deleteWorkshopReturn,
  deleteWorkshopSupplier,
  getLocalDateString,
  getTailorDeliveryAssignments,
  getWorkshopActivityLog,
  getWorkshopPurchases,
  getWorkshopReturns,
  getWorkshopSuppliers,
  saveTailorDeliveryAssignment,
  updateWorkshopPurchaseStatus,
  updateWorkshopReturnStatus,
} from '../utils/workshopOperationsStorage';
import {
  GarmentMiniGlyph,
  InvoiceStatusStamp,
  ReturnsHangerSVG,
  SupplierArchEmblem,
} from './ui/GhurzahAestheticArt';
import { FabricWeaveTextureOverlay } from '../utils/fabricTextureAssets';
import {
  Button,
  EmptyState,
  FilterToolbar,
  ModalShell,
  PageHeader,
  SectionCard,
  Select,
  StatCard,
  StatusBadge,
} from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { GhorzahEmblem } from './AppLogo';
import fabricVaultHeroImg from '../assets/images/ghurza_fabric_vault_4k_1798299654348.jpg';
import ordersTailoringHeroImg from '../assets/images/ghurza_orders_craft_4k_1798299654514.jpg';
import atelierHeroBgImg from '../assets/images/ghurza_petrol_atelier_hero_1798299651870.jpg';
import accountingLedgerHeroImg from '../assets/images/ghurza_ledger_reports_4k_1798299660395.jpg';

function useCurrencySymbol(): string {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const onCurr = () => setVersion((v) => v + 1);
    window.addEventListener('currencyChange', onCurr);
    return () => window.removeEventListener('currencyChange', onCurr);
  }, []);
  return getCurrencySymbol();
}

function formatMoney(value: number, currency: string): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 100) / 100;
  return `${rounded.toLocaleString('en-US')} ${currency}`;
}

function parseFlexibleNumber(raw: string): number {
  const normalized = (raw || '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .trim();
  if (!normalized) return NaN;
  return parseFloat(normalized);
}

function formatDateTimeAr(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat('ar-SA-u-nu-latn', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return value.slice(0, 16).replace('T', ' ');
  }
}

/* ============================================================================
 * 1. الموردون والمشتريات (Suppliers & Purchases)
 * ============================================================================ */
export interface SuppliersPurchasesSectionProps {
  workshopId: string;
  fabrics: InventoryFabric[];
  shop?: TailorShop;
}

const PURCHASE_STATUS_META: Record<PurchaseOrderStatus, { label: string; tone: 'amber' | 'emerald' | 'rose' }> = {
  pending: { label: 'قيد الانتظار', tone: 'amber' },
  received: { label: 'تم الاستلام', tone: 'emerald' },
  cancelled: { label: 'ملغي', tone: 'rose' },
};

export const SuppliersPurchasesSection: React.FC<SuppliersPurchasesSectionProps> = ({
  workshopId,
  fabrics,
}) => {
  const currency = useCurrencySymbol();
  const [subTab, setSubTab] = useState<'suppliers' | 'purchases'>('suppliers');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseOrderStatus>('all');
  const [savedSuppliers, setSavedSuppliers] = useState<SupplierRecord[]>(() =>
    getWorkshopSuppliers(workshopId)
  );
  const [purchases, setPurchases] = useState<PurchaseOrderRecord[]>(() =>
    getWorkshopPurchases(workshopId)
  );
  const [copiedSupplier, setCopiedSupplier] = useState<string | null>(null);

  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCity, setSupCity] = useState('');
  const [supNotes, setSupNotes] = useState('');
  const [showSupOptional, setShowSupOptional] = useState(false);
  const [supError, setSupError] = useState('');
  const [isSavingSup, setIsSavingSup] = useState(false);
  const [pendingDeleteSupplier, setPendingDeleteSupplier] = useState<{ id: string; name: string } | null>(null);

  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [poSupplier, setPoSupplier] = useState('');
  const [poFabric, setPoFabric] = useState('');
  const [poQty, setPoQty] = useState('');
  const [poUnit, setPoUnit] = useState('متر');
  const [poUnitCost, setPoUnitCost] = useState('');
  const [poDate, setPoDate] = useState(getLocalDateString());
  const [poStatus, setPoStatus] = useState<PurchaseOrderStatus>('pending');
  const [poNotes, setPoNotes] = useState('');
  const [showPoOptional, setShowPoOptional] = useState(false);
  const [poError, setPoError] = useState('');
  const [isSavingPo, setIsSavingPo] = useState(false);
  const [pendingDeletePurchase, setPendingDeletePurchase] = useState<PurchaseOrderRecord | null>(null);

  const fabricSuppliers = useMemo(() => buildSupplierSummary(fabrics), [fabrics]);

  const fabricsBySupplier = useMemo(() => {
    const map = new Map<string, InventoryFabric[]>();
    for (const f of fabrics) {
      const k = (f.supplierName || '').trim().toLowerCase();
      if (!k) continue;
      const list = map.get(k) || [];
      list.push(f);
      map.set(k, list);
    }
    return map;
  }, [fabrics]);

  const mergedSuppliers = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        id?: string;
        name: string;
        phone?: string;
        city?: string;
        notes?: string;
        fabricsCount: number;
        totalMeters: number;
        lowCount: number;
        costValue: number;
        purchasesCount: number;
        lastPurchaseDate?: string;
        pendingAmount: number;
        linkedFabricNames: string[];
        source: 'directory' | 'inventory' | 'both';
      }
    >();

    for (const s of fabricSuppliers) {
      const k = s.supplierName.trim().toLowerCase();
      const linked = fabricsBySupplier.get(k) || [];
      map.set(k, {
        key: k,
        name: s.supplierName,
        fabricsCount: s.count,
        totalMeters: s.totalMeters,
        lowCount: s.lowCount,
        costValue: s.costValue,
        purchasesCount: 0,
        pendingAmount: 0,
        linkedFabricNames: linked.map((f) => f.name).filter(Boolean),
        source: 'inventory',
      });
    }

    for (const s of savedSuppliers) {
      const k = s.name.trim().toLowerCase();
      const existing = map.get(k);
      if (existing) {
        map.set(k, {
          ...existing,
          id: s.id,
          phone: s.phone,
          city: s.city,
          notes: s.notes,
          source: 'both',
        });
      } else {
        map.set(k, {
          key: k,
          id: s.id,
          name: s.name,
          phone: s.phone,
          city: s.city,
          notes: s.notes,
          fabricsCount: 0,
          totalMeters: 0,
          lowCount: 0,
          costValue: 0,
          purchasesCount: 0,
          pendingAmount: 0,
          linkedFabricNames: [],
          source: 'directory',
        });
      }
    }

    for (const p of purchases) {
      const k = p.supplierName.trim().toLowerCase();
      let existing = map.get(k);
      if (!existing && k) {
        existing = {
          key: k,
          name: p.supplierName,
          fabricsCount: 0,
          totalMeters: 0,
          lowCount: 0,
          costValue: 0,
          purchasesCount: 0,
          pendingAmount: 0,
          linkedFabricNames: [],
          source: 'directory',
        };
        map.set(k, existing);
      }
      if (existing) {
        existing.purchasesCount += 1;
        if (p.status !== 'cancelled' && p.purchaseDate) {
          if (!existing.lastPurchaseDate || p.purchaseDate > existing.lastPurchaseDate) {
            existing.lastPurchaseDate = p.purchaseDate;
          }
        }
        if (p.status === 'pending') {
          existing.pendingAmount += Number(p.totalCost) || 0;
        }
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values()).filter((item) => {
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.phone || '').toLowerCase().includes(q) ||
        (item.city || '').toLowerCase().includes(q) ||
        item.linkedFabricNames.some((n) => n.toLowerCase().includes(q))
      );
    });
  }, [fabricSuppliers, fabricsBySupplier, savedSuppliers, purchases, search]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.supplierName.toLowerCase().includes(q) ||
        p.fabricName.toLowerCase().includes(q) ||
        (p.notes || '').toLowerCase().includes(q)
      );
    });
  }, [purchases, search, statusFilter]);

  const estimatedPoTotal = useMemo(() => {
    const qty = parseFlexibleNumber(poQty);
    const unitCost = parseFlexibleNumber(poUnitCost);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitCost) || unitCost < 0) return 0;
    return Math.round(qty * unitCost * 100) / 100;
  }, [poQty, poUnitCost]);

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingSup) return;
    if (!supName.trim()) {
      setSupError('يرجى إدخال اسم المورد.');
      return;
    }
    setSupError('');
    setIsSavingSup(true);
    try {
      const next = addWorkshopSupplier(workshopId, {
        name: supName.trim(),
        phone: supPhone.trim(),
        city: supCity.trim(),
        notes: supNotes.trim(),
      });
      setSavedSuppliers(next);
      setSupName('');
      setSupPhone('');
      setSupCity('');
      setSupNotes('');
      setShowSupOptional(false);
      setIsSupplierModalOpen(false);
      toast.success('تم إضافة المورد بنجاح');
    } finally {
      setIsSavingSup(false);
    }
  };

  const handleAddPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPo) return;
    if (!poSupplier.trim()) {
      setPoError('يرجى اختيار أو كتابة اسم المورد.');
      return;
    }
    if (!poFabric.trim()) {
      setPoError('يرجى إدخال اسم القماش أو المستلزم.');
      return;
    }
    const qty = parseFlexibleNumber(poQty);
    const unitCost = parseFlexibleNumber(poUnitCost);
    if (!Number.isFinite(qty) || qty <= 0) {
      setPoError('يرجى إدخال كمية صحيحة أكبر من صفر.');
      return;
    }
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setPoError('يرجى إدخال سعر وحدة صحيح.');
      return;
    }
    setPoError('');
    setIsSavingPo(true);
    try {
      const next = addWorkshopPurchase(workshopId, {
        supplierName: poSupplier.trim(),
        fabricName: poFabric.trim(),
        quantity: qty,
        unit: poUnit,
        unitCost,
        status: poStatus,
        purchaseDate: poDate,
        notes: poNotes.trim(),
      });
      setPurchases(next);
      setPoSupplier('');
      setPoFabric('');
      setPoQty('');
      setPoUnitCost('');
      setPoNotes('');
      setPoStatus('pending');
      setShowPoOptional(false);
      setIsPurchaseModalOpen(false);
      toast.success('تم تسجيل أمر الشراء');
    } finally {
      setIsSavingPo(false);
    }
  };

  const handleCopyReorder = async (supplierName: string) => {
    const supplierFabrics = fabrics.filter(
      (f) => f.supplierName?.trim().toLowerCase() === supplierName.trim().toLowerCase()
    );
    const lowFabrics = supplierFabrics.filter((f) => f.quantity <= f.minAlertThreshold);
    const generated = buildSupplierReorderText(
      lowFabrics.length > 0 ? lowFabrics : supplierFabrics,
      currency,
      supplierName
    );
    const text =
      generated ||
      `طلب توريد أقمشة — المورد: ${supplierName}\nالأصناف المسجلة: ${supplierFabrics.map((f) => f.name).join('، ')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSupplier(supplierName);
      toast.success('تم نسخ رسالة إعادة الطلب للمورد');
      window.setTimeout(() => setCopiedSupplier(null), 2000);
    } catch {
      toast.error('تعذر النسخ تلقائياً');
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        icon={<Truck className="w-6 h-6" />}
        tone="amber"
        title="الموردون والمشتريات"
        subtitle="بيانات الموردين وأوامر الشراء وربطها المباشر بأقمشة المخزون"
        backdropImage={fabricVaultHeroImg}
        backdropAlt="موردو الأقمشة ومشتريات الخامات الفاخرة"
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="luxury"
              size="md"
              onClick={() => {
                setSupError('');
                setShowSupOptional(false);
                setIsSupplierModalOpen(true);
              }}
              leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
              className="flex-1 sm:flex-initial min-h-[44px] atelier-gold-sheen border border-amber-200/45 shadow-lg shadow-black/25"
            >
              إضافة مورد
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setPoError('');
                setIsPurchaseModalOpen(true);
              }}
              leftIcon={<ShoppingBag className="w-4 h-4 text-[#F0A85E]" />}
              className="flex-1 sm:flex-initial min-h-[44px] bg-[#1E2B33]/95! hover:bg-[#264B53]! text-[#F5ECD7]! border-[#F0A85E]/50!"
            >
              أمر شراء
            </Button>
          </div>
        }
      />

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={subTab === 'suppliers' ? 'ابحث باسم المورد أو الجوال أو القماش...' : 'ابحث باسم المورد أو القماش...'}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl p-1 bg-[#F0E2C6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]">
              <button
                type="button"
                onClick={() => setSubTab('suppliers')}
                className={`px-3.5 py-2 min-h-[44px] rounded-lg text-xs font-bold cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                  subTab === 'suppliers'
                    ? 'bg-[#1E2B33] text-[#F5ECD7] shadow-xs'
                    : 'text-[#6F6046] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5]'
                }`}
              >
                الموردون
              </button>
              <button
                type="button"
                onClick={() => setSubTab('purchases')}
                className={`px-3.5 py-2 min-h-[44px] rounded-lg text-xs font-bold cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                  subTab === 'purchases'
                    ? 'bg-[#1E2B33] text-[#F5ECD7] shadow-xs'
                    : 'text-[#6F6046] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-[#F2F4F5]'
                }`}
              >
                أوامر الشراء
              </button>
            </div>
            {subTab === 'purchases' && (
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | PurchaseOrderStatus)}
                aria-label="تصفية حالة أمر الشراء"
                className="min-h-[44px] text-xs font-bold"
              >
                <option value="all">كل الحالات</option>
                <option value="pending">قيد الانتظار</option>
                <option value="received">تم الاستلام</option>
                <option value="cancelled">ملغي</option>
              </Select>
            )}
          </div>
        }
      />

      {subTab === 'suppliers' ? (
        mergedSuppliers.length === 0 ? (
          <EmptyState
            icon={<Truck className="w-7 h-7" />}
            title="لا يوجد موردون حالياً"
            description="أضف مورداً جديداً، أو اكتب اسم المورد داخل بطاقة القماش في المخزون ليظهر مرتبطاً هنا تلقائياً."
            action={
              <Button
                variant="primary"
                onClick={() => setIsSupplierModalOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                إضافة أول مورد
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {mergedSuppliers.map((sup) => (
              <SectionCard key={sup.key} padding="md" className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <SupplierArchEmblem />
                    <div className="min-w-0 pt-0.5">
                      <div className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-sm leading-snug line-clamp-2">{sup.name}</div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                        {sup.phone ? (
                          <a
                            href={`tel:${sup.phone.replace(/\s+/g, '')}`}
                            dir="ltr"
                            className="inline-flex items-center gap-1 font-mono font-bold text-[#264B53] dark:text-[#A9B7C0] hover:underline"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{sup.phone}</span>
                          </a>
                        ) : (
                          <span className="text-[#6F6046] dark:text-[#8CA8A1]">بدون جوال</span>
                        )}
                        {sup.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>{sup.city}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 tabular-nums">
                    {sup.pendingAmount > 0 ? (
                      <StatusBadge tone="amber" size="xs">
                        مستحق {formatMoney(sup.pendingAmount, currency)}
                      </StatusBadge>
                    ) : (
                      <span className="text-xs font-bold text-[#264B53] dark:text-[#A9B7C0]">لا مستحقات</span>
                    )}
                  </div>
                </div>

                {sup.notes && (
                  <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] leading-snug line-clamp-2">
                    {sup.notes}
                  </div>
                )}

                <div className="relative overflow-hidden rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-2.5 text-xs space-y-1">
                  <FabricWeaveTextureOverlay kind="twill" opacity={0.18} />
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">الأقمشة المرتبطة</span>
                    <span className="font-mono text-xs text-[#6F6046] dark:text-[#A9B7C0] tabular-nums">
                      آخر شراء: {sup.lastPurchaseDate || 'لا يوجد'}
                    </span>
                  </div>
                  {sup.linkedFabricNames.length > 0 ? (
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <div className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
                        {sup.linkedFabricNames.slice(0, 2).join(' · ')}
                        {sup.linkedFabricNames.length > 2 ? ` (+${sup.linkedFabricNames.length - 2})` : ''}
                      </div>
                      <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] tabular-nums shrink-0">
                        {sup.totalMeters > 0 ? `${sup.totalMeters} م` : `${sup.fabricsCount} صنف`}
                        {sup.lowCount > 0 && (
                          <span className="text-[#B94A58] dark:text-[#E87E8B] font-bold ms-1.5">
                            ({sup.lowCount} نواقص)
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="relative z-10 text-xs text-[#6F6046] dark:text-[#8CA8A1]">غير مرتبط بأقمشة بعد</div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-dashed border-[#DECDA6] dark:border-[#345E67]">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setPoSupplier(sup.name);
                      setPoFabric(sup.linkedFabricNames[0] || '');
                      setPoError('');
                      setIsPurchaseModalOpen(true);
                    }}
                    leftIcon={<ShoppingBag className="w-3.5 h-3.5" />}
                  >
                    أمر شراء
                  </Button>
                  <div className="flex items-center gap-1">
                    {sup.fabricsCount > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyReorder(sup.name)}
                        leftIcon={copiedSupplier === sup.name ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      >
                        {copiedSupplier === sup.name ? 'تم النسخ' : 'توريد'}
                      </Button>
                    )}
                    {sup.id && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 dark:text-rose-400"
                        onClick={() => setPendingDeleteSupplier({ id: sup.id!, name: sup.name })}
                        title="حذف المورد"
                        aria-label="حذف المورد"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </SectionCard>
            ))}
          </div>
        )
      ) : filteredPurchases.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="w-7 h-7" />}
          title="لا توجد أوامر شراء مطابقة"
          description="سجّل أول أمر شراء قماش أو مستلزمات لمتابعة التوريد والمستحقات بسهولة."
          action={
            <Button variant="primary" onClick={() => setIsPurchaseModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
              تسجيل أمر شراء
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredPurchases.map((po) => {
            const meta = PURCHASE_STATUS_META[po.status];
            return (
              <SectionCard key={po.id} padding="md" className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-sm leading-snug line-clamp-2">{po.fabricName}</div>
                    <div className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 leading-snug">
                      المورد: {po.supplierName}
                    </div>
                  </div>
                  <StatusBadge tone={meta.tone} size="xs">{meta.label}</StatusBadge>
                </div>

                {po.notes && (
                  <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] leading-snug line-clamp-2">{po.notes}</div>
                )}

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-2.5 text-center text-xs tabular-nums">
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">الكمية</div>
                    <div className="font-bold text-[#1E2B33] dark:text-[#F2F4F5]">{po.quantity} {po.unit}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">الإجمالي</div>
                    <div className="font-black text-[#264B53] dark:text-[#A9B7C0]">{formatMoney(po.totalCost, currency)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">التاريخ</div>
                    <div className="font-mono text-xs text-[#6F6046] dark:text-[#A9B7C0]">{po.purchaseDate}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#DECDA6]/80 dark:border-[#345E67]">
                  <Select
                    value={po.status}
                    onChange={(e) => {
                      const next = updateWorkshopPurchaseStatus(workshopId, po.id, e.target.value as PurchaseOrderStatus);
                      setPurchases(next);
                      toast.success('تم تحديث حالة أمر الشراء');
                    }}
                    aria-label="تغيير حالة أمر الشراء"
                    className="min-h-[44px] text-xs font-bold flex-1"
                  >
                    <option value="pending">قيد الانتظار</option>
                    <option value="received">تم الاستلام</option>
                    <option value="cancelled">ملغي</option>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 dark:text-rose-400"
                    onClick={() => setPendingDeletePurchase(po)}
                    aria-label="حذف أمر الشراء"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </SectionCard>
            );
          })}
        </div>
      )}

      {/* Short Add Supplier Modal */}
      <ModalShell
        isOpen={isSupplierModalOpen}
        onClose={() => {
          setSupError('');
          setIsSupplierModalOpen(false);
        }}
        size="sm"
        title="إضافة مورد"
        subtitle="الأساسيات فقط والباقي اختياري"
        icon={<Truck className="w-5 h-5 text-amber-400" />}
        bodyClassName="p-4 sm:p-5"
      >
        <form onSubmit={handleAddSupplier} noValidate className="space-y-3.5">
          {supError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{supError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">اسم المورد *</label>
            <input
              type="text"
              autoFocus
              value={supName}
              onChange={(e) => {
                setSupName(e.target.value);
                if (supError) setSupError('');
              }}
              placeholder="مثال: مؤسسة الأقمشة الحديثة"
              className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">رقم الجوال</label>
            <input
              type="tel"
              dir="ltr"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              placeholder="05XXXXXXXX"
              className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowSupOptional((v) => !v)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[40px] rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-stone-700 dark:text-[#F2F4F5] hover:bg-[#ECE2CE]/60 dark:hover:bg-[#233742]/60 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
          >
            <span>المدينة والملاحظات (اختياري)</span>
            {showSupOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showSupOptional && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">المدينة</label>
                <input
                  type="text"
                  value={supCity}
                  onChange={(e) => setSupCity(e.target.value)}
                  placeholder="الرياض، جدة..."
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  placeholder="مواعيد التوريد أو أنواع الأقمشة المتوفرة"
                  className="kh-input w-full text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSavingSup}
              onClick={() => {
                setSupError('');
                setIsSupplierModalOpen(false);
              }}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="primary" loading={isSavingSup} disabled={isSavingSup}>
              حفظ المورد
            </Button>
          </div>
        </form>
      </ModalShell>

      {/* Add Purchase Order Modal (linked to Suppliers & Inventory Fabrics) */}
      <ModalShell
        isOpen={isPurchaseModalOpen}
        onClose={() => {
          setPoError('');
          setIsPurchaseModalOpen(false);
        }}
        size="md"
        title="تسجيل أمر شراء"
        subtitle="اربط التوريد بالمورد وقماش من المخزون بسهولة"
        icon={<ShoppingBag className="w-5 h-5 text-amber-400" />}
        bodyClassName="p-4 sm:p-5"
      >
        <form onSubmit={handleAddPurchase} noValidate className="space-y-3.5">
          {poError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{poError}</span>
            </div>
          )}

          <datalist id="ghorzah-suppliers-list">
            {mergedSuppliers.map((s) => (
              <option key={s.key} value={s.name} />
            ))}
          </datalist>
          <datalist id="ghorzah-inventory-fabrics-list">
            {fabrics.map((f) => (
              <option key={f.id} value={f.name} />
            ))}
          </datalist>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">المورد *</label>
              <input
                type="text"
                list="ghorzah-suppliers-list"
                value={poSupplier}
                onChange={(e) => {
                  setPoSupplier(e.target.value);
                  if (poError) setPoError('');
                }}
                placeholder="اختر أو اكتب اسم المورد"
                className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">القماش / الصنف *</label>
              <input
                type="text"
                list="ghorzah-inventory-fabrics-list"
                value={poFabric}
                onChange={(e) => {
                  setPoFabric(e.target.value);
                  if (poError) setPoError('');
                }}
                placeholder="اختر من المخزون أو اكتب الصنف"
                className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">الكمية *</label>
              <input
                type="text"
                inputMode="decimal"
                value={poQty}
                onChange={(e) => {
                  setPoQty(e.target.value);
                  if (poError) setPoError('');
                }}
                placeholder="0"
                className="kh-input w-full min-h-[44px] text-sm font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">الوحدة</label>
              <Select value={poUnit} onChange={(e) => setPoUnit(e.target.value)} className="w-full min-h-[44px] text-sm">
                <option value="متر">متر</option>
                <option value="ياردة">ياردة</option>
                <option value="لفة">لفة</option>
                <option value="قطعة">قطعة</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">سعر الوحدة *</label>
              <input
                type="text"
                inputMode="decimal"
                value={poUnitCost}
                onChange={(e) => {
                  setPoUnitCost(e.target.value);
                  if (poError) setPoError('');
                }}
                placeholder="0"
                className="kh-input w-full min-h-[44px] text-sm font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>
          </div>

          {estimatedPoTotal > 0 && (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] text-xs">
              <span className="font-bold text-[#7A6B50] dark:text-[#A9B7C0]">الإجمالي التقديري</span>
              <strong className="text-base font-black tabular-nums text-[#264B53] dark:text-[#A9B7C0]">
                {formatMoney(estimatedPoTotal, currency)}
              </strong>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowPoOptional((v) => !v)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[40px] rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-[#DFD5BE] hover:bg-[#F0E2C6]/60 dark:hover:bg-[#264B53]/60 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
          >
            <span>التاريخ والحالة والملاحظات (اختياري)</span>
            {showPoOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showPoOptional && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">تاريخ الشراء</label>
                  <input
                    type="date"
                    value={poDate}
                    onChange={(e) => setPoDate(e.target.value)}
                    className="kh-input w-full min-h-[44px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">الحالة</label>
                  <Select value={poStatus} onChange={(e) => setPoStatus(e.target.value as PurchaseOrderStatus)} className="w-full min-h-[44px] text-sm">
                    <option value="pending">قيد الانتظار</option>
                    <option value="received">تم الاستلام</option>
                    <option value="cancelled">ملغي</option>
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  className="kh-input w-full text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSavingPo}
              onClick={() => {
                setPoError('');
                setIsPurchaseModalOpen(false);
              }}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="primary" loading={isSavingPo} disabled={isSavingPo}>
              حفظ أمر الشراء
            </Button>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialogModal
        isOpen={Boolean(pendingDeleteSupplier)}
        title="حذف المورد من الدليل"
        description={
          pendingDeleteSupplier
            ? `سيُحذف المورد «${pendingDeleteSupplier.name}» من الدليل. لن تُحذف الأقمشة أو أوامر الشراء السابقة المرتبطة به.`
            : ''
        }
        confirmLabel="حذف المورد"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteSupplier) {
            setSavedSuppliers(deleteWorkshopSupplier(workshopId, pendingDeleteSupplier.id));
            toast.info('تم حذف المورد من الدليل');
          }
          setPendingDeleteSupplier(null);
        }}
        onCancel={() => setPendingDeleteSupplier(null)}
      />

      <ConfirmDialogModal
        isOpen={Boolean(pendingDeletePurchase)}
        title="حذف أمر الشراء"
        description={
          pendingDeletePurchase
            ? `سيُحذف أمر شراء «${pendingDeletePurchase.fabricName}» بقيمة ${formatMoney(pendingDeletePurchase.totalCost, currency)} نهائياً ولا يمكن التراجع عنه.`
            : ''
        }
        confirmLabel="حذف الأمر"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={() => {
          if (pendingDeletePurchase) {
            setPurchases(deleteWorkshopPurchase(workshopId, pendingDeletePurchase.id));
            toast.info('تم حذف أمر الشراء');
          }
          setPendingDeletePurchase(null);
        }}
        onCancel={() => setPendingDeletePurchase(null)}
      />
    </div>
  );
};

/* ============================================================================
 * 2. الإرجاع والمرتجعات (Returns & Refunds)
 * ============================================================================ */
export interface ReturnsSectionProps {
  workshopId: string;
  orders: Order[];
  fabrics: InventoryFabric[];
  onViewOrder?: (order: Order) => void;
}

const RETURN_TYPE_LABELS: Record<ReturnRecordType, string> = {
  refund: 'استرداد مبلغ',
  exchange: 'استبدال',
  fabric_return: 'مرتجع قماش',
  cancellation: 'إلغاء طلب',
};

const RETURN_STATUS_META: Record<ReturnRecordStatus, { label: string; tone: 'amber' | 'emerald' | 'rose' }> = {
  pending: { label: 'قيد المراجعة', tone: 'amber' },
  completed: { label: 'مكتمل', tone: 'emerald' },
  rejected: { label: 'مرفوض', tone: 'rose' },
};

export const ReturnsSection: React.FC<ReturnsSectionProps> = ({
  workshopId,
  orders,
  fabrics,
  onViewOrder,
}) => {
  const currency = useCurrencySymbol();
  const [returnsList, setReturnsList] = useState<ReturnRecord[]>(() => getWorkshopReturns(workshopId));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReturnRecordStatus>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [clientName, setClientName] = useState('');
  const [fabricId, setFabricId] = useState('');
  const [type, setType] = useState<ReturnRecordType>('refund');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(getLocalDateString());
  const [status, setStatus] = useState<ReturnRecordStatus>('pending');
  const [notes, setNotes] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSavingReturn, setIsSavingReturn] = useState(false);
  const [pendingDeleteReturn, setPendingDeleteReturn] = useState<ReturnRecord | null>(null);

  const cancelledOrScrappedOrders = useMemo(
    () => orders.filter((o) => o.status === 'cancelled' || o.isFabricScrapped),
    [orders]
  );

  const filteredReturns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return returnsList.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.clientName.toLowerCase().includes(q) ||
        (r.orderNumber || '').toLowerCase().includes(q) ||
        (r.fabricName || '').toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      );
    });
  }, [returnsList, search, statusFilter]);

  const handleOrderSelect = (orderId: string) => {
    setSelectedOrderId(orderId);
    const ord = orders.find((o) => o.id === orderId);
    if (ord) {
      setClientName(ord.clientName);
      const fin = calculateOrderFinancials(ord);
      if (!amount) setAmount(String(fin.totalPaid || 0));
      if (formError) setFormError('');
    }
  };

  const resetForm = () => {
    setSelectedOrderId('');
    setClientName('');
    setFabricId('');
    setAmount('');
    setReason('');
    setNotes('');
    setStatus('pending');
    setDate(getLocalDateString());
    setType('refund');
    setShowOptional(false);
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingReturn) return;
    if (!clientName.trim()) {
      setFormError('يرجى كتابة اسم العميل أو اختيار الطلب.');
      return;
    }
    if (!reason.trim()) {
      setFormError('يرجى كتابة سبب الإرجاع باختصار.');
      return;
    }
    const parsedAmount = amount.trim() ? parseFlexibleNumber(amount) : 0;
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setFormError('يرجى إدخال مبلغ صحيح (صفر أو أكثر).');
      return;
    }
    setFormError('');
    setIsSavingReturn(true);
    try {
      const ord = orders.find((o) => o.id === selectedOrderId);
      const fab = fabrics.find((f) => f.id === fabricId);
      const next = addWorkshopReturn(workshopId, {
        orderId: ord?.id,
        orderNumber: ord?.orderNumber,
        clientName: clientName.trim(),
        fabricId: fab?.id,
        fabricName: fab?.name,
        type,
        amount: Math.round(parsedAmount * 100) / 100,
        reason: reason.trim(),
        status,
        date,
        notes: notes.trim(),
      });
      setReturnsList(next);
      resetForm();
      setIsModalOpen(false);
      toast.success('تم تسجيل الإرجاع بنجاح');
    } finally {
      setIsSavingReturn(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        icon={<RotateCcw className="w-6 h-6" />}
        tone="rose"
        title="الإرجاع والمرتجعات"
        subtitle="متابعة السبب والحالة والأثر المالي لكل عملية إرجاع أو استبدال"
        backdropImage={ordersTailoringHeroImg}
        backdropAlt="متابعة عمليات الإرجاع والاستبدال في المشغل"
        actions={
          <Button
            type="button"
            variant="luxury"
            size="md"
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
            className="min-h-[44px] w-full sm:w-auto atelier-gold-sheen border border-amber-200/45 shadow-lg shadow-black/25"
          >
            تسجيل إرجاع
          </Button>
        }
      />

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث باسم العميل أو السبب أو رقم الطلب..."
        rightSlot={
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ReturnRecordStatus)}
            aria-label="تصفية حالة الإرجاع"
            className="min-h-[44px] text-xs font-bold"
          >
            <option value="all">كل الحالات</option>
            <option value="pending">قيد المراجعة</option>
            <option value="completed">مكتمل</option>
            <option value="rejected">مرفوض</option>
          </Select>
        }
      />

      {filteredReturns.length === 0 ? (
        <EmptyState
          icon={<ReturnsHangerSVG className="w-[116px] h-[106px]" />}
          title="لا توجد مرتجعات مسجلة"
          description="عند الحاجة لاسترداد مبلغ أو استبدال أو مرتجع قماش، سجّله هنا ليظهر سببه وحالته وأثره المالي بوضوح."
          action={
            <Button
              variant="primary"
              onClick={() => {
                resetForm();
                setIsModalOpen(true);
              }}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              تسجيل أول إرجاع
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredReturns.map((rec) => {
            const meta = RETURN_STATUS_META[rec.status];
            const impactText = rec.amount > 0 ? formatMoney(rec.amount, currency) : 'بدون أثر مالي';
            return (
              <SectionCard key={rec.id} padding="md" className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-sm leading-snug line-clamp-2">{rec.clientName}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone="sky" size="xs">{RETURN_TYPE_LABELS[rec.type]}</StatusBadge>
                      <StatusBadge tone={meta.tone} size="xs">{meta.label}</StatusBadge>
                    </div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#6F6046] dark:text-[#A9B7C0] shrink-0">
                    {rec.date}
                  </span>
                </div>

                <div className="rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-2.5 text-xs space-y-1">
                  <div className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] line-clamp-2" title={rec.reason}>
                    {rec.reason}
                  </div>
                  {(rec.orderNumber || rec.fabricName) && (
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] tabular-nums">
                      {rec.orderNumber ? `#${rec.orderNumber}` : ''}
                      {rec.orderNumber && rec.fabricName ? ' · ' : ''}
                      {rec.fabricName || ''}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#6F6046] dark:text-[#A9B7C0]">الأثر المالي:</span>
                  <strong className={`font-black tabular-nums ${
                    rec.amount > 0
                      ? 'text-[#B94A58] dark:text-[#E87E8B]'
                      : 'text-[#6F6046] dark:text-[#A9B7C0]'
                  }`}>
                    {rec.amount > 0 ? `-${impactText}` : impactText}
                  </strong>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#DECDA6]/80 dark:border-[#345E67]">
                  <Select
                    value={rec.status}
                    onChange={(e) => {
                      setReturnsList(updateWorkshopReturnStatus(workshopId, rec.id, e.target.value as ReturnRecordStatus));
                      toast.success('تم تحديث حالة الإرجاع');
                    }}
                    aria-label="تحديث حالة الإرجاع"
                    className="min-h-[44px] text-xs font-bold flex-1"
                  >
                    <option value="pending">قيد المراجعة</option>
                    <option value="completed">مكتمل</option>
                    <option value="rejected">مرفوض</option>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 dark:text-rose-400"
                    onClick={() => setPendingDeleteReturn(rec)}
                    aria-label="حذف سجل الإرجاع"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </SectionCard>
            );
          })}
        </div>
      )}

      {cancelledOrScrappedOrders.length > 0 && (
        <SectionCard padding="md" className="space-y-3">
          <h3 className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-sm">
            طلبات ملغاة أو بها هالك قماش
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {cancelledOrScrappedOrders.map((ord) => {
              const fin = calculateOrderFinancials(ord);
              return (
                <div
                  key={ord.id}
                  className="rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-3 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                        #{ord.orderNumber}
                      </span>
                      <StatusBadge tone="rose" size="xs">
                        {ord.status === 'cancelled' ? 'ملغي' : 'هالك قماش'}
                      </StatusBadge>
                    </div>
                    <div className="font-bold text-xs text-[#1E2B33] dark:text-[#F2F4F5] truncate mt-1">
                      {ord.clientName}
                    </div>
                    <div className="text-[11px] tabular-nums text-[#7A6B50] dark:text-[#A9B7C0]">
                      المدفوع: {formatMoney(fin.totalPaid, currency)}
                    </div>
                  </div>
                  {onViewOrder && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onViewOrder(ord)}
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                      className="shrink-0"
                    >
                      عرض
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </SectionCard>
      )}

      <ModalShell
        isOpen={isModalOpen}
        onClose={() => {
          setFormError('');
          setIsModalOpen(false);
        }}
        size="md"
        title="تسجيل إرجاع"
        subtitle="الأساسيات أولاً والتفاصيل الإضافية اختيارية"
        icon={<RotateCcw className="w-5 h-5 text-rose-400" />}
        bodyClassName="p-4 sm:p-5"
      >
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          {formError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">اسم العميل *</label>
            <input
              type="text"
              autoFocus
              value={clientName}
              onChange={(e) => {
                setClientName(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="اكتب اسم العميل أو اربط بطلب من التفاصيل الإضافية"
              className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">النوع</label>
              <Select value={type} onChange={(e) => setType(e.target.value as ReturnRecordType)} className="w-full min-h-[44px] text-sm">
                <option value="refund">استرداد مبلغ</option>
                <option value="exchange">استبدال</option>
                <option value="fabric_return">مرتجع قماش</option>
                <option value="cancellation">إلغاء طلب</option>
              </Select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">المبلغ المسترد ({currency})</label>
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="0"
                className="kh-input w-full min-h-[44px] text-sm font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">سبب الإرجاع *</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="مثال: تغيير القماش / إلغاء قبل القص"
              className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowOptional((v) => !v)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[42px] rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-stone-700 dark:text-[#F2F4F5] hover:bg-[#ECE2CE]/60 dark:hover:bg-[#233742]/60 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
          >
            <span>تفاصيل إضافية (اختياري)</span>
            {showOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showOptional && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">ربط بطلب</label>
                <Select value={selectedOrderId} onChange={(e) => handleOrderSelect(e.target.value)} className="w-full min-h-[44px] text-sm">
                  <option value="">بدون ربط</option>
                  {orders.slice(0, 60).map((o) => (
                    <option key={o.id} value={o.id}>#{o.orderNumber} — {o.clientName}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">قماش مرتبط</label>
                <Select value={fabricId} onChange={(e) => setFabricId(e.target.value)} className="w-full min-h-[44px] text-sm">
                  <option value="">بدون ربط</option>
                  {fabrics.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">التاريخ</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="kh-input w-full min-h-[44px] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">الحالة</label>
                <Select value={status} onChange={(e) => setStatus(e.target.value as ReturnRecordStatus)} className="w-full min-h-[44px] text-sm">
                  <option value="pending">قيد المراجعة</option>
                  <option value="completed">مكتمل</option>
                  <option value="rejected">مرفوض</option>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">ملاحظات</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظة إضافية إن وجدت..."
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSavingReturn}
              onClick={() => {
                resetForm();
                setIsModalOpen(false);
              }}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="primary" loading={isSavingReturn} disabled={isSavingReturn}>
              حفظ الإرجاع
            </Button>
          </div>
        </form>
      </ModalShell>

      <ConfirmDialogModal
        isOpen={Boolean(pendingDeleteReturn)}
        title="حذف سجل الإرجاع"
        description={
          pendingDeleteReturn
            ? `سيُحذف سجل إرجاع العميل «${pendingDeleteReturn.clientName}»${pendingDeleteReturn.amount > 0 ? ` بمبلغ ${formatMoney(pendingDeleteReturn.amount, currency)}` : ''} نهائياً ولا يمكن التراجع عنه.`
            : ''
        }
        confirmLabel="حذف السجل"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteReturn) {
            setReturnsList(deleteWorkshopReturn(workshopId, pendingDeleteReturn.id));
            toast.info('تم حذف سجل الإرجاع');
          }
          setPendingDeleteReturn(null);
        }}
        onCancel={() => setPendingDeleteReturn(null)}
      />
    </div>
  );
};

/* ============================================================================
 * 3. سجل النشاط (Activity Log)
 * ============================================================================ */
export interface ActivityLogSectionProps {
  workshopId: string;
  orders: Order[];
  clients: Client[];
}

const ACTIVITY_CATEGORY_META: Record<ActivityCategory, { label: string; tone: 'amber' | 'sky' | 'emerald' | 'rose' | 'neutral' }> = {
  order: { label: 'طلبات', tone: 'sky' },
  client: { label: 'عملاء', tone: 'emerald' },
  inventory: { label: 'مخزون', tone: 'amber' },
  expense: { label: 'مصروفات', tone: 'rose' },
  return: { label: 'إرجاع', tone: 'rose' },
  purchase: { label: 'مشتريات', tone: 'amber' },
  tailor: { label: 'تسليمات خياطين', tone: 'sky' },
  invoice: { label: 'فواتير', tone: 'emerald' },
  system: { label: 'النظام', tone: 'neutral' },
};

export const ActivityLogSection: React.FC<ActivityLogSectionProps> = ({
  workshopId,
  orders,
  clients,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ActivityCategory>('all');
  const [localEntries, setLocalEntries] = useState(() => getWorkshopActivityLog(workshopId));
  const [showClearLogConfirm, setShowClearLogConfirm] = useState(false);
  const currency = useCurrencySymbol();

  const timeline = useMemo(() => {
    const items: Array<{
      id: string;
      category: ActivityCategory;
      title: string;
      details: string;
      actor: string;
      timestamp: string;
    }> = [];

    for (const entry of localEntries) {
      items.push({
        id: entry.id,
        category: entry.category,
        title: entry.title,
        details: entry.details,
        actor: entry.actor || 'النظام',
        timestamp: entry.timestamp,
      });
    }

    for (const o of orders) {
      const statusLabel = ORDER_STATUS_CONFIG[o.status]?.label || o.status;
      items.push({
        id: `ord-${o.id}`,
        category: 'order',
        title: `طلب #${o.orderNumber} — ${o.clientName}`,
        details: `الحالة: ${statusLabel} · الإجمالي: ${formatMoney(Number(o.totalPrice) || 0, currency)}`,
        actor: 'الطلبات',
        timestamp: o.updatedAt || o.createdAt || '',
      });
    }

    for (const c of clients) {
      if (!c.createdAt) continue;
      items.push({
        id: `cli-${c.id}`,
        category: 'client',
        title: `إضافة عميل: ${c.name}`,
        details: c.phone ? `الجوال: ${c.phone}` : 'تم حفظ سجل العميل',
        actor: 'العملاء',
        timestamp: c.createdAt,
      });
    }

    for (const m of getWorkshopThobeMovements(workshopId)) {
      const label = THOBE_MOVEMENT_TYPE_CONFIG[m.type]?.label || m.type;
      const unitAr = m.unit === 'meter' ? 'متر' : m.unit === 'yard' ? 'ياردة' : m.unit === 'roll' ? 'لفة' : m.unit === 'piece' ? 'قطعة' : m.unit;
      items.push({
        id: `mov-${m.id}`,
        category: 'inventory',
        title: `حركة مخزون (${label}): ${m.fabricName}`,
        details: `${m.quantity} ${unitAr} · ${m.reason}`,
        actor: m.performedBy || 'المخزون',
        timestamp: m.date,
      });
    }

    for (const audit of getWorkshopAuditSessions(workshopId)) {
      items.push({
        id: `aud-${audit.id}`,
        category: 'inventory',
        title: `جلسة جرد مخزون (${audit.sessionNumber})`,
        details: `تاريخ الجرد: ${audit.date}`,
        actor: audit.auditorName || 'المخزون',
        timestamp: audit.completedAt || audit.date,
      });
    }

    for (const exp of getWorkshopExpenses(workshopId)) {
      items.push({
        id: `exp-${exp.id}`,
        category: 'expense',
        title: `مصروف: ${exp.title}`,
        details: `${EXPENSE_CATEGORY_META(exp.category)} · ${formatMoney(Number(exp.amount) || 0, currency)}`,
        actor: 'الحسابات',
        timestamp: exp.date || exp.createdAt,
      });
    }

    return items
      .filter((it) => categoryFilter === 'all' || it.category === categoryFilter)
      .sort((a, b) => {
        const ta = new Date(a.timestamp).getTime() || 0;
        const tb = new Date(b.timestamp).getTime() || 0;
        return tb - ta;
      });
  }, [localEntries, orders, clients, workshopId, categoryFilter, currency]);

  return (
    <div className="space-y-5 pb-10 max-w-full overflow-x-clip">
      <PageHeader
        icon={<History className="w-5 h-5 sm:w-6 sm:h-6" />}
        tone="sky"
        title="سجل النشاط"
        subtitle="متابعة ما حدث في المشغل ومتى ومن قام به"
        backdropImage={atelierHeroBgImg}
        backdropAlt="سجل عمليات وأنشطة المشغل"
        actions={
          localEntries.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[40px] bg-[#1E2B33]/95! hover:bg-[#264B53]! text-[#F5ECD7]! border-[#F0A85E]/45!"
              onClick={() => setShowClearLogConfirm(true)}
            >
              مسح السجل المحلي
            </Button>
          ) : undefined
        }
      />

      {/* Single Simple Filter Row */}
      <SectionCard padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1E2B33] dark:text-white">
          <span>عرض الأحداث</span>
          <StatusBadge tone="neutral" size="xs" className="tabular-nums">
            {timeline.length}
          </StatusBadge>
        </div>

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ActivityCategory)}
          aria-label="تصفية سجل النشاط"
          className="min-h-[44px] w-full sm:w-56 text-xs sm:text-sm font-bold"
        >
          <option value="all">جميع الأقسام</option>
          <option value="order">الطلبات</option>
          <option value="client">العملاء</option>
          <option value="inventory">المخزون</option>
          <option value="expense">المصروفات</option>
          <option value="purchase">المشتريات</option>
          <option value="return">الإرجاع</option>
          <option value="tailor">تسليمات الخياطين</option>
        </Select>
      </SectionCard>

      {timeline.length === 0 ? (
        <EmptyState
          icon={<History className="w-7 h-7" />}
          title={categoryFilter === 'all' ? 'لا يوجد نشاط مسجّل بعد' : 'لا توجد أحداث ضمن هذا التصنيف'}
          description="عند تنفيذ طلبات أو تعديلات أو حركات مخزون أو مصروفات ستظهر هنا مرتبة من الأحدث للأقدم."
          action={
            categoryFilter !== 'all' ? (
              <Button variant="secondary" size="sm" onClick={() => setCategoryFilter('all')} className="min-h-[40px]">
                عرض الكل
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="relative pr-6 sm:pr-8 space-y-3.5 before:content-[''] before:absolute before:top-3 before:bottom-3 before:right-2.5 sm:before:right-3.5 before:border-r-2 before:border-dashed before:border-[#E08A3C]/60 dark:before:border-[#F0A85E]/35">
          {timeline.slice(0, 120).map((item) => {
            const meta = ACTIVITY_CATEGORY_META[item.category] || ACTIVITY_CATEGORY_META.system;
            const EventIcon =
              item.category === 'order'
                ? ShoppingBag
                : item.category === 'client'
                ? Users
                : item.category === 'inventory'
                ? Package
                : item.category === 'expense'
                ? Wallet
                : item.category === 'return'
                ? RotateCcw
                : item.category === 'purchase'
                ? Truck
                : item.category === 'tailor'
                ? Scissors
                : item.category === 'invoice'
                ? FileText
                : History;
            const nodeToneClass =
              meta.tone === 'emerald'
                ? 'bg-[#1E2B33] text-[#F0A85E] border-[#E08A3C]/75'
                : meta.tone === 'amber'
                ? 'bg-[#E08A3C] text-[#1E2B33] border-[#FBF3E2]'
                : meta.tone === 'rose'
                ? 'bg-[#B94A58] text-white border-[#DFB1A6]'
                : meta.tone === 'sky'
                ? 'bg-[#264B53] text-[#F0A85E] border-[#A9B7C0]/70'
                : 'bg-[#1E2B33] text-[#F5ECD7] border-[#CFC5AE]/50';
            return (
              <div key={item.id} className="relative">
                <span
                  aria-hidden="true"
                  className={`absolute -right-[23px] sm:-right-[29px] top-4 w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 shadow-sm flex items-center justify-center z-10 ${nodeToneClass}`}
                >
                  <EventIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </span>
                <SectionCard padding="md" className="flex flex-col justify-between gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge tone={meta.tone} size="xs">{meta.label}</StatusBadge>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] font-mono text-[11px] font-bold text-[#7A6B50] dark:text-[#DFD5BE] tabular-nums shrink-0">
                      <Clock className="w-3 h-3 text-[#A65C1B] dark:text-[#F0A85E]" />
                      {item.timestamp ? formatDateTimeAr(item.timestamp) : 'غير محدد'}
                    </span>
                  </div>
                  <div>
                    <div className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">{item.title}</div>
                    <div className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] line-clamp-2 mt-1 leading-relaxed" title={item.details}>
                      {item.details}
                    </div>
                  </div>
                  <div className="text-[11px] font-bold text-[#1E2B33] dark:text-[#DFD5BE] pt-2 border-t border-dashed border-[#DECDA6] dark:border-[#345E67] flex items-center justify-between gap-2">
                    <span>بواسطة: {item.actor}</span>
                  </div>
                </SectionCard>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialogModal
        isOpen={showClearLogConfirm}
        title="مسح سجل النشاط المحلي"
        description="سيتم مسح إدخالات السجل المحلية على هذا الجهاز فقط ولا يمكن التراجع. الطلبات والعملاء والمخزون لن تتأثر."
        confirmLabel="مسح السجل"
        cancelLabel="تراجع"
        variant="warning"
        onConfirm={() => {
          clearWorkshopActivityLog(workshopId);
          setLocalEntries([]);
          setShowClearLogConfirm(false);
          toast.info('تم مسح الإدخالات المحلية فقط');
        }}
        onCancel={() => setShowClearLogConfirm(false)}
      />
    </div>
  );
};

function EXPENSE_CATEGORY_META(category: string): string {
  return (EXPENSE_CATEGORY_LABELS as Record<string, string>)[category] || category;
}

/* ============================================================================
 * 4. فواتير المبيعات (Sales Invoices)
 * ============================================================================ */
export interface SalesInvoicesSectionProps {
  orders: Order[];
  shop?: TailorShop;
  onViewOrder: (order: Order) => void;
  onPrintOrderReceipt: (order: Order) => void;
  onOpenPaymentVoucher?: (order: Order) => void;
}

export const SalesInvoicesSection: React.FC<SalesInvoicesSectionProps> = ({
  orders,
  shop: propShop,
  onViewOrder,
  onOpenPaymentVoucher,
}) => {
  const currency = useCurrencySymbol();
  const shop = useMemo(() => propShop || getShopProfile(), [propShop]);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all');
  const [previewInvoiceOrder, setPreviewInvoiceOrder] = useState<Order | null>(null);

  const invoiceRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((order) => order.status !== 'cancelled')
      .map((order) => ({ order, fin: calculateOrderFinancials(order) }))
      .filter(({ order, fin }) => {
        if (paymentFilter === 'paid' && !fin.isFullyPaid) return false;
        if (paymentFilter === 'partial' && !(fin.totalPaid > 0 && !fin.isFullyPaid)) return false;
        if (paymentFilter === 'unpaid' && fin.totalPaid > 0) return false;
        if (!q) return true;
        return (
          (order.orderNumber || '').toLowerCase().includes(q) ||
          (order.clientName || '').toLowerCase().includes(q) ||
          (order.clientPhone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ta = new Date(a.order.createdAt || a.order.deliveryDate || 0).getTime() || 0;
        const tb = new Date(b.order.createdAt || b.order.deliveryDate || 0).getTime() || 0;
        return tb - ta;
      });
  }, [orders, search, paymentFilter]);

  const previewFin = useMemo(
    () => (previewInvoiceOrder ? calculateOrderFinancials(previewInvoiceOrder) : null),
    [previewInvoiceOrder]
  );

  const handleRecordPaymentClick = (order: Order) => {
    if (onOpenPaymentVoucher) {
      onOpenPaymentVoucher(order);
    } else {
      onViewOrder(order);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        icon={<FileText className="w-6 h-6" />}
        tone="emerald"
        title="فواتير المبيعات"
        subtitle="متابعة الفواتير وحالة السداد ومعاينة الفاتورة بهوية غرزة وتسجيل الدفعات"
        backdropImage={accountingLedgerHeroImg}
        backdropAlt="فواتير المبيعات وسندات الدفع في الأتيليه"
      />

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث برقم الفاتورة أو اسم العميل أو الجوال..."
        rightSlot={
          <Select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as 'all' | 'paid' | 'partial' | 'unpaid')}
            aria-label="تصفية حالة السداد"
            className="min-h-[44px] text-xs font-bold"
          >
            <option value="all">كل الحالات</option>
            <option value="paid">مسددة</option>
            <option value="partial">جزئية</option>
            <option value="unpaid">غير مسددة</option>
          </Select>
        }
      />

      {invoiceRows.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-7 h-7" />}
          backdropImage={accountingLedgerHeroImg}
          backdropAlt="فواتير المبيعات وسندات الدفع في الأتيليه"
          title="لا توجد فواتير مطابقة"
          description="ستظهر هنا الفواتير الصادرة من الطلبات أو نقطة البيع المباشرة."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {invoiceRows.map(({ order, fin }) => {
            const stampStatus =
              order.status === 'cancelled'
                ? 'cancelled'
                : fin.isFullyPaid
                  ? 'paid'
                  : fin.totalPaid > 0
                    ? 'partial'
                    : 'unpaid';
            const dateText = (order.createdAt || order.receivedDate || '').slice(0, 10) || '—';
            return (
              <SectionCard key={order.id} padding="md" className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5] leading-snug line-clamp-2">{order.clientName}</div>
                    <div className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0] tabular-nums text-right mt-0.5" dir="ltr">
                      #{order.orderNumber}
                    </div>
                  </div>
                  <InvoiceStatusStamp status={stampStatus} />
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-2.5 text-center text-xs tabular-nums">
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">التاريخ</div>
                    <div className="font-mono text-xs text-[#1E2B33] dark:text-[#DFD5BE]">{dateText}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">الإجمالي</div>
                    <div className="font-black text-[#1E2B33] dark:text-[#F2F4F5]">{formatMoney(fin.totalPrice, currency)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">المتبقي</div>
                    <div className={`font-black ${
                      fin.remainingPrice > 0
                        ? 'text-[#8E4F37] dark:text-[#E09F84]'
                        : 'text-[#264B53] dark:text-[#A9B7C0]'
                    }`}>
                      {fin.remainingPrice > 0 ? formatMoney(fin.remainingPrice, currency) : '—'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-dashed border-[#E08A3C]/45 dark:border-[#F0A85E]/35">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewInvoiceOrder(order)}
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                    className="min-h-[44px]"
                  >
                    معاينة
                  </Button>
                  {fin.remainingPrice > 0 && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => handleRecordPaymentClick(order)}
                      leftIcon={<CreditCard className="w-3.5 h-3.5" />}
                      className="min-h-[44px]"
                    >
                      تسجيل دفعة
                    </Button>
                  )}
                </div>
              </SectionCard>
            );
          })}
        </div>
      )}

      {/* Preview-Only Ghurza Branded Invoice Modal (No auto-printing) */}
      <ModalShell
        isOpen={Boolean(previewInvoiceOrder && previewFin)}
        onClose={() => setPreviewInvoiceOrder(null)}
        size="lg"
        title={previewInvoiceOrder ? `معاينة الفاتورة #${previewInvoiceOrder.orderNumber}` : 'معاينة الفاتورة'}
        subtitle="معاينة فقط بهوية غرزة"
        icon={<FileText className="w-5 h-5 text-[#F0A85E]" />}
        headerTone="navy"
        bodyClassName="p-4 sm:p-6"
        footer={
          previewInvoiceOrder && previewFin ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  const target = previewInvoiceOrder;
                  setPreviewInvoiceOrder(null);
                  onViewOrder(target);
                }}
              >
                تفاصيل الطلب
              </Button>
              <div className="flex items-center gap-2">
                {previewFin.remainingPrice > 0 && (
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    leftIcon={<CreditCard className="w-4 h-4" />}
                    onClick={() => {
                      const target = previewInvoiceOrder;
                      setPreviewInvoiceOrder(null);
                      handleRecordPaymentClick(target);
                    }}
                  >
                    تسجيل دفعة
                  </Button>
                )}
                <Button type="button" variant="outline" size="md" onClick={() => setPreviewInvoiceOrder(null)}>
                  إغلاق
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {previewInvoiceOrder && previewFin && (
          <div className="rounded-2xl bg-[#FFFCF5] text-[#1E2B33] border border-[#DECDA6] overflow-hidden shadow-sm">
            {/* Invoice Top Band */}
            <div className="bg-[#1E2B33] text-[#F5ECD7] px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E08A3C]/35">
              <div className="flex items-center gap-3 min-w-0">
                <GhorzahEmblem className="w-11 h-11 shrink-0" isDark={true} />
                <div className="min-w-0">
                  <div className="text-lg font-black tracking-tight truncate">{shop?.name || 'مشغل غرزة'}</div>
                  {shop?.tagline && (
                    <div className="text-[11px] text-[#DECDA6] truncate">{shop.tagline}</div>
                  )}
                  <div className="text-[11px] text-[#E6ECEF] space-y-0.5 mt-0.5">
                    {(shop?.city || shop?.address) && (
                      <div>{[shop?.city, shop?.address].filter(Boolean).join(' — ')}</div>
                    )}
                    {shop?.phone && (
                      <div className="font-mono font-semibold" dir="ltr">
                        {shop.phone}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-left shrink-0">
                <div className="text-[11px] text-[#F0A85E] font-bold">فاتورة مبيعات (معاينة)</div>
                <div className="text-base font-black font-mono tabular-nums" dir="ltr">
                  #{previewInvoiceOrder.orderNumber}
                </div>
              </div>
            </div>

            {/* Client & Date */}
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FBF3E2] rounded-xl p-3.5 border border-[#DECDA6]">
                <div>
                  <span className="text-[#7A6B50] block">العميل</span>
                  <strong className="text-sm font-black text-[#1E2B33] mt-0.5 block">
                    {previewInvoiceOrder.clientName}
                  </strong>
                  {previewInvoiceOrder.clientPhone && (
                    <span className="font-mono text-[#1E2B33]" dir="ltr">
                      {previewInvoiceOrder.clientPhone}
                    </span>
                  )}
                </div>
                <div className="sm:text-left">
                  <span className="text-[#7A6B50] block">التاريخ</span>
                  <strong className="text-sm font-black font-mono tabular-nums text-[#1E2B33] mt-0.5 block">
                    {(previewInvoiceOrder.createdAt || previewInvoiceOrder.receivedDate || '').slice(0, 10)
                      ? <bdi dir="ltr">{(previewInvoiceOrder.createdAt || previewInvoiceOrder.receivedDate || '').slice(0, 10)}</bdi>
                      : '—'}
                  </strong>
                  {previewInvoiceOrder.deliveryDate && (
                    <span className="text-[#1E2B33] block mt-0.5">
                      موعد التسليم: <span className="font-mono tabular-nums"><bdi dir="ltr">{previewInvoiceOrder.deliveryDate.slice(0, 10)}</bdi></span>
                    </span>
                  )}
                </div>
              </div>

              {/* Order Summary Line */}
              <div className="rounded-xl border border-[#DECDA6] overflow-hidden">
                <div className="bg-[#264B53] text-[#F5ECD7] text-xs font-bold px-4 py-2.5 flex items-center justify-between">
                  <span>البيان</span>
                  <span>المبلغ</span>
                </div>
                <div className="px-4 py-3.5 bg-[#FFFCF5] flex items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="font-black text-[#1E2B33]">
                      طلب تفصيل #{previewInvoiceOrder.orderNumber}
                    </div>
                    {previewInvoiceOrder.fabricType && (
                      <div className="text-xs text-[#7A6B50] mt-0.5">
                        القماش: {previewInvoiceOrder.fabricType}
                      </div>
                    )}
                  </div>
                  <strong className="font-black tabular-nums whitespace-nowrap">
                    {formatMoney(previewFin.totalPrice, currency)}
                  </strong>
                </div>
              </div>

              {/* Totals */}
              <div className="flex flex-col gap-2 text-sm bg-[#FBF3E2] rounded-xl p-4 border border-[#DECDA6]">
                <div className="flex items-center justify-between">
                  <span className="text-[#7A6B50] font-bold">الإجمالي</span>
                  <strong className="font-black text-base tabular-nums">{formatMoney(previewFin.totalPrice, currency)}</strong>
                </div>
                <div className="flex items-center justify-between text-[#264B53]">
                  <span className="font-bold">المدفوع</span>
                  <strong className="font-black tabular-nums">{formatMoney(previewFin.totalPaid, currency)}</strong>
                </div>
                <div className="border-t border-[#D1BC8E] pt-2 flex items-center justify-between">
                  <span className="font-black text-[#1E2B33]">المتبقي</span>
                  <strong
                    className={`text-lg font-black tabular-nums ${
                      previewFin.remainingPrice > 0 ? 'text-[#8E4F37]' : 'text-[#264B53]'
                    }`}
                  >
                    {previewFin.remainingPrice > 0 ? formatMoney(previewFin.remainingPrice, currency) : 'مسددة بالكامل'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
};

/* ============================================================================
 * 5. تسليمات الخياطين (Tailor Deliveries)
 * ============================================================================ */
export interface TailorDeliveriesSectionProps {
  workshopId: string;
  orders: Order[];
  currentUser: User | null;
  onViewOrder: (order: Order) => void;
  onUpdateOrderStatus: (orderId: string, newStatus: OrderStatus) => void;
}

export const TailorDeliveriesSection: React.FC<TailorDeliveriesSectionProps> = ({
  workshopId,
  orders,
  currentUser,
  onViewOrder,
  onUpdateOrderStatus,
}) => {
  const currency = useCurrencySymbol();
  const todayStr = useMemo(() => getLocalDateString(), []);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | OrderStatus | 'overdue' | 'unassigned'>('all');
  const [selectedTailor, setSelectedTailor] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Record<string, TailorDeliveryAssignment>>(() =>
    getTailorDeliveryAssignments(workshopId)
  );
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [tailorNameDraft, setTailorNameDraft] = useState('');
  const [pieceCostDraft, setPieceCostDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [deliveredDraft, setDeliveredDraft] = useState(false);
  const [receivedDraft, setReceivedDraft] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  const staffTailors = useMemo(
    () => getWorkshopStaffAccounts(workshopId).filter((a) => a.role === 'tailor'),
    [workshopId]
  );

  const isOrderLate = (ord: Order) => {
    if (ord.status === 'delivered' || ord.status === 'cancelled') return false;
    const d = (ord.deliveryDate || '').slice(0, 10);
    return Boolean(d && d < todayStr);
  };

  // Compact tailor summary cards (only active non-delivered, non-cancelled orders)
  const tailorCards = useMemo(() => {
    const map = new Map<
      string,
      { name: string; activeCount: number; earliestDue: string | null; overdueCount: number }
    >();

    for (const o of orders) {
      if (o.status === 'delivered' || o.status === 'cancelled') continue;
      const tName = (assignments[o.id]?.tailorName || '').trim();
      if (!tName) continue;
      const key = tName.toLowerCase();
      const due = (o.deliveryDate || '').slice(0, 10) || null;
      const late = Boolean(due && due < todayStr);
      const current = map.get(key) || {
        name: tName,
        activeCount: 0,
        earliestDue: null,
        overdueCount: 0,
      };
      current.activeCount += 1;
      if (late) current.overdueCount += 1;
      if (due && (!current.earliestDue || due < current.earliestDue)) {
        current.earliestDue = due;
      }
      map.set(key, current);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.overdueCount !== a.overdueCount) return b.overdueCount - a.overdueCount;
      return b.activeCount - a.activeCount;
    });
  }, [orders, assignments, todayStr]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (o.status === 'cancelled') return false;
        const assignedName = (assignments[o.id]?.tailorName || '').trim();
        if (selectedTailor && assignedName.toLowerCase() !== selectedTailor.toLowerCase()) {
          return false;
        }
        if (stageFilter === 'overdue') {
          if (!isOrderLate(o)) return false;
        } else if (stageFilter === 'unassigned') {
          if (assignedName || o.status === 'delivered') return false;
        } else if (stageFilter !== 'all' && o.status !== stageFilter) {
          return false;
        }
        if (!q) return true;
        return (
          (o.orderNumber || '').toLowerCase().includes(q) ||
          (o.clientName || '').toLowerCase().includes(q) ||
          assignedName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const da = (a.deliveryDate || '9999-12-31').slice(0, 10);
        const db = (b.deliveryDate || '9999-12-31').slice(0, 10);
        return da.localeCompare(db);
      });
  }, [orders, stageFilter, search, assignments, selectedTailor, todayStr]);

  const openAssignModal = (order: Order) => {
    const existing = assignments[order.id];
    setEditingOrder(order);
    setTailorNameDraft(existing?.tailorName || staffTailors[0]?.name || currentUser?.name || '');
    setPieceCostDraft(existing?.pieceCost ? String(existing.pieceCost) : '');
    setNotesDraft(existing?.notes || '');
    setDeliveredDraft(Boolean(existing?.isDeliveredToTailor));
    setReceivedDraft(Boolean(existing?.isReceivedFromTailor));
    setAssignError('');
  };

  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || isSavingAssign) return;
    if (!tailorNameDraft.trim()) {
      setAssignError('يرجى كتابة اسم الخياط أو اختياره من القائمة.');
      return;
    }
    const parsedCost = pieceCostDraft.trim() ? parseFlexibleNumber(pieceCostDraft) : 0;
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setAssignError('يرجى إدخال أجر قطعة صحيح.');
      return;
    }
    setAssignError('');
    setIsSavingAssign(true);
    try {
      const next = saveTailorDeliveryAssignment(workshopId, editingOrder.id, {
        tailorName: tailorNameDraft.trim(),
        pieceCost: Math.round(parsedCost * 100) / 100,
        notes: notesDraft.trim(),
        isDeliveredToTailor: deliveredDraft,
        isReceivedFromTailor: receivedDraft,
      });
      setAssignments(next);
      setEditingOrder(null);
      toast.success('تم تحديث تسليم الخياط');
    } finally {
      setIsSavingAssign(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        icon={<Scissors className="w-5 h-5" />}
        tone="amber"
        title="تسليمات الخياطين"
        subtitle="اعرف سريعاً من عنده كل طلب ومتى موعد تسليمه"
        backdropImage={ordersTailoringHeroImg}
        backdropAlt="متابعة تسليم الطلبات للخياطين ومراحل الإنجاز"
      />

      {/* Tailor Filter Chips Strip */}
      {tailorCards.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {tailorCards.map((tc) => {
            const isSelected = selectedTailor?.toLowerCase() === tc.name.toLowerCase();
            return (
              <button
                key={tc.name}
                type="button"
                onClick={() => setSelectedTailor((prev) => (prev?.toLowerCase() === tc.name.toLowerCase() ? null : tc.name))}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#1E2B33] text-[#F5ECD7] border-[#E08A3C]'
                    : 'bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#F2F4F5] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]'
                }`}
              >
                <Scissors className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#F0A85E] shrink-0" />
                <span>{tc.name}</span>
                <span className="tabular-nums opacity-80">({tc.activeCount})</span>
                {tc.overdueCount > 0 && (
                  <span className="text-[#B94A58] dark:text-[#E87E8B] font-black tabular-nums">
                    · {tc.overdueCount} متأخر
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث برقم الطلب أو العميل أو اسم الخياط..."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {selectedTailor && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedTailor(null)}
                className="min-h-[42px]"
              >
                عرض جميع الخياطين
              </Button>
            )}
            <Select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value as 'all' | OrderStatus | 'overdue' | 'unassigned')}
              aria-label="تصفية الحالة"
              className="min-h-[42px] text-xs font-bold"
            >
              <option value="all">كل الحالات</option>
              <option value="overdue">متأخرة</option>
              <option value="unassigned">غير مسندة</option>
              <option value="received">{ORDER_STATUS_CONFIG.received.label}</option>
              <option value="cutting">{ORDER_STATUS_CONFIG.cutting.label}</option>
              <option value="sewing">{ORDER_STATUS_CONFIG.sewing.label}</option>
              <option value="fitting">{ORDER_STATUS_CONFIG.fitting.label}</option>
              <option value="ready">{ORDER_STATUS_CONFIG.ready.label}</option>
              <option value="delivered">{ORDER_STATUS_CONFIG.delivered.label}</option>
            </Select>
          </div>
        }
      />

      {filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Scissors className="w-6 h-6 text-[#A65C1B] dark:text-[#F0A85E]" />}
          backdropImage={ordersTailoringHeroImg}
          backdropAlt="متابعة تسليم الطلبات للخياطين ومراحل الإنجاز"
          title="لا توجد طلبات مطابقة"
          description="أسند الطلبات إلى الخياطين لمتابعة من عنده كل طلب ومتى موعد تسليمه."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredOrders.map((ord) => {
            const assign = assignments[ord.id];
            const statusLabel = ORDER_STATUS_CONFIG[ord.status]?.label || ord.status;
            const late = isOrderLate(ord);
            const handoffLabel = assign?.isReceivedFromTailor
              ? 'استُلم من الخياط'
              : assign?.isDeliveredToTailor
                ? 'مع الخياط'
                : null;
            return (
              <SectionCard key={ord.id} padding="md" className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex items-start gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] text-[#1E2B33] dark:text-[#F0A85E] flex items-center justify-center shrink-0 mt-0.5">
                      <GarmentMiniGlyph order={ord} size={19} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-sm leading-snug line-clamp-2">
                        #{ord.orderNumber} — {ord.clientName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <StatusBadge tone={late ? 'rose' : ord.status === 'delivered' || ord.status === 'ready' ? 'emerald' : 'sky'} size="xs">
                          {statusLabel}
                        </StatusBadge>
                        {late && <StatusBadge tone="rose" size="xs">متأخر</StatusBadge>}
                        {handoffLabel && (
                          <StatusBadge tone={assign?.isReceivedFromTailor ? 'emerald' : 'amber'} size="xs">
                            {handoffLabel}
                          </StatusBadge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {assign?.notes && (
                  <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] leading-snug line-clamp-2">
                    {assign.notes}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-2.5 text-center text-xs tabular-nums">
                  <div className="flex flex-col items-center justify-center gap-0.5">
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">الخياط</div>
                    <div className="inline-flex items-center justify-center gap-1 max-w-full">
                      {assign?.tailorName && (
                        <span className="w-5 h-5 rounded-full border border-[#E08A3C]/75 bg-[#FFFCF5] dark:bg-[#244951] text-[#1E2B33] dark:text-[#F0A85E] text-xs font-black flex items-center justify-center shrink-0">
                          {assign.tailorName.trim().charAt(0)}
                        </span>
                      )}
                      <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] truncate">{assign?.tailorName || 'غير مسند'}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">التسليم</div>
                    <div className={`font-mono font-bold text-xs ${late ? 'text-[#B94A58] dark:text-[#E87E8B]' : 'text-[#1E2B33] dark:text-[#F2F4F5]'}`}>
                      {ord.deliveryDate ? ord.deliveryDate.slice(0, 10) : 'غير محدد'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">الأجر</div>
                    <div className="font-bold text-[#1E2B33] dark:text-[#DFD5BE]">
                      {assign?.pieceCost ? formatMoney(assign.pieceCost, currency) : '—'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#DECDA6]/80 dark:border-[#345E67]">
                  <Select
                    value={ord.status}
                    onChange={(e) => onUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                    aria-label="تحديث حالة الطلب"
                    className="min-h-[44px] text-xs font-bold flex-1"
                  >
                    <option value="received">مستلم</option>
                    <option value="cutting">قص</option>
                    <option value="sewing">خياطة</option>
                    <option value="fitting">بروفة</option>
                    <option value="ready">جاهز للتسليم</option>
                    <option value="delivered">تم التسليم</option>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openAssignModal(ord)}
                    leftIcon={<Scissors className="w-3.5 h-3.5" />}
                  >
                    إسناد
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onViewOrder(ord)}
                    title="تفاصيل الطلب"
                    aria-label="تفاصيل الطلب"
                  >
                    <Eye className="w-4 h-4" />
                  </Button>
                </div>
              </SectionCard>
            );
          })}
        </div>
      )}

      <ModalShell
        isOpen={Boolean(editingOrder)}
        onClose={() => {
          setAssignError('');
          setEditingOrder(null);
        }}
        size="sm"
        title={editingOrder ? `إسناد الطلب #${editingOrder.orderNumber}` : 'إسناد خياط'}
        subtitle="حدد الخياط وحالة التسليم والاستلام"
        icon={<Scissors className="w-5 h-5 text-amber-400" />}
        bodyClassName="p-4 sm:p-5"
      >
        <form onSubmit={handleSaveAssignment} noValidate className="space-y-3.5">
          {assignError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{assignError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">اسم الخياط *</label>
            <input
              type="text"
              autoFocus
              list="ghorzah-tailors-list"
              value={tailorNameDraft}
              onChange={(e) => {
                setTailorNameDraft(e.target.value);
                if (assignError) setAssignError('');
              }}
              placeholder="اكتب اسم الخياط أو اختر من الطاقم"
              className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            />
            {staffTailors.length > 0 && (
              <datalist id="ghorzah-tailors-list">
                {staffTailors.map((t) => (
                  <option key={t.id} value={t.name} />
                ))}
              </datalist>
            )}
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2.5 text-xs font-bold text-stone-700 dark:text-stone-200 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={deliveredDraft}
                onChange={(e) => setDeliveredDraft(e.target.checked)}
                className="w-4 h-4 accent-amber-600"
              />
              <span>تم تسليم القطعة للخياط</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs font-bold text-stone-700 dark:text-stone-200 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={receivedDraft}
                onChange={(e) => setReceivedDraft(e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
              <span>تم استلام القطعة من الخياط</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">أجر القطعة (اختياري)</label>
            <input
              type="text"
              inputMode="decimal"
              value={pieceCostDraft}
              onChange={(e) => {
                setPieceCostDraft(e.target.value);
                if (assignError) setAssignError('');
              }}
              placeholder="0"
              className="kh-input w-full min-h-[44px] text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-200 mb-1">ملاحظات (اختياري)</label>
            <textarea rows={2} value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} className="kh-input w-full text-sm" />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSavingAssign}
              onClick={() => {
                setAssignError('');
                setEditingOrder(null);
              }}
            >
              إلغاء
            </Button>
            <Button type="submit" variant="primary" loading={isSavingAssign} disabled={isSavingAssign}>
              حفظ التسليم
            </Button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
