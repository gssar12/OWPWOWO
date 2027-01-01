import React, { useState, useMemo, useDeferredValue, useEffect, useCallback, startTransition } from 'react';
import {
  Users,
  Plus,
  Phone,
  MapPin,
  Edit,
  Trash2,
  MessageCircle,
  Ruler,
  Copy,
  Check,
  Scissors,
  MoreHorizontal,
  Download,
  RotateCcw,
  Wallet,
  Crown,
  Clock,
  ArrowUpDown,
  PhoneCall,
} from 'lucide-react';
import { Client, User, Order, WorkshopType, TailorShop } from '../types';
import { GARMENT_OPTIONS, ORDER_STATUS_CONFIG } from '../data/mockData';
import { formatMeasurement } from '../utils/unitConverter';
import { formatDisplayPhone } from '../utils/phoneUtils';
import { normalizeArabicText, prepareSearchMatcher } from '../utils/searchUtils';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { getClientsTabState, setClientsTabState } from '../utils/tabViewStateStore';
import { hasAnyRecordedMeasurements } from '../utils/measurementHistory';
import { getCurrencySymbol, formatCount, formatMoney } from '../utils/currency';
import { toast } from './ui/ToastNotification';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled, resolveOrderProductType } from '../utils/productTypes';
import { copyTextToClipboard } from '../utils/clipboard';
import { hasStaffPermission } from '../utils/staffPermissions';
import {
  PageHeader,
  FilterToolbar,
  EmptyState,
  Button,
  Select,
  MoneyDisplay,
} from './ui/DesignSystem';
import {
  BespokeGarmentSilhouette,
  GarmentVectorType,
} from './ui/AtelierCraftVectors';
import {
  ClientCollarMonogramAccent,
  GarmentMiniGlyph,
  MeasuringTapeMiniSVG,
  resolveOrderGarmentKind,
} from './ui/GhurzahAestheticArt';
import clientsBespokeHeroImg from '../assets/images/ghurza_clients_salon_4k_1798299657188.jpg';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const LazyWhatsAppTemplateModal = lazyWithRetry(() =>
  import('./WhatsAppTemplateModal').then((m) => ({ default: m.WhatsAppTemplateModal }))
);

function getClientSavedGarmentSilhouettes(
  client: Client
): Array<{ type: Exclude<GarmentVectorType, 'combined'>; label: string }> {
  const list: Array<{ type: Exclude<GarmentVectorType, 'combined'>; label: string }> = [];
  if (hasAnyRecordedMeasurements(client.measurements)) {
    list.push({ type: 'thobe', label: 'مقاسات ثوب' });
  }
  if (client.yalakMeasurements?.length) {
    list.push({ type: 'yalak', label: 'مقاسات يلق' });
  }
  if (
    client.shirtMeasurements?.chest ||
    client.shirtMeasurements?.neck ||
    client.shirtMeasurements?.length
  ) {
    list.push({ type: 'shirt', label: 'مقاسات قميص' });
  }
  if (
    client.pantsMeasurements?.waist ||
    client.pantsMeasurements?.hips ||
    client.pantsMeasurements?.length ||
    client.pantsMeasurements?.thigh
  ) {
    list.push({ type: 'pants', label: 'مقاسات بنطال' });
  }
  if (
    client.suitJacketMeasurements?.chest ||
    client.suitJacketMeasurements?.shoulder ||
    client.suitJacketMeasurements?.length ||
    client.suitVestMeasurements?.chest ||
    client.suitVestMeasurements?.length
  ) {
    list.push({ type: 'suit', label: 'مقاسات بدلة' });
  }
  return list;
}

function getRelativeDaysArabic(dateStr?: string): string | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr.slice(0, 10));
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - parsed.getTime()) / 86400000);
  if (diffDays <= 0) return 'اليوم';
  if (diffDays === 1) return 'أمس';
  if (diffDays <= 10) return `منذ ${diffDays} أيام`;
  if (diffDays < 30) return `منذ ${diffDays} يوماً`;
  const months = Math.floor(diffDays / 30);
  if (months === 1) return 'منذ شهر';
  if (months <= 10) return `منذ ${months} أشهر`;
  return dateStr.slice(0, 10);
}

type ClientSegmentFilter = 'all' | 'active_orders' | 'has_due' | 'vip' | 'missing_measurements';
type ClientSortKey = 'newest' | 'most_orders' | 'highest_spent' | 'highest_due' | 'name_asc';

interface EnrichedClientStats {
  totalOrders: number;
  activeOrders: number;
  readyOrders: number;
  totalSpent: number;
  totalPaid: number;
  dueBalance: number;
  lastOrder: Order | null;
  firstDueOrder: Order | null;
  hasMeasurements: boolean;
  isVip: boolean;
}

interface ClientsListProps {
  clients: Client[];
  orders?: Order[];
  shop?: TailorShop | null;
  currentUser?: User | null;
  workshopType?: WorkshopType;
  onOpenNewClient: () => void;
  onEditClient: (client: Client) => void;
  onDeleteClient: (clientId: string) => void;
  onCreateOrderForClient: (client: Client) => void;
  onViewMeasurements: (client: Client) => void;
  onRepeatOrder?: (order: Order) => void;
  onViewOrder?: (order: Order) => void;
  onOpenQuickPos?: (order: Order) => void;
}

interface ClientItemRenderProps {
  client: Client;
  stats?: EnrichedClientStats;
  shop?: TailorShop | null;
  currencySymbol: string;
  whatsappEnabled: boolean;
  canEditClients: boolean;
  canDeleteClients: boolean;
  isCopiedMeasurements: boolean;
  isCopiedPhone: boolean;
  isMenuOpen: boolean;
  openUpward?: boolean;
  onViewMeasurements: (client: Client) => void;
  onEditClient: (client: Client) => void;
  onCreateOrderForClient: (client: Client) => void;
  onRepeatOrder?: (order: Order) => void;
  onViewOrder?: (order: Order) => void;
  onOpenQuickPos?: (order: Order) => void;
  onCopyPhone: (client: Client, e: React.MouseEvent) => void;
  onCopyMeasurements: (client: Client, e: React.MouseEvent) => void;
  onOpenWhatsAppModal: (client: Client, e: React.MouseEvent) => void;
  onToggleMenu: (clientId: string, e: React.MouseEvent) => void;
  onCloseMenu: () => void;
  onRequestDelete: (client: Client) => void;
}

