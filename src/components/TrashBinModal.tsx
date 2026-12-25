import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  ClipboardList,
  RotateCcw,
  Search,
  Trash2,
  Users,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  TRASH_CHANGE_EVENT,
  TRASH_RETENTION_DAYS,
  TrashBinEntry,
  clearAllTrash,
  getTrashEntries,
  getTrashRemainingDays,
  removeTrashEntry,
} from '../utils/trashStorage';
import { Button, ModalShell, SegmentedTabs, StatusBadge } from './ui/DesignSystem';
import { playAtelierSound } from '../utils/atelierAudio';
import { toast } from './ui/ToastNotification';

interface TrashBinModalProps {
  isOpen: boolean;
  onClose: () => void;
  workshopId: string;
  onRestoreEntry: (entry: TrashBinEntry) => void;
}

export const TrashBinModal: React.FC<TrashBinModalProps> = ({
  isOpen,
  onClose,
  workshopId,
  onRestoreEntry,
}) => {
  const [entries, setEntries] = useState<TrashBinEntry[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'order' | 'client'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmPermanentId, setConfirmPermanentId] = useState<string | null>(null);
  const [confirmEmptyAll, setConfirmEmptyAll] = useState(false);

  const reloadEntries = () => {
    setEntries(getTrashEntries(workshopId));
  };

  useEffect(() => {
    if (!isOpen) {
      setConfirmPermanentId(null);
      setConfirmEmptyAll(false);
      return;
    }
    reloadEntries();
  }, [isOpen, workshopId]);

  useEffect(() => {
    const handler = () => reloadEntries();
    window.addEventListener(TRASH_CHANGE_EVENT, handler);
    return () => window.removeEventListener(TRASH_CHANGE_EVENT, handler);
  }, [workshopId]);

  const counts = useMemo(() => {
    let orders = 0;
    let clients = 0;
    for (const e of entries) {
      if (e.itemType === 'order') orders++;
      else clients++;
    }
    return { all: entries.length, order: orders, client: clients };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (filterType !== 'all' && e.itemType !== filterType) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.subtitle.toLowerCase().includes(q) ||
        (e.meta || '').toLowerCase().includes(q)
      );
    });
  }, [entries, filterType, searchQuery]);

  const handleRestore = (entry: TrashBinEntry) => {
    playAtelierSound('goldCelebrate');
    onRestoreEntry(entry);
    setEntries(getTrashEntries(workshopId));
    setConfirmPermanentId(null);
  };

  const handlePermanentDelete = (entry: TrashBinEntry) => {
    playAtelierSound('snip');
    const next = removeTrashEntry(workshopId, entry.id);
    setEntries(next);
    setConfirmPermanentId(null);
    toast.info('تم الحذف النهائي', entry.title);
  };

  const handleEmptyAll = () => {
    playAtelierSound('snip');
    clearAllTrash(workshopId);
    setEntries([]);
    setConfirmEmptyAll(false);
    toast.info('تم تفريغ سلة المحذوفات بالكامل');
  };

  if (!isOpen) return null;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="سلة المحذوفات المؤقتة"
      subtitle={`تُحفظ الطلبات والعملاء المحذوفون هنا لمدة ${TRASH_RETENTION_DAYS} يوماً قبل الحذف التلقائي النهائي`}
      icon={<Trash2 className="w-5 h-5" />}
      badge={
        <StatusBadge tone={entries.length > 0 ? 'amber' : 'emerald'} size="xs">
          {entries.length > 0 ? `${entries.length} عنصر قابل للاستعادة` : 'السلة فارغة'}
        </StatusBadge>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div>
            {entries.length > 0 && !confirmEmptyAll && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmEmptyAll(true)}
                leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
                className="text-rose-700 dark:text-rose-300 border-rose-300/70 dark:border-rose-500/40"
              >
                تفريغ السلة بالكامل
              </Button>
            )}
            {entries.length > 0 && confirmEmptyAll && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  تأكيد حذف الكل نهائياً؟
                </span>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleEmptyAll}
                >
                  نعم، احذف الكل
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmEmptyAll(false)}
                >
                  تراجع
                </Button>
              </div>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            إغلاق
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Filter Tabs + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <SegmentedTabs
            size="sm"
            value={filterType}
            onChange={(val) => setFilterType(val as 'all' | 'order' | 'client')}
            items={[
              { id: 'all', label: `الكل (${counts.all})` },
              { id: 'order', label: `الطلبات (${counts.order})`, icon: <ClipboardList className="w-3.5 h-3.5" /> },
              { id: 'client', label: `العملاء (${counts.client})`, icon: <Users className="w-3.5 h-3.5" /> },
            ]}
          />

          {entries.length > 0 && (
            <div className="relative flex-1 sm:max-w-[230px]">
              <Search className="w-3.5 h-3.5 text-[#666B6E] dark:text-[#A6B6C0] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في المحذوفات..."
                className="w-full h-9 pr-8 pl-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-semibold text-[#171C20] dark:text-white placeholder:text-[#666B6E] focus:outline-none focus:border-[#CC7233]"
              />
            </div>
          )}
        </div>

        {/* Entries List */}
        {filteredEntries.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-2xl border border-dashed border-[#C9B99B] dark:border-[#364F59] bg-[#F9F3E6]/60 dark:bg-[#0C161D]/45 space-y-2.5">
            <div className="w-12 h-12 rounded-2xl mx-auto bg-emerald-500/12 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-black text-[#171C20] dark:text-white">
              {entries.length === 0 ? 'سلة المحذوفات فارغة تماماً' : 'لا توجد نتائج مطابقة للبحث'}
            </h4>
            <p className="text-xs text-[#525E68] dark:text-[#A6B6C0] max-w-sm mx-auto leading-relaxed">
              {entries.length === 0
                ? 'عند حذف أي طلب أو ملف عميل بالخطأ، سيظهر هنا تلقائياً لتتمكن من استعادته بضغطة زر خلال 30 يوماً.'
                : 'جرّب تعديل كلمة البحث أو تغيير تبويب التصفية.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[54vh] overflow-y-auto pl-0.5">
            {filteredEntries.map((entry) => {
              const remainingDays = getTrashRemainingDays(entry.expiresAt);
              const isOrder = entry.itemType === 'order';
              const deletedDateStr = new Date(entry.deletedAt).toLocaleDateString('ar-SA', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              });

              return (
                <div
                  key={entry.id}
                  className="p-3.5 rounded-2xl bg-[#F9F3E6] dark:bg-[#122029] border border-[#C9B99B] dark:border-[#304750] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:border-[#CC7233]/55"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isOrder
                          ? 'bg-amber-500/12 border-amber-500/30 text-amber-700 dark:text-amber-300'
                          : 'bg-[#154A52]/12 border-[#154A52]/25 text-[#154A52] dark:bg-[#1E616B]/40 dark:border-[#52BFC9]/35 dark:text-[#78D3DC]'
                      }`}
                    >
                      {isOrder ? <ClipboardList className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge tone={isOrder ? 'amber' : 'sky'} size="xs">
                          {isOrder ? 'طلب تفصيل' : 'ملف عميل'}
                        </StatusBadge>
                        <h4 className="text-sm font-black text-[#171C20] dark:text-white truncate">
                          {entry.title}
                        </h4>
                      </div>
                      <p className="text-xs font-semibold text-[#4F565B] dark:text-[#D0DBE2] truncate">
                        {entry.subtitle}
                        {entry.meta ? ` · ${entry.meta}` : ''}
                      </p>
                      <div className="flex items-center gap-3 flex-wrap text-[11px] font-semibold text-[#666B6E] dark:text-[#93A1AA]">
                        <span>حُذف بتاريخ: {deletedDateStr}</span>
                        <span>بواسطة: {entry.deletedBy}</span>
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            remainingDays <= 5
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          متبقي {remainingDays} {remainingDays === 1 ? 'يوم' : 'يوماً'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {confirmPermanentId === entry.id ? (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handlePermanentDelete(entry)}
                        >
                          تأكيد الحذف
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmPermanentId(null)}
                        >
                          إلغاء
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleRestore(entry)}
                          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        >
                          استعادة
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmPermanentId(entry.id)}
                          aria-label={`حذف نهائي ${entry.title}`}
                          title="حذف نهائي لا يمكن التراجع عنه"
                          className="text-rose-600 dark:text-rose-400 border-rose-300/60 dark:border-rose-500/35 px-2.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
