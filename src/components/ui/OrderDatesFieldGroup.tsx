import React from 'react';
import { Calendar, AlertCircle, Clock } from 'lucide-react';

export function addDaysToIsoDate(baseIso: string, days: number): string {
  const parsed = baseIso ? new Date(`${baseIso.slice(0, 10)}T12:00:00`) : new Date();
  const baseMs = Number.isFinite(parsed.getTime()) ? parsed.getTime() : Date.now();
  return new Date(baseMs + days * 86400000).toISOString().slice(0, 10);
}

export function getDateDiffDays(startIso?: string, endIso?: string): number | null {
  if (!startIso || !endIso) return null;
  const s = new Date(`${startIso.slice(0, 10)}T12:00:00`).getTime();
  const e = new Date(`${endIso.slice(0, 10)}T12:00:00`).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e)) return null;
  return Math.round((e - s) / 86400000);
}

export function validateOrderDates(
  receivedDate?: string,
  deliveryDate?: string,
  fittingDate?: string
): { valid: boolean; error?: string; warning?: string } {
  if (!receivedDate) {
    return { valid: false, error: 'يرجى تحديد تاريخ استلام الطلب' };
  }
  if (!deliveryDate) {
    return { valid: false, error: 'يرجى تحديد تاريخ تسليم الطلب' };
  }
  if (deliveryDate.slice(0, 10) < receivedDate.slice(0, 10)) {
    return {
      valid: false,
      error: 'تاريخ التسليم لا يمكن أن يسبق تاريخ الاستلام',
    };
  }
  if (fittingDate) {
    const fitDay = fittingDate.slice(0, 10);
    if (fitDay < receivedDate.slice(0, 10)) {
      return {
        valid: true,
        warning: 'تنبيه: موعد البروفة محدد قبل تاريخ استلام الطلب.',
      };
    }
    if (fitDay > deliveryDate.slice(0, 10)) {
      return {
        valid: true,
        warning: 'تنبيه: موعد البروفة محدد بعد موعد التسليم النهائي.',
      };
    }
  }
  return { valid: true };
}

interface OrderDatesFieldGroupProps {
  receivedDate: string;
  deliveryDate: string;
  onChangeReceivedDate: (next: string) => void;
  onChangeDeliveryDate: (next: string) => void;
  fittingDate?: string;
  onChangeFittingDate?: (next: string) => void;
  showFittingDate?: boolean;
  quickPresetDays?: number[];
  compact?: boolean;
}

const PRESET_LABELS: Record<number, string> = {
  2: 'يومان',
  3: '3 أيام',
  5: '5 أيام',
  7: 'أسبوع',
  10: '10 أيام',
  14: 'أسبوعان',
};

