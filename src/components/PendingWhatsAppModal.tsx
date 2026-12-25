import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  MessageCircle,
  Send,
  Trash2,
  Copy,
  Check,
  Clock,
  Wifi,
  WifiOff,
  User,
  Phone,
  ExternalLink,
  Smartphone,
  Search,
  Edit3,
  Save,
  CheckCheck,
  Layers,
} from 'lucide-react';
import {
  PendingWhatsAppMessage,
  getPendingWhatsAppMessages,
  removePendingWhatsAppMessage,
  clearPendingWhatsAppMessages,
  updatePendingWhatsAppMessage,
} from '../utils/whatsAppStorage';
import {
  getWhatsAppDirectUrl,
  getWhatsAppAppProtocolUrl,
  getSmsDirectUrl,
} from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { useOnlineStatus } from '../utils/usePWAInstall';
import { toast } from './ui/ToastNotification';
import { copyTextToClipboard } from '../utils/clipboard';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import {
  Button,
  EmptyState,
  ModalShell,
  SegmentedTabs,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';

interface PendingWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  workshopId?: string;
}

export const PendingWhatsAppModal: React.FC<PendingWhatsAppModalProps> = ({
  isOpen,
  onClose,
  workshopId,
}) => {
  const { isOnline } = useOnlineStatus();
  const [messages, setMessages] = useState<PendingWhatsAppMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<
    'all' | 'ready' | 'progress' | 'voucher'
  >('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [isClearAllConfirmOpen, setIsClearAllConfirmOpen] = useState(false);

  const loadMessages = () => {
    setMessages(getPendingWhatsAppMessages(workshopId));
  };

  useEffect(() => {
    if (isOpen) {
      loadMessages();
      setSearchQuery('');
      setEditingId(null);
    }
  }, [isOpen, workshopId]);

  useEffect(() => {
    const handleUpdate = () => {
      loadMessages();
    };
    window.addEventListener('pendingWhatsAppChange', handleUpdate);
    return () => window.removeEventListener('pendingWhatsAppChange', handleUpdate);
  }, [workshopId]);

  const uniqueClientsCount = useMemo(() => {
    const set = new Set(messages.map((m) => m.clientPhone || m.clientName));
    return set.size;
  }, [messages]);

  const filteredMessages = useMemo(() => {
    return messages.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchName = item.clientName.toLowerCase().includes(q);
        const matchPhone = item.clientPhone.toLowerCase().includes(q);
        const matchOrder = (item.orderNumber || '').toLowerCase().includes(q);
        const matchMsg = item.message.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchOrder && !matchMsg) return false;
      }

      if (selectedFilter === 'ready') {
        return (
          item.templateLabel?.includes('جاهز') ||
          item.message.includes('جاهز') ||
          item.message.includes('للاستلام')
        );
      }
      if (selectedFilter === 'progress') {
        return (
          item.templateLabel?.includes('بدء') ||
          item.templateLabel?.includes('تنفيذ') ||
          item.templateLabel?.includes('بروفة') ||
          item.message.includes('التفصيل') ||
          item.message.includes('البروفة')
        );
      }
      if (selectedFilter === 'voucher') {
        return (
          item.templateLabel?.includes('سند') ||
          item.templateLabel?.includes('فاتورة') ||
          item.templateLabel?.includes('رصيد') ||
          item.message.includes('سند') ||
          item.message.includes('الفاتورة')
        );
      }

      return true;
    });
  }, [messages, searchQuery, selectedFilter]);

  const handleSendNow = (msg: PendingWhatsAppMessage) => {
    if (!msg.clientPhone) {
      toast.error('رقم هاتف العميل غير متوفر');
      return;
    }
    const url = isOnline
      ? getWhatsAppDirectUrl(msg.clientPhone, msg.message)
      : getWhatsAppAppProtocolUrl(msg.clientPhone, msg.message);

    openSafeExternalUrl(url);
    toast.success(`تم فتح واتساب لإرسال الرسالة إلى (${msg.clientName})`);

    removePendingWhatsAppMessage(msg.id);
    loadMessages();
  };

  const handleSendViaNativeApp = (msg: PendingWhatsAppMessage) => {
    if (!msg.clientPhone) {
      toast.error('رقم هاتف العميل غير متوفر');
      return;
    }
    const url = getWhatsAppAppProtocolUrl(msg.clientPhone, msg.message);
    window.location.href = url;
    toast.success(`تم تشغيل تطبيق واتساب مباشرة بجهازك (${msg.clientName})`);
    removePendingWhatsAppMessage(msg.id);
    loadMessages();
  };

  const handleSendViaSms = (msg: PendingWhatsAppMessage) => {
    if (!msg.clientPhone) {
      toast.error('رقم هاتف العميل غير متوفر');
      return;
    }
    const url = getSmsDirectUrl(msg.clientPhone, msg.message);
    window.location.href = url;
    toast.info('تم فتح تطبيق الرسائل النصية القصيرة (SMS) بالشريحة');
  };

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedId(id);
      toast.success('تم نسخ نص الرسالة إلى الحافظة');
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      toast.error('تعذر نسخ النص تلقائياً');
    }
  };

  const handleStartEdit = (msg: PendingWhatsAppMessage) => {
    setEditingId(msg.id);
    setEditText(msg.message);
  };

  const handleSaveEdit = (id: string) => {
    if (!editText.trim()) {
      toast.error('لا يمكن ترك الرسالة فارغة');
      return;
    }
    updatePendingWhatsAppMessage(id, { message: editText.trim() });
    setEditingId(null);
    loadMessages();
    toast.success('تم حفظ التعديل على الرسالة');
  };

  const handleDelete = (id: string, clientName: string) => {
    removePendingWhatsAppMessage(id);
    loadMessages();
    toast.info(`تم حذف رسالة العميل (${clientName}) من الصندوق المعلق`);
  };

  const confirmClearAll = () => {
    clearPendingWhatsAppMessages();
    loadMessages();
    toast.info('تم إفراغ صندوق الرسائل المعلقة بالكامل');
  };

  const handleSendFirstInQueue = () => {
    if (filteredMessages.length === 0) return;
    handleSendNow(filteredMessages[0]);
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      const today = new Date().toDateString() === d.toDateString();
      const timeStr = d.toLocaleTimeString('ar-SA-u-nu-latn', {
        hour: '2-digit',
        minute: '2-digit',
      });
      if (today) {
        return `اليوم ${timeStr}`;
      }
      return `${timeStr} · ${d.toLocaleDateString('ar-SA-u-nu-latn')}`;
    } catch {
      return iso;
    }
  };

  return (
    <>
      <ModalShell
        isOpen={isOpen}
        onClose={onClose}
        portal
        zIndexClass="z-[110]"
        size="4xl"
        mobileFullScreen
        headerTone="navy"
        ariaLabelledBy="pending-modal-title"
        title="صندوق رسائل واتساب المعلقة (Outbox)"
        badge={
          <StatusBadge tone="emerald" size="xs">
            {messages.length} معلقة
          </StatusBadge>
        }
        subtitle={
          <span className="inline-flex items-center gap-2 flex-wrap">
            {isOnline ? (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                <Wifi className="w-3.5 h-3.5" />
                <span>الإنترنت متصل</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                <WifiOff className="w-3.5 h-3.5" />
                <span>وضع عدم الاتصال</span>
              </span>
            )}
            <span className="hidden sm:inline text-[#93A1AA]">·</span>
            <span className="text-[#C5CDD2]">
              {isOnline
                ? 'يمكنك إرسال الرسائل الآن مباشرة إلى حسابات العملاء بضغطة زر'
                : 'الرسائل محفوظة محلياً ولن تُفقد حتى عودة الشبكة'}
            </span>
          </span>
        }
        icon={<MessageCircle className="w-5 h-5 text-[#65B58F]" />}
        bodyClassName="p-0 flex flex-col !overflow-hidden"
        footer={
          <div className="w-full flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="text-xs text-[#626B73] dark:text-[#93A1AA] font-semibold text-center sm:text-right">
              الصندوق يعمل بالتخزين المحلي المستقل عن الشبكة
            </div>
            <Button type="button" variant="primary" onClick={onClose} className="w-full sm:w-auto">
              إغلاق الصندوق
            </Button>
          </div>
        }
      >
        {/* Pinned Stats & Search Bar */}
        <div className="shrink-0 bg-[#ECE2CE] dark:bg-[#0F1B23] border-b border-[#C9B99B] dark:border-[#304750] px-3.5 sm:px-6 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <StatStrip
              columnsClassName="grid-cols-2"
              className="bg-[#F9F3E6] dark:bg-[#1B2B34] sm:min-w-[260px]"
              items={[
                { label: 'إجمالي الرسائل', value: messages.length, tone: 'amber' },
                { label: 'العملاء', value: uniqueClientsCount, tone: 'emerald' },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              {filteredMessages.length > 0 && isOnline && (
                <Button
                  type="button"
                  size="sm"
                  variant="success"
                  onClick={handleSendFirstInQueue}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                >
                  إرسال التالية مباشرة
                </Button>
              )}

              {messages.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsClearAllConfirmOpen(true)}
                  leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
                  className="!text-rose-600 dark:!text-rose-400 !border-rose-200 dark:!border-rose-500/35"
                >
                  إفراغ الصندوق
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#666B6E] dark:text-[#93A1AA] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم، الجوال، أو رقم الطلب..."
                className="kh-input !pr-10 !pl-9 !min-h-[40px] text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute left-1.5 sm:left-2.5 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 flex items-center justify-center rounded-lg text-[#666B6E] dark:text-[#93A1AA] hover:text-[#171C20] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <SegmentedTabs
              size="sm"
              value={selectedFilter}
              onChange={setSelectedFilter}
              items={[
                { id: 'all', label: 'الكل', count: messages.length },
                { id: 'ready', label: 'جاهز للاستلام' },
                { id: 'progress', label: 'قيد التفصيل' },
                { id: 'voucher', label: 'سندات وفواتير' },
              ]}
            />
          </div>
        </div>

        {/* Messages List */}
        <div className="flex-1 min-h-0 p-3.5 sm:p-6 overflow-y-auto overscroll-contain space-y-4 bg-[#E6DBC7]/75 dark:bg-[#192730]/80">
          {filteredMessages.length === 0 ? (
            <EmptyState
              icon={<CheckCheck className="w-7 h-7 text-[#226345] dark:text-[#65B58F]" />}
              title={
                searchQuery || selectedFilter !== 'all'
                  ? 'لا توجد رسائل مطابقة لخيارات البحث'
                  : 'صندوق الرسائل المعلقة فارغ وجاهز'
              }
              description={
                searchQuery || selectedFilter !== 'all'
                  ? 'جرّب كتابة اسم آخر أو مسح عبارة البحث لإظهار جميع الرسائل.'
                  : 'كل رسائل المشغل تم إرسالها بنجاح للعملاء. عند حفظ أي رسالة لإرسالها لاحقاً ستظهر هنا فوراً.'
              }
            />
          ) : (
            filteredMessages.map((item, idx) => {
              const isEditing = editingId === item.id;

              return (
                <div
                  key={item.id}
                  className="bg-[#F9F3E6] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 sm:p-5 shadow-2xs hover:border-[#B87542]/70 dark:hover:border-[#B87542]/50 transition-colors flex flex-col gap-3.5"
                >
                  {/* Item Top Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DACDB5] dark:border-[#304750] pb-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-[#B87542]/15 text-[#8B5128] dark:text-[#C0AA96] border border-[#B87542]/35 flex items-center justify-center font-black text-sm shrink-0">
                        {item.clientName ? item.clientName.charAt(0) : <User className="w-5 h-5" />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <strong className="text-sm sm:text-base font-black text-[#111820] dark:text-white">
                            {item.clientName}
                          </strong>
                          {item.orderNumber && (
                            <StatusBadge tone="neutral" size="xs">
                              طلب #{item.orderNumber}
                            </StatusBadge>
                          )}
                          {item.templateLabel && (
                            <StatusBadge tone="amber" size="xs">
                              {item.templateLabel}
                            </StatusBadge>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 text-xs text-[#626B73] dark:text-[#93A1AA] mt-1 flex-wrap">
                          <span className="flex items-center gap-1 font-bold">
                            <Phone className="w-3.5 h-3.5 text-[#226345] dark:text-[#65B58F]" />
                            <span dir="ltr" className="tabular-nums font-mono">
                              {item.clientPhone}
                            </span>
                          </span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{formatDate(item.createdAt)}</span>
                          </span>
                          <span>·</span>
                          <span className="text-[11px] tabular-nums">
                            الرسالة #{idx + 1}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!isEditing && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleStartEdit(item)}
                          className="hover:!text-amber-600 dark:hover:!text-amber-400"
                          title="تعديل نص الرسالة"
                          aria-label="تعديل نص الرسالة"
                        >
                          <Edit3 className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(item.id, item.clientName)}
                        className="hover:!text-rose-600 dark:hover:!text-rose-400"
                        title="حذف هذه الرسالة من الصندوق"
                        aria-label="حذف هذه الرسالة من الصندوق"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Message Body */}
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        rows={5}
                        className="kh-input text-xs sm:text-sm leading-relaxed"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingId(null)}
                        >
                          إلغاء التعديل
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="luxury"
                          onClick={() => handleSaveEdit(item.id)}
                          leftIcon={<Save className="w-3.5 h-3.5" />}
                        >
                          حفظ التعديل
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative bg-[#65B58F]/[0.08] dark:bg-[#65B58F]/10 rounded-xl p-3.5 border border-[#65B58F]/25 dark:border-[#65B58F]/30 text-xs sm:text-sm text-[#111820] dark:text-[#C5CDD2] font-medium whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto">
                      {item.message}

                      <div className="flex items-center justify-end gap-1 mt-2 text-[10px] text-[#626B73] dark:text-[#93A1AA] select-none">
                        <span>محفوظة بالانتظار</span>
                        <CheckCheck className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  )}

                  {/* Action Buttons Toolbar */}
                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button
                        type="button"
                        size="sm"
                        variant="success"
                        onClick={() => handleSendNow(item)}
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                      >
                        إرسال عبر واتساب الآن
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => handleSendViaNativeApp(item)}
                        leftIcon={<ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                        title="فتح تطبيق واتساب المثبت بالجهاز مباشرة بدون الحاجة لمتصفح"
                      >
                        تطبيق واتساب المباشر
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => handleSendViaSms(item)}
                        leftIcon={<Smartphone className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />}
                        title="إرسال عبر تطبيق الرسائل النصية القصيرة (SMS) بدون إنترنت"
                      >
                        SMS الشريحة
                      </Button>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopy(item.id, item.message)}
                      leftIcon={
                        copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {copiedId === item.id ? 'تم النسخ' : 'نسخ النص'}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ModalShell>

      <ConfirmDialogModal
        isOpen={isClearAllConfirmOpen}
        title="إفراغ صندوق الرسائل المعلقة"
        description="هل أنت متأكد من رغبتك في إفراغ كافة الرسائل المعلقة في الصندوق؟"
        confirmLabel="نعم، إفراغ الصندوق"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={confirmClearAll}
        onCancel={() => setIsClearAllConfirmOpen(false)}
      />
    </>
  );
};
