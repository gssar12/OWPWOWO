import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ClipboardCheck,
  Search,
  AlertTriangle,
  CheckCircle2,
  History,
  FileSpreadsheet,
  Printer,
  Save,
  Check,
  Calendar,
  Eye,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  MapPin,
  CheckCheck,
  X,
  Trash2,
  Edit3,
} from 'lucide-react';
import {
  InventoryFabric,
  InventoryAuditSession,
  InventoryAuditItem,
  TailorShop,
  User,
  WorkshopType,
} from '../types';
import {
  getWorkshopAuditSessions,
  prepareAuditItemsFromFabrics,
  reconcileAndCompleteAuditSession,
  exportAuditSessionCSV,
  updateWorkshopAuditSessionNotes,
  deleteWorkshopAuditSession,
} from '../utils/inventoryAuditStorage';
import { getCurrencySymbol } from '../utils/currency';
import { toast } from './ui/ToastNotification';
import {
  Button,
  EmptyState,
  ModalShell,
  SegmentedTabs,
  Select,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';

interface InventoryAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  fabrics: InventoryFabric[];
  shop?: TailorShop;
  workshopId: string;
  workshopType?: WorkshopType;
  currentUser?: User | null;
  onAuditCompleted: () => void;
}

const AUDIT_UNIT_LABELS: Record<string, string> = {
  meter: 'متر',
  yard: 'ياردة',
  roll: 'لفة',
  piece: 'قطعة',
};

const formatAuditUnit = (unit?: string): string =>
  unit ? AUDIT_UNIT_LABELS[unit] || unit : '';

const COMMON_SHORTAGE_REASONS = [
  'عجز دوري أثناء القص والتفصيل',
  'قصاصات وتالف نهاية طاقة القماش',
  'بقايا غير صالحة للاستخدام',
  'خطأ في تسجيل قياس سابق',
  'تلف قماش بسبب رطوبة أو غبار',
];

const COMMON_SURPLUS_REASONS = [
  'فائض توريد من المورد',
  'مرتجع قماش من طلب ملغي',
  'خطأ في تسجيل صرف سابق',
  'زيادة في طول الطاقة الفعلي',
];

type VarianceFilterType = 'all' | 'shortage' | 'surplus' | 'match';

