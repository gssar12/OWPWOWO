import React, { useState, useEffect } from 'react';
import {
  Ruler,
  Printer,
  MessageCircle,
  Edit,
  Copy,
  Check,
  ClipboardList,
  Plus,
  RotateCcw,
  History,
  Phone,
  MapPin,
  Sparkles,
  Users,
  Building2,
  ArrowLeftRight,
  MoveVertical,
  Maximize2,
  SlidersHorizontal,
} from 'lucide-react';
import { Client, Order, TailorShop, WorkshopType } from '../types';
import { GARMENT_OPTIONS, ORDER_STATUS_CONFIG } from '../data/mockData';
import { formatDisplayPhone, normalizePhoneDigits } from '../utils/phoneUtils';
import { WorkshopBranch, resolveRecordBranchId } from '../utils/branchStorage';
import { copyTextToClipboard } from '../utils/clipboard';
import { getCurrencySymbol } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import {
  getClientMeasurementHistory,
  getLatestRepeatableOrder,
  getMeasurementValue,
  THOBE_MEASUREMENT_FIELDS,
  computeMeasurementDeltas,
} from '../utils/measurementHistory';
import { isYalakOrder, YALAK_MEASUREMENT_FIELDS } from '../data/yalakModels';
import { isShirtOrder, SHIRT_MEASUREMENT_FIELDS } from '../data/shirtOptions';
import { isPantsOrder, PANTS_MEASUREMENT_FIELDS } from '../data/pantsOptions';
import {
  isSuitOrder,
  SUIT_JACKET_MEASUREMENT_FIELDS,
  SUIT_VEST_MEASUREMENT_FIELDS,
} from '../data/suitOptions';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled, resolveOrderProductType } from '../utils/productTypes';
import {
  Button,
  ModalShell,
  SectionHeading,
  SegmentedTabs,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';
import { AtelierQualitySeal, AtelierTapeRulerTrim } from './ui/AtelierCraftVectors';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const LazyWhatsAppTemplateModal = lazyWithRetry(() =>
  import('./WhatsAppTemplateModal').then((m) => ({ default: m.WhatsAppTemplateModal }))
);

interface ClientDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: (Client & {
    totalOrdersCount?: number;
    totalSpent?: number;
    dueBalance?: number;
    orderHistory?: Order[];
  }) | null;
  orders?: Order[];
  onEdit: (client: Client) => void;
  onCreateOrder: (client: Client) => void;
  onViewOrder?: (order: Order) => void;
  onRepeatOrder?: (order: Order) => void;
  onSelectClient?: (client: Client) => void;
  allClients?: Client[];
  branches?: WorkshopBranch[];
  onTransferBranch?: (clientId: string, branchId: string) => void;
  workshopType?: WorkshopType;
  shop?: TailorShop | null;
}

type DetailTab = 'all' | 'measurements' | 'history' | 'orders';

