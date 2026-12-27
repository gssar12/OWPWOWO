import React, { useState, useMemo } from 'react';
import {
  Bell,
  AlertTriangle,
  Clock,
  Calendar,
  CheckCircle2,
  MessageCircle,
  Wallet,
  Eye,
} from 'lucide-react';
import { Order, TailorShop } from '../types';
import { formatCount } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { Button, DrawerShell, EmptyState, MoneyDisplay, SegmentedTabs, StatusBadge } from './ui/DesignSystem';
import { GarmentMiniGlyph, resolveOrderGarmentKind } from './ui/GhurzahAestheticArt';

interface DeliveryAlertsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  onOpenOrderDetail: (order: Order) => void;
  onOpenWhatsApp: (order: Order) => void;
  onOpenQuickPos: (order: Order) => void;
  shop?: TailorShop;
}

export type AlertFilter = 'all' | 'overdue' | 'today' | 'tomorrow' | 'fittings' | 'urgent';

export const DeliveryAlertsDrawer: React.FC<DeliveryAlertsDrawerProps> = ({
  isOpen,
  onClose,
  orders,
  onOpenOrderDetail,
  onOpenWhatsApp,
  onOpenQuickPos,
  shop,
}) => {
  const [filter, setFilter] = useState<AlertFilter>('all');

  // Today and tomorrow dates in local YYYY-MM-DD (matching Dashboard & isOrderOverdue)
  const { todayStr, tomorrowStr } = useMemo(() => {
    const toLocal = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const now = new Date();
    const tmr = new Date(now);
    tmr.setDate(tmr.getDate() + 1);
    return { todayStr: toLocal(now), tomorrowStr: toLocal(tmr) };
  }, [isOpen]);

  // Classify alerts
  const categorized = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');

    const overdue: Order[] = [];
    const today: Order[] = [];
    const tomorrow: Order[] = [];
    const fittings: Order[] = [];
    const urgent: Order[] = [];

    active.forEach((o) => {
      const del = o.deliveryDate?.slice(0, 10);
      const fit = o.fittingDate?.slice(0, 10);

      if (o.isUrgent) {
        urgent.push(o);
      }

      if (del) {
        if (del < todayStr) {
          overdue.push(o);
        } else if (del === todayStr) {
          today.push(o);
        } else if (del === tomorrowStr) {
          tomorrow.push(o);
        }
      }

      if (fit && fit <= tomorrowStr) {
        fittings.push(o);
      }
    });

    return {
      all: active.filter((o) => {
        const del = o.deliveryDate?.slice(0, 10);
        const fit = o.fittingDate?.slice(0, 10);
        return Boolean((del && del <= tomorrowStr) || (fit && fit <= tomorrowStr) || o.isUrgent);
      }),
      overdue,
      today,
      tomorrow,
      fittings,
      urgent,
    };
  }, [orders, todayStr, tomorrowStr]);

  const displayedList = useMemo(() => {
    return categorized[filter];
  }, [categorized, filter]);

  const filterTabs: {
    id: AlertFilter;
    label: string;
    count: number;
  }[] = (
    [
      { id: 'all', label: 'الكل', count: categorized.all.length },
      { id: 'overdue', label: 'متأخرة', count: categorized.overdue.length },
      { id: 'today', label: 'تسليم اليوم', count: categorized.today.length },
      { id: 'tomorrow', label: 'تسليم غداً', count: categorized.tomorrow.length },
      { id: 'fittings', label: 'بروفات', count: categorized.fittings.length },
      { id: 'urgent', label: 'مستعجل', count: categorized.urgent.length },
    ] as { id: AlertFilter; label: string; count: number }[]
  ).filter((t) => t.id === 'all' || t.count > 0 || filter === t.id);

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="تنبيهات مواعيد التسليم والبروفات"
      subtitle="متابعة دقيقة للطلبات الحرجة والمستحقة لضمان دقة مواعيد المشغل"
      icon={<Bell className="w-5 h-5 text-[#E08A3C]" />}
      subHeader={
        <div className="p-3 bg-[#F0E2C6] dark:bg-[#141E26] border-b border-[#D1BC8E] dark:border-[#345E67] shrink-0">
          <SegmentedTabs
            size="md"
            value={filter}
            onChange={setFilter}
            items={filterTabs}
          />
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2 text-xs text-[#6F6046] dark:text-[#A6B6C0]">
          <span className="tabular-nums font-bold">
            المعروض: {formatCount(displayedList.length)} طلب
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onClose} className="min-h-[44px]">
            إغلاق
          </Button>
        </div>
      }
    >
      <div className="p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 bg-[#FBF3E2] dark:bg-[#141E26] min-h-full">
        {displayedList.length > 0 ? (
          <div key={filter} className="space-y-3">
            {displayedList.map((ord, idx) => {
              const fin = calculateOrderFinancials(ord);
              const del = ord.deliveryDate?.slice(0, 10);
              const isOverdue = Boolean(del && del < todayStr);
              const isToday = del === todayStr;
              const isTomorrow = del === tomorrowStr;

              const statusLabel =
                (ORDER_STATUS_CONFIG as Record<string, { label?: string }>)[ord.status]?.label ||
                ord.status;

              return (
                <div
                  key={ord.id}
                  style={{ animationDelay: `${Math.min(idx * 35, 210)}ms` }}
                  className={`p-3.5 rounded-2xl border transition-colors motion-reduce:transition-none space-y-2.5 shadow-2xs ${
                    isOverdue
                      ? 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] border-r-[3px] border-r-[#B94A58] dark:border-r-[#E87E8B]'
                      : isToday
                      ? 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] border-r-[3px] border-r-[#B87355] dark:border-r-[#E08A3C]'
                      : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C] dark:hover:border-[#F0A85E]/70'
                  }`}
                >
                  {/* Top Bar: Order # + Date Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <bdi dir="ltr" className="px-2 py-0.5 rounded-lg bg-[#1E2B33] dark:bg-[#141E26] text-[#F0A85E] border border-[#E08A3C]/50 font-mono text-xs font-black shrink-0 tabular-nums">
                        #{ord.orderNumber}
                      </bdi>
                      <span className="text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] break-words">
                        {ord.garmentType}
                      </span>
                      {ord.isUrgent && (
                        <StatusBadge tone="rose" size="xs">
                          مستعجل
                        </StatusBadge>
                      )}
                    </div>

                    <div className="text-left shrink-0">
                      {isOverdue && (
                        <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
                          متأخر عن الموعد
                        </StatusBadge>
                      )}
                      {isToday && (
                        <StatusBadge tone="amber" size="xs" icon={<Clock className="w-3 h-3" />}>
                          تسليم اليوم
                        </StatusBadge>
                      )}
                      {isTomorrow && (
                        <StatusBadge tone="sky" size="xs">
                          تسليم غداً
                        </StatusBadge>
                      )}
                    </div>
                  </div>

                  {/* Client Details & Stage */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#1E2B33] dark:text-[#E5D7BC]">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] inline-flex items-center justify-center shrink-0">
                        <GarmentMiniGlyph kind={resolveOrderGarmentKind(ord)} className="w-4 h-4" />
                      </span>
                      <strong className="text-[#1E2B33] dark:text-[#F2F4F5] font-bold break-words">
                        {ord.clientName}
                      </strong>
                      <span className="font-mono text-xs text-[#6F6046] dark:text-[#B9AD95] tabular-nums" dir="ltr">
                        {ord.clientPhone}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs shrink-0 text-[#6F6046] dark:text-[#B9AD95]">
                      <span>المرحلة:</span>
                      <strong className="font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                        {statusLabel}
                      </strong>
                    </div>
                  </div>

                  {/* Financial & Delivery Date Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[#DECDA6] dark:border-[#345E67]">
                    <div className="flex items-center gap-1 text-[#6F6046] dark:text-[#B9AD95]">
                      <Calendar className="w-3.5 h-3.5 text-[#6F6046] dark:text-[#B9AD95]" />
                      <span>
                        موعد التسليم:{' '}
                        <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                          {ord.deliveryDate ? <bdi dir="ltr">{ord.deliveryDate}</bdi> : 'غير محدد'}
                        </strong>
                      </span>
                    </div>

                    {fin.remainingPrice > 0 ? (
                      <span className="font-black text-[#B94A58] dark:text-[#E87E8B] tabular-nums inline-flex items-baseline gap-1">
                        <span>متبقي:</span>
                        <MoneyDisplay amount={fin.remainingPrice} />
                      </span>
                    ) : (
                      <span className="font-bold text-[#264B53] dark:text-[#A9B7C0]">
                        مدفوع بالكامل
                      </span>
                    )}
                  </div>

                  {/* Action Buttons Row */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(shop?.featuresEnabled?.whatsappAlerts !== false) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            onClose();
                            onOpenWhatsApp(ord);
                          }}
                          leftIcon={<MessageCircle className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />}
                          className="!border-[#264B53]/40 dark:!border-[#A9B7C0]/35 !text-[#264B53] dark:!text-[#A9B7C0]"
                        >
                          واتساب
                        </Button>
                      )}

                      {fin.remainingPrice > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            onClose();
                            onOpenQuickPos(ord);
                          }}
                          leftIcon={<Wallet className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E]" />}
                          className="!border-[#E08A3C]/60 dark:!border-[#F0A85E]/45 !text-[#A65C1B] dark:!text-[#F0A85E]"
                        >
                          سداد
                        </Button>
                      )}
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        onClose();
                        onOpenOrderDetail(ord);
                      }}
                      leftIcon={<Eye className="w-3.5 h-3.5 text-[#F0A85E]" />}
                      className="w-full xs:w-auto sm:w-auto"
                    >
                      التفاصيل
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="alert-card-stagger">
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6 text-[#264B53] dark:text-[#A9B7C0]" />}
              title="لا توجد طلبات متأخرة أو حرجة في هذا التصنيف"
              description="جميع مواعيد التسليم تسير وفق الجدول المحدد للمشغل بشكل ممتاز."
            />
          </div>
        )}
      </div>
    </DrawerShell>
  );
};
