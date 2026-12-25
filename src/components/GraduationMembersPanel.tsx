import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardList,
  Copy,
  Filter,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { GraduationMember } from '../types';
import {
  analyzeGraduationMembers,
  duplicateGraduationMember,
  parseWhatsAppGraduationList,
} from '../utils/graduationOrder';
import { normalizeArabicText } from '../utils/searchUtils';
import { copyTextToClipboard } from '../utils/clipboard';
import { Button } from './ui/DesignSystem';

interface GraduationMembersPanelProps {
  members: GraduationMember[];
  quantity: number;
  readOnly?: boolean;
  onChange?: (next: GraduationMember[]) => void;
  title?: string;
}

export const GraduationMembersPanel: React.FC<GraduationMembersPanelProps> = ({
  members,
  quantity,
  readOnly = false,
  onChange,
  title = 'قائمة أعضاء الطلب الجماعي',
}) => {
  const [copiedType, setCopiedType] = useState<'embroidery' | 'sizes' | null>(null);
  const [highlightedMemberId, setHighlightedMemberId] = useState<string | null>(null);
  const [isBatchPasteOpen, setIsBatchPasteOpen] = useState(false);
  const [rawPasteText, setRawPasteText] = useState('');
  const [defaultPasteSize, setDefaultPasteSize] = useState('');
  const [pasteMode, setPasteMode] = useState<'append' | 'replace'>('append');
  const [batchPasteSuccessCount, setBatchPasteSuccessCount] = useState<number | null>(null);
  const [filterMissingOnly, setFilterMissingOnly] = useState(false);

  const pendingFocusIdRef = useRef<string | null>(null);
  const nameInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const sizeInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const rowCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const safeTargetQty = Math.max(1, Math.round(Number(quantity) || 1));

  const analysis = useMemo(
    () => analyzeGraduationMembers(members, normalizeArabicText),
    [members]
  );

  const handleJumpToMember = (key: string) => {
    setHighlightedMemberId(key);
    const cardEl = rowCardRefs.current[key];
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const sizeInput = sizeInputRefs.current[key];
    if (sizeInput) {
      sizeInput.focus();
      sizeInput.select?.();
    }
  };

  const displayedMembers = useMemo(() => {
    const mapped = members.map((m, idx) => ({ member: m, originalIndex: idx }));
    if (!filterMissingOnly) {
      return mapped;
    }
    return mapped.filter(({ member }) =>
      Boolean(!member.sizeOrHeight?.trim() && (member.name?.trim() || member.notes?.trim()))
    );
  }, [members, filterMissingOnly]);

  const parsedPreview = useMemo(() => {
    return parseWhatsAppGraduationList(rawPasteText, defaultPasteSize);
  }, [rawPasteText, defaultPasteSize]);

  const hasExistingData = useMemo(
    () => members.some((m) => Boolean(m.name?.trim() || m.sizeOrHeight?.trim())),
    [members]
  );

  const validExistingCount = useMemo(
    () => members.filter((m) => Boolean(m.name?.trim() || m.sizeOrHeight?.trim())).length,
    [members]
  );

  useEffect(() => {
    const targetId = pendingFocusIdRef.current;
    if (!targetId) return;

    // Small delay ensures DOM is committed so smooth scroll & soft keyboard focus work reliably
    const timer = window.setTimeout(() => {
      const cardEl = rowCardRefs.current[targetId];
      const inputEl = nameInputRefs.current[targetId];

      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      if (inputEl) {
        inputEl.focus();
        inputEl.select?.();
      }

      pendingFocusIdRef.current = null;
    }, 60);

    const highlightTimer = window.setTimeout(() => {
      setHighlightedMemberId((prev) => (prev === targetId ? null : prev));
    }, 2500);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(highlightTimer);
    };
  }, [members]);

  const handleAddRow = () => {
    if (!onChange) return;
    const newId = `gm-${Date.now()}-${members.length}`;
    pendingFocusIdRef.current = newId;
    setHighlightedMemberId(newId);
    const next: GraduationMember[] = [
      ...members,
      {
        id: newId,
        name: '',
        sizeOrHeight: '',
        notes: '',
      },
    ];
    onChange(next);
  };

  const handleRemoveRow = (key: string) => {
    if (!onChange) return;
    onChange(
      members.filter((m, idx) => (m.id || `gm-${idx}`) !== key)
    );
  };

  const handleDuplicateRow = (key: string) => {
    if (!onChange) return;
    const newId = `gm-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    pendingFocusIdRef.current = newId;
    setHighlightedMemberId(newId);
    const next = duplicateGraduationMember(members, key, () => newId);
    onChange(next);
  };

  const handleConfirmBatchPaste = () => {
    if (!onChange || parsedPreview.length === 0) return;

    const newMembers: GraduationMember[] = parsedPreview.map((item, idx) => ({
      id: `gm-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      name: item.name,
      sizeOrHeight: item.sizeOrHeight || '',
      notes: item.notes || '',
    }));

    let next: GraduationMember[];
    if (pasteMode === 'replace' || !hasExistingData) {
      next = newMembers;
    } else {
      const existing = members.filter((m) => Boolean(m.name?.trim() || m.sizeOrHeight?.trim()));
      next = [...existing, ...newMembers];
    }

    onChange(next);
    setIsBatchPasteOpen(false);
    setRawPasteText('');
    setDefaultPasteSize('');
    setBatchPasteSuccessCount(parsedPreview.length);

    // Auto-focus on the first added member's row if desired
    if (newMembers[0]?.id) {
      pendingFocusIdRef.current = newMembers[0].id;
      setHighlightedMemberId(newMembers[0].id);
    }

    window.setTimeout(() => {
      setBatchPasteSuccessCount(null);
    }, 4000);
  };

  const handleUpdateRow = (
    key: string,
    field: 'name' | 'sizeOrHeight' | 'notes',
    value: string
  ) => {
    if (!onChange) return;
    onChange(
      members.map((m, idx) =>
        (m.id || `gm-${idx}`) === key ? { ...m, [field]: value } : m
      )
    );
  };

  const handleCopyEmbroidery = async () => {
    if (!analysis.embroideryListText) return;
    const ok = await copyTextToClipboard(analysis.embroideryListText);
    if (ok) {
      setCopiedType('embroidery');
      window.setTimeout(() => {
        setCopiedType((prev) => (prev === 'embroidery' ? null : prev));
      }, 2000);
    }
  };

  const handleCopySizes = async () => {
    if (!analysis.sizesSummaryText) return;
    const ok = await copyTextToClipboard(analysis.sizesSummaryText);
    if (ok) {
      setCopiedType('sizes');
      window.setTimeout(() => {
        setCopiedType((prev) => (prev === 'sizes' ? null : prev));
      }, 2000);
    }
  };

  const isTargetComplete = analysis.completedCount >= safeTargetQty;
  const canCopy = analysis.completedCount >= 1;

  return (
    <div className="rounded-2xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#FBF6EB] dark:bg-[#182730] p-3.5 sm:p-4 space-y-3">
      {/* Header Row: Title + Completion Counter + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[#154A52]/10 dark:bg-[#52BFC9]/15 text-[#154A52] dark:text-[#78D3DC] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </span>
          <span className="font-black text-xs sm:text-sm text-[#151B1F] dark:text-white">
            {title}
          </span>
          <span
            className={`text-[11px] font-black px-2.5 py-0.5 rounded-lg border tabular-nums ${
              isTargetComplete
                ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-[#154A52]/8 dark:bg-[#52BFC9]/12 text-[#154A52] dark:text-[#78D3DC] border-[#154A52]/20 dark:border-[#52BFC9]/30'
            }`}
          >
            اكتملت بيانات {analysis.completedCount} من {safeTargetQty}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {canCopy && (
            <>
              <button
                type="button"
                onClick={handleCopyEmbroidery}
                title="نسخ الأسماء كما ستُطرَّز مرتبة كما هي في القائمة، كل اسم في سطر"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11.5px] font-bold min-h-[38px] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                  copiedType === 'embroidery'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-[#FAF4E8] dark:bg-[#132028] border-[#D5C6AE] dark:border-[#2E4350] text-[#3F372C] dark:text-[#CBD8E0] hover:border-[#8A6B3E] hover:bg-[#F3E9D6] dark:hover:bg-[#1D303A]'
                }`}
              >
                {copiedType === 'embroidery' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#8A7963] dark:text-[#889DAA] shrink-0" />
                    <span>نسخ قائمة التطريز</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopySizes}
                title="نسخ ملخص المقاسات بعدد كل مقاس في سطر واحد"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11.5px] font-bold min-h-[38px] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                  copiedType === 'sizes'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-[#FAF4E8] dark:bg-[#132028] border-[#D5C6AE] dark:border-[#2E4350] text-[#3F372C] dark:text-[#CBD8E0] hover:border-[#8A6B3E] hover:bg-[#F3E9D6] dark:hover:bg-[#1D303A]'
                }`}
              >
                {copiedType === 'sizes' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#8A7963] dark:text-[#889DAA] shrink-0" />
                    <span>نسخ ملخص المقاسات</span>
                  </>
                )}
              </button>
            </>
          )}

          {!readOnly && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setIsBatchPasteOpen(true);
                  setPasteMode(hasExistingData ? 'append' : 'replace');
                }}
                title="لصق قائمة أسماء الدفعة من واتساب دفعة واحدة وتوزيعها تلقائياً"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#CC7233]/45 bg-[#FFF7EE] dark:bg-[#2A1F18] text-[#CC7233] dark:text-[#E8935A] hover:bg-[#FCEAD6] dark:hover:bg-[#38281E] text-xs font-bold min-h-[38px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233]"
              >
                <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                <span>لصق من واتساب</span>
              </button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddRow}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                className="min-h-[38px] text-xs font-bold"
              >
                إضافة خريج
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Batch paste success alert */}
      {batchPasteSuccessCount !== null && (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-900 dark:text-emerald-200 text-xs font-bold animate-in fade-in"
        >
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            تم توزيع وإدراج {batchPasteSuccessCount} خريج بنجاح من واتساب، والآن جاهزة لتعديل أو مراجعة المقاسات!
          </span>
        </div>
      )}

      {/* Gentle non-blocking duplicate notice */}
      {analysis.duplicateNames.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-900 dark:text-amber-200 text-[11.5px] font-bold"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>
            تنبيه لطيف: تكرر اسم «
            {analysis.duplicateNames.slice(0, 3).join('، ')}
            {analysis.duplicateNames.length > 3 ? '...' : ''}» في أكثر من صف (دون منع الحفظ).
          </span>
        </div>
      )}

      {/* Live Size Count Summary */}
      {(analysis.sizeEntries.length > 0 || analysis.missingSizeCount > 0) && (
        <div className="rounded-xl bg-[#F3EBD9] dark:bg-[#111E26] border border-[#E0D4BD] dark:border-[#263A44] px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11.5px]">
          <span className="font-bold text-[#5C5346] dark:text-[#98ACB8] shrink-0">
            ملخص المقاسات:
          </span>
          {analysis.sizeEntries.map((entry) => (
            <span
              key={entry.label}
              className="px-2 py-0.5 rounded-md bg-white/85 dark:bg-[#1B2B34] border border-[#DFD2BA] dark:border-[#2C424D] text-[#171C20] dark:text-[#E2EDF2] font-bold tabular-nums"
            >
              {entry.label}: <span className="text-[#154A52] dark:text-[#78D3DC]">{entry.count}</span>
            </span>
          ))}
          {analysis.missingSizeCount > 0 && (
            <button
              type="button"
              onClick={() => setFilterMissingOnly((prev) => !prev)}
              className={`px-2 py-0.5 rounded-md border font-bold tabular-nums cursor-pointer transition-colors flex items-center gap-1 ${
                filterMissingOnly
                  ? 'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:text-[#0C161D]'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-200 hover:bg-amber-500/25'
              }`}
              title="اضغط لتصفية القائمة وعرض الخريجين الذين لم يكتمل مقاسهم فقط"
            >
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>لم يكتمل مقاسهم: {analysis.missingSizeCount}</span>
              <span className="text-[10px] underline">({filterMissingOnly ? 'إلغاء التصفية' : 'تصفية'})</span>
            </button>
          )}
        </div>
      )}

      {/* Prominent Missing Size Identification & Quick Jump Banner */}
      {analysis.missingSizeCount > 0 && (
        <div
          role="region"
          aria-label="تنبيه الخريجين الذين لم يحدد مقاسهم"
          className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-[#FFF9F0] dark:bg-[#201B15] p-3 space-y-2 text-xs animate-in fade-in"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 font-black text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {analysis.missingSizeCount === 1
                  ? 'يوجد خريج واحد ناقصه مقاس قبل الإرسال:'
                  : `يوجد ${analysis.missingSizeCount} خريجين بحاجة لتحديد المقاس قبل الإرسال:`}
              </span>
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={() => setFilterMissingOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  filterMissingOnly
                    ? 'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:text-[#0C161D]'
                    : 'bg-white dark:bg-[#15232C] border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:border-[#8A6B3E]'
                }`}
              >
                <Filter className="w-3 h-3 shrink-0" />
                <span>{filterMissingOnly ? 'إلغاء التصفية (عرض الكل)' : 'تصفية: عرض ناقصي المقاس فقط'}</span>
              </button>
            )}
          </div>

          {/* Quick Jump Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10.5px] text-[#7A684F] dark:text-[#9DAEB9] font-medium shrink-0">
              الخريجون بدون مقاس (اضغط للانتقال المباشر للخانة):
            </span>
            {analysis.missingSizeMembers.map((m) => (
              <button
                key={m.id || m.index}
                type="button"
                onClick={() => handleJumpToMember(m.id || `gm-${m.index}`)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#15232C] border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:border-[#8A6B3E] hover:text-[#CC7233] text-[11px] font-bold cursor-pointer transition-all shadow-2xs group"
                title={`انتقال وتعبئة مقاس الخريج #${m.displayIndex}: ${m.name}`}
              >
                <span className="w-4 h-4 rounded-full bg-amber-500/20 text-[#8F4E16] dark:text-amber-300 text-[9.5px] font-black flex items-center justify-center tabular-nums">
                  {m.displayIndex}
                </span>
                <span className="truncate max-w-[130px]">{m.name}</span>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
                  ⚠️
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Rows */}
      {members.length === 0 ? (
        <div className="py-4 px-3.5 text-center border-2 border-dashed border-[#DFD2BA] dark:border-[#2C424D] rounded-2xl bg-[#FAF5EA]/50 dark:bg-[#132028]/50 space-y-2.5">
          <p className="text-xs text-[#6E6557] dark:text-[#8CA0AC] leading-relaxed">
            {readOnly
              ? 'لا توجد أسماء مضافة في قائمة الأعضاء لهذا الطلب.'
              : 'لم تتم إضافة خريجين بعد. يمكنك لصق قائمة الأسماء كما وصلتك في واتساب لتتوزع دفعة واحدة، أو إضافة خريج يدوياً.'}
          </p>
          {!readOnly && (
            <div className="flex items-center justify-center gap-2 flex-wrap pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setIsBatchPasteOpen(true);
                  setPasteMode('replace');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#806237] text-white font-bold text-xs shadow-xs hover:bg-[#6D522C] transition-colors cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" />
                <span>لصق قائمة الدفعة من واتساب</span>
              </button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddRow}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                className="text-xs font-bold"
              >
                إضافة خريج يدوياً
              </Button>
            </div>
          )}
        </div>
      ) : readOnly ? (
        <div className="space-y-1.5 max-h-[320px] overflow-y-auto pe-1">
          {members.map((member, idx) => {
            const key = member.id || `gm-${idx}`;
            return (
              <div
                key={key}
                className="px-3 py-2 rounded-xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#FAF5EA] dark:bg-[#132028] flex items-center justify-between gap-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#ECE2CE] dark:bg-[#0C161D] text-[#6E6557] dark:text-[#8CA0AC] text-[10.5px] font-black flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[#151B1F] dark:text-white break-words">
                      {member.name || 'بدون اسم'}
                    </div>
                    {member.notes && (
                      <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] break-words">
                        {member.notes}
                      </div>
                    )}
                  </div>
                </div>
                {member.sizeOrHeight ? (
                  <span className="px-2 py-0.5 rounded-lg bg-[#154A52]/10 dark:bg-[#52BFC9]/15 text-[#154A52] dark:text-[#78D3DC] text-[11px] font-black shrink-0 tabular-nums">
                    {member.sizeOrHeight}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-900 dark:text-amber-200 text-[10.5px] font-black shrink-0">
                    ⚠️ بدون مقاس
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ) : filterMissingOnly && displayedMembers.length === 0 ? (
        <div className="py-6 px-3.5 text-center border-2 border-dashed border-emerald-400/40 dark:border-emerald-700/40 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2">
          <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
            🎉 اكتملت مقاسات جميع الخريجين في القائمة! لا يوجد أي خريج ناقص المقاس الآن.
          </p>
          <button
            type="button"
            onClick={() => setFilterMissingOnly(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#154A52] dark:bg-[#52BFC9] text-white dark:text-[#0C161D] text-xs font-bold cursor-pointer"
          >
            <span>عرض كامل القائمة ({members.length})</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2 max-h-[360px] overflow-y-auto pe-1">
          {filterMissingOnly && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-400/30 text-xs font-bold text-amber-900 dark:text-amber-200">
              <span>يتم الآن عرض {displayedMembers.length} خريج بدون مقاس من أصل {members.length}</span>
              <button
                type="button"
                onClick={() => setFilterMissingOnly(false)}
                className="text-[11px] underline text-[#CC7233] hover:text-[#B56126] cursor-pointer"
              >
                إلغاء التصفية وعرض الكل
              </button>
            </div>
          )}

          {displayedMembers.map(({ member, originalIndex: idx }) => {
            const key = member.id || `gm-${idx}`;
            const isHighlighted = highlightedMemberId === key;
            const isMissingSize = Boolean(!member.sizeOrHeight?.trim() && (member.name?.trim() || member.notes?.trim()));
            return (
              <div
                key={key}
                ref={(el) => {
                  rowCardRefs.current[key] = el;
                }}
                data-testid={`graduation-member-row-${idx}`}
                className={`p-2.5 rounded-xl border transition-all duration-300 ${
                  isHighlighted
                    ? 'border-[#8A6B3E] ring-2 ring-[#CC7233]/40 bg-[#FFF9F2] dark:bg-[#1E2E38] shadow-md'
                    : isMissingSize
                    ? 'border-amber-300/90 dark:border-amber-700/70 bg-[#FFFDF9] dark:bg-[#1B2329]'
                    : 'border-[#DFD2BA] dark:border-[#2C424D] bg-[#FAF5EA] dark:bg-[#132028]'
                } flex flex-col sm:flex-row sm:items-center gap-2`}
              >
                {/* Mobile Row Header (shown on mobile, hidden on sm:) */}
                <div className="flex items-center justify-between gap-2 sm:hidden pb-1 border-b border-[#E6DAC4]/60 dark:border-[#263A44]/60">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#ECE2CE] dark:bg-[#0C161D] text-[#6E6557] dark:text-[#8CA0AC] text-[10px] font-black flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="text-[11.5px] font-black text-[#151B1F] dark:text-white">
                      الخريج #{idx + 1}
                    </span>
                    {isHighlighted && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#CC7233]/15 text-[#CC7233] dark:text-[#E8935A] text-[10px] font-black animate-pulse">
                        جديد · اكتب الاسم
                      </span>
                    )}
                    {isMissingSize && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-900 dark:text-amber-200 text-[10px] font-black shrink-0">
                        ⚠️ بحاجة مقاس
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDuplicateRow(key)}
                      title="نسخ بيانات هذا الخريج (المقاس والملاحظة)"
                      aria-label={`نسخ بيانات الخريج ${idx + 1}`}
                      className="h-8 px-2.5 rounded-lg flex items-center justify-center gap-1 bg-[#ECE2CE] dark:bg-[#1E313C] hover:bg-[#DFD2BA] dark:hover:bg-[#28404E] text-[#154A52] dark:text-[#78D3DC] font-bold text-xs cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#CC7233]"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>نسخ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(key)}
                      title="حذف الخريج"
                      aria-label={`حذف الخريج ${idx + 1}`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Desktop Number Badge (hidden on mobile, shown on sm:) */}
                <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                  <span className="w-6 h-6 rounded-full bg-[#ECE2CE] dark:bg-[#0C161D] text-[#6E6557] dark:text-[#8CA0AC] text-[10.5px] font-black flex items-center justify-center tabular-nums">
                    {idx + 1}
                  </span>
                  {isHighlighted && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#CC7233]/15 text-[#CC7233] dark:text-[#E8935A] text-[10px] font-black animate-pulse">
                      جديد
                    </span>
                  )}
                  {isMissingSize && (
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-900 dark:text-amber-200 text-[10px] font-black">
                      ⚠️ بحاجة مقاس
                    </span>
                  )}
                </div>

                {/* Inputs Grid */}
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 min-w-0">
                  <div className="sm:col-span-5">
                    <input
                      ref={(el) => {
                        nameInputRefs.current[key] = el;
                      }}
                      type="text"
                      value={member.name}
                      onChange={(e) => handleUpdateRow(key, 'name', e.target.value)}
                      onFocus={(e) => e.target.select()}
                      placeholder="الاسم كما سيُطرَّز حرفياً"
                      aria-label={`اسم الخريج ${idx + 1}`}
                      className={`kh-input w-full px-3 py-2 text-xs font-bold min-h-[40px] focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                        isHighlighted
                          ? 'border-[#8A6B3E] bg-white dark:bg-[#15232C] ring-1 ring-[#CC7233]/40'
                          : ''
                      }`}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      ref={(el) => {
                        sizeInputRefs.current[key] = el;
                      }}
                      type="text"
                      value={member.sizeOrHeight}
                      onChange={(e) => handleUpdateRow(key, 'sizeOrHeight', e.target.value)}
                      placeholder={isMissingSize ? '⚠️ اكتب المقاس هنا (مثل 170 أو 56)' : 'الطول أو المقاس (56 أو L)'}
                      aria-label={`طول أو مقاس الخريج ${idx + 1}`}
                      className={`kh-input w-full px-3 py-2 text-xs font-bold min-h-[40px] focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                        isMissingSize
                          ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/20 text-[#151B1F] dark:text-white placeholder:text-amber-700/70 dark:placeholder:text-amber-400/70 ring-1 ring-amber-400/40'
                          : ''
                      }`}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      value={member.notes || ''}
                      onChange={(e) => handleUpdateRow(key, 'notes', e.target.value)}
                      placeholder="ملاحظة اختيارية"
                      aria-label={`ملاحظة الخريج ${idx + 1}`}
                      className="kh-input w-full px-3 py-2 text-xs min-h-[40px] focus-visible:outline-2 focus-visible:outline-[#CC7233]"
                    />
                  </div>
                </div>

                {/* Desktop Actions (hidden on mobile, shown on sm:) */}
                <div className="hidden sm:flex items-center gap-1 shrink-0 self-center">
                  <button
                    type="button"
                    onClick={() => handleDuplicateRow(key)}
                    title="نسخ بيانات هذا الخريج (المقاس والملاحظة)"
                    aria-label={`نسخ بيانات الخريج ${idx + 1}`}
                    className="h-9 px-2.5 rounded-lg flex items-center justify-center gap-1 bg-[#ECE2CE] dark:bg-[#1E313C] hover:bg-[#DFD2BA] dark:hover:bg-[#28404E] text-[#154A52] dark:text-[#78D3DC] font-bold text-xs cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#CC7233]"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>نسخ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(key)}
                    title="حذف الخريج"
                    aria-label={`حذف الخريج ${idx + 1}`}
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Batch Paste Modal */}
      {isBatchPasteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-paste-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsBatchPasteOpen(false);
          }}
        >
          <div className="w-full max-w-lg bg-[#FAF5EA] dark:bg-[#182730] border border-[#DFD2BA] dark:border-[#2C424D] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-3.5 sm:p-4 border-b border-[#E6DAC4] dark:border-[#263A44] flex items-center justify-between gap-2 bg-[#F3EBD9] dark:bg-[#132028]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#CC7233]/15 text-[#CC7233] flex items-center justify-center shrink-0">
                  <ClipboardList className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="batch-paste-modal-title"
                    className="font-black text-xs sm:text-sm text-[#151B1F] dark:text-white truncate"
                  >
                    لصق وتوزيع أسماء الدفعة من واتساب
                  </h3>
                  <p className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">
                    الصق الرسالة كما هي وسيتم استخراج الأسماء والمقاسات خريج خريج
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBatchPasteOpen(false)}
                title="إغلاق النافذة"
                aria-label="إغلاق النافذة"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E6557] dark:text-[#8CA0AC] hover:bg-[#E2D5BE] dark:hover:bg-[#203440] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-3.5 sm:p-4 space-y-3.5 overflow-y-auto flex-1">
              {/* Textarea with sample quick-filler */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold text-[#151B1F] dark:text-[#E2EDF2]">
                    نص القائمة كما وصلتك في واتساب:
                  </label>
                  {!rawPasteText && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawPasteText(
                          `1. سلطان بن فهد الراجحي (مقاس 58) - كم ملكي\n2- خالد بن إبراهيم المنصور (56)\n3) عبدالله محمد الشمري\n• فيصل الدوسري - XL`
                        );
                      }}
                      className="text-[11px] text-[#CC7233] dark:text-[#E8935A] font-bold hover:underline cursor-pointer"
                    >
                      تجربة نموذج واتساب
                    </button>
                  )}
                </div>
                <textarea
                  value={rawPasteText}
                  onChange={(e) => setRawPasteText(e.target.value)}
                  rows={5}
                  placeholder={`الصق القائمة كما وصلتك، مثال:\n1. سلطان بن فهد الراجحي (مقاس 58) - كم ملكي\n2- خالد بن إبراهيم المنصور (56)\n3) عبدالله محمد الشمري\n• فيصل الدوسري - XL`}
                  className="kh-input w-full p-2.5 text-xs font-mono resize-y min-h-[110px] sm:min-h-[130px] focus-visible:outline-2 focus-visible:outline-[#CC7233]"
                  autoFocus
                />
              </div>

              {/* Default Size Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px] font-bold text-[#5C5346] dark:text-[#98ACB8]">
                  <span>مقاس موحد لمن لم يُحدد مقاسه في الرسالة:</span>
                  {defaultPasteSize && (
                    <button
                      type="button"
                      onClick={() => setDefaultPasteSize('')}
                      className="text-[10.5px] text-[#CC7233] hover:underline cursor-pointer"
                    >
                      بدون مقاس مسبق
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['', '52', '54', '56', '58', '60', '165', '170', '175', 'S', 'M', 'L', 'XL', '2XL'].map((s) => (
                    <button
                      key={s || 'none'}
                      type="button"
                      onClick={() => setDefaultPasteSize(s)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        defaultPasteSize === s
                          ? 'bg-[#154A52] text-white border-[#154A52] dark:bg-[#52BFC9] dark:text-[#0C161D]'
                          : 'bg-white dark:bg-[#1E313C] border-[#DFD2BA] dark:border-[#2C424D] text-[#3F372C] dark:text-[#CBD8E0] hover:border-[#8A6B3E]'
                      }`}
                    >
                      {s ? `مقاس ${s}` : 'بدون مقاس مسبق'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Append vs Replace Mode (Only if existing data exists) */}
              {hasExistingData && (
                <div className="rounded-xl border border-[#DFD2BA] dark:border-[#2C424D] bg-[#F3EBD9]/60 dark:bg-[#111E26]/60 p-2.5 space-y-1 text-xs">
                  <span className="font-bold text-[#3F372C] dark:text-[#CBD8E0] block">
                    خيارات الإدراج (يوجد {validExistingCount} خريج حالياً):
                  </span>
                  <div className="flex gap-4 flex-wrap pt-0.5">
                    <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                      <input
                        type="radio"
                        name="pasteMode"
                        checked={pasteMode === 'append'}
                        onChange={() => setPasteMode('append')}
                        className="accent-[#CC7233]"
                      />
                      <span>إضافة للقائمة الحالية (+{parsedPreview.length})</span>
                    </label>
                    <label className="flex items-center gap-1.5 font-bold cursor-pointer text-amber-900 dark:text-amber-300">
                      <input
                        type="radio"
                        name="pasteMode"
                        checked={pasteMode === 'replace'}
                        onChange={() => setPasteMode('replace')}
                        className="accent-[#CC7233]"
                      />
                      <span>استبدال القائمة كاملة</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Live Detected Preview */}
              {parsedPreview.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300 flex-wrap gap-1">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>تم التعرّف على {parsedPreview.length} خريج جاهز للتوزيع</span>
                      {parsedPreview.filter((p) => !p.sizeOrHeight?.trim()).length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-900 dark:text-amber-300 text-[11px] font-bold">
                          ⚠️ {parsedPreview.filter((p) => !p.sizeOrHeight?.trim()).length} بدون مقاس
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-[#8A7963]">
                      معاينة قبل الإدراج
                    </span>
                  </div>
                  <div className="max-h-[140px] overflow-y-auto space-y-1 p-1.5 rounded-xl bg-white/70 dark:bg-[#111E26] border border-[#DFD2BA] dark:border-[#2C424D] text-xs">
                    {parsedPreview.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#FAF5EA] dark:bg-[#192A33] border border-[#E8DDCA]/50 dark:border-[#223642]"
                      >
                        <span className="font-bold text-[#151B1F] dark:text-white truncate">
                          {i + 1}. {item.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0 text-[11px]">
                          {item.sizeOrHeight ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#154A52]/10 dark:bg-[#52BFC9]/15 text-[#154A52] dark:text-[#78D3DC] font-bold tabular-nums">
                              مقاس {item.sizeOrHeight}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-900 dark:text-amber-300 font-bold text-[10.5px]">
                              ⚠️ بدون مقاس
                            </span>
                          )}
                          {item.notes && (
                            <span className="text-[10.5px] text-[#8A7963] truncate max-w-[120px]">
                              · {item.notes}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : rawPasteText.trim() ? (
                <p className="text-xs text-amber-800 dark:text-amber-300 font-bold p-2 bg-amber-500/10 rounded-xl">
                  لم نتمكن من قراءة أسماء صالحة من النص الملصق؛ تأكد أن كل اسم في سطر مستقل أو مسبوق برقم.
                </p>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 sm:p-4 border-t border-[#E6DAC4] dark:border-[#263A44] flex items-center justify-end gap-2 bg-[#F3EBD9] dark:bg-[#132028]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsBatchPasteOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={parsedPreview.length === 0}
                onClick={handleConfirmBatchPaste}
                leftIcon={<Check className="w-3.5 h-3.5" />}
                className="font-bold min-h-[38px]"
              >
                توزيع وإدراج {parsedPreview.length > 0 ? `${parsedPreview.length} خريج` : ''}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