export const ClientDetailModal: React.FC<ClientDetailModalProps> = ({
  isOpen,
  onClose,
  client,
  orders: propOrders,
  onEdit,
  onCreateOrder,
  onViewOrder,
  onRepeatOrder,
  onSelectClient,
  allClients = [],
  branches = [],
  onTransferBranch,
  workshopType: _workshopType,
  shop,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [activeSection, setActiveSection] = useState<DetailTab>('all');
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const whatsappEnabled = isShopFeatureEnabled(shop, 'whatsappAlerts');

  useEffect(() => {
    const handleCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', handleCurr);
    return () => window.removeEventListener('currencyChange', handleCurr);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveSection('all');
    }
  }, [isOpen, client?.id]);

  if (!isOpen || !client) return null;

  const m = client.measurements || { unit: 'inch', category: client.category || 'thobe' };
  const unit = m.unit || 'inch';
  const unitLabel = unit === 'cm' ? 'سم' : 'إنش';
  const categoryObj = GARMENT_OPTIONS.find((g) => g.id === client.category);

  const clientOrders =
    client.orderHistory ||
    (propOrders
      ? propOrders.filter((o) => o.clientId === client.id || o.customerId === client.id)
      : []);
  const activeOrders = clientOrders.filter((o) => o.status !== 'cancelled');
  const totalOrdersCount = client.totalOrdersCount ?? clientOrders.length;
  const totalSpent =
    client.totalSpent !== undefined
      ? client.totalSpent
      : parseFloat(
          activeOrders
            .reduce((sum, o) => sum + calculateOrderFinancials(o).totalPrice, 0)
            .toFixed(2)
        );
  const totalPaid = parseFloat(
    activeOrders
      .reduce((sum, o) => sum + calculateOrderFinancials(o).totalPaid, 0)
      .toFixed(2)
  );
  const dueBalance =
    client.dueBalance !== undefined
      ? client.dueBalance
      : parseFloat(
          activeOrders
            .reduce((sum, o) => sum + calculateOrderFinancials(o).remainingPrice, 0)
            .toFixed(2)
        );

  const latestRepeatableOrder = getLatestRepeatableOrder(clientOrders, client);
  const canRepeatLatestOrder = Boolean(
    latestRepeatableOrder &&
      isProductTypeEnabled(shop, resolveOrderProductType(latestRepeatableOrder))
  );
  const measurementSnapshots = getClientMeasurementHistory(clientOrders, client);
  const latestSnapshot = measurementSnapshots[0] || null;
  const previousSnapshot = measurementSnapshots[1] || null;
  const latestOrderDeltas = latestSnapshot ? latestSnapshot.deltasFromPrevious : [];
  const profileVsPreviousOrder = previousSnapshot
    ? computeMeasurementDeltas(m, previousSnapshot.measurements)
    : { deltas: [], deltaMap: {}, unitMismatch: false };
  const activeDeltaMap =
    latestSnapshot && latestSnapshot.deltasFromPrevious.length > 0
      ? latestSnapshot.deltaMap
      : profileVsPreviousOrder.deltaMap;

  const totalLengthVal = m.thobeFrontLength ?? m.totalLength;
  const shoulderVal = m.shoulder;
  const sleeveVal = m.sleeveLength;
  const chestVal = m.chest;
  const waistVal = m.waist;
  const hipsVal = m.hips;
  const wristVal = m.wrist;
  const bottomFlareVal = m.thobeBottomWidth ?? m.flareWidth;
  const specialNotesVal = m.specialNotes || client.notes;
  const isVipClient = totalOrdersCount >= 3 || totalSpent >= 1500;

  const handleCopy = async () => {
    let text = `مقاسات العميل: ${client.name}\n`;
    text += `رقم الهاتف: ${client.phone}\n`;
    text += `النوع: ${categoryObj?.label || 'ثوب رجالي'}\n`;
    text += `الوحدة: ${unitLabel}\n`;
    text += `--------------------------\n`;
    if (totalLengthVal) text += `الطول الكامل: ${totalLengthVal} ${unitLabel}\n`;
    if (m.thobeBackLength) text += `طول الخلف: ${m.thobeBackLength} ${unitLabel}\n`;
    if (shoulderVal) text += `الكتف: ${shoulderVal} ${unitLabel}\n`;
    if (sleeveVal) text += `طول الكم: ${sleeveVal} ${unitLabel}\n`;
    if (chestVal) text += `الصدر: ${chestVal} ${unitLabel}\n`;
    if (waistVal) text += `الخصر: ${waistVal} ${unitLabel}\n`;
    if (hipsVal) text += `الأرداف / الورك: ${hipsVal} ${unitLabel}\n`;
    if (m.neck) text += `الرقبة: ${m.neck} ${unitLabel}\n`;
    if (wristVal) text += `المعصم / الكبك: ${wristVal} ${unitLabel}\n`;
    if (bottomFlareVal) text += `وسع الجلوة: ${bottomFlareVal} ${unitLabel}\n`;
    if (m.collarType) text += `الياقة: ${m.collarType}\n`;
    if (m.cuffType) text += `الكبك: ${m.cuffType}\n`;
    if (m.pocketType) text += `الجيب: ${m.pocketType}\n`;
    if (specialNotesVal) text += `ملاحظات: ${specialNotesVal}\n`;

    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyPhone = async () => {
    if (!client.phone) return;
    const ok = await copyTextToClipboard(client.phone);
    if (ok) {
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    }
  };

  const handleWhatsApp = () => {
    if (!whatsappEnabled || !client.phone?.trim()) return;
    setShowWhatsAppModal(true);
  };

  const stylePrefs = [m.collarType, m.cuffType, m.pocketType].filter(Boolean);

  // Family & Dependents lookup (#28): explicit parentClientId OR shared normalized phone
  const normalizedClientPhone = normalizePhoneDigits(client.phone || '').replace(/\D/g, '');
  const linkedGuardian = client.parentClientId
    ? allClients.find((c) => c.id === client.parentClientId) || null
    : null;
  const linkedDependents = allClients.filter((c) => {
    if (c.id === client.id) return false;
    if (c.parentClientId === client.id) return true;
    if (
      !client.parentClientId &&
      !c.parentClientId &&
      normalizedClientPhone.length >= 7 &&
      normalizePhoneDigits(c.phone || '').replace(/\D/g, '') === normalizedClientPhone
    ) {
      return true;
    }
    return false;
  });
  const currentBranchId = resolveRecordBranchId(client);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      portal
      printable
      title={client.name}
      subtitle={`${categoryObj?.label || 'ثوب رجالي'}${client.city ? ` · ${client.city}` : ''}${
        client.address ? ` · ${client.address}` : ''
      }`}
      icon={<Ruler className="w-5 h-5" />}
      badge={
        isVipClient ? (
          <StatusBadge tone="amber" size="xs">
            عميل VIP
          </StatusBadge>
        ) : (
          <StatusBadge tone="sky" size="xs">
            ملف العميل
          </StatusBadge>
        )
      }
      headerTone="navy"
      size="4xl"
      mobileFullScreen
      bodyClassName="p-3.5 sm:p-6 space-y-4 sm:space-y-5 bg-[#E6DBC7] dark:bg-[#131F26]"
      headerActions={
        <div className="flex items-center gap-1.5">
          {client.phone?.trim() && (
            <a
              href={`tel:${client.phone}`}
              className="min-h-[38px] min-w-[38px] rounded-xl transition-colors motion-reduce:transition-none flex items-center justify-center bg-white/10 hover:bg-white/20 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0B173]"
              title="اتصال هاتفي بالعميل"
              aria-label="اتصال هاتفي بالعميل"
            >
              <Phone className="w-4 h-4" />
            </a>
          )}
          {whatsappEnabled && (
            <button
              type="button"
              onClick={handleWhatsApp}
              disabled={!client.phone?.trim()}
              className={`min-h-[38px] min-w-[38px] rounded-xl transition-colors motion-reduce:transition-none flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0B173] ${
                client.phone?.trim()
                  ? 'bg-[#1F8F5A] hover:bg-[#177247] text-white cursor-pointer'
                  : 'bg-white/10 text-white/40 cursor-not-allowed'
              }`}
              title={client.phone?.trim() ? 'فتح قوالب واتساب للمعاينة' : 'لا يوجد رقم جوال مسجل للعميل'}
              aria-label="فتح قوالب واتساب"
            >
              <MessageCircle className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(client)}
            className="min-h-[38px] min-w-[38px] bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0B173]"
            title="تعديل بيانات العميل"
            aria-label="تعديل بيانات العميل"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[38px] min-w-[38px] bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0B173]"
            title="طباعة بطاقة القياسات"
            aria-label="طباعة بطاقة القياسات"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      }
      footer={
        <div className="w-full flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2 pb-[env(safe-area-inset-bottom)]">
          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-none">
            {onRepeatOrder && latestRepeatableOrder && canRepeatLatestOrder && (
              <Button
                variant="primary"
                size="md"
                onClick={() => onRepeatOrder(latestRepeatableOrder)}
                leftIcon={<RotateCcw className="w-4 h-4 text-[#F0B173]" />}
                className="flex-1 sm:flex-none"
              >
                إعادة تفصيل #{latestRepeatableOrder.orderNumber}
              </Button>
            )}
            <Button
              variant="luxury"
              size="md"
              onClick={() => onCreateOrder(client)}
              leftIcon={<Plus className="w-4 h-4" />}
              className="flex-1 sm:flex-none"
            >
              طلب جديد للعميل
            </Button>
          </div>
          <Button variant="secondary" size="md" onClick={onClose} className="w-full sm:w-auto">
            إغلاق
          </Button>
        </div>
      }
    >
      {/* Dedicated Print Header (Visible Only When Printing) */}
      <div className="hidden print:flex items-center justify-between gap-4 pb-3 border-b-2 border-stone-800 text-stone-950">
        <div>
          <h1 className="text-lg font-black">
            {shop?.name || 'مشغل الخياطة والتفصيل'} — بطاقة قياسات العميل
          </h1>
          <p className="text-xs text-stone-600 mt-0.5">
            العميل: <strong>{client.name}</strong> · {categoryObj?.label || 'ثوب رجالي'}
            {client.phone ? ` · جوال: ${formatDisplayPhone(client.phone)}` : ''}
          </p>
        </div>
        <div className="text-left text-xs font-mono text-stone-600">
          تاريخ الطباعة: {new Date().toLocaleDateString('ar-SA-u-nu-latn')}
        </div>
      </div>

      {/* Contact & Style Quick Bar */}
      <div className="atelier-luxe-frame bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {isVipClient && (
            <AtelierQualitySeal className="w-7 h-7 text-[#CC7233] dark:text-[#F0B173] shrink-0" />
          )}
          {client.phone && (
            <div className="flex items-center gap-1.5">
              <a
                href={`tel:${client.phone}`}
                className="inline-flex items-center gap-1.5 font-mono font-bold text-[#154A52] dark:text-[#78D3DC] hover:underline tabular-nums"
                dir="ltr"
                title="اتصال هاتفي"
              >
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <span>{formatDisplayPhone(client.phone)}</span>
              </a>
              <button
                type="button"
                onClick={handleCopyPhone}
                className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-1.5 sm:p-1 rounded-md text-[#52585D] hover:text-[#111820] dark:text-[#A6B6C0] dark:hover:text-white hover:bg-[#E4D7BF] dark:hover:bg-[#233742] transition-colors cursor-pointer inline-flex items-center justify-center print:hidden"
                title="نسخ رقم الجوال"
              >
                {copiedPhone ? (
                  <Check className="w-3.5 h-3.5 text-[#1F8F5A] dark:text-[#4CD493]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}

          {(client.city || client.address) && (
            <span className="inline-flex items-center gap-1 text-[#525E68] dark:text-[#D0DBE2]">
              <span className="text-[#C9B99B] dark:text-[#304750]">·</span>
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#CC7233] dark:text-[#E5944D]" />
              <span>{[client.city, client.address].filter(Boolean).join(' - ')}</span>
            </span>
          )}

          {stylePrefs.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[#525E68] dark:text-[#D0DBE2]">
              <span className="text-[#C9B99B] dark:text-[#304750]">·</span>
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#CC7233] dark:text-[#E5944D]" />
              <span className="font-semibold">{stylePrefs.join(' · ')}</span>
            </span>
          )}
        </div>

        <div className="print:hidden">
          <SegmentedTabs<DetailTab>
            size="sm"
            value={activeSection}
            onChange={setActiveSection}
            items={[
              { id: 'all', label: 'الكل' },
              { id: 'measurements', label: 'القياسات' },
              { id: 'history', label: 'التطور', count: measurementSnapshots.length },
              { id: 'orders', label: 'الطلبيات', count: clientOrders.length },
            ]}
          />
        </div>
      </div>

      {/* Linked Guardian / Dependents (#28) & Branch Transfer (#12) */}
      {(linkedGuardian || client.parentClientName || linkedDependents.length > 0 || (branches.length > 1 && onTransferBranch)) && (
        <div className="print:hidden grid grid-cols-1 lg:grid-cols-2 gap-3">
          {(linkedGuardian || client.parentClientName || linkedDependents.length > 0) && (
            <div className="bg-white dark:bg-[#1B2B34] rounded-2xl border border-[#154A52]/25 dark:border-[#52BFC9]/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#154A52] dark:text-[#78D3DC]">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>العائلة والأبناء والتابعون</span>
                </span>
                {client.parentRelation && (
                  <StatusBadge tone="sky" size="xs">
                    {client.parentRelation}
                  </StatusBadge>
                )}
              </div>

              {(linkedGuardian || client.parentClientName) && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#ECE2CE]/80 dark:bg-[#132028] text-xs">
                  <span className="text-[#4F565B] dark:text-[#A6B6C0]">
                    ولي الأمر:{' '}
                    <strong className="text-[#171C20] dark:text-white">
                      {linkedGuardian?.name || client.parentClientName}
                    </strong>
                  </span>
                  {linkedGuardian && onSelectClient && (
                    <button
                      type="button"
                      onClick={() => onSelectClient(linkedGuardian)}
                      className="text-[11px] font-black text-[#154A52] dark:text-[#78D3DC] hover:underline cursor-pointer"
                    >
                      فتح الملف ←
                    </button>
                  )}
                </div>
              )}

              {linkedDependents.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {linkedDependents.map((dep) => (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => onSelectClient?.(dep)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F3EBD9] dark:bg-[#132028] border border-[#C9B99B] dark:border-[#304750] hover:border-[#154A52] dark:hover:border-[#78D3DC] text-xs font-bold text-[#111820] dark:text-white transition-colors cursor-pointer"
                    >
                      <span>{dep.name}</span>
                      <span className="text-[10px] font-black text-[#9E4F1B] dark:text-[#F0B173]">
                        ({dep.parentRelation || 'نفس الرقم'})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {branches.length > 1 && onTransferBranch && (
            <div className="bg-white dark:bg-[#1B2B34] rounded-2xl border border-[#CC7233]/30 dark:border-[#E5944D]/35 p-3.5 flex flex-col justify-center gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#9E4F1B] dark:text-[#F0B173]">
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span>نقل ملف العميل إلى فرع آخر</span>
                </span>
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#525E68] dark:text-[#93A1AA]" />
              </div>
              <select
                aria-label="نقل ملف العميل إلى فرع آخر"
                value={currentBranchId}
                onChange={(e) => {
                  if (e.target.value && e.target.value !== currentBranchId) {
                    onTransferBranch(client.id, e.target.value);
                  }
                }}
                className="kh-input w-full px-3 py-2 text-xs font-black cursor-pointer"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.isMain ? '(الرئيسي)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Key Lifetime Customer Metrics */}
      <StatStrip
        items={[
          { label: 'إجمالي الطلبات', value: totalOrdersCount },
          { label: 'إجمالي المشتريات', value: `${totalSpent.toLocaleString()} ${currencySymbol}` },
          {
            label: 'إجمالي المدفوع',
            value: `${totalPaid.toLocaleString()} ${currencySymbol}`,
            tone: 'emerald',
          },
          {
            label: 'الرصيد المتبقي (الذمة)',
            value: `${dueBalance.toLocaleString()} ${currencySymbol}`,
            tone: dueBalance > 0 ? 'amber' : 'default',
          },
        ]}
      />

      {/* Measurements Card */}
      {(activeSection === 'all' || activeSection === 'measurements') && (
        <div className="relative overflow-hidden atelier-luxe-frame atelier-measurement-paper bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 sm:p-5 shadow-xs space-y-4">
          <AtelierTapeRulerTrim className="absolute top-0 inset-x-0 opacity-55" />
          <SectionHeading
            title={`بطاقة قياسات الثوب المعتمدة (${unitLabel})`}
            subtitle={
              latestSnapshot?.previousOrderNumber && latestOrderDeltas.length > 0
                ? `تغيرت ${latestOrderDeltas.length} قياسات في الطلب #${latestSnapshot.orderNumber} مقارنة بالطلب السابق #${latestSnapshot.previousOrderNumber}`
                : undefined
            }
            icon={<Ruler className="w-4 h-4" />}
            actions={
              <div className="flex items-center gap-2 print:hidden">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(client)}
                  leftIcon={<Edit className="w-3.5 h-3.5" />}
                >
                  تعديل المقاسات
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleCopy}
                  leftIcon={
                    copied ? (
                      <Check className="w-3.5 h-3.5 text-[#1F8F5A] dark:text-[#4CD493]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )
                  }
                >
                  {copied ? 'تم النسخ' : 'نسخ القياسات'}
                </Button>
              </div>
            }
          />

          <div className="space-y-3.5 text-xs">
            {[
              {
                groupTitle: 'الأطوال والكتف',
                icon: <MoveVertical className="w-3.5 h-3.5 text-[#154A52] dark:text-[#78D3DC] shrink-0" />,
                fields: [
                  { key: 'thobeFrontLength' as const, label: 'الطول (الأمام)', val: totalLengthVal },
                  { key: 'thobeBackLength' as const, label: 'الطول (الخلف)', val: m.thobeBackLength },
                  { key: 'shoulder' as const, label: 'الكتف', val: shoulderVal },
                  { key: 'sleeveLength' as const, label: 'طول الكم', val: sleeveVal },
                ],
              },
              {
                groupTitle: 'العرض والمحيط',
                icon: <Maximize2 className="w-3.5 h-3.5 text-[#CC7233] dark:text-[#F0B173] shrink-0" />,
                fields: [
                  { key: 'chest' as const, label: 'الصدر', val: chestVal },
                  { key: 'waist' as const, label: 'الخصر', val: waistVal },
                  { key: 'thobeBottomWidth' as const, label: 'وسع الجلوة', val: bottomFlareVal },
                ],
              },
              {
                groupTitle: 'الرقبة والمعصم',
                icon: <SlidersHorizontal className="w-3.5 h-3.5 text-[#1F8F5A] dark:text-[#4CD493] shrink-0" />,
                fields: [
                  { key: 'neck' as const, label: 'الرقبة', val: m.neck },
                  { key: 'wrist' as const, label: 'المعصم / الكبك', val: wristVal },
                ],
              },
            ].map((group) => (
              <div key={group.groupTitle} className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-black text-[#525E68] dark:text-[#9CB0BC]">
                  {group.icon}
                  <span>{group.groupTitle}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {group.fields.map((item) => {
                    const d = activeDeltaMap[item.key];
                    return (
                      <div
                        key={item.key}
                        className={`p-3 rounded-xl transition-colors motion-reduce:transition-none ${
                          d
                            ? 'bg-[#CC7233]/10 dark:bg-[#E5944D]/14 ring-1 ring-[#CC7233]/40 dark:ring-[#E5944D]/45'
                            : 'bg-[#ECE2CE]/90 dark:bg-[#0C161D]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[#525E68] dark:text-[#A6B6C0] block text-[11px]">
                            {item.label}
                          </span>
                          {d && (
                            <span
                              dir="ltr"
                              className={`text-[10px] font-black tabular-nums ${
                                d.delta > 0
                                  ? 'text-[#1F8F5A] dark:text-[#4CD493]'
                                  : 'text-[#154A52] dark:text-[#78D3DC]'
                              }`}
                              title={`كان ${d.prevValue} وأصبح ${d.currentValue}`}
                            >
                              {d.formattedDelta}
                            </span>
                          )}
                        </div>
                        <strong className="text-sm text-[#111820] dark:text-white mt-1 block tabular-nums">
                          {item.val ?? '—'} {item.val !== undefined ? unitLabel : ''}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {specialNotesVal && (
            <div className="p-3 bg-[#CC7233]/10 dark:bg-[#E5944D]/12 rounded-xl border border-[#CC7233]/30 dark:border-[#E5944D]/35 text-xs text-[#6B3814] dark:text-[#F0B173]">
              <span className="font-bold block mb-0.5">ملاحظات القياس والقوام:</span>
              <p>{specialNotesVal}</p>
            </div>
          )}
        </div>
      )}

      {/* Independent Yalak (Sudairi) Measurements Card */}
      {(activeSection === 'all' || activeSection === 'measurements') &&
        client.yalakMeasurements && (
          <div className="relative overflow-hidden atelier-luxe-frame atelier-measurement-paper bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#154A52]/30 dark:border-[#52BFC9]/35 p-4 sm:p-5 shadow-xs space-y-4">
            <SectionHeading
              title={`بطاقة مقاسات اليلق (السديري) المعتمدة (${
                client.yalakMeasurements.unit === 'inch' ? 'إنش' : 'سم'
              })`}
              subtitle="مقاس مستقل عن الثوب"
              icon={<Ruler className="w-4 h-4" />}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {YALAK_MEASUREMENT_FIELDS.map((field) => {
                const val = client.yalakMeasurements?.[field.key];
                const yUnit = client.yalakMeasurements?.unit === 'inch' ? 'إنش' : 'سم';
                return (
                  <div
                    key={field.key}
                    className="p-3 rounded-xl bg-[#ECE2CE]/90 dark:bg-[#0C161D]"
                  >
                    <span className="text-[#525E68] dark:text-[#A6B6C0] block text-[11px]">
                      {field.label}
                    </span>
                    <strong className="text-sm text-[#111820] dark:text-white mt-1 block tabular-nums">
                      {val ?? '—'} {val !== undefined ? yUnit : ''}
                    </strong>
                  </div>
                );
              })}
            </div>

            {client.yalakMeasurements.notes && (
              <div className="p-3 bg-[#154A52]/8 dark:bg-[#52BFC9]/12 rounded-xl border border-[#154A52]/25 dark:border-[#52BFC9]/30 text-xs text-[#154A52] dark:text-[#A3E8EE]">
                <span className="font-bold block mb-0.5">ملاحظات مقاسات اليلق:</span>
                <p>{client.yalakMeasurements.notes}</p>
              </div>
            )}
          </div>
        )}

      {/* Independent Shirt Measurements Card */}
      {(activeSection === 'all' || activeSection === 'measurements') &&
        client.shirtMeasurements && (
          <div className="relative overflow-hidden atelier-luxe-frame atelier-measurement-paper bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#1F8F5A]/30 dark:border-[#4CD493]/35 p-4 sm:p-5 shadow-xs space-y-4">
            <SectionHeading
              title={`بطاقة مقاسات القميص الرجالي المعتمدة (${
                client.shirtMeasurements.unit === 'inch' ? 'إنش' : 'سم'
              })`}
              subtitle="مقاس مستقل للقمصان"
              icon={<Ruler className="w-4 h-4" />}
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs">
              {SHIRT_MEASUREMENT_FIELDS.map((field) => {
                const val = client.shirtMeasurements?.[field.key];
                const sUnit = client.shirtMeasurements?.unit === 'inch' ? 'إنش' : 'سم';
                return (
                  <div
                    key={field.key}
                    className="p-3 rounded-xl bg-[#ECE2CE]/90 dark:bg-[#0C161D]"
                  >
                    <span className="text-[#525E68] dark:text-[#A6B6C0] block text-[11px]">
                      {field.label}
                    </span>
                    <strong className="text-sm text-[#111820] dark:text-white mt-1 block tabular-nums">
                      {val ?? '—'} {val !== undefined ? sUnit : ''}
                    </strong>
                  </div>
                );
              })}
            </div>

            {client.shirtMeasurements.notes && (
              <div className="p-3 bg-[#1F8F5A]/8 dark:bg-[#4CD493]/12 rounded-xl border border-[#1F8F5A]/25 dark:border-[#4CD493]/30 text-xs text-[#177247] dark:text-[#A7F3D0]">
                <span className="font-bold block mb-0.5">ملاحظات مقاسات القميص:</span>
                <p>{client.shirtMeasurements.notes}</p>
              </div>
            )}
          </div>
        )}

      {/* Independent Pants Measurements Card */}
      {(activeSection === 'all' || activeSection === 'measurements') &&
        client.pantsMeasurements && (
          <div className="relative overflow-hidden atelier-luxe-frame atelier-measurement-paper bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#CC7233]/30 dark:border-[#E5944D]/35 p-4 sm:p-5 shadow-xs space-y-4">
            <SectionHeading
              title={`بطاقة مقاسات البنطال الرجالي المعتمدة (${
                client.pantsMeasurements.unit === 'inch' ? 'إنش' : 'سم'
              })`}
              subtitle="مقاس مستقل للبناطيل"
              icon={<Ruler className="w-4 h-4" />}
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs">
              {PANTS_MEASUREMENT_FIELDS.map((field) => {
                const val = client.pantsMeasurements?.[field.key];
                const pUnit = client.pantsMeasurements?.unit === 'inch' ? 'إنش' : 'سم';
                return (
                  <div
                    key={field.key}
                    className="p-3 rounded-xl bg-[#ECE2CE]/90 dark:bg-[#0C161D]"
                  >
                    <span className="text-[#525E68] dark:text-[#A6B6C0] block text-[11px]">
                      {field.label}
                    </span>
                    <strong className="text-sm text-[#111820] dark:text-white mt-1 block tabular-nums">
                      {val ?? '—'} {val !== undefined ? pUnit : ''}
                    </strong>
                  </div>
                );
              })}
            </div>

            {client.pantsMeasurements.notes && (
              <div className="p-3 bg-[#CC7233]/8 dark:bg-[#E5944D]/12 rounded-xl border border-[#CC7233]/25 dark:border-[#E5944D]/30 text-xs text-[#9E4F1B] dark:text-[#F0B173]">
                <span className="font-bold block mb-0.5">ملاحظات مقاسات البنطال:</span>
                <p>{client.pantsMeasurements.notes}</p>
              </div>
            )}
          </div>
        )}

      {/* Independent Suit Jacket Measurements Card */}
      {(activeSection === 'all' || activeSection === 'measurements') &&
        client.suitJacketMeasurements && (
          <div className="relative overflow-hidden atelier-luxe-frame atelier-measurement-paper bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#154A52]/30 dark:border-[#78D3DC]/35 p-4 sm:p-5 shadow-xs space-y-4">
            <SectionHeading
              title={`بطاقة مقاسات جاكيت البدلة المعتمدة (${
                client.suitJacketMeasurements.unit === 'inch' ? 'إنش' : 'سم'
              })`}
              subtitle="مقاس مستقل لجاكيت البدلة"
              icon={<Ruler className="w-4 h-4" />}
            />

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
              {SUIT_JACKET_MEASUREMENT_FIELDS.map((field) => {
                const val = client.suitJacketMeasurements?.[field.key];
                const jUnit = client.suitJacketMeasurements?.unit === 'inch' ? 'إنش' : 'سم';
                return (
                  <div
                    key={field.key}
                    className="p-3 rounded-xl bg-[#ECE2CE]/90 dark:bg-[#0C161D]"
                  >
                    <span className="text-[#525E68] dark:text-[#A6B6C0] block text-[11px]">
                      {field.label}
                    </span>
                    <strong className="text-sm text-[#111820] dark:text-white mt-1 block tabular-nums">
                      {val ?? '—'} {val !== undefined ? jUnit : ''}
                    </strong>
                  </div>
                );
              })}
            </div>

            {client.suitJacketMeasurements.notes && (
              <div className="p-3 bg-[#154A52]/8 dark:bg-[#52BFC9]/12 rounded-xl border border-[#154A52]/25 dark:border-[#52BFC9]/30 text-xs text-[#154A52] dark:text-[#A3E8EE]">
                <span className="font-bold block mb-0.5">ملاحظات مقاسات الجاكيت:</span>
                <p>{client.suitJacketMeasurements.notes}</p>
              </div>
            )}
          </div>
        )}

      {/* Independent Suit Vest Measurements Card */}
      {(activeSection === 'all' || activeSection === 'measurements') &&
        client.suitVestMeasurements && (
          <div className="relative overflow-hidden atelier-luxe-frame atelier-measurement-paper bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#1F8F5A]/30 dark:border-[#4CD493]/35 p-4 sm:p-5 shadow-xs space-y-4">
            <SectionHeading
              title={`بطاقة مقاسات صديري البدلة المعتمدة (${
                client.suitVestMeasurements.unit === 'inch' ? 'إنش' : 'سم'
              })`}
              subtitle="مقاس مستقل لصديري البدلة"
              icon={<Ruler className="w-4 h-4" />}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {SUIT_VEST_MEASUREMENT_FIELDS.map((field) => {
                const val = client.suitVestMeasurements?.[field.key];
                const vUnit = client.suitVestMeasurements?.unit === 'inch' ? 'إنش' : 'سم';
                return (
                  <div
                    key={field.key}
                    className="p-3 rounded-xl bg-[#ECE2CE]/90 dark:bg-[#0C161D]"
                  >
                    <span className="text-[#525E68] dark:text-[#A6B6C0] block text-[11px]">
                      {field.label}
                    </span>
                    <strong className="text-sm text-[#111820] dark:text-white mt-1 block tabular-nums">
                      {val ?? '—'} {val !== undefined ? vUnit : ''}
                    </strong>
                  </div>
                );
              })}
            </div>

            {client.suitVestMeasurements.notes && (
              <div className="p-3 bg-[#1F8F5A]/8 dark:bg-[#4CD493]/12 rounded-xl border border-[#1F8F5A]/25 dark:border-[#4CD493]/30 text-xs text-[#177247] dark:text-[#A7F3D0]">
                <span className="font-bold block mb-0.5">ملاحظات مقاسات الصديري:</span>
                <p>{client.suitVestMeasurements.notes}</p>
              </div>
            )}
          </div>
        )}

      {/* Client Measurement History & Evolution */}
      {(activeSection === 'all' || activeSection === 'history') &&
        measurementSnapshots.length > 0 && (
          <div className="bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 sm:p-5 shadow-xs space-y-3">
            <SectionHeading
              title={`سجل تطور مقاسات العميل عبر الطلبات (${measurementSnapshots.length})`}
              subtitle="مقارنة تلقائية مع الطلب السابق لكل طلب"
              icon={<History className="w-4 h-4" />}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {measurementSnapshots.map((snap) => (
                <div
                  key={snap.orderId}
                  className="p-3.5 rounded-2xl bg-[#ECE2CE]/90 dark:bg-[#0C161D] border border-[#C9B99B]/80 dark:border-[#304750] space-y-2.5 text-xs flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-black text-[#111820] dark:text-white">
                          #{snap.orderNumber}
                        </span>
                        <span className="text-[11px] text-[#525E68] dark:text-[#A6B6C0] tabular-nums">
                          {snap.date}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-[#525E68] dark:text-[#D0DBE2]">
                        {snap.unit === 'cm' ? 'سم' : 'إنش'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 gap-1.5 text-[11px]">
                      {THOBE_MEASUREMENT_FIELDS.slice(0, 7).map((f) => {
                        const val = getMeasurementValue(snap.measurements, f.key);
                        const d = snap.deltaMap[f.key];
                        return (
                          <div
                            key={f.key}
                            className="bg-[#F9F3E6] dark:bg-[#1B2B34] rounded-lg px-2 py-1.5"
                          >
                            <span className="text-[#5F6B75] dark:text-[#A6B6C0] block text-[10px]">
                              {f.shortLabel}
                            </span>
                            <span className="font-bold text-[#111820] dark:text-white tabular-nums">
                              {val ?? '—'}
                              {d && (
                                <span
                                  dir="ltr"
                                  className={`mr-1 text-[10px] font-black ${
                                    d.delta > 0
                                      ? 'text-[#1F8F5A] dark:text-[#4CD493]'
                                      : 'text-[#154A52] dark:text-[#78D3DC]'
                                  }`}
                                >
                                  ({d.formattedDelta})
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="text-[11px] pt-1.5 border-t border-[#C9B99B] dark:border-[#304750]">
                    {snap.unitChangedFromPrevious ? (
                      <span className="text-[#525E68] dark:text-[#A6B6C0]">
                        تبديل وحدة القياس
                      </span>
                    ) : snap.deltasFromPrevious.length > 0 ? (
                      <span className="text-[#9E4F1B] dark:text-[#F0B173] font-semibold">
                        التعديل عن #{snap.previousOrderNumber}:{' '}
                        {snap.deltasFromPrevious
                          .map((d) => `${d.shortLabel} ${d.formattedDelta}`)
                          .join(' · ')}
                      </span>
                    ) : snap.previousOrderNumber ? (
                      <span className="text-[#6A7883] dark:text-[#8D9EA9]">
                        مطابق للطلب السابق
                      </span>
                    ) : (
                      <span className="text-[#6A7883] dark:text-[#8D9EA9]">
                        أول سجل قياس
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Customer Order History Table */}
      {(activeSection === 'all' || activeSection === 'orders') && (
        <div className="bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 sm:p-5 shadow-xs space-y-3">
          <SectionHeading
            title={`سجل طلبيات العميل (${clientOrders.length} طلب)`}
            icon={<ClipboardList className="w-4 h-4" />}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {onRepeatOrder && latestRepeatableOrder && canRepeatLatestOrder && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onRepeatOrder(latestRepeatableOrder)}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5 text-[#F0B173]" />}
                  >
                    إعادة تفصيل #{latestRepeatableOrder.orderNumber}
                  </Button>
                )}
                <Button
                  variant="luxury"
                  size="sm"
                  onClick={() => onCreateOrder(client)}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  إنشاء طلب جديد
                </Button>
              </div>
            }
          />

          {clientOrders.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {clientOrders.map((o) => {
                  const fin = calculateOrderFinancials(o);
                  const statusCfg = ORDER_STATUS_CONFIG[o.status];
                  const statusTone =
                    o.status === 'ready' || o.status === 'delivered'
                      ? 'emerald'
                      : o.status === 'cancelled'
                      ? 'rose'
                      : o.status === 'fitting'
                      ? 'sky'
                      : 'amber';
                  return (
                    <div
                      key={o.id}
                      className="p-3.5 bg-[#F9F3E6] dark:bg-[#0C161D] rounded-2xl border border-[#C9B99B]/80 dark:border-[#304750] space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <bdi dir="ltr" className="font-mono font-bold text-xs text-[#171C20] dark:text-white tabular-nums">
                            #{o.orderNumber}
                          </bdi>
                          <StatusBadge tone={statusTone} size="xs">
                            {statusCfg?.label || o.status}
                          </StatusBadge>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#171C20] dark:text-white flex items-center gap-1.5 min-w-0">
                            <span
                              className={`text-[11px] font-black shrink-0 ${
                                isYalakOrder(o)
                                  ? 'text-[#154A52] dark:text-[#78D3DC]'
                                  : isShirtOrder(o)
                                  ? 'text-[#1F8F5A] dark:text-[#4CD493]'
                                  : isSuitOrder(o)
                                  ? 'text-[#154A52] dark:text-[#78D3DC]'
                                  : isPantsOrder(o)
                                  ? 'text-[#CC7233] dark:text-[#F0B173]'
                                  : 'text-[#9E4F1B] dark:text-[#F0B173]'
                              }`}
                            >
                              {isYalakOrder(o) ? 'يلق' : isShirtOrder(o) ? 'قميص' : isSuitOrder(o) ? 'بدلة' : isPantsOrder(o) ? 'بنطال' : 'ثوب'}
                            </span>
                            <span className="text-[#C9B99B] dark:text-[#304750]">·</span>
                            <span className="truncate">{o.garmentType}</span>
                          </span>
                          <span className="text-[11px] text-[#4F565B] dark:text-[#A6B6C0] font-mono shrink-0 tabular-nums">
                            {o.receivedDate ? <><bdi dir="ltr">{o.receivedDate}</bdi> · </> : ''}تسليم: <bdi dir="ltr">{o.deliveryDate || '—'}</bdi>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[#DACDB5] dark:border-[#304750]">
                        <div className="flex items-center gap-4">
                          <div>
                            <span className="text-[#666B6E] dark:text-[#8D9EA9] text-[10px] block">
                              الإجمالي
                            </span>
                            <span className="font-black text-[#171C20] dark:text-white tabular-nums">
                              {fin.totalPrice} {currencySymbol}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#5F6B75] dark:text-[#8D9EA9] text-[10px] block">
                              المتبقي
                            </span>
                            <span
                              className={`font-bold tabular-nums ${
                                fin.remainingPrice > 0
                                  ? 'text-[#C86F32] dark:text-[#E5944D]'
                                  : 'text-[#1F8F5A] dark:text-[#4CD493]'
                              }`}
                            >
                              {fin.remainingPrice} {currencySymbol}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                          {onRepeatOrder && isProductTypeEnabled(shop, resolveOrderProductType(o)) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onRepeatOrder(o)}
                              leftIcon={<RotateCcw className="w-3 h-3" />}
                              title="إنشاء طلب جديد بنفس مقاسات وتصميم هذا الطلب"
                            >
                              تكرار
                            </Button>
                          )}
                          {onViewOrder && (
                            <Button variant="primary" size="sm" onClick={() => onViewOrder(o)}>
                              عرض التفاصيل
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
          ) : (
            <div className="py-8 text-center text-xs text-[#525E68] dark:text-[#A6B6C0] bg-[#ECE2CE]/70 dark:bg-[#0C161D] rounded-xl border border-dashed border-[#C9B99B] dark:border-[#304750]">
              لا توجد طلبيات سابقة مسجلة لهذا العميل.
            </div>
          )}
        </div>
      )}
      {whatsappEnabled && showWhatsAppModal && (
        <React.Suspense fallback={null}>
          <LazyWhatsAppTemplateModal
            isOpen={showWhatsAppModal}
            onClose={() => setShowWhatsAppModal(false)}
            client={client}
            initialTemplate="measurements"
            shop={shop || undefined}
          />
        </React.Suspense>
      )}
    </ModalShell>
  );
};
