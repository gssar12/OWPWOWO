import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Tag } from 'lucide-react';
import { formatNumber } from '../../utils/currency';
import type { OrderAccessoryItem } from '../../types';

export function normalizeOrderAccessory(
  input?: OrderAccessoryItem | null
): OrderAccessoryItem | undefined {
  if (!input) return undefined;
  const label = input.label?.trim();
  const color = input.color?.trim();
  const rawPrice = Number(input.price);
  const price = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice * 100) / 100 : undefined;

  if (!label && !color && !price) return undefined;
  return {
    ...(label ? { label } : {}),
    ...(color ? { color } : {}),
    ...(price ? { price } : {}),
  };
}

interface OptionalAccessorySectionProps {
  value?: OrderAccessoryItem | null;
  onChange: (next: OrderAccessoryItem | undefined) => void;
  currencySymbol: string;
  idPrefix?: string;
}

export const OptionalAccessorySection: React.FC<OptionalAccessorySectionProps> = ({
  value,
  onChange,
  currencySymbol,
  idPrefix = 'order-accessory',
}) => {
  const hasValue = Boolean(
    value?.label?.trim() || value?.color?.trim() || (Number(value?.price) || 0) > 0
  );
  const [isOpen, setIsOpen] = useState(hasValue);

  const updateField = (patch: Partial<OrderAccessoryItem>) => {
    const merged: OrderAccessoryItem = {
      label: value?.label ?? '',
      color: value?.color ?? '',
      price: value?.price,
      ...patch,
    };
    onChange(
      merged.label?.trim() || merged.color?.trim() || (Number(merged.price) || 0) > 0
        ? merged
        : undefined
    );
  };

  return (
    <div className="rounded-xl border border-[#DCE5EC] dark:border-[#345E67] bg-[#FAF8F5] dark:bg-[#131F26]/70 overflow-hidden transition-colors">
      <button
        type="button"
        id={`${idPrefix}-toggle`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-[#F3EDE4]/70 dark:hover:bg-[#264B53]/70 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Tag className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#E29258] shrink-0" />
          <span className="text-xs font-bold text-stone-800 dark:text-[#E6EDF2] truncate">
            المزيد: إضافة كرفتة / إكسسوار
          </span>
          <span className="text-[11px] font-medium text-stone-500 dark:text-[#A9B7C0] shrink-0">
            (اختياري)
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {hasValue && (
            <span className="text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E] tabular-nums">
              {(Number(value?.price) || 0) > 0
                ? `+${formatNumber(Number(value?.price))} ${currencySymbol}`
                : 'مضاف'}
            </span>
          )}
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-stone-500 dark:text-[#A9B7C0]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-stone-500 dark:text-[#A9B7C0]" />
          )}
        </span>
      </button>

      {isOpen && (
        <div className="px-3.5 pb-3.5 pt-2 border-t border-[#E6EDF2] dark:border-[#345E67] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-label`}
              className="block font-bold text-stone-700 dark:text-[#A9B7C0]"
            >
              النوع / الوصف
            </label>
            <input
              id={`${idPrefix}-label`}
              type="text"
              value={value?.label ?? ''}
              onChange={(e) => updateField({ label: e.target.value })}
              placeholder="مثال: كرفتة كلاسيك / ببيون"
              className="kh-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-color`}
              className="block font-bold text-stone-700 dark:text-[#A9B7C0]"
            >
              اللون (اختياري)
            </label>
            <input
              id={`${idPrefix}-color`}
              type="text"
              value={value?.color ?? ''}
              onChange={(e) => updateField({ color: e.target.value })}
              placeholder="مثال: كحلي / عنابي"
              className="kh-input text-xs"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-price`}
              className="block font-bold text-stone-700 dark:text-[#A9B7C0]"
            >
              السعر (اختياري · {currencySymbol})
            </label>
            <input
              id={`${idPrefix}-price`}
              type="number"
              min="0"
              step="any"
              value={value?.price ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                updateField({
                  price: raw === '' ? undefined : Math.max(0, parseFloat(raw) || 0),
                });
              }}
              placeholder="0"
              className="kh-input text-xs tabular-nums"
            />
          </div>
        </div>
      )}
    </div>
  );
};