export const OrderDatesFieldGroup: React.FC<OrderDatesFieldGroupProps> = ({
  receivedDate,
  deliveryDate,
  onChangeReceivedDate,
  onChangeDeliveryDate,
  fittingDate = '',
  onChangeFittingDate,
  showFittingDate = false,
  quickPresetDays = [3, 7, 10],
  compact = false,
}) => {
  const dateCheck = validateOrderDates(receivedDate, deliveryDate, showFittingDate ? fittingDate : undefined);
  const diffDays = getDateDiffDays(receivedDate, deliveryDate);
  const todayIso = new Date().toISOString().slice(0, 10);
  const daysFromToday = getDateDiffDays(todayIso, deliveryDate);

  const handleReceivedChange = (nextReceived: string) => {
    onChangeReceivedDate(nextReceived);
    // Automatically keep delivery date valid if user moves received date forward past current delivery date
    if (nextReceived && deliveryDate && deliveryDate < nextReceived) {
      const currentSpan = getDateDiffDays(receivedDate, deliveryDate);
      const fallbackDays = currentSpan && currentSpan > 0 ? currentSpan : 7;
      onChangeDeliveryDate(addDaysToIsoDate(nextReceived, fallbackDays));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-[#1E2B33] dark:text-stone-100">
          <Calendar className="w-4 h-4 text-[#E08A3C] shrink-0" />
          <span>تاريخ الاستلام والتسليم</span>
        </div>
        {diffDays !== null && diffDays >= 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] tabular-nums">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {diffDays === 0
                ? 'التسليم في نفس اليوم'
                : diffDays === 1
                ? 'المدة: يوم واحد'
                : diffDays === 2
                ? 'المدة: يومان'
                : `المدة: ${diffDays} أيام`}
            </span>
          </span>
        )}
      </div>

      <div className={`grid grid-cols-1 ${showFittingDate && onChangeFittingDate ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
            تاريخ الاستلام
          </label>
          <input
            type="date"
            value={receivedDate}
            onChange={(e) => handleReceivedChange(e.target.value)}
            className={`kh-input w-full ${compact ? 'min-h-[44px]' : 'min-h-[48px]'} px-3 text-xs sm:text-sm font-bold tabular-nums`}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-[#1E2B33] dark:text-stone-200">
              تاريخ التسليم <span className="text-rose-600">*</span>
            </label>
            {daysFromToday !== null && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black tabular-nums border ${
                  daysFromToday < 0
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/35'
                    : daysFromToday === 0
                    ? 'bg-[#E08A3C]/15 text-[#7E5514] dark:text-[#F4DC9F] border-[#E08A3C]/45'
                    : 'bg-[#FBF3E2] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#A9B7C0] border-[#DECDA6] dark:border-[#345E67]'
                }`}
              >
                {daysFromToday < 0
                  ? `متأخر ${Math.abs(daysFromToday)} ${Math.abs(daysFromToday) === 1 ? 'يوم' : 'أيام'}`
                  : daysFromToday === 0
                  ? 'اليوم'
                  : daysFromToday === 1
                  ? 'غداً'
                  : daysFromToday === 2
                  ? 'بعد يومين'
                  : `بعد ${daysFromToday} أيام`}
              </span>
            )}
          </div>
          <input
            type="date"
            value={deliveryDate}
            min={receivedDate || undefined}
            onChange={(e) => onChangeDeliveryDate(e.target.value)}
            className={`kh-input w-full ${compact ? 'min-h-[44px]' : 'min-h-[48px]'} px-3 text-xs sm:text-sm font-bold tabular-nums ${
              !dateCheck.valid && receivedDate && deliveryDate && deliveryDate < receivedDate
                ? '!border-rose-500 ring-1 ring-rose-400/50'
                : ''
            }`}
          />
        </div>

        {showFittingDate && onChangeFittingDate && (
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
              موعد البروفة (اختياري)
            </label>
            <input
              type="date"
              value={fittingDate}
              min={receivedDate || undefined}
              onChange={(e) => onChangeFittingDate(e.target.value)}
              className={`kh-input w-full ${compact ? 'min-h-[44px]' : 'min-h-[48px]'} px-3 text-xs sm:text-sm font-bold tabular-nums`}
            />
          </div>
        )}
      </div>

      {/* Quick Delivery Presets relative to Received Date */}
      <div className="grid grid-cols-3 gap-2">
        {quickPresetDays.map((days) => {
          const targetIso = addDaysToIsoDate(receivedDate, days);
          const isSelected = deliveryDate === targetIso;
          return (
            <button
              key={days}
              type="button"
              onClick={() => onChangeDeliveryDate(targetIso)}
              className={`min-h-[42px] px-2 rounded-xl border text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                isSelected
                  ? 'bg-[#1E2B33] text-white border-[#1E2B33] shadow-2xs'
                  : 'bg-[#ECE2CE] dark:bg-[#141E26] border-[#D1BC8E] dark:border-[#345E67] text-[#7A6B50] dark:text-[#F2F4F5] hover:border-[#E08A3C]'
              }`}
            >
              {PRESET_LABELS[days] || `بعد ${days} أيام`}
            </button>
          );
        })}
      </div>

      {!dateCheck.valid && dateCheck.error && (
        <div
          role="alert"
          className="atelier-field-shake p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/40 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{dateCheck.error}</span>
        </div>
      )}

      {dateCheck.valid && dateCheck.warning && (
        <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
          {dateCheck.warning}
        </p>
      )}
    </div>
  );
};
