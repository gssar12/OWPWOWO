import React, { useMemo, useState } from 'react';
import {
  LifeBuoy,
  Plus,
  RefreshCw,
  Send,
  Lock,
  Building2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageSquare
} from 'lucide-react';
import type {
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
  TailorShop,
  AdminAccount
} from '../../types';
import {
  createSupportTicketApi,
  updateSupportTicketApi,
  addSupportTicketReplyApi
} from '../../services/adminControlApi';
import {
  Button,
  EmptyState,
  FilterToolbar,
  ModalShell,
  SectionCard,
  Select,
  StatCard,
  StatusBadge
} from '../ui/DesignSystem';
import { AdminPageHeader } from './AdminUiPrimitives';

interface SupportCenterTabProps {
  tickets: SupportTicket[];
  shops: TailorShop[];
  adminAccounts: AdminAccount[];
  canManageSupport: boolean;
  isLoading: boolean;
  selectedTicketId: string | null;
  onSelectTicketId: (id: string | null) => void;
  onRefresh: () => void;
  onTicketUpserted: (ticket: SupportTicket) => void;
  onInspectShop: (shop: TailorShop) => void;
  showToast: (msg: string) => void;
}

const STATUS_LABELS: Record<SupportTicketStatus, { label: string; tone: 'rose' | 'amber' | 'sky' | 'emerald' | 'neutral' }> = {
  open: { label: 'مفتوحة', tone: 'rose' },
  in_progress: { label: 'قيد المعالجة', tone: 'amber' },
  waiting_shop: { label: 'بانتظار الورشة', tone: 'sky' },
  resolved: { label: 'تم الحل', tone: 'emerald' },
  closed: { label: 'مغلقة', tone: 'neutral' }
};

const PRIORITY_LABELS: Record<SupportTicketPriority, { label: string; tone: 'rose' | 'amber' | 'sky' | 'neutral' }> = {
  urgent: { label: 'عاجلة', tone: 'rose' },
  high: { label: 'عالية', tone: 'amber' },
  medium: { label: 'متوسطة', tone: 'sky' },
  low: { label: 'منخفضة', tone: 'neutral' }
};

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  technical: 'فني / تشغيل',
  subscription: 'اشتراك وتجديد',
  billing: 'فوترة ومدفوعات',
  measurements: 'مقاسات وتفصيل',
  inventory: 'مخزون وأقمشة',
  other: 'استفسار عام'
};

function formatArTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ar-SA', {
    timeZone: 'Asia/Riyadh',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const SupportCenterTab: React.FC<SupportCenterTabProps> = ({
  tickets,
  shops,
  adminAccounts,
  canManageSupport,
  isLoading,
  selectedTicketId,
  onSelectTicketId,
  onRefresh,
  onTicketUpserted,
  onInspectShop,
  showToast
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | SupportTicketPriority>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SupportTicketCategory>('all');

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newShopId, setNewShopId] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<SupportTicketCategory>('technical');
  const [newPriority, setNewPriority] = useState<SupportTicketPriority>('medium');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [replyMessage, setReplyMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.workshopName || '').toLowerCase().includes(q)
      );
    });
  }, [tickets, search, statusFilter, priorityFilter, categoryFilter]);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || null,
    [tickets, selectedTicketId, filteredTickets]
  );

  const stats = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let urgent = 0;
    let resolved = 0;
    tickets.forEach((t) => {
      if (t.status === 'open') open++;
      if (t.status === 'in_progress' || t.status === 'waiting_shop') inProgress++;
      if ((t.status === 'open' || t.status === 'in_progress') && (t.priority === 'urgent' || t.priority === 'high')) urgent++;
      if (t.status === 'resolved' || t.status === 'closed') resolved++;
    });
    return { open, inProgress, urgent, resolved };
  }, [tickets]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) {
      showToast('يرجى إدخال عنوان التذكرة.');
      return;
    }
    const targetShop = shops.find((s) => s.id === newShopId);
    setIsSubmitting(true);
    const res = await createSupportTicketApi({
      workshopId: targetShop?.id || 'platform-general',
      workshopName: targetShop?.name || 'تذكرة عامة على المنصة',
      subject: newSubject.trim(),
      description: newDesc.trim(),
      category: newCategory,
      priority: newPriority
    });
    setIsSubmitting(false);
    if (res.success && res.data) {
      onTicketUpserted(res.data);
      onSelectTicketId(res.data.id);
      setIsNewModalOpen(false);
      setNewSubject('');
      setNewDesc('');
      setNewShopId('');
      showToast(`تم فتح التذكرة ${res.data.ticketNumber} بنجاح.`);
    } else {
      showToast(res.error || 'تعذر إنشاء التذكرة.');
    }
  };

  const handleUpdateTicketField = async (
    ticketId: string,
    patch: Parameters<typeof updateSupportTicketApi>[1]
  ) => {
    const res = await updateSupportTicketApi(ticketId, patch);
    if (res.success && res.data) {
      onTicketUpserted(res.data);
      showToast('تم تحديث التذكرة وحفظها على الخادم.');
    } else {
      showToast(res.error || 'تعذر تحديث التذكرة.');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyMessage.trim()) return;
    setIsSendingReply(true);
    const res = await addSupportTicketReplyApi(activeTicket.id, replyMessage.trim(), isInternalNote);
    setIsSendingReply(false);
    if (res.success && res.data) {
      onTicketUpserted(res.data);
      setReplyMessage('');
      showToast(isInternalNote ? 'تم حفظ الملاحظة الداخلية لفريق الإدارة.' : 'تم إرسال الرد وتوثيقه بالتذكرة.');
    } else {
      showToast(res.error || 'تعذر إرسال الرد.');
    }
  };

  const activeTicketShop = activeTicket?.workshopId
    ? shops.find((s) => s.id === activeTicket.workshopId) || null
    : null;

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<LifeBuoy className="w-5 h-5" />}
        title="الدعم والتذاكر"
        description="إدارة تذاكر المشاغل والطلبات الفنية والمالية مع إسناد المسؤولين والملاحظات الداخلية."
        badge={
          stats.open > 0 ? (
            <StatusBadge tone="rose" size="xs">
              {stats.open} مفتوحة
            </StatusBadge>
          ) : undefined
        }
        secondaryActions={
          <Button
            variant="outline"
            size="sm"
            loading={isLoading}
            onClick={onRefresh}
            leftIcon={<RefreshCw className="w-3.5 h-3.5 text-sky-400" />}
          >
            تحديث
          </Button>
        }
        primaryAction={
          canManageSupport ? (
            <Button
              variant="luxury"
              size="sm"
              onClick={() => setIsNewModalOpen(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              تذكرة دعم جديدة
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard label="تذاكر مفتوحة" value={<span className="tabular-nums text-rose-400">{stats.open}</span>} tone="rose" icon={<AlertTriangle className="w-4 h-4" />} />
        <StatCard label="قيد المعالجة والمتابعة" value={<span className="tabular-nums text-amber-300">{stats.inProgress}</span>} tone="amber" icon={<Clock className="w-4 h-4" />} />
        <StatCard label="أولوية عاجلة / عالية" value={<span className="tabular-nums text-rose-300">{stats.urgent}</span>} tone="rose" icon={<LifeBuoy className="w-4 h-4" />} />
        <StatCard label="تم حلها وإغلاقها" value={<span className="tabular-nums text-emerald-400">{stats.resolved}</span>} tone="emerald" icon={<CheckCircle2 className="w-4 h-4" />} />
      </div>

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث برقم التذكرة، العنوان، أو اسم الورشة..."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="kh-input !w-auto text-xs">
              <option value="all">كل الحالات</option>
              <option value="open">مفتوحة</option>
              <option value="in_progress">قيد المعالجة</option>
              <option value="waiting_shop">بانتظار الورشة</option>
              <option value="resolved">تم الحل</option>
              <option value="closed">مغلقة</option>
            </Select>
            <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)} className="kh-input !w-auto text-xs">
              <option value="all">كل الأولويات</option>
              <option value="urgent">عاجلة</option>
              <option value="high">عالية</option>
              <option value="medium">متوسطة</option>
              <option value="low">منخفضة</option>
            </Select>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)} className="kh-input !w-auto text-xs">
              <option value="all">كل التصنيفات</option>
              <option value="technical">فني / تشغيل</option>
              <option value="subscription">اشتراك وتجديد</option>
              <option value="billing">فوترة ومدفوعات</option>
              <option value="measurements">مقاسات وتفصيل</option>
              <option value="inventory">مخزون وأقمشة</option>
              <option value="other">عام</option>
            </Select>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <SectionCard padding="md" className="lg:col-span-5 space-y-2.5 max-h-[680px] overflow-y-auto">
          {filteredTickets.length === 0 ? (
            <EmptyState
              icon={<LifeBuoy className="w-6 h-6 text-amber-400" />}
              title="لا توجد تذاكر دعم مطابقة"
              description="أنشئ تذكرة جديدة لمتابعة استفسارات أو مشكلات المشاغل."
              className="!bg-[#0F1B23]"
            />
          ) : (
            filteredTickets.map((t) => {
              const isSelected = activeTicket?.id === t.id;
              const st = STATUS_LABELS[t.status];
              const pr = PRIORITY_LABELS[t.priority];
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTicketId(t.id)}
                  className={`w-full text-right p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-[#22353E] border-amber-500/60'
                      : 'bg-[#0F1B23] border-[#334448] hover:border-[#4A626A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-amber-300 font-bold">{t.ticketNumber || t.id}</span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge tone={pr.tone} size="xs">{pr.label}</StatusBadge>
                      <StatusBadge tone={st.tone} size="xs">{st.label}</StatusBadge>
                    </div>
                  </div>
                  <div className="text-xs font-black text-white line-clamp-1">{t.subject}</div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#93A1AA]">
                    <span className="truncate">{t.workshopName || 'تذكرة عامة على المنصة'}</span>
                    <span className="tabular-nums">{formatArTime(t.updatedAt)}</span>
                  </div>
                </button>
              );
            })
          )}
        </SectionCard>

        <SectionCard padding="lg" className="lg:col-span-7 space-y-4">
          {!activeTicket ? (
            <EmptyState
              icon={<MessageSquare className="w-6 h-6 text-amber-400" />}
              title="اختر تذكرة لعرض التفاصيل والردود"
              className="!bg-[#0F1B23]"
            />
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#334448] pb-3.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-amber-300">{activeTicket.ticketNumber || activeTicket.id}</span>
                    <StatusBadge tone={STATUS_LABELS[activeTicket.status].tone} size="xs">
                      {STATUS_LABELS[activeTicket.status].label}
                    </StatusBadge>
                    <StatusBadge tone={PRIORITY_LABELS[activeTicket.priority].tone} size="xs">
                      أولوية {PRIORITY_LABELS[activeTicket.priority].label}
                    </StatusBadge>
                    <span className="text-[11px] text-[#93A1AA]">· {CATEGORY_LABELS[activeTicket.category]}</span>
                  </div>
                  <h3 className="text-base font-black text-white">{activeTicket.subject}</h3>
                  <div className="text-[11px] text-[#93A1AA] flex flex-wrap items-center gap-2">
                    <span>الورشة: <strong className="text-white">{activeTicket.workshopName || 'عام'}</strong></span>
                    <span>·</span>
                    <span>فُتحت: <span className="tabular-nums">{formatArTime(activeTicket.createdAt)}</span></span>
                  </div>
                </div>
                {activeTicketShop && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onInspectShop(activeTicketShop)}
                    leftIcon={<Building2 className="w-3.5 h-3.5 text-amber-400" />}
                  >
                    فتح ملف الورشة
                  </Button>
                )}
              </div>

              {activeTicket.description && (
                <div className="p-3.5 rounded-xl bg-[#0F1B23] border border-[#334448] text-xs text-[#C5CDD2] leading-relaxed whitespace-pre-wrap">
                  {activeTicket.description}
                </div>
              )}

              {canManageSupport && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-[#93A1AA] mb-1">حالة التذكرة</label>
                    <Select
                      value={activeTicket.status}
                      onChange={(e) => void handleUpdateTicketField(activeTicket.id, { status: e.target.value as SupportTicketStatus })}
                      className="kh-input"
                    >
                      <option value="open">مفتوحة</option>
                      <option value="in_progress">قيد المعالجة</option>
                      <option value="waiting_shop">بانتظار الورشة</option>
                      <option value="resolved">تم الحل</option>
                      <option value="closed">مغلقة</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#93A1AA] mb-1">الأولوية</label>
                    <Select
                      value={activeTicket.priority}
                      onChange={(e) => void handleUpdateTicketField(activeTicket.id, { priority: e.target.value as SupportTicketPriority })}
                      className="kh-input"
                    >
                      <option value="low">منخفضة</option>
                      <option value="medium">متوسطة</option>
                      <option value="high">عالية</option>
                      <option value="urgent">عاجلة</option>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#93A1AA] mb-1">إسناد إلى إداري</label>
                    <Select
                      value={activeTicket.assignedAdminId || ''}
                      onChange={(e) => {
                        const acc = adminAccounts.find((a) => a.id === e.target.value);
                        void handleUpdateTicketField(activeTicket.id, {
                          assignedAdminId: acc?.id || '',
                          assignedAdminName: acc?.name || ''
                        });
                      }}
                      className="kh-input"
                    >
                      <option value="">غير مسند</option>
                      {adminAccounts.filter((a) => a.isActive).map((acc) => (
                        <option key={acc.id} value={acc.id}>{acc.name} (@{acc.username})</option>
                      ))}
                    </Select>
                  </div>
                </div>
              )}

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {activeTicket.replies.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#0F1B23] border border-[#334448] text-xs text-[#93A1AA]">
                    لا توجد ردود أو ملاحظات داخلية بعد.
                  </div>
                ) : (
                  activeTicket.replies.map((rep) => (
                    <div
                      key={rep.id}
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        rep.isInternalNote
                          ? 'bg-amber-950/30 border-amber-500/40'
                          : 'bg-[#0F1B23] border-[#334448]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-white">{rep.authorName}</span>
                          {rep.isInternalNote ? (
                            <StatusBadge tone="amber" size="xs" icon={<Lock className="w-3 h-3" />}>
                              ملاحظة داخلية للإدارة فقط
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="sky" size="xs">رد دعم للورشة</StatusBadge>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-[#93A1AA] tabular-nums">{formatArTime(rep.createdAt)}</span>
                      </div>
                      <p className="text-[#C5CDD2] leading-relaxed whitespace-pre-wrap">{rep.message}</p>
                    </div>
                  ))
                )}
              </div>

              {canManageSupport && (
                <form onSubmit={(e) => void handleSendReply(e)} className="space-y-2.5 pt-2 border-t border-[#334448]">
                  <textarea
                    rows={3}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder={isInternalNote ? 'اكتب ملاحظة داخلية لا يراها صاحب الورشة...' : 'اكتب رد الدعم الرسمي الموثق بالتذكرة...'}
                    className="kh-input resize-none text-xs"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-amber-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isInternalNote}
                        onChange={(e) => setIsInternalNote(e.target.checked)}
                        className="accent-amber-500 rounded"
                      />
                      <Lock className="w-3.5 h-3.5" />
                      <span className="font-bold">ملاحظة داخلية لفريق الإدارة فقط</span>
                    </label>
                    <Button
                      type="submit"
                      variant="luxury"
                      size="sm"
                      loading={isSendingReply}
                      disabled={!replyMessage.trim() || isSendingReply}
                      leftIcon={<Send className="w-3.5 h-3.5" />}
                    >
                      {isInternalNote ? 'حفظ الملاحظة الداخلية' : 'إرسال الرد'}
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
        </SectionCard>
      </div>

      <ModalShell
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="إنشاء تذكرة دعم جديدة"
        icon={<LifeBuoy className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-4 sm:p-6 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="md" onClick={() => setIsNewModalOpen(false)}>إلغاء</Button>
            <Button type="submit" form="kh-new-support-ticket" variant="luxury" size="md" loading={isSubmitting}>
              إنشاء التذكرة
            </Button>
          </div>
        }
      >
        <form id="kh-new-support-ticket" onSubmit={(e) => void handleCreateTicket(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">الورشة المرتبطة (اختياري)</label>
            <Select value={newShopId} onChange={(e) => setNewShopId(e.target.value)} className="kh-input">
              <option value="">تذكرة عامة على المنصة</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.city || '—'})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">عنوان التذكرة *</label>
            <input
              type="text"
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="مثال: طلب تفعيل وحدة البدل أو مشكلة في طباعة الفاتورة"
              className="kh-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">التصنيف</label>
              <Select value={newCategory} onChange={(e) => setNewCategory(e.target.value as SupportTicketCategory)} className="kh-input">
                <option value="technical">فني / تشغيل</option>
                <option value="subscription">اشتراك وتجديد</option>
                <option value="billing">فوترة ومدفوعات</option>
                <option value="measurements">مقاسات وتفصيل</option>
                <option value="inventory">مخزون وأقمشة</option>
                <option value="other">عام</option>
              </Select>
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">الأولوية</label>
              <Select value={newPriority} onChange={(e) => setNewPriority(e.target.value as SupportTicketPriority)} className="kh-input">
                <option value="low">منخفضة</option>
                <option value="medium">متوسطة</option>
                <option value="high">عالية</option>
                <option value="urgent">عاجلة</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">تفاصيل الحالة</label>
            <textarea
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="اشرح تفاصيل البلاغ أو الطلب..."
              className="kh-input resize-none"
            />
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
