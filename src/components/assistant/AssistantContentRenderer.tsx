import React, { useState, useEffect, useRef } from 'react';
import {
  Copy,
  Check,
  MessageCircle,
  ExternalLink,
  Table2,
  LayoutList,
  Code2,
  BarChart3,
  Brain,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Lightbulb,
  BookmarkCheck,
  Info,
} from 'lucide-react';
import { copyTextToClipboard } from '../../utils/clipboard';
import { playAtelierSound } from '../../utils/atelierAudio';

export type AssistantResponseMode = 'fast' | 'deep';

export type BlockquoteKind = 'whatsapp' | 'warning' | 'summary' | 'tip' | 'note';

export interface ClassifiedBlockquote {
  kind: BlockquoteKind;
  title?: string;
  body: string;
}

/**
 * Renders safe inline markdown (**bold**, *italic*, `code`) without HTML injection.
 */
export const renderInlineMarkup = (text: string): React.ReactNode => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-[#141F26] dark:text-[#F4F8FA] tabular-nums">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#EAE0CE] dark:bg-[#1B2B34] text-[#154A52] dark:text-[#9FD0D7] font-mono text-[12.5px] tabular-nums border border-[#D4C4A8] dark:border-[#2C404B]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (
      part.startsWith('*') &&
      part.endsWith('*') &&
      part.length > 2 &&
      !part.startsWith('**')
    ) {
      return (
        <em key={i} className="italic text-[#3B4852] dark:text-[#C5D4DD]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
};

export const isMarkdownTableRow = (line: string): boolean => {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length > 2;
};

export const isMarkdownTableSeparator = (line: string): boolean => {
  const trimmed = line.trim();
  if (!isMarkdownTableRow(trimmed)) return false;
  const cells = trimmed.slice(1, -1).split('|');
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c.trim()));
};

export const parseTableCells = (line: string): string[] => {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
};

/**
 * Detects structured "Term: Definition" bullet patterns such as:
 * "**القماش الياباني**: يتميز بمتانته..." or "**الجبزور** — فتحة الصدر..."
 */
export const splitTermDefinition = (
  itemText: string
): { term: string; definition: string } | null => {
  const match = itemText.match(/^\*\*([^*]{2,48})\*\*\s*(?::|：|—|–|-)\s+(.+)$/);
  if (!match) return null;
  const term = match[1].trim();
  const definition = match[2].trim();
  if (!term || !definition) return null;
  return { term, definition };
};

/**
 * Classifies markdown blockquote content so editorial notes, warnings, tips,
 * and summaries are rendered cleanly rather than mislabeled as WhatsApp messages.
 */
export const classifyBlockquoteKind = (
  rawText: string,
  prevContextLine?: string
): ClassifiedBlockquote => {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { kind: 'note', body: '' };
  }

  // Explicit [WHATSAPP] tag
  if (/^\[WHATSAPP\]\s*/i.test(trimmed)) {
    return {
      kind: 'whatsapp',
      body: trimmed.replace(/^\[WHATSAPP\]\s*/i, '').trim(),
    };
  }

  // Strip optional leading bold from label check (e.g., "**تنبيه:** ...")
  const cleanProbe = trimmed.replace(/^\*\*([^*]+)\*\*/, '$1').trim();

  const warningMatch = cleanProbe.match(/^(تحذير|تنبيه مهم|تنبيه|مهم جداً|مهم|انتبه)\s*[:：\-–—]\s*([\s\S]+)$/);
  if (warningMatch) {
    return {
      kind: 'warning',
      title: warningMatch[1].trim(),
      body: warningMatch[2].trim(),
    };
  }

  const summaryMatch = cleanProbe.match(/^(الخلاصة|ملخص|الزبدة|باختصار|الملخص السريع)\s*[:：\-–—]\s*([\s\S]+)$/);
  if (summaryMatch) {
    return {
      kind: 'summary',
      title: summaryMatch[1].trim(),
      body: summaryMatch[2].trim(),
    };
  }

  const tipMatch = cleanProbe.match(/^(ملاحظة|نصيحة|تلميح|فائدة|توجيه)\s*[:：\-–—]\s*([\s\S]+)$/);
  if (tipMatch) {
    return {
      kind: 'tip',
      title: tipMatch[1].trim(),
      body: tipMatch[2].trim(),
    };
  }

  // Detect genuine WhatsApp client messages via preceding heading or greeting markers
  const prevNorm = (prevContextLine || '').trim();
  const prevMentionsWhatsApp = /(واتساب|واتس|رسالة للعميل|نص الرسالة|رسالة تذكير|رسالة جاهزة|مراسلة العميل)/i.test(
    prevNorm
  );
  const looksLikeClientMessage =
    /^(السلام عليكم|مرحبا|مرحباً|أهلاً|اهلا|حياك|حيّاك|عزيزي|عزيزتي|أخي الكريم|أستاذ|يسعدنا|نفيدكم|نود إشعاركم|طلبك رقم|طلبكم رقم)/.test(
      cleanProbe
    );

  if (prevMentionsWhatsApp || looksLikeClientMessage) {
    return { kind: 'whatsapp', body: trimmed };
  }

  return { kind: 'note', body: trimmed };
};