export const InventoryAuditModal: React.FC<InventoryAuditModalProps> = ({
  isOpen,
  onClose,
  fabrics,
  shop,
  workshopId,
  currentUser,
  onAuditCompleted,
}) => {
  const currencySymbol = getCurrencySymbol();
  const auditorName = currentUser?.name || shop?.ownerName || 'معلم المشغل الرئيسي';

  const [activeTab, setActiveTab] = useState<'new_audit' | 'history'>('new_audit');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<VarianceFilterType>('all');

  const [auditItems, setAuditItems] = useState<InventoryAuditItem[]>([]);
  const [clearedAuditIds, setClearedAuditIds] = useState<Record<string, boolean>>({});
  const [sessionNotes, setSessionNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const [pastSessions, setPastSessions] = useState<InventoryAuditSession[]>([]);
  const [selectedPastSession, setSelectedPastSession] = useState<InventoryAuditSession | null>(null);
  const [printingSession, setPrintingSession] = useState<InventoryAuditSession | null>(null);
  const [showBlankSheetModal, setShowBlankSheetModal] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'with_variance' | 'matched'>('all');
  const [sessionToDelete, setSessionToDelete] = useState<InventoryAuditSession | null>(null);
  const [editingNotesSessionId, setEditingNotesSessionId] = useState<string | null>(null);
  const [editingNotesDraft, setEditingNotesDraft] = useState('');

  const canDeleteSessions = !currentUser?.role || currentUser.role === 'owner';

  const handleStartEditSessionNotes = (session: InventoryAuditSession) => {
    setEditingNotesSessionId(session.id);
    setEditingNotesDraft(session.notes || '');
  };

  const handleSaveSessionNotes = (sessionId: string) => {
    const updated = updateWorkshopAuditSessionNotes(workshopId, sessionId, editingNotesDraft.trim());
    setPastSessions(updated);
    if (selectedPastSession?.id === sessionId) {
      const refreshed = updated.find((s) => s.id === sessionId) || null;
      setSelectedPastSession(refreshed);
    }
    setEditingNotesSessionId(null);
    toast.success('تم تحديث ملاحظات محضر الجرد بنجاح');
  };

  const handleConfirmDeleteSession = () => {
    if (!sessionToDelete) return;
    const updated = deleteWorkshopAuditSession(workshopId, sessionToDelete.id);
    setPastSessions(updated);
    if (selectedPastSession?.id === sessionToDelete.id) {
      setSelectedPastSession(null);
    }
    setSessionToDelete(null);
    toast.info('تم حذف محضر الجرد من السجل والمزامنة');
  };

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (isOpen) {
      const items = prepareAuditItemsFromFabrics(fabrics, 'all');
      setAuditItems(items);
      setClearedAuditIds({});
      const sessions = getWorkshopAuditSessions(workshopId);
      setPastSessions(sessions);
    }
  }, [isOpen, fabrics, workshopId]);

  const stats = useMemo(() => {
    let matchedCount = 0;
    let shortageCount = 0;
    let surplusCount = 0;
    let totalShortageQty = 0;
    let totalSurplusQty = 0;
    let totalShortageVal = 0;
    let totalSurplusVal = 0;

    auditItems.forEach((item) => {
      const actual = Number(item.actualQuantity) || 0;
      const system = Number(item.systemQuantity) || 0;
      const variance = parseFloat((actual - system).toFixed(2));
      const cost = Number(item.unitCost) || 0;
      const value = Math.abs(variance * cost);

      if (variance < 0) {
        shortageCount += 1;
        totalShortageQty += Math.abs(variance);
        totalShortageVal += value;
      } else if (variance > 0) {
        surplusCount += 1;
        totalSurplusQty += variance;
        totalSurplusVal += value;
      } else {
        matchedCount += 1;
      }
    });

    const netImpact = totalSurplusVal - totalShortageVal;

    return {
      total: auditItems.length,
      matchedCount,
      shortageCount,
      surplusCount,
      totalShortageQty: parseFloat(totalShortageQty.toFixed(2)),
      totalSurplusQty: parseFloat(totalSurplusQty.toFixed(2)),
      totalShortageVal: parseFloat(totalShortageVal.toFixed(2)),
      totalSurplusVal: parseFloat(totalSurplusVal.toFixed(2)),
      netImpact: parseFloat(netImpact.toFixed(2)),
    };
  }, [auditItems]);

  const displayedItems = useMemo(() => {
    return auditItems.filter((item) => {
      const q = searchTerm.trim().toLowerCase();
      if (q) {
        const matchName = item.itemName.toLowerCase().includes(q);
        const matchColor = Boolean(item.color && item.color.toLowerCase().includes(q));
        const matchLocation = Boolean(item.location && item.location.toLowerCase().includes(q));
        if (!matchName && !matchColor && !matchLocation) return false;
      }

      if (statusFilter === 'shortage') return item.varianceType === 'shortage';
      if (statusFilter === 'surplus') return item.varianceType === 'surplus';
      if (statusFilter === 'match') return item.varianceType === 'match';

      return true;
    });
  }, [auditItems, searchTerm, statusFilter]);

  const historySummary = useMemo(() => {
    let matchedSessions = 0;
    let varianceSessions = 0;
    for (const s of pastSessions) {
      if (s.shortageCount > 0 || s.surplusCount > 0) varianceSessions++;
      else matchedSessions++;
    }
    return {
      total: pastSessions.length,
      matchedSessions,
      varianceSessions,
      latestDate: pastSessions[0]?.date || '—',
    };
  }, [pastSessions]);

  const filteredPastSessions = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return pastSessions.filter((s) => {
      const hasVar = s.shortageCount > 0 || s.surplusCount > 0;
      if (historyFilter === 'with_variance' && !hasVar) return false;
      if (historyFilter === 'matched' && hasVar) return false;
      if (!q) return true;
      return (
        s.sessionNumber.toLowerCase().includes(q) ||
        s.auditorName.toLowerCase().includes(q) ||
        s.date.includes(q) ||
        Boolean(s.notes && s.notes.toLowerCase().includes(q))
      );
    });
  }, [pastSessions, historySearch, historyFilter]);

  const handleActualQtyChange = (itemId: string, newQty: number | string) => {
    const isCleared = newQty === '';
    setClearedAuditIds((prev) => {
      if (Boolean(prev[itemId]) === isCleared) return prev;
      return { ...prev, [itemId]: isCleared };
    });
    const val = typeof newQty === 'string' ? (newQty === '' ? 0 : parseFloat(newQty) || 0) : newQty;
    const cleanQty = Math.max(0, parseFloat(val.toFixed(2)));

    setAuditItems((prev) =>
      prev.map((item) => {
        if (item.itemId === itemId) {
          const variance = parseFloat((cleanQty - item.systemQuantity).toFixed(2));
          const varianceType = variance < 0 ? 'shortage' : variance > 0 ? 'surplus' : 'match';
          const varianceValue = parseFloat(Math.abs(variance * item.unitCost).toFixed(2));

          return {
            ...item,
            actualQuantity: cleanQty,
            variance,
            varianceType,
            varianceValue,
            adjustmentReason:
              item.adjustmentReason ||
              (variance < 0
                ? COMMON_SHORTAGE_REASONS[0]
                : variance > 0
                ? COMMON_SURPLUS_REASONS[0]
                : ''),
          };
        }
        return item;
      })
    );
  };

  const handleAdjustStep = (itemId: string, delta: number) => {
    const item = auditItems.find((i) => i.itemId === itemId);
    if (!item) return;
    const target = Math.max(0, parseFloat((item.actualQuantity + delta).toFixed(2)));
    handleActualQtyChange(itemId, target);
  };

  const handleSetMatch = (itemId: string) => {
    setClearedAuditIds((prev) => (prev[itemId] ? { ...prev, [itemId]: false } : prev));
    setAuditItems((prev) =>
      prev.map((item) => {
        if (item.itemId === itemId) {
          return {
            ...item,
            actualQuantity: item.systemQuantity,
            variance: 0,
            varianceType: 'match',
            varianceValue: 0,
            adjustmentReason: '',
          };
        }
        return item;
      })
    );
  };

  const handleMatchAll = () => {
    setClearedAuditIds({});
    setAuditItems((prev) =>
      prev.map((item) => ({
        ...item,
        actualQuantity: item.systemQuantity,
        variance: 0,
        varianceType: 'match',
        varianceValue: 0,
        adjustmentReason: '',
      }))
    );
    toast.success('تمت مطابقة كافة الأصناف لرصيد النظام المسجل');
  };

  const handleReasonChange = (itemId: string, reason: string) => {
    setAuditItems((prev) =>
      prev.map((item) => {
        if (item.itemId === itemId) {
          return { ...item, adjustmentReason: reason };
        }
        return item;
      })
    );
  };

  const handleCommitReconciliation = () => {
    setIsSubmitting(true);
    try {
      const result = reconcileAndCompleteAuditSession({
        workshopId,
        auditorName,
        scope: 'all',
        items: auditItems,
        notes: sessionNotes,
        approvedBy: auditorName,
      });

      if (!result.success || !result.session) {
        toast.error(result.error || 'فشل في حفظ واعتماد محضر الجرد');
        setIsSubmitting(false);
        return;
      }

      setShowConfirmModal(false);
      toast.success(`تم اعتماد محضر الجرد (${result.session.sessionNumber}) وتسوية كافة الأرصدة بنجاح!`);

      setPastSessions(getWorkshopAuditSessions(workshopId));
      onAuditCompleted();
      setActiveTab('history');
    } catch (err) {
      console.error('Error committing audit reconciliation:', err);
      toast.error('حدث خطأ أثناء تسوية أرصدة الجرد');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        portal
        zIndexClass="z-[90]"
        size="full"
        mobileFullScreen
        headerTone="navy"
        title="جرد المخزون والتسوية"
        badge={
          <StatusBadge tone="amber" size="xs">
            مخزون الأقمشة
          </StatusBadge>
        }
        subtitle={
          <span>
            <span className="hidden sm:inline">فحص ومطابقة الكميات الفعلية · </span>
            المشرف: <strong className="text-white">{auditorName}</strong>
          </span>
        }
        icon={<ClipboardCheck className="w-5 h-5 text-[#C0AA96]" />}
        headerActions={
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowBlankSheetModal(true)}
            leftIcon={<Printer className="w-4 h-4 text-[#C0AA96]" />}
            className="!text-[#C5CDD2] hover:!bg-white/10 border !border-white/15"
            title="طباعة استمارة ورقية للعد على الرفوف"
          >
            <span className="hidden md:inline">كشف ورقي للرفوف</span>
            <span className="md:hidden">ورقي</span>
          </Button>
        }
        bodyClassName="p-0 flex flex-col md:!overflow-hidden"
        footer={
          activeTab === 'new_audit' ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-2.5 w-full">
              <div className="hidden sm:block flex-1 min-w-0">
                <input
                  type="text"
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="ملاحظات ختامية حول جلسة الجرد (اختياري)..."
                  className="kh-input text-xs sm:text-sm"
                />
              </div>
              <div className="flex flex-row sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                <Button type="button" variant="outline" onClick={onClose} className="shrink-0 sm:w-auto">
                  إلغاء
                </Button>
                <Button
                  type="button"
                  variant="luxury"
                  disabled={isSubmitting || auditItems.length === 0}
                  onClick={() => setShowConfirmModal(true)}
                  leftIcon={<Save className="w-4 h-4 shrink-0" />}
                  className="flex-1 sm:flex-initial sm:w-auto"
                >
                  <span className="sm:hidden">اعتماد الجرد</span>
                  <span className="hidden sm:inline">اعتماد الجرد وتسوية الأرصدة فوراً</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between w-full">
              <span className="text-xs text-[#626B73] dark:text-[#93A1AA] font-bold">
                إجمالي المحاضر المعتمدة: {pastSessions.length}
              </span>
              <Button type="button" variant="outline" onClick={onClose}>
                إغلاق
              </Button>
            </div>
          )
        }
      >
        {/* Sub-Bar: Tabs + Match All */}
        <div className="flex flex-wrap items-center justify-between px-4 sm:px-6 py-2.5 bg-[#EEF2F5] dark:bg-[#0F1B23] border-b border-[#D4DEE5] dark:border-[#334448] shrink-0 gap-2">
          <SegmentedTabs
            size="sm"
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'new_audit', label: 'جلسة جرد جديدة' },
              { id: 'history', label: 'سجل المحاضر', count: pastSessions.length },
            ]}
          />

          {activeTab === 'new_audit' && (
            <Button
              type="button"
              size="sm"
              variant="success"
              onClick={handleMatchAll}
              leftIcon={<CheckCheck className="w-4 h-4" />}
              title="مطابقة كافة الأصناف لرصيد النظام المسجل بضغطة واحدة"
            >
              مطابقة الكل للرصيد
            </Button>
          )}
        </div>

        {/* TAB 1: NEW AUDIT SESSION */}
        {activeTab === 'new_audit' && (
          <div className="flex-1 flex flex-col md:min-h-0 md:overflow-hidden bg-[#EEF2F5] dark:bg-[#192730]">
            {/* Summary & Search Strip */}
            <div className="p-3 sm:p-5 bg-[#F8FAFB] dark:bg-[#1D2B33] border-b border-[#D4DEE5] dark:border-[#334448] shrink-0 space-y-2.5 sm:space-y-3">
              <StatStrip
                columnsClassName="grid-cols-2 sm:grid-cols-5"
                items={[
                  { label: 'الأصناف', value: `${stats.total} صنف` },
                  { label: 'مطابقة', value: stats.matchedCount, tone: 'emerald' },
                  {
                    label: 'عجز',
                    value: `${stats.shortageCount} (${stats.totalShortageQty > 0 ? `-${stats.totalShortageQty}` : '0'})`,
                    tone: 'rose',
                  },
                  {
                    label: 'زيادة',
                    value: `${stats.surplusCount} (${stats.totalSurplusQty > 0 ? `+${stats.totalSurplusQty}` : '0'})`,
                    tone: 'amber',
                  },
                  {
                    label: 'صافي الأثر',
                    value: `${stats.netImpact > 0 ? '+' : ''}${stats.netImpact} ${currencySymbol}`,
                    tone: stats.netImpact < 0 ? 'rose' : stats.netImpact > 0 ? 'emerald' : 'amber',
                  },
                ]}
              />

              <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#626B73] dark:text-[#93A1AA] pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="بحث باسم القماش أو اللون أو موقع الرف..."
                    className="kh-input !pr-10 !pl-9 text-sm"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      aria-label="مسح البحث"
                      className="absolute left-1.5 sm:left-2.5 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded-lg text-[#626B73] hover:text-[#111820] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <SegmentedTabs
                  size="sm"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  items={[
                    { id: 'all', label: 'الكل', count: stats.total },
                    { id: 'shortage', label: 'عجز', count: stats.shortageCount },
                    { id: 'surplus', label: 'زيادة', count: stats.surplusCount },
                    { id: 'match', label: 'مطابق', count: stats.matchedCount },
                  ]}
                />
              </div>
            </div>

            {/* Items List */}
            <div className="flex-1 md:min-h-0 md:overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-5 lg:p-6">
              {displayedItems.length === 0 ? (
                <EmptyState
                  icon={<ClipboardCheck className="w-7 h-7" />}
                  title="لا توجد أصناف تطابق البحث أو الفلتر"
                  action={
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setSearchTerm('');
                        setStatusFilter('all');
                      }}
                    >
                      عرض كافة الأصناف
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3 sm:space-y-4">
                  {displayedItems.map((item, index) => {
                    const isShortage = item.varianceType === 'shortage';
                    const isSurplus = item.varianceType === 'surplus';
                    const isMatch = item.varianceType === 'match';

                    return (
                      <div
                        key={item.itemId}
                        className={`rounded-2xl sm:rounded-3xl border p-4 sm:p-5 transition-colors shadow-2xs ${
                          isShortage
                            ? 'border-[#C44B5C]/65 bg-[#C44B5C]/10 dark:bg-[#C44B5C]/15 ring-1 ring-[#C44B5C]/25'
                            : isSurplus
                            ? 'border-[#B87542]/65 bg-[#B87542]/10 dark:bg-[#B87542]/15 ring-1 ring-[#B87542]/25'
                            : 'bg-[#F8FAFB] dark:bg-[#1D2B33] border-[#D4DEE5] dark:border-[#334448] hover:border-[#B99879] dark:hover:border-[#3E5358]'
                        }`}
                      >
                        {/* Card Top */}
                        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E4EBEF] dark:border-[#334448]">
                          <div className="flex items-center gap-3 min-w-0">
                            {item.colorHex ? (
                              <span
                                className="w-6 h-6 rounded-md border border-[#D4DEE5] dark:border-[#3E5358] shadow-2xs shrink-0"
                                style={{ backgroundColor: item.colorHex }}
                                title={item.color || 'لون القماش'}
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-md bg-[#EEF2F5] dark:bg-[#22353E] shrink-0" />
                            )}
                            <div className="min-w-0">
                              <h3 className="text-base sm:text-lg font-black text-[#111820] dark:text-white leading-tight">
                                {item.itemName}
                              </h3>
                              <div className="flex items-center gap-2 text-xs sm:text-sm text-[#626B73] dark:text-[#93A1AA] font-semibold mt-1">
                                <span>{item.color || 'لون أساسي'}</span>
                                <span>·</span>
                                <span className="flex items-center gap-1 text-[#111820] dark:text-[#C5CDD2]">
                                  <MapPin className="w-3.5 h-3.5 text-[#626B73] dark:text-[#93A1AA] shrink-0" />
                                  <span>{item.location || 'الرف الرئيسي'}</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="text-left shrink-0 bg-[#FAFAF8] dark:bg-[#0F1B23] px-3 py-1.5 rounded-xl border border-[#D4DEE5] dark:border-[#334448]">
                            <span className="text-[11px] text-[#626B73] dark:text-[#93A1AA] block font-bold">
                              رصيد النظام
                            </span>
                            <span className="font-mono font-black text-sm sm:text-base text-[#111820] dark:text-white tabular-nums">
                              {item.systemQuantity} {formatAuditUnit(item.unit)}
                            </span>
                          </div>
                        </div>

                        {/* Card Center: Touch Counter */}
                        <div className="py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2">
                            <span className="text-xs sm:text-sm font-bold text-[#111820] dark:text-[#C5CDD2] sm:min-w-[90px]">
                              العد الفعلي:
                            </span>

                            <div className="flex items-center gap-1.5 sm:gap-2">
                              <button
                                type="button"
                                onClick={() => handleAdjustStep(item.itemId, -1)}
                                className="w-10 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-[#EEF2F5] hover:bg-[#E1E9EE] active:bg-[#D4DEE5] dark:bg-[#22353E] dark:hover:bg-[#283E48] text-[#111820] dark:text-white border border-[#D4DEE5] dark:border-[#3E5358] flex items-center justify-center font-black text-xl sm:text-2xl cursor-pointer shadow-2xs select-none transition-[transform,background-color] duration-150 active:scale-95 shrink-0"
                                title="إنقاص 1"
                              >
                                -
                              </button>

                              <input
                                ref={(el) => {
                                  inputRefs.current[item.itemId] = el;
                                }}
                                type="number"
                                min="0"
                                step="0.5"
                                value={clearedAuditIds[item.itemId] ? '' : item.actualQuantity}
                                onChange={(e) => handleActualQtyChange(item.itemId, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                    e.preventDefault();
                                    const next = displayedItems[index + 1];
                                    if (next && inputRefs.current[next.itemId]) {
                                      inputRefs.current[next.itemId]?.focus();
                                      inputRefs.current[next.itemId]?.select();
                                    }
                                  } else if (e.key === 'ArrowUp') {
                                    e.preventDefault();
                                    const prev = displayedItems[index - 1];
                                    if (prev && inputRefs.current[prev.itemId]) {
                                      inputRefs.current[prev.itemId]?.focus();
                                      inputRefs.current[prev.itemId]?.select();
                                    }
                                  }
                                }}
                                className="w-20 xs:w-24 sm:w-36 h-11 sm:h-14 text-center font-mono font-black text-lg sm:text-2xl rounded-xl sm:rounded-2xl border-2 border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#0F1B23] text-[#171C20] dark:text-white focus:outline-none focus:border-[#B87542] focus:ring-4 focus:ring-[#B87542]/20 tabular-nums shadow-xs"
                              />

                              <button
                                type="button"
                                onClick={() => handleAdjustStep(item.itemId, 1)}
                                className="w-10 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-[#ECE2CE] hover:bg-[#DDD0B8] active:bg-[#C9B99B] dark:bg-[#22353E] dark:hover:bg-[#283E48] text-[#171C20] dark:text-white border border-[#C9B99B] dark:border-[#304750] flex items-center justify-center font-black text-xl sm:text-2xl cursor-pointer shadow-2xs select-none transition-[transform,background-color] duration-150 active:scale-95 shrink-0"
                                title="زيادة 1"
                              >
                                +
                              </button>

                              <button
                                type="button"
                                onClick={() => handleAdjustStep(item.itemId, 5)}
                                dir="ltr"
                                className="px-2 sm:px-2.5 h-11 sm:h-14 rounded-xl bg-[#ECE2CE] hover:bg-[#DDD0B8] active:bg-[#C9B99B] dark:bg-[#22353E] dark:hover:bg-[#283E48] text-[#171C20] dark:text-[#C5CDD2] border border-[#C9B99B] dark:border-[#304750] font-mono font-bold text-xs sm:text-sm cursor-pointer shadow-2xs shrink-0"
                                title="زيادة 5"
                              >
                                +5
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isMatch ? (
                              <div className="w-full sm:w-auto px-4 py-3 rounded-2xl bg-[#65B58F]/15 border border-[#65B58F]/35 text-[#226345] dark:text-[#65B58F] text-xs sm:text-sm font-black flex items-center justify-center gap-2">
                                <Check className="w-4 h-4 text-[#226345] dark:text-[#65B58F] stroke-[3]" />
                                <span>مطابق لرصيد النظام</span>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleSetMatch(item.itemId)}
                                leftIcon={<Check className="w-4 h-4 stroke-[3] text-[#226345] dark:text-[#65B58F]" />}
                                className="w-full sm:w-auto !border-[#65B58F]/60 !text-[#226345] dark:!text-[#65B58F]"
                              >
                                تعيين مطابق ({item.systemQuantity} {formatAuditUnit(item.unit)})
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Card Bottom: Variance Banner & Reason */}
                        {!isMatch && (
                          <div className="pt-3 border-t border-[#C9B99B] dark:border-[#304750] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0F1B23] border border-[#C9B99B] dark:border-[#304750] font-bold text-xs sm:text-sm">
                              {isShortage ? (
                                <div className="flex items-center gap-2 text-[#992F3E] dark:text-[#E28592] font-black">
                                  <ArrowDownLeft className="w-4 h-4 text-[#C44B5C]" />
                                  <span>عجز مخزني: <span dir="ltr" className="inline-block">{item.variance}</span> {formatAuditUnit(item.unit)}</span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 text-[#8B5128] dark:text-[#C0AA96] font-black">
                                  <ArrowUpRight className="w-4 h-4 text-[#B87542] dark:text-[#C0AA96]" />
                                  <span>زيادة مخزنية: <span dir="ltr" className="inline-block">+{item.variance}</span> {formatAuditUnit(item.unit)}</span>
                                </div>
                              )}

                              <div className="font-mono font-black text-xs sm:text-sm tabular-nums">
                                {isShortage ? (
                                  <span className="text-[#992F3E] dark:text-[#E28592]">
                                    الأثر المالي: <span dir="ltr" className="inline-block">-{item.varianceValue}</span> {currencySymbol}
                                  </span>
                                ) : (
                                  <span className="text-[#8B5128] dark:text-[#C0AA96]">
                                    الأثر المالي: <span dir="ltr" className="inline-block">+{item.varianceValue}</span> {currencySymbol}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="block text-xs font-bold text-[#626B73] dark:text-[#93A1AA]">
                                سبب الفارق والتسوية:
                              </label>
                              <Select
                                value={item.adjustmentReason}
                                onChange={(e) => handleReasonChange(item.itemId, e.target.value)}
                                className="kh-input text-xs sm:text-sm font-semibold"
                              >
                                {(isShortage ? COMMON_SHORTAGE_REASONS : COMMON_SURPLUS_REASONS).map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Mobile-only optional session notes inside scrollable body so sticky footer stays slim */}
              <div className="sm:hidden mt-4 pt-3 border-t border-[#C9B99B] dark:border-[#304750]">
                <label className="block text-xs font-bold text-[#4F565B] dark:text-[#A6B6C0] mb-1.5">
                  ملاحظات ختامية حول جلسة الجرد (اختياري)
                </label>
                <input
                  type="text"
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="أضف ملاحظة إن وجدت..."
                  className="kh-input text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AUDIT ARCHIVE & HISTORY */}
        {activeTab === 'history' && (
          <div className="flex-1 md:min-h-0 md:overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6 space-y-4 bg-[#E6DBC7] dark:bg-[#192730]">
            {/* Compact Header + Archive Overview */}
            <div className="bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 space-y-3.5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-[#171C20] dark:text-white">
                    سجل محاضر الجرد والتسويات
                  </h3>
                  <p className="text-xs text-[#666B6E] dark:text-[#93A1AA] mt-0.5">
                    أرشيف موثق لجميع محاضر الجرد المعتمدة وتفاصيل الفروقات المالية
                  </p>
                </div>

                {pastSessions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums bg-[#F9F3E6] dark:bg-[#0F1B23] border border-[#C9B99B] dark:border-[#304750] rounded-xl px-3 py-2 shrink-0">
                    <div>
                      <span className="text-[#666B6E] dark:text-[#93A1AA]">المحاضر: </span>
                      <strong className="font-black text-[#171C20] dark:text-white">{historySummary.total}</strong>
                    </div>
                    <span className="text-[#C9B99B] dark:text-[#304750]">·</span>
                    <div>
                      <span className="text-[#666B6E] dark:text-[#93A1AA]">مطابق: </span>
                      <strong className="font-black text-[#226345] dark:text-[#65B58F]">{historySummary.matchedSessions}</strong>
                    </div>
                    <span className="text-[#C9B99B] dark:text-[#304750]">·</span>
                    <div>
                      <span className="text-[#666B6E] dark:text-[#93A1AA]">بتسويات: </span>
                      <strong className="font-black text-[#8B5128] dark:text-[#C0AA96]">{historySummary.varianceSessions}</strong>
                    </div>
                    <span className="hidden sm:inline text-[#C9B99B] dark:text-[#304750]">·</span>
                    <div className="hidden sm:block">
                      <span className="text-[#666B6E] dark:text-[#93A1AA]">آخر جرد: </span>
                      <strong className="font-bold text-[#171C20] dark:text-[#C5CDD2]">{historySummary.latestDate}</strong>
                    </div>
                  </div>
                )}
              </div>

              {pastSessions.length > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2.5 border-t border-[#DACDB5] dark:border-[#304750]">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#626B73] dark:text-[#93A1AA] pointer-events-none" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="ابحث برقم المحضر، اسم المشرف، التاريخ، أو الملاحظات..."
                      className="kh-input pr-10 pl-9 text-xs min-h-[40px]"
                    />
                    {historySearch && (
                      <button
                        type="button"
                        onClick={() => setHistorySearch('')}
                        aria-label="مسح البحث"
                        className="absolute left-1.5 sm:left-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded-lg text-[#626B73] hover:text-[#111820] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <SegmentedTabs<'all' | 'with_variance' | 'matched'>
                    size="sm"
                    value={historyFilter}
                    onChange={setHistoryFilter}
                    items={[
                      { id: 'all', label: 'الكل', count: historySummary.total },
                      { id: 'with_variance', label: 'بها تسويات', count: historySummary.varianceSessions },
                      { id: 'matched', label: 'مطابقة', count: historySummary.matchedSessions },
                    ]}
                  />
                </div>
              )}
            </div>

            {pastSessions.length === 0 ? (
              <EmptyState
                icon={<History className="w-7 h-7" />}
                title="لا توجد محاضر جرد سابقة"
                description='قم بإنهاء أول جلسة جرد من تبويب "جلسة جرد جديدة" لحفظها هنا'
                action={
                  <Button type="button" variant="primary" size="sm" onClick={() => setActiveTab('new_audit')}>
                    بدء جلسة جرد الآن
                  </Button>
                }
              />
            ) : filteredPastSessions.length === 0 ? (
              <EmptyState
                icon={<Search className="w-6 h-6" />}
                title="لا توجد محاضر مطابقة لخيارات البحث"
                description="جرّب تغيير نص البحث أو إعادة ضبط الفلتر لعرض كافة المحاضر المعتمدة."
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setHistorySearch('');
                      setHistoryFilter('all');
                    }}
                  >
                    عرض كافة المحاضر
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredPastSessions.map((session) => {
                    const hasVariance = session.shortageCount > 0 || session.surplusCount > 0;
                    const net = session.netFinancialVariance;
                    return (
                      <div
                        key={session.id}
                        onClick={() => setSelectedPastSession(session)}
                        className="p-3.5 bg-[#F9F3E6] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] space-y-3 text-right shadow-2xs cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-lg bg-[#143C42] text-[#C0AA96] font-mono font-black text-xs tabular-nums">
                                {session.sessionNumber}
                              </span>
                              <StatusBadge tone={hasVariance ? 'amber' : 'emerald'} size="xs">
                                {hasVariance ? 'مسوى بفارق' : 'مطابق 100%'}
                              </StatusBadge>
                            </div>
                            <div className="text-[11px] text-[#626B73] dark:text-[#93A1AA] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                              <span>{session.date} · {session.time}</span>
                              <span>·</span>
                              <span className="truncate">المشرف: {session.auditorName}</span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 xs:grid-cols-4 gap-y-2 xs:gap-y-0 border-y border-[#E4EBEF] dark:border-[#334448] py-2.5 xs:divide-x xs:divide-x-reverse xs:divide-[#E4EBEF] dark:xs:divide-[#334448] text-center text-xs tabular-nums">
                          <div className="px-1">
                            <span className="text-[10px] text-[#626B73] dark:text-[#93A1AA] block">الأصناف</span>
                            <strong className="font-black text-[#111820] dark:text-white">{session.totalItemsCount}</strong>
                          </div>
                          <div className="px-1">
                            <span className="text-[10px] text-[#626B73] dark:text-[#93A1AA] block">مطابق</span>
                            <strong className="font-black text-[#226345] dark:text-[#65B58F]">{session.matchedCount}</strong>
                          </div>
                          <div className="px-1">
                            <span className="text-[10px] text-[#626B73] dark:text-[#93A1AA] block">عجز / زيادة</span>
                            <strong className="font-black text-[#992F3E] dark:text-[#E28592]">
                              {session.shortageCount}/{session.surplusCount}
                            </strong>
                          </div>
                          <div className="px-1">
                            <span className="text-[10px] text-[#626B73] dark:text-[#93A1AA] block">صافي الأثر</span>
                            <strong
                              className={`font-mono font-black ${
                                net < 0
                                  ? 'text-[#992F3E] dark:text-[#E28592]'
                                  : net > 0
                                    ? 'text-[#226345] dark:text-[#65B58F]'
                                    : 'text-[#111820] dark:text-[#C5CDD2]'
                              }`}
                            >
                              {net > 0 ? `+${net}` : net}
                            </strong>
                          </div>
                        </div>

                        {session.notes && (
                          <p className="text-[11px] text-[#626B73] dark:text-[#C5CDD2] line-clamp-1">
                            ملاحظة: {session.notes}
                          </p>
                        )}

                        <div
                          className="flex flex-wrap items-center gap-2 pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="flex-1"
                            onClick={() => setSelectedPastSession(session)}
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                          >
                            عرض البنود
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setPrintingSession(session)}
                            leftIcon={<Printer className="w-3.5 h-3.5 text-[#8B5128] dark:text-[#C0AA96]" />}
                          >
                            طباعة
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            onClick={() => exportAuditSessionCSV(session, currencySymbol)}
                            title="تصدير Excel"
                          >
                            <FileSpreadsheet className="w-4 h-4 text-[#226345] dark:text-[#65B58F]" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            onClick={() => {
                              setSelectedPastSession(session);
                              handleStartEditSessionNotes(session);
                            }}
                            title="تعديل الملاحظات"
                          >
                            <Edit3 className="w-4 h-4 text-[#143C42] dark:text-[#89C4CC]" />
                          </Button>
                          {canDeleteSessions && (
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              onClick={() => setSessionToDelete(session)}
                              title="حذف المحضر"
                            >
                              <Trash2 className="w-4 h-4 text-[#C44B5C]" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
            )}
          </div>
        )}
      </ModalShell>

      {/* Confirmation Sub-Modal */}
      <ModalShell
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        portal
        zIndexClass="z-[110]"
        size="md"
        headerTone="amber"
        title="تأكيد اعتماد الجرد وتسوية الأرصدة"
        icon={<AlertTriangle className="w-5 h-5 text-[#C0AA96]" />}
        footer={
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConfirmModal(false)}
              className="w-full sm:flex-1"
            >
              تراجع ومراجعة
            </Button>
            <Button
              type="button"
              variant="luxury"
              loading={isSubmitting}
              onClick={handleCommitReconciliation}
              className="w-full sm:flex-1"
            >
              {isSubmitting ? 'جاري التسوية...' : 'نعم، اعتمد وسوّي الآن'}
            </Button>
          </div>
        }
      >
        <p className="text-xs sm:text-sm text-[#626B73] dark:text-[#C5CDD2] leading-relaxed">
          سيتم تحديث أرصدة المخزون الفعلية فوراً في النظام وتوثيق حركات التسوية في السجل التاريخي.
        </p>

        <div className="p-4 bg-[#F9F3E6] dark:bg-[#0F1B23] rounded-2xl border border-[#C9B99B] dark:border-[#304750] text-xs sm:text-sm space-y-2 text-[#171C20] dark:text-[#C5CDD2]">
          <div className="flex justify-between">
            <span>الأصناف المفحوصة:</span>
            <span className="font-bold text-[#171C20] dark:text-white tabular-nums">{stats.total} صنف</span>
          </div>
          <div className="flex justify-between text-[#992F3E] dark:text-[#E28592]">
            <span>بنود العجز:</span>
            <span className="font-bold tabular-nums">
              {stats.shortageCount} بند (-{stats.totalShortageVal} {currencySymbol})
            </span>
          </div>
          <div className="flex justify-between text-[#8B5128] dark:text-[#C0AA96]">
            <span>بنود الزيادة:</span>
            <span className="font-bold tabular-nums">
              {stats.surplusCount} بند (+{stats.totalSurplusVal} {currencySymbol})
            </span>
          </div>
          <div className="flex justify-between font-black pt-2 border-t border-[#DACDB5] dark:border-[#304750] text-[#171C20] dark:text-white">
            <span>صافي الأثر المالي:</span>
            <span className="font-mono text-base tabular-nums">
              {stats.netImpact > 0 ? '+' : ''}
              {stats.netImpact} {currencySymbol}
            </span>
          </div>
        </div>
      </ModalShell>

      {/* Past Session Detail Sub-Modal */}
      <ModalShell
        isOpen={Boolean(selectedPastSession)}
        onClose={() => setSelectedPastSession(null)}
        portal
        zIndexClass="z-[110]"
        size="4xl"
        mobileFullScreen
        headerTone="navy"
        title={selectedPastSession ? `محضر جرد ${selectedPastSession.sessionNumber}` : ''}
        subtitle={
          selectedPastSession
            ? `تاريخ الاعتماد: ${selectedPastSession.date} ${selectedPastSession.time} · المشرف: ${selectedPastSession.auditorName}`
            : ''
        }
        icon={<ClipboardCheck className="w-5 h-5 text-[#C0AA96]" />}
        footer={
          selectedPastSession ? (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const target = selectedPastSession;
                  setSelectedPastSession(null);
                  setPrintingSession(target);
                }}
                leftIcon={<Printer className="w-4 h-4 text-[#8B5128] dark:text-[#C0AA96]" />}
                className="w-full sm:w-auto"
              >
                طباعة المحضر
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => exportAuditSessionCSV(selectedPastSession, currencySymbol)}
                leftIcon={<FileSpreadsheet className="w-4 h-4 text-[#226345] dark:text-[#65B58F]" />}
                className="w-full sm:w-auto"
              >
                تصدير CSV
              </Button>
              <Button type="button" variant="primary" onClick={() => setSelectedPastSession(null)} className="w-full sm:w-auto">
                إغلاق
              </Button>
            </div>
          ) : undefined
        }
      >
        {selectedPastSession && (
          <div className="space-y-4">
            <StatStrip
              columnsClassName="grid-cols-2 sm:grid-cols-4"
              items={[
                { label: 'إجمالي الأصناف', value: `${selectedPastSession.totalItemsCount} صنف` },
                { label: 'مطابق', value: `${selectedPastSession.matchedCount} صنف`, tone: 'emerald' },
                {
                  label: 'عجز / زيادة',
                  value: `${selectedPastSession.shortageCount} عجز · ${selectedPastSession.surplusCount} زيادة`,
                  tone: 'amber',
                },
                {
                  label: 'صافي الأثر المالي',
                  value: `${selectedPastSession.netFinancialVariance > 0 ? '+' : ''}${selectedPastSession.netFinancialVariance} ${currencySymbol}`,
                  tone:
                    selectedPastSession.netFinancialVariance < 0
                      ? 'rose'
                      : selectedPastSession.netFinancialVariance > 0
                        ? 'emerald'
                        : 'default',
                },
              ]}
            />

            {/* Editable Session Notes Box */}
            <div className="p-3.5 rounded-2xl border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#0F1B23] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#171C20] dark:text-[#C5CDD2]">ملاحظات محضر الجرد</span>
                {editingNotesSessionId !== selectedPastSession.id && (
                  <button
                    type="button"
                    onClick={() => handleStartEditSessionNotes(selectedPastSession)}
                    className="text-[#8B5128] dark:text-[#C0AA96] hover:underline font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{selectedPastSession.notes ? 'تعديل الملاحظة' : 'إضافة ملاحظة'}</span>
                  </button>
                )}
              </div>
              {editingNotesSessionId === selectedPastSession.id ? (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={editingNotesDraft}
                    onChange={(e) => setEditingNotesDraft(e.target.value)}
                    placeholder="أدخل ملاحظات المراجعة أو سبب الفروقات..."
                    className="kh-input flex-1 text-xs"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="luxury"
                      onClick={() => handleSaveSessionNotes(selectedPastSession.id)}
                    >
                      حفظ
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingNotesSessionId(null)}
                    >
                      إلغاء
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-[#626B73] dark:text-[#C5CDD2]">
                  {selectedPastSession.notes || 'لا توجد ملاحظات مسجلة لهذا المحضر.'}
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedPastSession.items.map((item) => (
                <div
                  key={item.itemId}
                  className="p-3.5 rounded-2xl border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#0F1B23] space-y-2.5 text-xs flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-black text-[#171C20] dark:text-white text-sm break-words">
                        {item.itemName}
                      </span>
                      {item.variance === 0 ? (
                        <StatusBadge tone="emerald" size="xs">
                          مطابق
                        </StatusBadge>
                      ) : item.variance < 0 ? (
                        <StatusBadge tone="rose" size="xs">
                          <span dir="ltr" className="inline-block">{item.variance}</span> {formatAuditUnit(item.unit)}
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone="amber" size="xs">
                          <span dir="ltr" className="inline-block">+{item.variance}</span> {formatAuditUnit(item.unit)}
                        </StatusBadge>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DACDB5] dark:border-[#304750] text-center">
                      <div>
                        <span className="text-[10px] text-[#626B73] dark:text-[#93A1AA] block">النظام</span>
                        <strong className="font-mono tabular-nums text-[#111820] dark:text-white">
                          {item.systemQuantity} {formatAuditUnit(item.unit)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#626B73] dark:text-[#93A1AA] block">الفعلي</span>
                        <strong className="font-mono tabular-nums text-[#111820] dark:text-white">
                          {item.actualQuantity} {formatAuditUnit(item.unit)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#626B73] dark:text-[#93A1AA] block">
                          الأثر المالي
                        </span>
                        <strong className="font-mono tabular-nums text-[#111820] dark:text-white">
                          {item.varianceValue > 0 ? `${item.varianceValue} ${currencySymbol}` : '-'}
                        </strong>
                      </div>
                    </div>
                  </div>
                  {item.adjustmentReason && (
                    <div className="text-[11px] text-[#626B73] dark:text-[#C5CDD2] pt-1">
                      السبب: {item.adjustmentReason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </ModalShell>

      {/* Printable Official Report (White Paper Preserved) */}
      {printingSession && (
        <ModalShell
          isOpen={Boolean(printingSession)}
          onClose={() => setPrintingSession(null)}
          portal
          printable
          zIndexClass="z-[110]"
          size="3xl"
          mobileFullScreen
          headerTone="light"
          title={`معاينة طباعة: ${printingSession.sessionNumber}`}
          icon={<Printer className="w-5 h-5 text-amber-400" />}
          panelClassName="!bg-white !text-stone-950"
          bodyClassName="print-paper-surface p-4 sm:p-8 bg-white text-stone-950 space-y-5"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full print:hidden">
              <Button type="button" variant="outline" onClick={() => setPrintingSession(null)}>
                إغلاق
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => window.print()}
                leftIcon={<Printer className="w-4 h-4" />}
              >
                طباعة فورية
              </Button>
            </div>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b-2 border-stone-800">
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-stone-950">
                {shop?.name || 'مشغل الخياطة والتفصيل'}
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                محضر جرد المخزون الدوري والتسوية المحاسبية
              </p>
            </div>
            <div className="text-right sm:text-left font-mono text-xs sm:text-sm">
              <div className="font-black text-sm text-stone-900">{printingSession.sessionNumber}</div>
              <div className="text-stone-500">التاريخ: {printingSession.date}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs sm:text-sm text-stone-700">
            <div>
              المشرف: <strong className="text-stone-900">{printingSession.auditorName}</strong>
            </div>
            <div>
              الحالة: <strong className="text-emerald-700">معتمد ومسوى</strong>
            </div>
            <div>
              عدد البنود: <strong className="text-stone-900">{printingSession.totalItemsCount}</strong>
            </div>
            <div>
              صافي الأثر:{' '}
              <strong className="text-stone-900 tabular-nums">
                {printingSession.netFinancialVariance} {currencySymbol}
              </strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-right text-xs sm:text-sm border border-stone-300 border-collapse">
              <thead>
                <tr className="bg-stone-100 text-stone-900 border-b border-stone-300">
                  <th className="py-2 px-2 border-l border-stone-300">#</th>
                  <th className="py-2 px-2 border-l border-stone-300">اسم الصنف</th>
                  <th className="py-2 px-2 border-l border-stone-300 text-center">رصيد النظام</th>
                  <th className="py-2 px-2 border-l border-stone-300 text-center">الرصيد الفعلي</th>
                  <th className="py-2 px-2 border-l border-stone-300 text-center">الفارق</th>
                  <th className="py-2 px-2 border-l border-stone-300 text-center">الأثر المالي</th>
                  <th className="py-2 px-2">سبب التسوية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {printingSession.items.map((it, idx) => (
                  <tr key={it.itemId}>
                    <td className="py-2 px-2 border-l border-stone-200 text-stone-500 font-mono">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-2 border-l border-stone-200 font-bold">{it.itemName}</td>
                    <td className="py-2 px-2 border-l border-stone-200 text-center font-mono tabular-nums">
                      {it.systemQuantity} {it.unit}
                    </td>
                    <td className="py-2 px-2 border-l border-stone-200 text-center font-mono font-bold tabular-nums">
                      {it.actualQuantity} {it.unit}
                    </td>
                    <td className="py-2 px-2 border-l border-stone-200 text-center font-mono tabular-nums">
                      {it.variance === 0 ? '0' : `${it.variance > 0 ? '+' : ''}${it.variance}`}
                    </td>
                    <td className="py-2 px-2 border-l border-stone-200 text-center font-mono tabular-nums">
                      {it.varianceValue > 0 ? `${it.varianceValue} ${currencySymbol}` : '-'}
                    </td>
                    <td className="py-2 px-2 text-stone-600">{it.adjustmentReason || 'مطابق'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-6 grid grid-cols-1 xs:grid-cols-2 gap-6 sm:gap-8 text-center text-xs sm:text-sm">
            <div className="border-t border-stone-300 pt-2">
              <p className="font-bold text-stone-800">توقيع القائم بالجرد</p>
              <p className="text-stone-500 mt-1">{printingSession.auditorName}</p>
            </div>
            <div className="border-t border-stone-300 pt-2">
              <p className="font-bold text-stone-800">اعتماد إدارة المشغل</p>
              <p className="text-stone-500 mt-1">{printingSession.approvedBy || 'الإدارة'}</p>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Printable Blank Field Count Sheet (White Paper Preserved) */}
      <ModalShell
        isOpen={showBlankSheetModal}
        onClose={() => setShowBlankSheetModal(false)}
        portal
        printable
        zIndexClass="z-[110]"
        size="4xl"
        mobileFullScreen
        headerTone="light"
        title="استمارة حصر وجرد المخزون الميداني"
        icon={<FileText className="w-5 h-5 text-amber-400" />}
        panelClassName="!bg-white !text-stone-950"
        bodyClassName="print-paper-surface p-4 sm:p-8 bg-white text-stone-950 space-y-5"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full print:hidden">
            <Button type="button" variant="outline" onClick={() => setShowBlankSheetModal(false)}>
              إغلاق
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => window.print()}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              طباعة الاستمارة للبدء
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b-2 border-stone-800">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-black text-stone-950">
              {shop?.name || 'مشغل الخياطة والتفصيل'}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              استمارة حصر وجرد المخزون الميداني (ورقة العمل على الرفوف)
            </p>
          </div>
          <div className="text-right sm:text-left font-mono text-xs sm:text-sm">
            <div className="text-stone-500">التاريخ: {new Date().toLocaleDateString('ar-SA-u-nu-latn')}</div>
            <div className="text-stone-500">المشرف: {auditorName}</div>
          </div>
        </div>

        <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs sm:text-sm text-stone-700 print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-600 shrink-0" />
            <span>اطبع هذه الورقة وسجل الأرقام بالقلم على الرفوف قبل إدخالها في النظام.</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-right text-xs sm:text-sm border border-stone-400 border-collapse">
            <thead>
              <tr className="bg-stone-100 text-stone-900 border-b border-stone-400">
                <th className="py-2 px-2 border-l border-stone-400 text-center w-10">#</th>
                <th className="py-2 px-3 border-l border-stone-400">اسم الصنف والمواصفات</th>
                <th className="py-2 px-2 border-l border-stone-400 text-center">اللون</th>
                <th className="py-2 px-3 border-l border-stone-400 text-center">الرف / الموقع</th>
                <th className="py-2 px-3 border-l border-stone-400 text-center w-36">
                  العد الفعلي (ميدانياً)
                </th>
                <th className="py-2 px-3 w-48">ملاحظات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-300">
              {auditItems.map((item, idx) => (
                <tr key={item.itemId} className="h-10">
                  <td className="py-2 px-2 border-l border-stone-300 text-center font-mono text-stone-500">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 border-l border-stone-300 font-bold text-stone-900">
                    {item.itemName}
                  </td>
                  <td className="py-2 px-2 border-l border-stone-300 text-center text-stone-600">
                    {item.color || '-'}
                  </td>
                  <td className="py-2 px-3 border-l border-stone-300 text-center text-stone-600">
                    {item.location || 'الرف الرئيسي'}
                  </td>
                  <td className="py-2 px-3 border-l border-stone-300 text-center font-mono bg-stone-50/50">
                    <div className="w-full border-b border-dashed border-stone-400 h-6" />
                  </td>
                  <td className="py-2 px-3 text-stone-400">
                    <div className="w-full border-b border-dashed border-stone-300 h-6" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-6 grid grid-cols-1 xs:grid-cols-2 gap-6 sm:gap-8 text-center text-xs sm:text-sm">
          <div className="border-t border-stone-300 pt-2">
            <p className="font-bold text-stone-800">توقيع الفاحص الميداني</p>
            <p className="text-stone-400 mt-4">............................</p>
          </div>
          <div className="border-t border-stone-300 pt-2">
            <p className="font-bold text-stone-800">اعتماد مشرف الجرد</p>
            <p className="text-stone-400 mt-4">............................</p>
          </div>
        </div>
      </ModalShell>

      {/* Delete Past Audit Session Confirmation */}
      <ModalShell
        isOpen={Boolean(sessionToDelete)}
        onClose={() => setSessionToDelete(null)}
        portal
        zIndexClass="z-[120]"
        size="sm"
        headerTone="rose"
        title="تأكيد حذف محضر الجرد"
        subtitle={sessionToDelete ? `${sessionToDelete.sessionNumber} — ${sessionToDelete.date}` : ''}
        icon={<Trash2 className="w-5 h-5 text-[#E28592]" />}
        bodyClassName="p-5 space-y-3 text-xs sm:text-sm"
        footer={
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 w-full">
            <Button type="button" variant="outline" onClick={() => setSessionToDelete(null)} className="w-full sm:w-auto">
              إلغاء
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDeleteSession}
              leftIcon={<Trash2 className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              تأكيد الحذف
            </Button>
          </div>
        }
      >
        <p className="text-[#111820] dark:text-[#C5CDD2] leading-relaxed font-medium">
          هل أنت متأكد من حذف محضر الجرد{' '}
          <strong className="font-mono text-[#111820] dark:text-white">
            {sessionToDelete?.sessionNumber}
          </strong>{' '}
          من الأرشيف والمزامنة السحابية؟ لن تتأثر كميات الأقمشة الحالية في المخزون، لكن سيتم حذف سجل هذا المحضر نهائياً.
        </p>
      </ModalShell>
    </>
  );
};

