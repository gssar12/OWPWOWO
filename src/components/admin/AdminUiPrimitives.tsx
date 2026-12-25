import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MoreVertical,
  Table2
} from 'lucide-react';
import {
  AtelierCornerCrests,
  AtelierTapeRulerTrim
} from '../ui/AtelierCraftVectors';

export interface AdminPageHeaderProps {
  title: string;
  icon?: React.ReactNode;
  description?: string;
  badge?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  className?: string;
}

/**
 * Standardized executive page header across all Super Admin screens.
 * Blends Ghurza's Atelier craftsmanship (twill weave, sculpted medallion,
 * hairline gold rim & measuring-tape trim) with calm enterprise hierarchy.
 */
export const AdminPageHeader: React.FC<AdminPageHeaderProps> = ({
  title,
  icon,
  description,
  badge,
  primaryAction,
  secondaryActions,
  bottomSlot,
  className = ''
}) => {
  return (
    <section
      className={`relative overflow-hidden bg-gradient-to-bl from-[#1F313B] via-[#1B2B34] to-[#16242C] border border-[#334952] rounded-2xl atelier-luxe-frame px-4 py-4 sm:px-6 sm:py-5 flex flex-col gap-4 ${className}`}
    >
      {/* Subtle Atelier Fabric Texture & Golden Top Rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full atelier-twill-weave opacity-35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#E5944D]/65 to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-[#E5944D]/8 blur-2xl"
      />
      <AtelierCornerCrests tone="subtle" className="inset-2.5 opacity-60" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          {icon && (
            <div className="atelier-medallion w-10 h-10 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-br from-[#154A52] via-[#133A42] to-[#0F1B23] border border-[#E5944D]/45 text-[#F0B173] shadow-[0_6px_16px_rgba(0,0,0,0.28)] flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-xl font-black text-white tracking-tight leading-snug">
                {title}
              </h2>
              {badge}
            </div>
            {description && (
              <p className="text-xs text-[#A9BCC7] leading-relaxed max-w-2xl font-medium">
                {description}
              </p>
            )}
          </div>
        </div>

        {(secondaryActions || primaryAction) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {secondaryActions}
            {primaryAction}
          </div>
        )}
      </div>

      {bottomSlot && (
        <div className="relative z-10 pt-3.5 border-t border-[#304750]/85">{bottomSlot}</div>
      )}

      <AtelierTapeRulerTrim className="absolute bottom-0 inset-x-6 opacity-40" />
    </section>
  );
};

export interface AdminActionMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
}

export interface AdminActionMenuProps {
  items: AdminActionMenuItem[];
  triggerLabel?: string;
  label?: string;
  compact?: boolean;
  align?: 'start' | 'end';
}

/**
 * Progressive-disclosure action menu for table rows, cards, and detail headers.
 * Separates standard actions from sensitive/destructive actions with clean hierarchy.
 */
export const AdminActionMenu: React.FC<AdminActionMenuProps> = ({
  items,
  triggerLabel = 'إجراءات إضافية',
  label,
  compact = true,
  align = 'end'
}) => {
  const resolvedTriggerLabel = label || triggerLabel;
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const visibleItems = items.filter((item) => !item.hidden);
  const regularItems = visibleItems.filter((item) => !item.danger);
  const dangerItems = visibleItems.filter((item) => item.danger);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (visibleItems.length === 0) return null;

  const renderItem = (item: AdminActionMenuItem) => {
    const baseClasses = `w-full flex items-center gap-2.5 px-3 py-2 text-right text-xs font-bold rounded-xl transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
      item.danger
        ? 'text-rose-300 hover:bg-rose-950/70 hover:text-rose-200'
        : 'text-[#D0DBE2] hover:bg-[#22353E] hover:text-white'
    }`;

    if (item.href) {
      return (
        <a
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setOpen(false)}
          className={baseClasses}
        >
          {item.icon && <span className="shrink-0 opacity-90">{item.icon}</span>}
          <span className="truncate">{item.label}</span>
        </a>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        disabled={item.disabled}
        onClick={() => {
          setOpen(false);
          item.onClick?.();
        }}
        className={baseClasses}
      >
        {item.icon && <span className="shrink-0 opacity-90">{item.icon}</span>}
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={resolvedTriggerLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        title={resolvedTriggerLabel}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
          compact
            ? 'w-9 h-9 sm:w-8 sm:h-8'
            : 'px-3 py-1.5 min-h-[36px] text-xs font-bold'
        } ${
          open
            ? 'bg-[#22353E] border-[#E5944D]/60 text-amber-300 shadow-[0_0_0_2px_rgba(229,148,77,0.16)]'
            : 'bg-[#0F1B23] hover:bg-[#22353E] border-[#334952] hover:border-[#4A6570] text-[#C5CDD2] hover:text-white'
        }`}
      >
        <MoreVertical className="w-4 h-4 shrink-0" />
        {!compact && <span>{resolvedTriggerLabel}</span>}
      </button>

      {open && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full mt-1.5 z-40 w-56 bg-[#132028]/96 backdrop-blur-md border border-[#3E5560] rounded-2xl shadow-[0_18px_40px_rgba(0,0,0,0.45)] p-1.5 space-y-0.5 animate-in fade-in duration-100 overflow-hidden ${
            align === 'end' ? 'left-0' : 'right-0'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-4 h-[1px] bg-gradient-to-l from-transparent via-[#E5944D]/55 to-transparent"
          />
          {regularItems.map(renderItem)}
          {regularItems.length > 0 && dangerItems.length > 0 && (
            <div className="my-1.5 pt-1.5 border-t border-[#2E424B]">
              <div className="px-2.5 pb-1 text-[10px] font-bold text-rose-400/80">
                إجراءات حساسة
              </div>
            </div>
          )}
          {dangerItems.map(renderItem)}
        </div>
      )}
    </div>
  );
};

export interface AdminViewModeToggleProps {
  mode: 'table' | 'cards';
  onChange: (mode: 'table' | 'cards') => void;
}

export const AdminViewModeToggle: React.FC<AdminViewModeToggleProps> = ({
  mode,
  onChange
}) => {
  return (
    <div
      className="hidden md:inline-flex items-center p-0.5 rounded-xl bg-[#0C161D] border border-[#304750] shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] shrink-0"
      role="group"
      aria-label="طريقة العرض"
    >
      <button
        type="button"
        onClick={() => onChange('table')}
        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap ${
          mode === 'table'
            ? 'bg-[#154A52] text-white border border-[#E5944D]/45 shadow-sm'
            : 'text-[#93A1AA] hover:text-white border border-transparent'
        }`}
        title="عرض الجدول"
      >
        <Table2 className="w-3.5 h-3.5" />
        <span>جدول</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('cards')}
        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap ${
          mode === 'cards'
            ? 'bg-[#154A52] text-white border border-[#E5944D]/45 shadow-sm'
            : 'text-[#93A1AA] hover:text-white border border-transparent'
        }`}
        title="عرض البطاقات"
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        <span>بطاقات</span>
      </button>
    </div>
  );
};

export interface AdminTablePaginationProps {
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
}

export const AdminTablePagination: React.FC<AdminTablePaginationProps> = ({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50]
}) => {
  if (totalItems === 0) return null;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[#304750] bg-gradient-to-b from-[#15232B] to-[#111D24] text-xs text-[#93A1AA]">
      <div className="flex items-center gap-3 tabular-nums">
        <span>
          عرض <strong className="text-white">{start}</strong> –{' '}
          <strong className="text-white">{end}</strong> من{' '}
          <strong className="text-amber-300">{totalItems}</strong>
        </span>
        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            aria-label="عدد الصفوف في الصفحة"
            className="bg-[#0C161D] border border-[#304750] hover:border-[#4A6570] rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#D0DBE2] focus:outline-none focus:border-[#E5944D]/65 transition-colors cursor-pointer"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / صفحة
              </option>
            ))}
          </select>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5 tabular-nums">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="min-w-[34px] min-h-[34px] px-2.5 rounded-lg bg-[#0C161D] hover:bg-[#22353E] border border-[#304750] hover:border-[#E5944D]/45 text-[#D0DBE2] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center gap-1 font-bold cursor-pointer transition-all duration-150"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            <span>السابق</span>
          </button>
          <span className="px-3 py-1 rounded-lg bg-[#0C161D]/80 border border-[#2A3E47] text-[11px] font-bold text-[#D0DBE2]">
            {safePage} <span className="text-[#6E828D]">/</span> {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="min-w-[34px] min-h-[34px] px-2.5 rounded-lg bg-[#0C161D] hover:bg-[#22353E] border border-[#304750] hover:border-[#E5944D]/45 text-[#D0DBE2] hover:text-white disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center gap-1 font-bold cursor-pointer transition-all duration-150"
          >
            <span>التالي</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