/**
 * Stabilizes partial markdown during token streaming so users never see
 * broken asterisks, incomplete table pipes, or partial [ACTION:...] tags.
 */
export const stabilizeStreamingMarkdown = (
  rawContent: string,
  isCurrentStreaming: boolean
): string => {
  let cleaned = rawContent
    .replace(/\[(?:ACTION|FOLLOWUP|GUIDE):[^\]]*\]/g, '')
    .replace(
      /\[(?:ACTION|FOLLOWUP|METRICS|CHART|GUIDE|ACTI|ACT|FOLL|FOL|GUID|GUI|METR|CHA)[^\]]*$/g,
      ''
    )
    .replace(/\n{3,}/g, '\n\n');

  if (!isCurrentStreaming) {
    return cleaned.trim();
  }

  const rawLines = cleaned.split('\n');
  if (rawLines.length > 0) {
    const lastLine = rawLines[rawLines.length - 1].trim();
    if (lastLine.startsWith('|') && !lastLine.endsWith('|')) {
      rawLines.pop();
      cleaned = rawLines.join('\n');
    } else if (
      lastLine.startsWith('|') &&
      rawLines.length >= 1 &&
      (rawLines.length === 1 || !rawLines[rawLines.length - 2].trim().startsWith('|'))
    ) {
      rawLines.pop();
      cleaned = rawLines.join('\n');
    }
  }

  const lines = cleaned.split('\n');
  if (lines.length > 0) {
    let last = lines[lines.length - 1];
    const boldMarkers = (last.match(/\*\*/g) || []).length;
    if (boldMarkers % 2 === 1) {
      last = last.trim().endsWith('**') ? last.replace(/\*\*\s*$/, '') : `${last}**`;
    }
    const tickMarkers = (last.match(/`/g) || []).length;
    if (tickMarkers % 2 === 1) {
      last = last.trim().endsWith('`') ? last.replace(/`\s*$/, '') : `${last}\``;
    }
    lines[lines.length - 1] = last;
    cleaned = lines.join('\n');
  }

  return cleaned.trim();
};

function useUnmountSafeCopyFeedback(durationMs = 1800) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerCopied = () => {
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setCopied(false);
    }, durationMs);
  };

  return { copied, triggerCopied };
}

