import React, { useState, useMemo, useDeferredValue, useEffect, useCallback } from 'react';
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
import { getCurrencySymbol } from '../utils/currency';
import { toast } from './ui/ToastNotification';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled, resolveOrderProductType } from '../utils/productTypes';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  PageHeader,
  FilterToolbar,
  EmptyState,
  Button,
  Select,
} from './ui/DesignSystem';
import {
  BespokeGarmentSilhouette,
  GarmentVectorType,
} from './ui/AtelierCraftVectors';
import clientsBespokeHeroImg from '../assets/images/clients_bespoke_hero_v2_1798130214722.jpg';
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
      className={`rounded-2xl border border-[#CFC0A5] dark:border-[#2C424D] bg-gradient-to-b from-[#FEFCF7] to-[#F7F1E4] dark:from-[#1B2C35] dark:to-[#15232B] p-4 flex flex-col justify-between gap-3.5 transition-all hover:border-[#CC7233]/65 dark:hover:border-[#E5944D]/55 hover:shadow-md relative group ${
        isMenuOpen ? 'z-30' : ''
      }`}
    >
      <div className="space-y-3">
        {/* رأس البطاقة: العميل والتصنيف */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onViewMeasurements(client)}
              className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 cursor-pointer border transition-transform group-hover:scale-105 ${
                stats?.isVip
                  ? 'atelier-monogram-seal text-[#F0B173] border-[#E5944D]/55'
                  : 'bg-[#ECE2CE] dark:bg-[#233742] text-[#154A52] dark:text-[#78D3DC] border-[#C9B99B] dark:border-[#415D67]'
              }`}
              title="فتح ملف العميل الشامل"
            >
              {client.name.trim().charAt(0) || 'ع'}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onViewMeasurements(client)}
                  className="font-black text-sm text-[#111820] dark:text-white hover:text-[#CC7233] dark:hover:text-[#F0B173] transition-colors cursor-pointer truncate text-right"
                  title={client.name}
                >
                  {client.name}
                </button>
                {stats?.isVip && (
                  <Crown
                    className="w-3.5 h-3.5 text-[#CC7233] dark:text-[#F0B173] shrink-0"
                    aria-label="عميل مميز VIP"
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#666B6E] dark:text-[#98ACB8] mt-0.5 flex-wrap">
                <span className="font-bold text-[#9E4F1B] dark:text-[#F0B173]">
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
                  <span className="inline-flex items-center gap-1 text-[#154A52] dark:text-[#78D3DC]">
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
            <span className="tabular-nums font-semibold text-[#111820] dark:text-[#D5DEE4]">
              {formatDisplayPhone(client.phone)}
            </span>
            <button
              type="button"
              onClick={(e) => onCopyPhone(client, e)}
              className="w-7 h-7 inline-flex items-center justify-center rounded-md hover:bg-[#E4D7BF] dark:hover:bg-[#233742] text-[#5F6B75] dark:text-[#A6B6C0] cursor-pointer transition-colors"
              title="نسخ رقم الجوال"
              aria-label="نسخ رقم الجوال"
            >
              {isCopiedPhone ? (
                <Check className="w-3.5 h-3.5 text-[#1F8F5A] dark:text-[#4CD493]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* المقاسات */}
        <div className="rounded-xl bg-[#F3EBDA]/80 dark:bg-[#111D24] border border-[#E2D4BA] dark:border-[#253A44] px-3 py-2">
          {hasMeasurements ? (
            <button
              type="button"
              onClick={() => onViewMeasurements(client)}
              className="w-full text-right cursor-pointer group/meas"
              title="عرض المقاسات"
            >
              <div className="text-[11.5px] font-bold text-[#171C20] dark:text-[#E2EAEF] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>طول: {formatMeasurement(m?.totalLength || m?.thobeFrontLength, m?.unit) || '—'}</span>
                <span className="text-[#B5A589] dark:text-[#415D67]">·</span>
                <span>كتف: {formatMeasurement(m?.shoulder, m?.unit) || '—'}</span>
                <span className="text-[#B5A589] dark:text-[#415D67]">·</span>
                <span>كم: {formatMeasurement(m?.sleeveLength, m?.unit) || '—'}</span>
                <span className="text-[#B5A589] dark:text-[#415D67]">·</span>
                <span>صدر: {formatMeasurement(m?.chest, m?.unit) || '—'}</span>
                <span className="text-[10px] text-[#6E6557] dark:text-[#8CA0AC]">({unit})</span>
              </div>
              {styleHints.length > 0 && (
                <div className="text-[10.5px] text-[#5C5346] dark:text-[#96A9B5] truncate mt-1">
                  {styleHints.join(' · ')}
                </div>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (canEditClients ? onEditClient(client) : onViewMeasurements(client))}
              className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
            >
              + إضافة مقاسات العميل
            </button>
          )}
        </div>

        {/* الطلبات والمالية */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs tabular-nums">
          <div className="rounded-xl bg-[#FBF6EB]/85 dark:bg-[#14222A] border border-[#E6DAC4] dark:border-[#243944] px-3 py-2">
            <div className="flex items-center gap-1.5 font-black text-[#171C20] dark:text-white">
              <span>{stats?.totalOrders || 0} طلب</span>
              {(stats?.activeOrders || 0) > 0 && (
                <span className="text-[11px] font-bold text-[#154A52] dark:text-[#78D3DC]">
                  ({stats?.activeOrders} نشط)
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#666B6E] dark:text-[#98ACB8] truncate mt-0.5">
              {stats?.lastOrder && onViewOrder ? (
                <button
                  type="button"
                  onClick={() => onViewOrder(stats.lastOrder!)}
                  className="hover:text-[#CC7233] dark:hover:text-[#F0B173] cursor-pointer transition-colors"
                >
                  #{stats.lastOrder.orderNumber}
                  {lastOrderStatusLabel ? ` · ${lastOrderStatusLabel}` : ''}
                </button>
              ) : lastVisitRel ? (
                lastVisitRel
              ) : (
                'لا توجد طلبات'
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#FBF6EB]/85 dark:bg-[#14222A] border border-[#E6DAC4] dark:border-[#243944] px-3 py-2">
            <div className="font-black text-[#171C20] dark:text-white">
              {(stats?.totalSpent || 0).toLocaleString('en-US')} {currencySymbol}
            </div>
            {dueAmount > 0 ? (
              <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-black text-[#C43448] dark:text-[#F27A8B]">
                  متبقي {dueAmount.toLocaleString('en-US')} {currencySymbol}
                </span>
                {firstDueOrder && onOpenQuickPos && (
                  <button
                    type="button"
                    onClick={() => onOpenQuickPos(firstDueOrder)}
                    className="text-[10.5px] font-bold text-[#154A52] dark:text-[#78D3DC] hover:underline cursor-pointer"
                  >
                    تحصيل
                  </button>
                )}
              </div>
            ) : (
              <div className="text-[11px] font-bold text-[#1F8F5A] dark:text-[#4CD493] mt-0.5">
                مسدد بالكامل
              </div>
            )}
          </div>
        </div>
      </div>

      {/* إجراءات */}
      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#E6DAC4] dark:border-[#243842] relative">
        <div className="flex items-center gap-1.5 flex-1">
          <button
            type="button"
            onClick={() => onViewMeasurements(client)}
            className="flex-1 h-8 px-2.5 rounded-lg bg-[#ECE2CE] dark:bg-[#233742] hover:bg-[#E1D4BC] dark:hover:bg-[#2B4350] text-[11px] font-bold text-[#171C20] dark:text-[#E2EAEF] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
            title="عرض ملف ومقاسات العميل"
          >
            <Ruler className="w-3.5 h-3.5 text-[#154A52] dark:text-[#78D3DC]" />
            <span>المقاسات</span>
          </button>

          {thobeEnabled && (
            <button
              type="button"
              onClick={() => onCreateOrderForClient(client)}
              className="flex-1 h-8 px-2.5 rounded-lg bg-[#154A52] hover:bg-[#103940] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              title="طلب جديد للعميل"
            >
              <Scissors className="w-3.5 h-3.5 text-[#F0B173]" />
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
            className="w-8 h-8 rounded-lg border border-[#C9B99B] dark:border-[#364F59] bg-[#FBF6EB] dark:bg-[#132028] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] text-[#4F565B] dark:text-[#D0DBE2] flex items-center justify-center cursor-pointer transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMenuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 bottom-full mb-1.5 z-30 w-52 rounded-xl border border-[#C9B99B] dark:border-[#364F59] bg-[#FBF6EB] dark:bg-[#132028] shadow-xl py-1.5 text-right"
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
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#9E4F1B] dark:text-[#F0B173] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] flex items-center gap-2 cursor-pointer"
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
                className="w-full px-3.5 py-2 text-xs font-bold text-[#171C20] dark:text-[#D5DEE4] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] flex items-center gap-2 cursor-pointer"
              >
                {isCopiedMeasurements ? (
                  <Check className="w-3.5 h-3.5 text-[#1F8F5A] shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#154A52] dark:text-[#78D3DC] shrink-0" />
                )}
                <span>نسخ ملخص المقاسات</span>
              </button>
              {client.phone && (
                <a
                  href={`tel:${client.phone.replace(/\s+/g, '')}`}
                  onClick={onCloseMenu}
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#171C20] dark:text-[#D5DEE4] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] flex items-center gap-2"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#154A52] dark:text-[#78D3DC] shrink-0" />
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
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#171C20] dark:text-[#D5DEE4] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] flex items-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#1F8F5A] dark:text-[#4CD493] shrink-0" />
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
                  className="w-full px-3.5 py-2 text-xs font-bold text-[#171C20] dark:text-[#D5DEE4] hover:bg-[#ECE2CE] dark:hover:bg-[#233742] flex items-center gap-2 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5 text-[#4F565B] dark:text-[#A6B6C0] shrink-0" />
                  <span>تعديل البيانات والمقاسات</span>
                </button>
              )}
              {canDeleteClients && (
                <div className="border-t border-[#D8CAAF] dark:border-[#304750] mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onRequestDelete(client);
                    }}
                    className="w-full px-3.5 py-2 text-xs font-bold text-[#D83E53] dark:text-[#EE687B] hover:bg-rose-50 dark:hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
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
  const canEditClients =
    !currentUser || currentUser.role === 'owner' || currentUser.role === 'receptionist';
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
    setCategoryFilter('all');
    setSegmentFilter('all');
    setSortBy('newest');
  };

  const toggleSegment = (seg: ClientSegmentFilter) => {
    setSegmentFilter((prev) => (prev === seg ? 'all' : seg));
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
                leftIcon={<Download className="w-4 h-4 text-[#F5C794]" />}
                className="bg-[#0D2A33]/80! hover:bg-[#153E4A]/95! text-white! border-[#F0B173]/30! backdrop-blur-sm"
              >
                تصدير CSV
              </Button>
            )}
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
          </div>
        }
      />

      {/* Unified Calm Summary Strip (Single Source of Truth — Zero Duplication) */}
      <section
        aria-label="ملخص العملاء"
        className="rounded-2xl border border-[#CFC0A5] dark:border-[#2C424D] bg-[#DFD2BA] dark:bg-[#263A44] lg:bg-[#FBF6EB] lg:dark:bg-[#192831] grid grid-cols-2 lg:grid-cols-4 gap-px lg:gap-0 lg:divide-x lg:divide-x-reverse lg:divide-[#DFD2BA] lg:dark:divide-[#263A44] overflow-hidden shadow-2xs"
      >
        <button
          type="button"
          onClick={() => setSegmentFilter('all')}
          className={`relative p-3.5 sm:px-5 sm:py-3.5 text-right space-y-1 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
            segmentFilter === 'all'
              ? 'bg-[#E5EAE4] dark:bg-[#1E444D]/80'
              : 'bg-[#FBF6EB] dark:bg-[#192831] hover:bg-[#F1E6D2] dark:hover:bg-[#1F313B]'
          }`}
        >
          {segmentFilter === 'all' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-[#154A52] dark:bg-[#52BFC9]" />
          )}
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span>إجمالي العملاء</span>
            <Users className="w-3.5 h-3.5 text-[#154A52] dark:text-[#78D3DC] shrink-0" />
          </div>
          <div className="text-xl font-black text-[#151B1F] dark:text-white tabular-nums leading-none">
            {clients.length.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">
            {portfolioSummary.withMeasurementsCount} بمقاسات محفوظة
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleSegment('active_orders')}
          className={`relative p-3.5 sm:px-5 sm:py-3.5 text-right space-y-1 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
            segmentFilter === 'active_orders'
              ? 'bg-[#E5EAE4] dark:bg-[#1E444D]/80'
              : 'bg-[#FBF6EB] dark:bg-[#192831] hover:bg-[#F1E6D2] dark:hover:bg-[#1F313B]'
          }`}
        >
          {segmentFilter === 'active_orders' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-[#154A52] dark:bg-[#52BFC9]" />
          )}
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span>بطلبات نشطة</span>
            <Clock className="w-3.5 h-3.5 text-[#154A52] dark:text-[#78D3DC] shrink-0" />
          </div>
          <div className="text-xl font-black text-[#154A52] dark:text-[#78D3DC] tabular-nums leading-none">
            {portfolioSummary.activeClientsCount.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">
            {portfolioSummary.totalActiveOrdersCount} طلب قيد التفصيل
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleSegment('has_due')}
          className={`relative p-3.5 sm:px-5 sm:py-3.5 text-right space-y-1 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#CC7233] ${
            segmentFilter === 'has_due'
              ? 'bg-[#F5E4C3] dark:bg-[#2C2C20]'
              : 'bg-[#FBF6EB] dark:bg-[#192831] hover:bg-[#F1E6D2] dark:hover:bg-[#1F313B]'
          }`}
        >
          {segmentFilter === 'has_due' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-[#CC7233] dark:bg-[#E5944D]" />
          )}
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span>عليهم متبقي</span>
            <Wallet className="w-3.5 h-3.5 text-[#CC7233] dark:text-[#E5944D] shrink-0" />
          </div>
          <div className="text-xl font-black text-[#C86F32] dark:text-[#E5944D] tabular-nums leading-none">
            {portfolioSummary.dueClientsCount.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate tabular-nums">
            {portfolioSummary.totalDueAmount > 0
              ? `${portfolioSummary.totalDueAmount.toLocaleString()} ${currencySymbol}`
              : 'جميع الحسابات مسددة'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleSegment('vip')}
          className={`relative p-3.5 sm:px-5 sm:py-3.5 text-right space-y-1 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1F8F5A] ${
            segmentFilter === 'vip'
              ? 'bg-emerald-100/75 dark:bg-emerald-950/40'
              : 'bg-[#FBF6EB] dark:bg-[#192831] hover:bg-[#F1E6D2] dark:hover:bg-[#1F313B]'
          }`}
        >
          {segmentFilter === 'vip' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-0 h-[2.5px] bg-emerald-600" />
          )}
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-[#61584B] dark:text-[#9CB0BC]">
            <span>عملاء مميزون</span>
            <Crown className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums leading-none">
            {portfolioSummary.vipClientsCount.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#6E6557] dark:text-[#8CA0AC] truncate">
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
              <ArrowUpDown className="w-3.5 h-3.5 text-[#5F6B75] dark:text-[#A6B6C0] absolute right-3 pointer-events-none" />
              <Select
                aria-label="ترتيب العملاء"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ClientSortKey)}
                className="min-h-[44px] sm:min-h-[38px] pr-8 pl-3 py-1.5 rounded-xl bg-[#FBF6EB] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#171C20] dark:text-[#D5DEE4] w-full sm:w-auto min-w-[145px]"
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
            {/* Segment & Category Controls (clean without repeating KPI strip counts) */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:overflow-x-auto pb-0.5 no-scrollbar">
              {[
                { id: 'all' as const, label: 'الكل' },
                { id: 'active_orders' as const, label: 'بطلبات نشطة' },
                { id: 'has_due' as const, label: 'عليهم متبقي' },
                { id: 'vip' as const, label: 'مميز VIP' },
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
                    onClick={() => setSegmentFilter(seg.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer min-h-[44px] sm:min-h-[38px] flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
                      isActive
                        ? 'bg-[#154A52] dark:bg-[#CC7233]/25 text-white dark:text-[#F0B173] border-[#154A52] dark:border-[#E5944D]/60 shadow-2xs'
                        : 'bg-[#ECE2CE] dark:bg-[#0C161D] border-[#C9B99B] dark:border-[#364F59] text-[#4F565B] dark:text-[#D0DBE2] hover:text-[#171C20] dark:hover:text-white hover:bg-[#E4D7BF] dark:hover:bg-[#233742]'
                    }`}
                  >
                    <span>{seg.label}</span>
                  </button>
                );
              })}

              <span className="w-full h-px bg-[#D8CAAF]/80 dark:bg-[#304750]/70 sm:hidden my-0.5" aria-hidden="true" />
              <span className="hidden sm:inline-block h-5 w-px bg-[#D8CAAF] dark:bg-[#304750] mx-1 shrink-0" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer min-h-[44px] sm:min-h-[38px] flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
                  categoryFilter === 'all'
                    ? 'bg-[#806237] dark:bg-[#154A52] text-white border-[#8A6B3E] dark:border-[#52BFC9]/60 shadow-2xs'
                    : 'bg-[#FBF6EB] dark:bg-[#1B2B34] border-[#C9B99B] dark:border-[#364F59] text-[#4F565B] dark:text-[#D0DBE2] hover:bg-[#ECE2CE] dark:hover:bg-[#233742]'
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
                    onClick={() => setCategoryFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer min-h-[44px] sm:min-h-[38px] flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154A52] dark:focus-visible:outline-[#F0B173] ${
                      isActive
                        ? 'bg-[#806237] dark:bg-[#154A52] text-white border-[#8A6B3E] dark:border-[#52BFC9]/60 shadow-2xs'
                        : 'bg-[#FBF6EB] dark:bg-[#1B2B34] border-[#C9B99B] dark:border-[#364F59] text-[#4F565B] dark:text-[#D0DBE2] hover:bg-[#ECE2CE] dark:hover:bg-[#233742]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        isActive ? 'text-white/90' : 'text-[#6A7883] dark:text-[#A6B6C0]'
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
              <Button
                variant="primary"
                size="md"
                onClick={onOpenNewClient}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                تسجيل عميل جديد
              </Button>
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