const ClientCardItem = React.memo<ClientItemRenderProps>(({
  client,
  stats,
  shop,
  currencySymbol,
  whatsappEnabled,
  canEditClients,
  canDeleteClients,
  isCopiedMeasurements,
  isCopiedPhone,
  isMenuOpen,
  openUpward: _openUpward = false,
  onViewMeasurements,
  onEditClient,
  onCreateOrderForClient,
  onRepeatOrder,
  onViewOrder,
  onOpenQuickPos,
  onCopyPhone,
  onCopyMeasurements,
  onOpenWhatsAppModal,
  onToggleMenu,
  onCloseMenu,
  onRequestDelete,
}) => {
  const m = client.measurements;
  const unit = m?.unit === 'cm' ? 'سم' : 'إنش';
  const categoryObj = GARMENT_OPTIONS.find((g) => g.id === client.category);
  const lastOrderStatusLabel = stats?.lastOrder
    ? ORDER_STATUS_CONFIG[stats.lastOrder.status]?.label
    : null;
  const styleHints = [m?.collarType, m?.cuffType, m?.pocketType].filter(Boolean);
  const savedSilhouettes = getClientSavedGarmentSilhouettes(client);
  const lastVisitRel = getRelativeDaysArabic(
    stats?.lastOrder?.receivedDate || stats?.lastOrder?.createdAt
  );
  const thobeEnabled = isProductTypeEnabled(shop, 'thobe');
  const firstDueOrder = stats?.firstDueOrder ?? null;
  const hasMeasurements = Boolean(
    stats?.hasMeasurements || m?.totalLength || m?.shoulder || m?.sleeveLength || m?.chest
  );
  const dueAmount = stats?.dueBalance ?? 0;

  return (
    <article
      className={`rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-b from-[#FFFCF5] to-[#FBF3E2] dark:from-[#244951] dark:to-[#141E26] p-4 flex flex-col justify-between gap-3.5 min-w-0 transition-[border-color,box-shadow,transform] duration-150 hover:border-[#E08A3C]/65 dark:hover:border-[#F0A85E]/55 shadow-[0_8px_22px_-16px_rgba(20,30,38,0.22)] hover:shadow-[0_12px_26px_-14px_rgba(20,30,38,0.28)] relative group ${
        isMenuOpen ? 'z-30' : 'content-visibility-auto'
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-5 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/65 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
      />
      <div className="space-y-3 min-w-0">
        {/* رأس البطاقة: العميل والتصنيف */}
        <div className="flex flex-wrap items-start justify-between gap-x-2.5 gap-y-1.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onViewMeasurements(client)}
              className={`relative w-10 h-10 rounded-full flex flex-col items-center justify-center font-black text-sm shrink-0 cursor-pointer border transition-transform group-hover:scale-105 overflow-hidden ${
                stats?.isVip
                  ? 'atelier-monogram-seal text-[#F0A85E] border-[#E08A3C] dark:border-[#F0A85E]'
                  : 'bg-[#FBF3E2] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#A9B7C0] border-[#E08A3C]/65 dark:border-[#E08A3C]/50'
              }`}
              title="فتح ملف العميل الشامل"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[2.5px] rounded-full border border-[#E08A3C]/35 dark:border-[#F0A85E]/32"
              />
              <ClientCollarMonogramAccent className="relative z-10 w-5 h-2 -mb-0.5 text-[#E08A3C] dark:text-[#F0A85E] opacity-85" />
              <span className="relative z-10 leading-none">{client.name.trim().charAt(0) || 'ع'}</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onViewMeasurements(client)}
                  className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5] hover:text-[#264B53] dark:hover:text-[#F0A85E] transition-colors cursor-pointer line-clamp-2 text-right leading-snug"
                  title={client.name}
                >
                  {client.name}
                </button>
                {stats?.isVip && (
                  <Crown
                    className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E] shrink-0"
                    aria-label="عميل مميز"
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 flex-wrap">
                <span className="font-bold text-[#A65C1B] dark:text-[#F0A85E]">
                  {categoryObj?.label || 'ثوب رجالي'}
                </span>
                {(client.city || client.address) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 truncate max-w-[120px]">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {client.city || client.address}
                    </span>
                  </>
                )}
                {savedSilhouettes.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#1E2B33] dark:text-[#A9B7C0]">
                    {savedSilhouettes.map((g) => (
                      <span key={g.type} title={g.label} className="inline-flex items-center">
                        <BespokeGarmentSilhouette type={g.type} className="w-3 h-3 shrink-0" />
                      </span>
                    ))}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* الجوال */}
          <div className="inline-flex items-center gap-1 font-mono text-xs shrink-0" dir="ltr">
            <span className="tabular-nums font-semibold text-[#1E2B33] dark:text-[#F2F4F5]">
              {formatDisplayPhone(client.phone)}
            </span>
            <button
              type="button"
              onClick={(e) => onCopyPhone(client, e)}
              className="-m-2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-[#E4D7BF] dark:hover:bg-[#264B53] text-[#6F6046] dark:text-[#A9B7C0] cursor-pointer transition-colors"
              title="نسخ رقم الجوال"
              aria-label="نسخ رقم الجوال"
            >
              {isCopiedPhone ? (
                <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* المقاسات */}
        <div className="rounded-xl bg-gradient-to-b from-[#FFFEFB] to-[#F6E9D2] dark:from-[#172C34] dark:to-[#112128] border border-[#DECDA6] dark:border-[#345E67] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[inset_0_1px_0_rgba(244,188,120,0.12)] px-3 py-2.5 transition-colors group-hover:border-[#E08A3C]/55">
          {hasMeasurements ? (
            <button
              type="button"
              onClick={() => onViewMeasurements(client)}
              className="w-full text-right cursor-pointer group/meas"
              title="عرض المقاسات"
            >
              <div className="text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <MeasuringTapeMiniSVG className="w-5 h-3 shrink-0" />
                <span>طول: {formatMeasurement(m?.totalLength || m?.thobeFrontLength, m?.unit) || '—'}</span>
                <span className="text-[#A08F6E] dark:text-[#345E67]">·</span>
                <span>كتف: {formatMeasurement(m?.shoulder, m?.unit) || '—'}</span>
                <span className="text-[#A08F6E] dark:text-[#345E67]">·</span>
                <span>كم: {formatMeasurement(m?.sleeveLength, m?.unit) || '—'}</span>
                <span className="text-[#A08F6E] dark:text-[#345E67]">·</span>
                <span>صدر: {formatMeasurement(m?.chest, m?.unit) || '—'}</span>
              </div>
              {styleHints.length > 0 && (
                <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-1 leading-relaxed">
                  {styleHints.join(' · ')}
                </div>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (canEditClients ? onEditClient(client) : onViewMeasurements(client))}
              className="text-xs font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
            >
              + إضافة مقاسات العميل
            </button>
          )}
        </div>

        {/* الطلبات والمالية */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs tabular-nums">
          <div className="rounded-xl bg-[#FFFCF5]/90 dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] px-2.5 sm:px-3 py-2 min-w-0 overflow-hidden">
            <div className="flex items-center gap-1.5 flex-wrap font-black text-[#1E2B33] dark:text-[#F2F4F5]">
              <span className="ghorzah-kpi-num">{stats?.totalOrders || 0} طلب</span>
              {(stats?.activeOrders || 0) > 0 && (
                <span className="text-xs font-bold text-[#1E2B33] dark:text-[#A9B7C0]">
                  ({stats?.activeOrders} نشط)
                </span>
              )}
            </div>
            <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 truncate">
              {stats?.lastOrder && onViewOrder ? (
                <button
                  type="button"
                  onClick={() => onViewOrder(stats.lastOrder!)}
                  className="inline-flex items-center gap-1 hover:text-[#A65C1B] dark:hover:text-[#F0A85E] cursor-pointer transition-colors max-w-full"
                >
                  <GarmentMiniGlyph
                    kind={resolveOrderGarmentKind(stats.lastOrder)}
                    className="w-3.5 h-3.5 shrink-0"
                  />
                  <span className="line-clamp-1 text-right">
                    #{stats.lastOrder.orderNumber}
                    {lastOrderStatusLabel ? ` · ${lastOrderStatusLabel}` : ''}
                  </span>
                </button>
              ) : lastVisitRel ? (
                lastVisitRel
              ) : (
                'لا توجد طلبات'
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#FFFCF5]/90 dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] px-2.5 sm:px-3 py-2 min-w-0 overflow-hidden">
            <div className="font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F2F4F5] max-w-full overflow-hidden text-ellipsis">
              <MoneyDisplay
                amount={stats?.totalSpent || 0}
                currency={currencySymbol}
                amountClassName="text-sm font-black"
                unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
              />
            </div>
            {dueAmount > 0 ? (
              <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-black text-[#9B2F25] dark:text-[#E87E8B] inline-flex items-baseline gap-1">
                  <span>متبقي</span>
                  <MoneyDisplay
                    amount={dueAmount}
                    currency={currencySymbol}
                    amountClassName="text-xs font-black"
                    unitClassName="text-xs font-bold"
                  />
                </span>
                {firstDueOrder && onOpenQuickPos && (
                  <button
                    type="button"
                    onClick={() => onOpenQuickPos(firstDueOrder)}
                    className="text-xs font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:underline cursor-pointer"
                  >
                    تحصيل
                  </button>
                )}
              </div>
            ) : (
              <div className="text-xs font-bold text-[#217860] dark:text-[#5CD1B0] mt-0.5">
                مسدد بالكامل
              </div>
            )}
          </div>
        </div>
      </div>

      {/* إجراءات */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#DECDA6] dark:border-[#345E67] relative">
        <div className="flex items-center gap-2 flex-1">
          <button
            type="button"
            onClick={() => onViewMeasurements(client)}
            className="atelier-btn-parchment flex-1 min-h-[44px] px-3 rounded-xl bg-gradient-to-b from-[#FFFEFB] to-[#F2E3C6] dark:from-[#264B53] dark:to-[#1B3740] hover:from-[#FFFFFF] hover:to-[#F7ECDA] dark:hover:from-[#2D5761] dark:hover:to-[#22444D] border border-[#D1BC8E] dark:border-[#345E67] hover:border-[#E08A3C]/70 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-[transform,background-color,border-color,color,box-shadow] duration-180 active:scale-[0.98]"
            title="عرض ملف ومقاسات العميل"
          >
            <Ruler className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F4BC78]" />
            <span>المقاسات</span>
          </button>

          {thobeEnabled && (
            <button
              type="button"
              onClick={() => onCreateOrderForClient(client)}
              className="atelier-primary-interactive flex-1 min-h-[44px] px-3 rounded-xl bg-gradient-to-b from-[#2A535C] to-[#193038] hover:from-[#33636D] hover:to-[#203D47] border border-[#E08A3C]/50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-[transform,background-color,border-color,color,box-shadow] duration-180 active:scale-[0.98]"
              title="طلب جديد للعميل"
            >
              <Scissors className="w-3.5 h-3.5 text-[#F4BC78]" />
              <span>تفصيل جديد</span>
            </button>
          )}
        </div>

        <div className="relative" data-client-menu>
          <button
            type="button"
            onClick={(e) => onToggleMenu(client.id, e)}
            aria-label={`المزيد من خيارات ${client.name}`}
            aria-expanded={isMenuOpen}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#D1BC8E] dark:border-[#245C52] bg-[#FFFCF5] dark:bg-[#141E26] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#DFD5BE] flex items-center justify-center cursor-pointer transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMenuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 bottom-full mb-1.5 z-30 w-52 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FFFCF5] dark:bg-[#244951] shadow-xl py-1.5 text-right"
            >
              {onRepeatOrder &&
                stats?.lastOrder &&
                isProductTypeEnabled(shop, resolveOrderProductType(stats.lastOrder)) && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onRepeatOrder(stats.lastOrder!);
                  }}
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#A65C1B] dark:text-[#F0A85E] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53] flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>تكرار آخر طلب #{stats.lastOrder.orderNumber}</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  onCloseMenu();
                  onCopyMeasurements(client, e);
                }}
                className="w-full px-3.5 py-2 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53] flex items-center gap-2 cursor-pointer"
              >
                {isCopiedMeasurements ? (
                  <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0" />
                )}
                <span>نسخ ملخص المقاسات</span>
              </button>
              {client.phone && (
                <a
                  href={`tel:${client.phone.replace(/\s+/g, '')}`}
                  onClick={onCloseMenu}
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53] flex items-center gap-2"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0" />
                  <span>اتصال هاتفي مباشر</span>
                </a>
              )}
              {whatsappEnabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    onCloseMenu();
                    onOpenWhatsAppModal(client, e);
                  }}
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53] flex items-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                  <span>قوالب الواتساب</span>
                </button>
              )}
              {canEditClients && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMenu();
                    onEditClient(client);
                  }}
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] hover:bg-[#FBF3E2] dark:hover:bg-[#264B53] flex items-center gap-2 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5 text-[#7A6B50] dark:text-[#A9B7C0] shrink-0" />
                  <span>تعديل البيانات والمقاسات</span>
                </button>
              )}
              {canDeleteClients && (
                <div className="border-t border-[#DECDA6] dark:border-[#345E67] mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onRequestDelete(client);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-bold text-[#9B2F25] dark:text-[#E87E8B] hover:bg-[#F7E7E1] dark:hover:bg-[#3A1A17]/50 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>حذف العميل</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
});

const ClientsListComponent: React.FC<ClientsListProps> = ({
  clients,
  orders = [],
  shop,
  currentUser,
  workshopType: _workshopType = 'thobe',
  onOpenNewClient,
  onEditClient,
  onDeleteClient,
  onCreateOrderForClient,
  onViewMeasurements,
  onRepeatOrder,
  onViewOrder,
  onOpenQuickPos,
}) => {
  const canDeleteClients = !currentUser || currentUser.role === 'owner';
  const canEditClients = hasStaffPermission(currentUser, 'clients.manage');
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');

  const workshopScopeId = shop?.id;
  const savedClientsState = getClientsTabState(workshopScopeId);
  const [searchTerm, setSearchTerm] = useState(() => savedClientsState?.searchTerm ?? '');
  const [categoryFilter, setCategoryFilter] = useState<string>(
    () => savedClientsState?.categoryFilter ?? 'all'
  );
  const [segmentFilter, setSegmentFilter] = useState<ClientSegmentFilter>(
    () => savedClientsState?.segmentFilter ?? 'all'
  );
  const [sortBy, setSortBy] = useState<ClientSortKey>(() => savedClientsState?.sortBy ?? 'newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [whatsAppModalClient, setWhatsAppModalClient] = useState<Client | null>(null);
  const [openMenuClientId, setOpenMenuClientId] = useState<string | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const lastWorkshopScopeRef = React.useRef<string | undefined>(workshopScopeId);

  useEffect(() => {
    if (lastWorkshopScopeRef.current !== workshopScopeId) {
      lastWorkshopScopeRef.current = workshopScopeId;
      const saved = getClientsTabState(workshopScopeId);
      setSearchTerm(saved?.searchTerm ?? '');
      setCategoryFilter(saved?.categoryFilter ?? 'all');
      setSegmentFilter(saved?.segmentFilter ?? 'all');
      setSortBy(saved?.sortBy ?? 'newest');
      return;
    }
    setClientsTabState({ searchTerm, categoryFilter, segmentFilter, sortBy }, workshopScopeId);
  }, [workshopScopeId, searchTerm, categoryFilter, segmentFilter, sortBy]);

  useEffect(() => {
    const onCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', onCurr);
    return () => window.removeEventListener('currencyChange', onCurr);
  }, []);

  useEffect(() => {
    if (!openMenuClientId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuClientId(null);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-client-menu]')) {
        setOpenMenuClientId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [openMenuClientId]);

  const [tableVisibleCount, setTableVisibleCount] = useState(40);

  // Enrich every client with real order, measurement, VIP, and financial metrics
  const { clientStatsById, portfolioSummary } = useMemo(() => {
    const ordersByClient = new Map<string, Order[]>();
    for (let i = 0; i < orders.length; i++) {
      const o = orders[i];
      const cid = o.clientId || o.customerId;
      if (!cid) continue;
      const bucket = ordersByClient.get(cid);
      if (bucket) bucket.push(o);
      else ordersByClient.set(cid, [o]);
    }

    const statsMap = new Map<string, EnrichedClientStats>();
    let withMeasurementsCount = 0;
    let missingMeasurementsCount = 0;
    let activeClientsCount = 0;
    let totalActiveOrdersCount = 0;
    let dueClientsCount = 0;
    let totalDueAmount = 0;
    let vipClientsCount = 0;
    const categoryCounts: Record<string, number> = {};

    for (const client of clients) {
      const cat = client.category || '';
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      const clientOrders = (ordersByClient.get(client.id) || []).slice().sort((a, b) => {
        const ka = `${a.receivedDate || ''}|${a.createdAt || ''}|${a.id}`;
        const kb = `${b.receivedDate || ''}|${b.createdAt || ''}|${b.id}`;
        return kb.localeCompare(ka);
      });

      const validOrders = clientOrders.filter((o) => o.status !== 'cancelled');
      const activeOrdersList = validOrders.filter((o) => o.status !== 'delivered');
      const readyOrdersCount = validOrders.filter((o) => o.status === 'ready').length;

      let totalSpent = 0;
      let totalPaid = 0;
      let dueBalance = 0;
      let firstDueOrder: Order | null = null;

      for (const o of validOrders) {
        const fin = calculateOrderFinancials(o);
        totalSpent += fin.totalPrice;
        totalPaid += fin.totalPaid;
        dueBalance += fin.remainingPrice;
        if (fin.remainingPrice > 0 && !firstDueOrder) {
          firstDueOrder = o;
        }
      }

      const roundedSpent = parseFloat(totalSpent.toFixed(2));
      const roundedPaid = parseFloat(totalPaid.toFixed(2));
      const roundedDue = parseFloat(dueBalance.toFixed(2));
      const totalOrders = clientOrders.length || client.totalOrdersCount || 0;
      const effectiveSpent = roundedSpent > 0 ? roundedSpent : client.totalSpent || 0;
      const effectiveDue = roundedDue > 0 ? roundedDue : client.dueBalance || 0;

      const hasMeas =
        hasAnyRecordedMeasurements(client.measurements) ||
        Boolean(client.yalakMeasurements?.length) ||
        Boolean(client.shirtMeasurements?.chest || client.shirtMeasurements?.neck || client.shirtMeasurements?.length) ||
        Boolean(client.pantsMeasurements?.waist || client.pantsMeasurements?.hips || client.pantsMeasurements?.length || client.pantsMeasurements?.thigh) ||
        Boolean(client.suitJacketMeasurements?.chest || client.suitJacketMeasurements?.shoulder || client.suitJacketMeasurements?.length) ||
        Boolean(client.suitVestMeasurements?.chest || client.suitVestMeasurements?.length);
      const isVip = totalOrders >= 3 || effectiveSpent >= 1500;

      if (hasMeas) withMeasurementsCount++;
      else missingMeasurementsCount++;

      if (activeOrdersList.length > 0) {
        activeClientsCount++;
        totalActiveOrdersCount += activeOrdersList.length;
      }
      if (effectiveDue > 0) {
        dueClientsCount++;
        totalDueAmount += effectiveDue;
      }
      if (isVip) vipClientsCount++;

      statsMap.set(client.id, {
        totalOrders,
        activeOrders: activeOrdersList.length,
        readyOrders: readyOrdersCount,
        totalSpent: effectiveSpent,
        totalPaid: roundedPaid,
        dueBalance: effectiveDue,
        lastOrder: clientOrders[0] || null,
        firstDueOrder,
        hasMeasurements: hasMeas,
        isVip,
      });
    }

    return {
      clientStatsById: statsMap,
      portfolioSummary: {
        withMeasurementsCount,
        missingMeasurementsCount,
        activeClientsCount,
        totalActiveOrdersCount,
        dueClientsCount,
        totalDueAmount: parseFloat(totalDueAmount.toFixed(2)),
        vipClientsCount,
        categoryCounts,
      },
    };
  }, [clients, orders]);

  useEffect(() => {
    if (
      categoryFilter !== 'all' &&
      (portfolioSummary.categoryCounts[categoryFilter] || 0) === 0
    ) {
      setCategoryFilter('all');
    }
  }, [categoryFilter, portfolioSummary.categoryCounts]);

  const clientSearchIndex = useMemo(() => {
    const map = new Map<string, { fields: string[]; phoneDigits: string }>();
    for (let i = 0; i < clients.length; i++) {
      const c = clients[i];
      const rawFields = [c.name, c.address, c.city, c.category, c.notes];
      const fields: string[] = [];
      for (let f = 0; f < rawFields.length; f++) {
        const val = rawFields[f];
        if (val) {
          const norm = normalizeArabicText(val);
          if (norm) fields.push(norm);
        }
      }
      map.set(c.id, {
        fields,
        phoneDigits: c.phone ? c.phone.replace(/\D/g, '') : '',
      });
    }
    return map;
  }, [clients]);

  const deferredSearchTerm = useDeferredValue(searchTerm);

  const filteredClients = useMemo(() => {
    const matcher = prepareSearchMatcher(deferredSearchTerm);
    const matched = clients.filter((c) => {
      const stats = clientStatsById.get(c.id);
      if (matcher.hasQuery) {
        const entry = clientSearchIndex.get(c.id);
        if (!entry || !matcher.matchesNormalizedFields(entry.fields, entry.phoneDigits)) {
          return false;
        }
      }

      const matchesCategory = categoryFilter === 'all' || c.category === categoryFilter;

      const matchesSegment =
        segmentFilter === 'all' ||
        (segmentFilter === 'active_orders' && (stats?.activeOrders || 0) > 0) ||
        (segmentFilter === 'has_due' && (stats?.dueBalance || 0) > 0) ||
        (segmentFilter === 'vip' && Boolean(stats?.isVip)) ||
        (segmentFilter === 'missing_measurements' && !stats?.hasMeasurements);

      return matchesCategory && matchesSegment;
    });

    if (sortBy === 'newest') {
      return matched;
    }

    return matched.slice().sort((a, b) => {
      const sa = clientStatsById.get(a.id);
      const sb = clientStatsById.get(b.id);
      if (sortBy === 'most_orders') {
        return (sb?.totalOrders || 0) - (sa?.totalOrders || 0);
      }
      if (sortBy === 'highest_spent') {
        return (sb?.totalSpent || 0) - (sa?.totalSpent || 0);
      }
      if (sortBy === 'highest_due') {
        return (sb?.dueBalance || 0) - (sa?.dueBalance || 0);
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name, 'ar');
      }
      return 0;
    });
  }, [clients, clientSearchIndex, deferredSearchTerm, categoryFilter, segmentFilter, sortBy, clientStatsById]);

  useEffect(() => {
    setTableVisibleCount(40);
  }, [filteredClients.length]);

  const visibleClients = useMemo(
    () => filteredClients.slice(0, tableVisibleCount),
    [filteredClients, tableVisibleCount]
  );

  const handleCopyPhone = useCallback(async (client: Client, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!client.phone) return;
    const ok = await copyTextToClipboard(client.phone);
    if (ok) {
      setCopiedPhoneId(client.id);
      toast.success('تم نسخ رقم الجوال', client.name);
      setTimeout(() => setCopiedPhoneId((prev) => (prev === client.id ? null : prev)), 1800);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  }, []);

  const handleCopyMeasurements = useCallback(async (client: Client, e: React.MouseEvent) => {
    e.stopPropagation();
    const m = client.measurements || { unit: 'inch' };
    let text = `مقاسات العميل: ${client.name}\n`;
    const u = m.unit === 'cm' ? 'سم' : 'إنش';
    text += `الوحدة: ${u}\n`;
    const len = m.totalLength ?? m.thobeFrontLength;
    const sh = m.shoulder;
    const sl = m.sleeveLength;
    const ch = m.chest;
    const wa = m.waist;
    const nk = m.neck;
    const wr = m.wrist;
    if (len) text += `الطول: ${len} ${u}\n`;
    if (sh) text += `الكتف: ${sh} ${u}\n`;
    if (sl) text += `طول الكم: ${sl} ${u}\n`;
    if (ch) text += `الصدر: ${ch} ${u}\n`;
    if (wa) text += `الخصر: ${wa} ${u}\n`;
    if (nk) text += `الرقبة: ${nk} ${u}\n`;
    if (wr) text += `المعصم: ${wr} ${u}\n`;
    if (m.collarType) text += `الياقة: ${m.collarType}\n`;
    if (m.cuffType) text += `الكبك: ${m.cuffType}\n`;
    if (m.specialNotes) text += `ملاحظات: ${m.specialNotes}\n`;

    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedId(client.id);
      toast.success('تم نسخ المقاسات إلى الحافظة بنجاح', client.name);
      setTimeout(() => setCopiedId((prev) => (prev === client.id ? null : prev)), 2500);
    } else {
      toast.error('تعذر النسخ التلقائي إلى الحافظة');
    }
  }, []);

  const handleExportClientsCsv = () => {
    if (filteredClients.length === 0) {
      toast.error('لا يوجد عملاء ضمن التصفية الحالية للتصدير');
      return;
    }

    const escapeCsv = (val: unknown) => {
      const str = val === null || val === undefined ? '' : String(val);
      const isPlainSignedNumber = /^-\d+(\.\d+)?$/.test(str);
      const safeStr = !isPlainSignedNumber && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${safeStr.replace(/"/g, '""')}"`;
    };

    const headers = [
      'الاسم',
      'الجوال',
      'المدينة',
      'العنوان',
      'التصنيف',
      'الوحدة',
      'الطول',
      'الكتف',
      'الكم',
      'الصدر',
      'الخصر',
      'الرقبة',
      'إجمالي الطلبات',
      'إجمالي المشتريات',
      'الذمة المتبقية',
      'الملاحظات',
    ];

    const rows = filteredClients.map((c) => {
      const m = c.measurements;
      const stats = clientStatsById.get(c.id);
      const catLabel = GARMENT_OPTIONS.find((g) => g.id === c.category)?.label || c.category;
      const unitLabel = m?.unit === 'cm' ? 'سم' : 'إنش';
      return [
        c.name,
        c.phone,
        c.city || '',
        c.address || '',
        catLabel,
        unitLabel,
        m?.totalLength ?? m?.thobeFrontLength ?? '',
        m?.shoulder ?? '',
        m?.sleeveLength ?? '',
        m?.chest ?? '',
        m?.waist ?? '',
        m?.neck ?? '',
        stats?.totalOrders || 0,
        stats?.totalSpent || 0,
        stats?.dueBalance || 0,
        c.notes || '',
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gharza-clients-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(`تم تصدير بيانات ${filteredClients.length} عميل بنجاح`);
  };

  const handleWhatsApp = useCallback((client: Client, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!whatsappEnabled) {
      toast.error('ميزة تنبيهات ورسائل واتساب غير مفعّلة في باقة المشغل الحالية');
      return;
    }
    setWhatsAppModalClient(client);
  }, [whatsappEnabled]);

  const handleToggleClientMenu = useCallback((clientId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuClientId((prev) => (prev === clientId ? null : clientId));
  }, []);

  const handleCloseClientMenu = useCallback(() => {
    setOpenMenuClientId(null);
  }, []);

  const handleRequestDeleteClient = useCallback((client: Client) => {
    setClientToDelete(client);
  }, []);

  const resetAllFilters = () => {
    setSearchTerm('');
    startTransition(() => {
      setCategoryFilter('all');
      setSegmentFilter('all');
      setSortBy('newest');
    });
  };

  const toggleSegment = (seg: ClientSegmentFilter) => {
    startTransition(() => {
      setSegmentFilter((prev) => (prev === seg ? 'all' : seg));
    });
  };

  return (
    <div className="space-y-5 pb-2">
      {/* Header Banner */}
      <PageHeader
        icon={<Users className="w-5 h-5" />}
        title="العملاء والمقاسات"
        subtitle="ابحث بسرعة عن أي عميل، راجع مقاساته وآخر طلب، وتواصل معه مباشرة"
        backdropImage={clientsBespokeHeroImg}
        backdropAlt="سجل مقاسات العملاء الخاص في الأتيليه"
        backdropPositionClass="object-[18%_62%]"
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {clients.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleExportClientsCsv}
                leftIcon={<Download className="w-4 h-4 text-[#F0A85E]" />}
                className="bg-[#1E2B33]/90! hover:bg-[#264B53]! text-white! border-[#E08A3C]/65! backdrop-blur-sm"
              >
                تصدير الجدول
              </Button>
            )}
            {canEditClients && (
              <Button
                id="btn-add-client"
                type="button"
                variant="luxury"
                size="md"
                onClick={onOpenNewClient}
                leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
                className="flex-1 lg:flex-none atelier-gold-sheen border border-amber-300/40 shadow-lg shadow-black/25"
              >
                عميل جديد
              </Button>
            )}
          </div>
        }
      />

      {/* Unified Luxury Summary Strip (Separated Atelier Bevel Cards with 12px Gap) */}
      <section
        aria-label="ملخص العملاء"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <button
          type="button"
          onClick={() => startTransition(() => setSegmentFilter('all'))}
          className={`group atelier-hover-sheen relative p-4 rounded-2xl border text-right space-y-1 transition-[transform,border-color,background-color,box-shadow] duration-180 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none cursor-pointer overflow-hidden hover:-translate-y-0.5 active:scale-[0.985] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_8px_20px_-14px_rgba(20,30,38,0.18)] dark:shadow-[inset_0_1px_0_rgba(240,168,94,0.14),0_10px_24px_-14px_rgba(0,0,0,0.48)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C] ${
            segmentFilter === 'all'
              ? 'bg-gradient-to-b from-[#FFFCF5] to-[#F5E9D0] dark:from-[#264B53] dark:to-[#1E2B33] border-[#E08A3C]/75 dark:border-[#F0A85E]/65 ring-1 ring-[#E08A3C]/22'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#F8EEDC] dark:from-[#244951] dark:to-[#1E2B33] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/70 dark:hover:border-[#F0A85E]/55'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4px] rounded-[12px] border border-[#E08A3C]/18 dark:border-[#F0A85E]/14"
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-gradient-to-l from-transparent via-[#E08A3C] to-transparent transition-opacity duration-200 ${
              segmentFilter === 'all' ? 'opacity-100' : 'opacity-35 group-hover:opacity-85'
            }`}
          />
          <div className="relative z-10 flex items-center justify-start gap-1.5 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <Users className="w-3.5 h-3.5 text-[#1E2B33] dark:text-[#F0A85E] shrink-0 transition-transform duration-180 group-hover:scale-110" />
            <span>إجمالي العملاء</span>
          </div>
          <div className="relative z-10 text-2xl font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums leading-[1.2] py-0.5">
            {formatCount(clients.length)}
          </div>
          <div className="relative z-10 text-xs text-[#6F6046] dark:text-[#A9B7C0]">
            {formatCount(portfolioSummary.withMeasurementsCount)} بمقاسات محفوظة
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleSegment('active_orders')}
          className={`group atelier-hover-sheen relative p-4 rounded-2xl border text-right space-y-1 transition-[transform,border-color,background-color,box-shadow] duration-180 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none cursor-pointer overflow-hidden hover:-translate-y-0.5 active:scale-[0.985] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_8px_20px_-14px_rgba(20,30,38,0.18)] dark:shadow-[inset_0_1px_0_rgba(240,168,94,0.14),0_10px_24px_-14px_rgba(0,0,0,0.48)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C] ${
            segmentFilter === 'active_orders'
              ? 'bg-gradient-to-b from-[#F4F7F8] to-[#E6EEF1] dark:from-[#2A535C] dark:to-[#1E2B33] border-[#264B53]/70 dark:border-[#F0A85E]/65 ring-1 ring-[#264B53]/20 dark:ring-[#F0A85E]/22'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#F8EEDC] dark:from-[#244951] dark:to-[#1E2B33] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/70 dark:hover:border-[#F0A85E]/55'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4px] rounded-[12px] border border-[#264B53]/14 dark:border-[#F0A85E]/14"
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-gradient-to-l from-transparent via-[#264B53] dark:via-[#F0A85E] to-transparent transition-opacity duration-200 ${
              segmentFilter === 'active_orders' ? 'opacity-100' : 'opacity-35 group-hover:opacity-85'
            }`}
          />
          <div className="relative z-10 flex items-center justify-start gap-1.5 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <Clock className="w-3.5 h-3.5 text-[#264B53] dark:text-[#F0A85E] shrink-0 transition-transform duration-180 group-hover:scale-110" />
            <span>بطلبات نشطة</span>
          </div>
          <div className="relative z-10 text-2xl font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums leading-[1.2] py-0.5">
            {formatCount(portfolioSummary.activeClientsCount)}
          </div>
          <div className="relative z-10 text-xs text-[#6F6046] dark:text-[#A9B7C0]">
            {formatCount(portfolioSummary.totalActiveOrdersCount)} طلب قيد التفصيل
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleSegment('has_due')}
          className={`group atelier-hover-sheen relative p-4 rounded-2xl border text-right space-y-1 transition-[transform,border-color,background-color,box-shadow] duration-180 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none cursor-pointer overflow-hidden hover:-translate-y-0.5 active:scale-[0.985] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_8px_20px_-14px_rgba(20,30,38,0.18)] dark:shadow-[inset_0_1px_0_rgba(240,168,94,0.14),0_10px_24px_-14px_rgba(0,0,0,0.48)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#B87355] ${
            segmentFilter === 'has_due'
              ? 'bg-gradient-to-b from-[#FCF2E6] to-[#F6E2CC] dark:from-[#332B20] dark:to-[#221D16] border-[#B87355]/75 ring-1 ring-[#B87355]/24'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#F8EEDC] dark:from-[#244951] dark:to-[#1E2B33] border-[#DECDA6] dark:border-[#345E67] hover:border-[#B87355]/70 dark:hover:border-[#E09F84]/55'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4px] rounded-[12px] border border-[#B87355]/18 dark:border-[#E09F84]/14"
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-gradient-to-l from-transparent via-[#B87355] dark:via-[#E09F84] to-transparent transition-opacity duration-200 ${
              segmentFilter === 'has_due' ? 'opacity-100' : 'opacity-35 group-hover:opacity-85'
            }`}
          />
          <div className="relative z-10 flex items-center justify-start gap-1.5 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <Wallet className="w-3.5 h-3.5 text-[#8E4F37] dark:text-[#E09F84] shrink-0 transition-transform duration-180 group-hover:scale-110" />
            <span>عليهم متبقي</span>
          </div>
          <div className="relative z-10 text-2xl font-black ghorzah-kpi-num text-[#8E4F37] dark:text-[#E09F84] tabular-nums leading-[1.2] py-0.5">
            {formatCount(portfolioSummary.dueClientsCount)}
          </div>
          <div className="relative z-10 text-xs text-[#6F6046] dark:text-[#A9B7C0] tabular-nums">
            {portfolioSummary.totalDueAmount > 0 ? (
              <MoneyDisplay
                amount={portfolioSummary.totalDueAmount}
                currency={currencySymbol}
                amountClassName="text-xs font-black text-[#8E4F37] dark:text-[#E09F84]"
                unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
              />
            ) : (
              'جميع الحسابات مسددة'
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleSegment('vip')}
          className={`group atelier-hover-sheen relative p-4 rounded-2xl border text-right space-y-1 transition-[transform,border-color,background-color,box-shadow] duration-180 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none cursor-pointer overflow-hidden hover:-translate-y-0.5 active:scale-[0.985] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_8px_20px_-14px_rgba(20,30,38,0.18)] dark:shadow-[inset_0_1px_0_rgba(240,168,94,0.16),0_10px_24px_-14px_rgba(0,0,0,0.48)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#E08A3C] ${
            segmentFilter === 'vip'
              ? 'bg-gradient-to-b from-[#FDF5E4] to-[#F4E3C1] dark:from-[#284E57] dark:to-[#1E2B33] border-[#E08A3C]/80 dark:border-[#F0A85E]/70 ring-1 ring-[#E08A3C]/26'
              : 'bg-gradient-to-b from-[#FFFCF5] to-[#F8EEDC] dark:from-[#244951] dark:to-[#1E2B33] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/75 dark:hover:border-[#F0A85E]/60'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[4px] rounded-[12px] border border-[#E08A3C]/22 dark:border-[#F0A85E]/16"
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-gradient-to-l from-transparent via-[#E08A3C] dark:via-[#F0A85E] to-transparent transition-opacity duration-200 ${
              segmentFilter === 'vip' ? 'opacity-100' : 'opacity-35 group-hover:opacity-85'
            }`}
          />
          <div className="relative z-10 flex items-center justify-start gap-1.5 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
            <Crown className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E] shrink-0 transition-transform duration-180 group-hover:scale-110" />
            <span>عملاء مميزون</span>
          </div>
          <div className="relative z-10 text-2xl font-black ghorzah-kpi-num text-[#1E2B33] dark:text-[#F0A85E] tabular-nums leading-[1.2] py-0.5">
            {formatCount(portfolioSummary.vipClientsCount)}
          </div>
          <div className="relative z-10 text-xs text-[#6F6046] dark:text-[#A9B7C0]">
            3 طلبات فأكثر
          </div>
        </button>
      </section>

      {/* Filter, Segment, Sort & Search Bar */}
      <FilterToolbar
        inputId="input-search-clients"
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="ابحث بالاسم أو رقم الجوال..."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex items-center flex-1 sm:flex-initial">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#6F6046] dark:text-[#A9B7C0] absolute right-3 pointer-events-none" />
              <Select
                aria-label="ترتيب العملاء"
                value={sortBy}
                onChange={(e) => {
                  const nextSort = e.target.value as ClientSortKey;
                  startTransition(() => setSortBy(nextSort));
                }}
                className="min-h-[44px] pr-8 pl-3 py-1.5 rounded-xl bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5] w-full sm:w-auto min-w-[145px]"
              >
                <option value="newest">الأحدث إضافة</option>
                <option value="most_orders">الأكثر طلباً</option>
                <option value="highest_spent">الأعلى إنفاقاً</option>
                <option value="highest_due">الأعلى متبقي</option>
                <option value="name_asc">الأبجدي (أ - ي)</option>
              </Select>
            </div>
          </div>
        }
        bottomSlot={
          <div className="space-y-2">
            {/* Segment & Category Controls — Single-Row Horizontally Scrollable Strip */}
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'all' as const, label: 'الكل' },
                { id: 'active_orders' as const, label: 'بطلبات نشطة' },
                { id: 'has_due' as const, label: 'عليهم متبقي' },
                { id: 'vip' as const, label: 'كبار العملاء' },
                {
                  id: 'missing_measurements' as const,
                  label: `بدون مقاسات (${portfolioSummary.missingMeasurementsCount})`,
                },
              ].map((seg) => {
                const isActive = segmentFilter === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => startTransition(() => setSegmentFilter(seg.id))}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform] duration-150 motion-reduce:transition-none cursor-pointer active:scale-[0.975] motion-reduce:active:scale-100 min-h-[44px] flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
                      isActive
                        ? 'bg-gradient-to-b from-[#264B53] to-[#1E2B33] text-white border-[#E08A3C]/65 shadow-[inset_0_1px_0_rgba(240,168,94,0.22),0_4px_10px_-6px_rgba(20,30,38,0.45)]'
                        : 'bg-[#FBF3E2] dark:bg-[#141E26] border-[#D1BC8E] dark:border-[#345E67] text-[#1E2B33] dark:text-[#DFD5BE] hover:text-[#1E2B33] dark:hover:text-white hover:border-[#E08A3C]/65 hover:bg-[#F0E2C6] dark:hover:bg-[#264B53]'
                    }`}
                  >
                    <span>{seg.label}</span>
                  </button>
                );
              })}

              <span className="inline-block h-5 w-px bg-[#D1BC8E] dark:bg-[#345E67] mx-1 shrink-0" aria-hidden="true" />

              <button
                type="button"
                onClick={() => startTransition(() => setCategoryFilter('all'))}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform] duration-150 motion-reduce:transition-none cursor-pointer active:scale-[0.975] motion-reduce:active:scale-100 min-h-[44px] flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
                  categoryFilter === 'all'
                    ? 'bg-gradient-to-b from-[#C7722B] to-[#9E5619] dark:from-[#264B53] dark:to-[#1E2B33] text-white border-[#F0A85E]/60 shadow-[inset_0_1px_0_rgba(255,250,235,0.28)]'
                    : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#D1BC8E] dark:border-[#345E67] text-[#1E2B33] dark:text-[#DFD5BE] hover:border-[#E08A3C]/65 hover:bg-[#FBF3E2] dark:hover:bg-[#264B53]'
                }`}
              >
                <span>كل الأصناف</span>
              </button>

              {GARMENT_OPTIONS.map((opt) => {
                const count = portfolioSummary.categoryCounts[opt.id] || 0;
                if (count === 0) return null;
                const isActive = categoryFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => startTransition(() => setCategoryFilter(opt.id))}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform] duration-150 motion-reduce:transition-none cursor-pointer active:scale-[0.975] motion-reduce:active:scale-100 min-h-[44px] flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] ${
                      isActive
                        ? 'bg-gradient-to-b from-[#C7722B] to-[#9E5619] dark:from-[#264B53] dark:to-[#1E2B33] text-white border-[#F0A85E]/60 shadow-[inset_0_1px_0_rgba(255,250,235,0.28)]'
                        : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#D1BC8E] dark:border-[#345E67] text-[#1E2B33] dark:text-[#DFD5BE] hover:border-[#E08A3C]/65 hover:bg-[#FBF3E2] dark:hover:bg-[#264B53]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        isActive ? 'text-white/90' : 'text-[#6F6046] dark:text-[#A9B7C0]'
                      }`}
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        }
      />

      {/* Clients Content Area */}
      {filteredClients.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          backdropImage={clientsBespokeHeroImg}
          backdropAlt="سجل مقاسات العملاء الخاص في الأتيليه"
          title={clients.length === 0 ? 'لا يوجد عملاء مسجلين بعد' : 'لا توجد نتائج مطابقة للبحث'}
          description={
            clients.length === 0
              ? 'ابدأ بتسجيل أول عميل ومقاساته لحفظها والرجوع إليها دائماً عند كل تفصيل'
              : 'جرب تغيير كلمات البحث أو إعادة ضبط فلاتر التصنيف والحالة'
          }
          action={
            clients.length === 0 ? (
              canEditClients ? (
                <Button
                  variant="primary"
                  size="md"
                  onClick={onOpenNewClient}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  تسجيل عميل جديد
                </Button>
              ) : undefined
            ) : (
              <Button variant="outline" size="md" onClick={resetAllFilters}>
                عرض جميع العملاء ({clients.length})
              </Button>
            )
          }
        />
      ) : (
        /* ================= شبكة بطاقات العملاء والمقاسات ================= */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleClients.map((client) => (
              <ClientCardItem
                key={client.id}
                client={client}
                stats={clientStatsById.get(client.id)}
                shop={shop}
                currencySymbol={currencySymbol}
                whatsappEnabled={whatsappEnabled}
                canEditClients={canEditClients}
                canDeleteClients={canDeleteClients}
                isCopiedMeasurements={copiedId === client.id}
                isCopiedPhone={copiedPhoneId === client.id}
                isMenuOpen={openMenuClientId === client.id}
                onViewMeasurements={onViewMeasurements}
                onEditClient={onEditClient}
                onCreateOrderForClient={onCreateOrderForClient}
                onRepeatOrder={onRepeatOrder}
                onViewOrder={onViewOrder}
                onOpenQuickPos={onOpenQuickPos}
                onCopyPhone={handleCopyPhone}
                onCopyMeasurements={handleCopyMeasurements}
                onOpenWhatsAppModal={handleWhatsApp}
                onToggleMenu={handleToggleClientMenu}
                onCloseMenu={handleCloseClientMenu}
                onRequestDelete={handleRequestDeleteClient}
              />
            ))}
          </div>

          {filteredClients.length > visibleClients.length && (
            <div className="pt-1 flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTableVisibleCount((c) => c + 40)}
              >
                عرض المزيد ({filteredClients.length - visibleClients.length} عميل متبقي)
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDialogModal
        isOpen={Boolean(clientToDelete)}
        title="تأكيد حذف العميل"
        description={
          clientToDelete
            ? `هل أنت متأكد من حذف العميل "${clientToDelete.name}"؟ سيتم حذف سجل مقاساته أيضاً.`
            : ''
        }
        confirmLabel="نعم، تأكيد الحذف"
        cancelLabel="إلغاء"
        variant="danger"
        onConfirm={() => {
          if (clientToDelete) {
            onDeleteClient(clientToDelete.id);
          }
          setClientToDelete(null);
        }}
        onCancel={() => setClientToDelete(null)}
      />

      {/* WhatsApp Smart Templates Modal */}
      {whatsappEnabled && whatsAppModalClient && (
        <React.Suspense fallback={null}>
          <LazyWhatsAppTemplateModal
            isOpen={Boolean(whatsAppModalClient)}
            onClose={() => setWhatsAppModalClient(null)}
            client={whatsAppModalClient}
            initialTemplate="measurements"
            shop={shop || undefined}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export const ClientsList = React.memo(ClientsListComponent);