export const WhatsAppQuoteBlock: React.FC<{
  text: string;
  onOpenWhatsApp?: () => void;
}> = React.memo(({ text, onOpenWhatsApp }) => {
  const { copied, triggerCopied } = useUnmountSafeCopyFeedback();

  const handleCopyQuote = async () => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    triggerCopied();
    playAtelierSound('pop');
  };

  return (
    <div className="my-3 rounded-2xl border border-[#B5D0C1] dark:border-[#243C31] bg-[#EDF5F0] dark:bg-[#111D18] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 bg-[#E0EDE5] dark:bg-[#162720] border-b border-[#C5DDD0] dark:border-[#20362C]">
        <div className="flex items-center gap-2 text-xs font-bold text-[#14643E] dark:text-[#74C9A1]">
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>رسالة واتساب جاهزة</span>
        </div>
        <div className="flex items-center gap-1.5">
          {onOpenWhatsApp && (
            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-xl sm:rounded-lg bg-[#FAFDFB] dark:bg-[#1B2C24] hover:bg-[#177247] hover:text-white border border-[#B5D0C1] dark:border-[#284237] text-xs font-semibold text-[#183828] dark:text-[#CBE5D8] transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              <span>واتساب</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyQuote}
            className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-xl sm:rounded-lg bg-[#FAFDFB] dark:bg-[#1B2C24] hover:bg-[#177247] hover:text-white border border-[#B5D0C1] dark:border-[#284237] text-xs font-bold text-[#183828] dark:text-[#DCE4EA] transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1]" />
                <span>تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                <span>نسخ</span>
              </>
            )}
          </button>
        </div>
      </div>
      <div className="px-4 py-3.5 text-[15px] text-[#17241E] dark:text-[#DFEAE4] leading-[1.9] whitespace-pre-wrap [overflow-wrap:anywhere]">
        {renderInlineMarkup(text)}
      </div>
    </div>
  );
});

export const EditorialCalloutBlock: React.FC<{
  kind: Exclude<BlockquoteKind, 'whatsapp'>;
  title?: string;
  body: string;
}> = React.memo(({ kind, title, body }) => {
  const styles =
    kind === 'warning'
      ? {
          container:
            'border-[#DFB59B] dark:border-[#5C3A28] bg-[#FCF2EA] dark:bg-[#231914]',
          iconColor: 'text-[#A84D18] dark:text-[#F0A464]',
          titleColor: 'text-[#8C3D12] dark:text-[#F5BA84]',
          textColor: 'text-[#2C1F18] dark:text-[#EFE4DB]',
          defaultTitle: 'تنبيه مهم',
          Icon: AlertTriangle,
        }
      : kind === 'summary'
      ? {
          container:
            'border-[#B4CDD1] dark:border-[#29444B] bg-[#EEF5F6] dark:bg-[#122228]',
          iconColor: 'text-[#154A52] dark:text-[#8AC0C7]',
          titleColor: 'text-[#0F3F47] dark:text-[#A4D4DB]',
          textColor: 'text-[#152429] dark:text-[#E2EEF0]',
          defaultTitle: 'الخلاصة',
          Icon: BookmarkCheck,
        }
      : kind === 'tip'
      ? {
          container:
            'border-[#D8C8AE] dark:border-[#2C3E49] bg-[#FBF7EE] dark:bg-[#15232C]',
          iconColor: 'text-[#A8531B] dark:text-[#E5944D]',
          titleColor: 'text-[#7C4015] dark:text-[#F0B173]',
          textColor: 'text-[#24201A] dark:text-[#E3EBF0]',
          defaultTitle: 'ملاحظة',
          Icon: Lightbulb,
        }
      : {
          container:
            'border-[#D9CCB5] dark:border-[#273944] bg-[#F8F3E8] dark:bg-[#14212A]',
          iconColor: 'text-[#154A52] dark:text-[#8AC0C7]',
          titleColor: 'text-[#154A52] dark:text-[#9FD0D7]',
          textColor: 'text-[#1D2830] dark:text-[#DFE8EE]',
          defaultTitle: undefined,
          Icon: Info,
        };

  const IconComp = styles.Icon;
  const displayTitle = title || styles.defaultTitle;

  return (
    <div className={`my-3 rounded-2xl border px-4 py-3.5 ${styles.container}`}>
      <div className="flex items-start gap-2.5">
        <IconComp className={`w-[18px] h-[18px] shrink-0 mt-1 ${styles.iconColor}`} />
        <div className="min-w-0 flex-1 space-y-1">
          {displayTitle && (
            <div className={`text-[13px] font-extrabold leading-snug ${styles.titleColor}`}>
              {displayTitle}
            </div>
          )}
          <div
            className={`text-[14.5px] sm:text-[15px] leading-[1.85] whitespace-pre-wrap [overflow-wrap:anywhere] ${styles.textColor}`}
          >
            {renderInlineMarkup(body)}
          </div>
        </div>
      </div>
    </div>
  );
});

export const MarkdownTableArtifact: React.FC<{
  headers: string[];
  rows: string[][];
}> = React.memo(({ headers, rows }) => {
  const { copied, triggerCopied } = useUnmountSafeCopyFeedback();
  const [mobileViewMode, setMobileViewMode] = useState<'cards' | 'table'>('cards');

  const handleCopyTable = async () => {
    const tsv = [
      headers.join('\t'),
      ...rows.map((r) => headers.map((_, idx) => r[idx] ?? '').join('\t')),
    ].join('\n');
    const ok = await copyTextToClipboard(tsv);
    if (!ok) return;
    triggerCopied();
    playAtelierSound('pop');
  };

  return (
    <div className="my-3 rounded-2xl border border-[#D4C5AC] dark:border-[#263843] bg-[#FBF7EE] dark:bg-[#14212A] overflow-hidden shadow-2xs">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#EFE6D5] dark:bg-[#192832] border-b border-[#DACBB2] dark:border-[#263843]">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#3B342B] dark:text-[#A4B7C2] min-w-0">
          <Table2 className="w-3.5 h-3.5 text-[#154A52] dark:text-[#8AC0C7] shrink-0" />
          <span className="truncate">جدول منظم</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums shrink-0">{rows.length} صف</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Mobile-only layout switch: Cards (default, zero horizontal overflow) vs Scrollable Table */}
          <button
            type="button"
            onClick={() => setMobileViewMode((v) => (v === 'cards' ? 'table' : 'cards'))}
            className="sm:hidden inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-xl bg-[#FBF7EE] dark:bg-[#14212A] border border-[#D4C5AC] dark:border-[#2A3D49] text-[11.5px] font-semibold text-[#154A52] dark:text-[#9FD0D7] cursor-pointer"
            aria-label={mobileViewMode === 'cards' ? 'عرض كجدول' : 'عرض كبطاقات'}
          >
            {mobileViewMode === 'cards' ? (
              <>
                <Table2 className="w-3.5 h-3.5" />
                <span>جدول</span>
              </>
            ) : (
              <>
                <LayoutList className="w-3.5 h-3.5" />
                <span>بطاقات</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyTable}
            className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[28px] px-2.5 py-1 rounded-xl sm:rounded-lg hover:bg-[#FBF7EE] dark:hover:bg-[#223440] text-xs font-semibold text-[#3B342B] dark:text-[#A8BAC5] hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1]" />
                <span className="text-[#14643E] dark:text-[#74C9A1]">تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                <span>نسخ</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Stacked Card Layout — Readable on narrow screens with ZERO horizontal scroll */}
      {mobileViewMode === 'cards' && (
        <div className="sm:hidden divide-y divide-[#E4D8C3] dark:divide-[#22333D]">
          {rows.map((row, rowIdx) => {
            const leadCell = row[0] ?? '—';
            const leadHeader = headers[0];
            const restHeaders = headers.slice(1);
            return (
              <div key={rowIdx} className="p-3.5 space-y-2">
                <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#EAE0CE] dark:border-[#1E2E38]">
                  <span className="text-[11px] font-semibold text-[#665C4E] dark:text-[#8EA1AD] shrink-0">
                    {leadHeader}
                  </span>
                  <span className="text-[14px] font-bold text-[#154A52] dark:text-[#9FD0D7] text-left [overflow-wrap:anywhere]">
                    {renderInlineMarkup(leadCell)}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {restHeaders.map((h, idx) => (
                    <div
                      key={idx}
                      className="flex items-baseline justify-between gap-3 text-[13.5px] leading-relaxed"
                    >
                      <span className="text-[#5C5347] dark:text-[#93A6B2] font-medium shrink-0">
                        {renderInlineMarkup(h)}
                      </span>
                      <span className="text-[#18242C] dark:text-[#E4ECF0] font-semibold tabular-nums text-left [overflow-wrap:anywhere]">
                        {renderInlineMarkup(row[idx + 1] ?? '—')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Desktop Table (or Mobile when user explicitly toggles Table view) */}
      <div className={mobileViewMode === 'cards' ? 'hidden sm:block overflow-x-auto' : 'overflow-x-auto'}>
        <table className="w-full text-right border-collapse text-[13.5px]">
          <thead>
            <tr className="bg-[#F4ECDC] dark:bg-[#17252F] border-b border-[#DDD0B9] dark:border-[#243641]">
              {headers.map((h, hIdx) => (
                <th
                  key={hIdx}
                  className="px-4 py-2.5 font-bold text-[#154A52] dark:text-[#9FD0D7] whitespace-nowrap"
                >
                  {renderInlineMarkup(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E7DCC7] dark:divide-[#1F2F39]">
            {rows.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                className="hover:bg-[#F5EEDF] dark:hover:bg-[#1A2A34] transition-colors"
              >
                {headers.map((_, cIdx) => (
                  <td
                    key={cIdx}
                    className="px-4 py-2.5 text-[#1B252D] dark:text-[#E2EAEF] tabular-nums leading-relaxed"
                  >
                    {renderInlineMarkup(row[cIdx] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

export const CodeBlockArtifact: React.FC<{ code: string }> = React.memo(({ code }) => {
  const { copied, triggerCopied } = useUnmountSafeCopyFeedback();

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(code);
    if (!ok) return;
    triggerCopied();
    playAtelierSound('pop');
  };

  return (
    <div className="my-3 rounded-2xl border border-[#D4C5AC] dark:border-[#263843] bg-[#F2E9D8] dark:bg-[#0D171D] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#DACBB2] dark:border-[#20303A] bg-[#EAE0CE] dark:bg-[#142028]">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#473F35] dark:text-[#96A9B5]">
          <Code2 className="w-3.5 h-3.5" />
          <span>مقطع نصي</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[26px] px-2.5 py-0.5 rounded-lg hover:bg-[#FBF7EE] dark:hover:bg-[#1E2E38] text-xs font-medium text-[#473F35] dark:text-[#96A9B5] hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1]" />
              <span className="text-[#14643E] dark:text-[#74C9A1]">تم النسخ</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              <span>نسخ</span>
            </>
          )}
        </button>
      </div>
      <pre
        dir="ltr"
        className="p-3.5 text-xs font-mono text-[#1A252E] dark:text-[#DCE4EA] overflow-x-auto leading-relaxed"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
});

export const MetricsStripArtifact: React.FC<{ rawLine: string }> = React.memo(({ rawLine }) => {
  const inner = rawLine.trim().replace(/^\[METRICS:/, '').replace(/\]$/, '');
  const items = inner
    .split('|')
    .map((entry) => {
      const colonIdx = entry.indexOf(':');
      if (colonIdx === -1) return null;
      const label = entry.slice(0, colonIdx).trim();
      const value = entry.slice(colonIdx + 1).trim();
      if (!label || !value) return null;
      return { label, value };
    })
    .filter((x): x is { label: string; value: string } => Boolean(x))
    .slice(0, 4);

  if (items.length === 0) return null;

  return (
    <div
      className={`my-3 grid gap-px rounded-2xl border border-[#D4C5AC] dark:border-[#263843] bg-[#D4C5AC] dark:bg-[#263843] overflow-hidden shadow-2xs ${
        items.length === 2
          ? 'grid-cols-2'
          : items.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-2 sm:grid-cols-4'
      }`}
    >
      {items.map((item, idx) => (
        <div
          key={idx}
          className="bg-[#FBF7EE] dark:bg-[#14212A] px-4 py-3 flex flex-col justify-between gap-1"
        >
          <span className="text-[11.5px] font-medium text-[#5A5145] dark:text-[#91A4B0] truncate">
            {item.label}
          </span>
          <span className="text-[16px] sm:text-[17px] font-extrabold text-[#141F26] dark:text-[#F2F6F8] tabular-nums tracking-tight">
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
});

export const EditorialChartArtifact: React.FC<{ rawLine: string }> = React.memo(({ rawLine }) => {
  const inner = rawLine.trim().replace(/^\[CHART:bar\|/, '').replace(/\]$/, '');
  const pipeIdx = inner.indexOf('|');
  if (pipeIdx === -1) return null;
  const title = inner.slice(0, pipeIdx).trim();
  const dataPart = inner.slice(pipeIdx + 1).trim();

  const entries = dataPart
    .split(',')
    .map((segment) => {
      const colonIdx = segment.lastIndexOf(':');
      if (colonIdx === -1) return null;
      const label = segment.slice(0, colonIdx).trim();
      const rawVal = segment.slice(colonIdx + 1).trim().replace(/[^\d.-]/g, '');
      const value = Number(rawVal);
      if (!label || !Number.isFinite(value) || value < 0) return null;
      return { label, value };
    })
    .filter((x): x is { label: string; value: number } => Boolean(x))
    .slice(0, 7);

  if (entries.length === 0) return null;

  const maxVal = Math.max(...entries.map((e) => e.value), 1);
  const totalVal = entries.reduce((sum, e) => sum + e.value, 0);

  return (
    <div className="my-3 rounded-2xl border border-[#D4C5AC] dark:border-[#263843] bg-[#FBF7EE] dark:bg-[#14212A] overflow-hidden shadow-2xs">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#EFE6D5] dark:bg-[#192832] border-b border-[#DACBB2] dark:border-[#263843]">
        <div className="flex items-center gap-2 text-xs font-bold text-[#154A52] dark:text-[#9FD0D7]">
          <BarChart3 className="w-3.5 h-3.5 text-[#A8531B] dark:text-[#E5944D] shrink-0" />
          <span>{title}</span>
        </div>
        <span className="text-[11px] font-medium text-[#5A5145] dark:text-[#91A4B0] tabular-nums">
          الإجمالي: {totalVal.toLocaleString('en-US')}
        </span>
      </div>
      <div className="p-4 space-y-3">
        {entries.map((entry, idx) => {
          const widthPct = Math.max(4, Math.round((entry.value / maxVal) * 100));
          const sharePct = totalVal > 0 ? Math.round((entry.value / totalVal) * 100) : 0;
          const isPrimary = idx === 0;
          return (
            <div key={idx} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1B252D] dark:text-[#E2EAEF] truncate">
                  {entry.label}
                </span>
                <span className="tabular-nums text-[#4E463B] dark:text-[#9CB0BC] shrink-0">
                  <strong className="font-bold text-[#141F26] dark:text-white">
                    {entry.value.toLocaleString('en-US')}
                  </strong>
                  <span className="text-[11px] text-[#665C4E] dark:text-[#7F93A0] mr-1.5">
                    ({sharePct}%)
                  </span>
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#E6DAC6] dark:bg-[#1F2E38] overflow-hidden">
                <div
                  className={`ai-bar-grow h-full rounded-full ${
                    isPrimary
                      ? 'bg-[#C46728] dark:bg-[#E5944D]'
                      : 'bg-[#154A52] dark:bg-[#3A8490]'
                  }`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

const LiveThinkingSeconds = React.memo<{ active: boolean }>(({ active }) => {
  const [liveSeconds, setLiveSeconds] = useState(0);

  useEffect(() => {
    if (!active) {
      setLiveSeconds(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setLiveSeconds(Math.round(((Date.now() - started) / 1000) * 10) / 10);
    }, 250);
    return () => window.clearInterval(timer);
  }, [active]);

  if (!active || liveSeconds <= 0) return null;
  return (
    <span className="tabular-nums text-[11px] text-[#665C4E] dark:text-[#8699A5]">
      {liveSeconds.toFixed(1)} ث
    </span>
  );
});

export const ThinkingAccordion: React.FC<{
  isThinking: boolean;
  responseMode: AssistantResponseMode;
  durationSec?: number;
  steps?: string[];
  toolStatusLabel?: string | null;
}> = React.memo(({ isThinking, responseMode, durationSec, steps, toolStatusLabel }) => {
  const [expanded, setExpanded] = useState(false);

  if (!isThinking && (!steps || steps.length === 0)) {
    return null;
  }

  const label = isThinking
    ? toolStatusLabel
      ? toolStatusLabel
      : responseMode === 'deep'
      ? 'جاري تحليل بيانات المشغل بالتفصيل...'
      : 'جاري إعداد الإجابة...'
    : `تمت المراجعة${durationSec ? ` · ${durationSec.toFixed(1)} ث` : ''}`;

  return (
    <div className="mb-3">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="inline-flex items-center gap-2 min-h-[36px] sm:min-h-[30px] px-3 py-1.5 rounded-xl border border-[#D8C8AE] dark:border-[#263843] bg-[#EFE6D5] dark:bg-[#16242D] hover:bg-[#E7DCC7] dark:hover:bg-[#1C2D38] text-xs font-medium text-[#3A332A] dark:text-[#A4B7C2] transition-colors cursor-pointer"
      >
        <Brain
          className={`w-3.5 h-3.5 shrink-0 ${
            isThinking
              ? 'text-[#A8531B] dark:text-[#E5944D]'
              : 'text-[#154A52] dark:text-[#8AC0C7]'
          }`}
        />
        <span>{label}</span>
        <LiveThinkingSeconds active={isThinking} />
        {steps && steps.length > 0 && (
          <span className="text-[#665C4E] dark:text-[#7E929E]">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        )}
      </button>

      {(expanded || (isThinking && responseMode === 'deep' && steps && steps.length > 0)) &&
        steps &&
        steps.length > 0 && (
          <div className="mt-2 px-3.5 py-2.5 rounded-xl border border-[#DDD0B9] dark:border-[#22323D] bg-[#F9F4EA] dark:bg-[#131F27] space-y-1.5">
            {steps.map((step, i) => (
              <div
                key={i}
                className="flex items-start gap-2 text-[12px] text-[#4C443A] dark:text-[#9CB0BC] leading-relaxed tabular-nums"
              >
                <span className="text-[#A8531B] dark:text-[#E5944D] mt-0.5 shrink-0">·</span>
                <span>{step}</span>
              </div>
            ))}
          </div>
        )}
    </div>
  );
});

export interface FormattedAssistantContentProps {
  content: string;
  isCurrentStreaming?: boolean;
  onOpenWhatsApp?: () => void;
}

export const FormattedAssistantContent = React.memo<FormattedAssistantContentProps>(
  ({ content, isCurrentStreaming = false, onOpenWhatsApp }) => {
    const sanitizedForDisplay = stabilizeStreamingMarkdown(content, isCurrentStreaming);

    if (!sanitizedForDisplay) {
      return null;
    }

    const lines = sanitizedForDisplay.split('\n');
    const blocks: React.ReactNode[] = [];

    const isSpecialBlockStart = (rawLine: string, nextRawLine?: string) => {
      const t = rawLine.trim();
      if (!t) return true;
      if (t.startsWith('```')) return true;
      if (t.startsWith('[METRICS:') && t.endsWith(']')) return true;
      if (t.startsWith('[CHART:bar|') && t.endsWith(']')) return true;
      if (t.startsWith('>')) return true;
      if (/^#{1,4}\s+/.test(t)) return true;
      if (t === '---' || t === '***') return true;
      if (/^([0-9١-٩]+)[\.\-\)]\s+/.test(t)) return true;
      if (/^[-•*]\s+/.test(t)) return true;
      if (nextRawLine !== undefined && isMarkdownTableRow(t) && isMarkdownTableSeparator(nextRawLine))
        return true;
      return false;
    };

    let lastNonEmptyLine = '';

    for (let idx = 0; idx < lines.length; idx++) {
      const rawLine = lines[idx];
      const trimmed = rawLine.trim();

      if (!trimmed) continue;

      if (trimmed.startsWith('[METRICS:') && trimmed.endsWith(']')) {
        blocks.push(<MetricsStripArtifact key={`met-${idx}`} rawLine={trimmed} />);
        lastNonEmptyLine = trimmed;
        continue;
      }

      if (trimmed.startsWith('[CHART:bar|') && trimmed.endsWith(']')) {
        blocks.push(<EditorialChartArtifact key={`cht-${idx}`} rawLine={trimmed} />);
        lastNonEmptyLine = trimmed;
        continue;
      }

      if (trimmed.startsWith('```')) {
        const codeLines: string[] = [];
        let cIdx = idx + 1;
        while (cIdx < lines.length && !lines[cIdx].trim().startsWith('```')) {
          codeLines.push(lines[cIdx]);
          cIdx++;
        }
        blocks.push(<CodeBlockArtifact key={`code-${idx}`} code={codeLines.join('\n')} />);
        idx = cIdx;
        lastNonEmptyLine = trimmed;
        continue;
      }

      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        let qIdx = idx;
        while (qIdx < lines.length && lines[qIdx].trim().startsWith('>')) {
          quoteLines.push(lines[qIdx].trim().replace(/^>\s?/, ''));
          qIdx++;
        }
        const quoteText = quoteLines.join('\n').trim();
        const classified = classifyBlockquoteKind(quoteText, lastNonEmptyLine);
        if (classified.kind === 'whatsapp') {
          blocks.push(
            <WhatsAppQuoteBlock
              key={`bq-${idx}`}
              text={classified.body}
              onOpenWhatsApp={onOpenWhatsApp}
            />
          );
        } else {
          blocks.push(
            <EditorialCalloutBlock
              key={`bq-${idx}`}
              kind={classified.kind}
              title={classified.title}
              body={classified.body}
            />
          );
        }
        idx = qIdx - 1;
        lastNonEmptyLine = quoteText;
        continue;
      }

      if (
        isMarkdownTableRow(trimmed) &&
        idx + 1 < lines.length &&
        isMarkdownTableSeparator(lines[idx + 1])
      ) {
        const headers = parseTableCells(trimmed);
        const rows: string[][] = [];
        let rIdx = idx + 2;
        while (
          rIdx < lines.length &&
          isMarkdownTableRow(lines[rIdx]) &&
          !isMarkdownTableSeparator(lines[rIdx])
        ) {
          rows.push(parseTableCells(lines[rIdx]));
          rIdx++;
        }
        blocks.push(<MarkdownTableArtifact key={`tbl-${idx}`} headers={headers} rows={rows} />);
        idx = rIdx - 1;
        lastNonEmptyLine = trimmed;
        continue;
      }

      if (trimmed === '---' || trimmed === '***') {
        if (blocks.length > 0 && idx < lines.length - 1) {
          blocks.push(<hr key={`hr-${idx}`} className="border-[#DDD0B9] dark:border-[#243641] my-4" />);
        }
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const headingText = headingMatch[2].trim();
        if (level <= 2) {
          blocks.push(
            <h3
              key={`hd-${idx}`}
              className="text-[16.5px] sm:text-[17.5px] font-extrabold text-[#12454D] dark:text-[#9FD0D7] pt-3 pb-1.5 border-b border-[#E3D6C0] dark:border-[#233540] leading-snug"
            >
              {renderInlineMarkup(headingText)}
            </h3>
          );
        } else if (level === 3) {
          blocks.push(
            <h4
              key={`hd-${idx}`}
              className="text-[15.5px] sm:text-[16px] font-bold text-[#19242B] dark:text-[#F0F5F8] pt-2 leading-snug"
            >
              {renderInlineMarkup(headingText)}
            </h4>
          );
        } else {
          blocks.push(
            <h5
              key={`hd-${idx}`}
              className="text-[14.5px] font-bold text-[#9E4F1B] dark:text-[#E5944D] pt-1.5 leading-snug"
            >
              {renderInlineMarkup(headingText)}
            </h5>
          );
        }
        lastNonEmptyLine = headingText;
        continue;
      }

      if (/^([0-9١-٩]+)[\.\-\)]\s+/.test(trimmed)) {
        const items: Array<{ num: string; text: string; nested: boolean }> = [];
        let oIdx = idx;
        while (oIdx < lines.length) {
          const curRaw = lines[oIdx];
          const curTrim = curRaw.trim();
          const m = curTrim.match(/^([0-9١-٩]+)[\.\-\)]\s+(.*)/);
          if (m) {
            items.push({ num: m[1], text: m[2], nested: /^\s{2,}/.test(curRaw) });
            oIdx++;
          } else if (
            !curTrim &&
            oIdx + 1 < lines.length &&
            /^([0-9١-٩]+)[\.\-\)]\s+/.test(lines[oIdx + 1].trim())
          ) {
            oIdx++;
          } else {
            break;
          }
        }
        blocks.push(
          <ol key={`ol-${idx}`} className="space-y-2.5 py-1">
            {items.map((item, i) => {
              const termDef = splitTermDefinition(item.text);
              return (
                <li
                  key={i}
                  className={`flex items-start gap-3 leading-[1.9] text-[#1B252D] dark:text-[#E4ECF0] ${
                    item.nested ? 'pr-6' : ''
                  }`}
                >
                  <span className="w-6 h-6 mt-0.5 rounded-lg bg-[#154A52]/10 dark:bg-[#E5944D]/15 border border-[#154A52]/18 dark:border-[#E5944D]/25 font-bold text-[12.5px] text-[#154A52] dark:text-[#E5944D] tabular-nums shrink-0 flex items-center justify-center">
                    {item.num}
                  </span>
                  <div className="flex-1 min-w-0 tabular-nums [overflow-wrap:anywhere] break-words">
                    {termDef ? (
                      <>
                        <span className="font-bold text-[#12454D] dark:text-[#9FD0D7]">
                          {termDef.term}:
                        </span>{' '}
                        <span>{renderInlineMarkup(termDef.definition)}</span>
                      </>
                    ) : (
                      renderInlineMarkup(item.text)
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        );
        idx = oIdx - 1;
        lastNonEmptyLine = items[items.length - 1]?.text || '';
        continue;
      }

      if (/^[-•*]\s+/.test(trimmed)) {
        const items: Array<{ text: string; nested: boolean }> = [];
        let uIdx = idx;
        while (uIdx < lines.length) {
          const curRaw = lines[uIdx];
          const curTrim = curRaw.trim();
          if (/^[-•*]\s+/.test(curTrim)) {
            items.push({
              text: curTrim.replace(/^[-•*]\s+/, ''),
              nested: /^\s{2,}/.test(curRaw),
            });
            uIdx++;
          } else if (
            !curTrim &&
            uIdx + 1 < lines.length &&
            /^[-•*]\s+/.test(lines[uIdx + 1].trim())
          ) {
            uIdx++;
          } else {
            break;
          }
        }
        blocks.push(
          <ul key={`ul-${idx}`} className="space-y-2 py-0.5">
            {items.map((item, i) => {
              const termDef = splitTermDefinition(item.text);
              return (
                <li
                  key={i}
                  className={`flex items-start gap-2.5 leading-[1.9] text-[#1B252D] dark:text-[#E4ECF0] ${
                    item.nested ? 'pr-5 text-[14.5px]' : ''
                  }`}
                >
                  <span
                    className={`rounded-full shrink-0 mt-[0.74rem] ${
                      item.nested
                        ? 'w-1 h-1 bg-[#7A6F60] dark:bg-[#6E8490]'
                        : 'w-1.5 h-1.5 bg-[#B55B1E] dark:bg-[#E5944D]'
                    }`}
                  />
                  <div className="flex-1 min-w-0 tabular-nums [overflow-wrap:anywhere] break-words">
                    {termDef ? (
                      <>
                        <span className="font-bold text-[#12454D] dark:text-[#9FD0D7]">
                          {termDef.term}:
                        </span>{' '}
                        <span>{renderInlineMarkup(termDef.definition)}</span>
                      </>
                    ) : (
                      renderInlineMarkup(item.text)
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        );
        idx = uIdx - 1;
        lastNonEmptyLine = items[items.length - 1]?.text || '';
        continue;
      }

      const paraLines: string[] = [trimmed];
      let pIdx = idx + 1;
      while (pIdx < lines.length && !isSpecialBlockStart(lines[pIdx], lines[pIdx + 1])) {
        paraLines.push(lines[pIdx].trim());
        pIdx++;
      }
      const mergedParagraph = paraLines.join(' ');
      const isLastParagraphBlock = pIdx >= lines.length;

      blocks.push(
        <p
          key={`p-${idx}`}
          className="text-[#1B252D] dark:text-[#E4ECF0] leading-[1.9] tabular-nums [overflow-wrap:anywhere] break-words"
        >
          {renderInlineMarkup(mergedParagraph)}
          {isCurrentStreaming && isLastParagraphBlock && (
            <span
              aria-hidden="true"
              className="ai-stream-cursor inline-block w-[2.5px] h-[1.05em] align-middle rounded-full bg-[#B55B1E] dark:bg-[#E5944D] mr-1"
            />
          )}
        </p>
      );
      idx = pIdx - 1;
      lastNonEmptyLine = mergedParagraph;
    }

    return <div className="space-y-3.5 text-[15px] sm:text-[15.5px] leading-[1.9]">{blocks}</div>;
  }
);
