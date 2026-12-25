import React, { useState, useEffect, useRef, useMemo, useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ArrowUp,
  Square,
  Plus,
  Clock,
  Copy,
  Check,
  Trash2,
  ArrowLeft,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  BarChart3,
  Wallet,
  Package,
  Scissors,
  CornerDownLeft,
  Zap,
  Brain,
  Mic,
  MicOff,
  Search,
  MessageCircle,
  ExternalLink,
  LogIn,
  RefreshCw,
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  Pencil,
  Slash,
  Volume2,
  VolumeX,
  ImagePlus,
  Download,
  Compass,
  UserCheck,
  ShieldCheck,
  Play,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  UserPlus,
  Receipt,
  Layers,
  ClipboardCheck,
} from 'lucide-react';
import { GhorzahAiMark } from './AppLogo';
import { Button, EmptyState } from './ui/DesignSystem';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  FormattedAssistantContent,
  ThinkingAccordion,
  AssistantResponseMode,
} from './assistant/AssistantContentRenderer';
import {
  WorkshopType,
  TailorShop,
  User,
  AppTab,
  Order,
  Client,
  InventoryFabric,
} from '../types';
import {
  AssistantAttachment,
  AssistantFocusMode,
  AssistantMessage,
  AssistantSession,
  AssistantAction,
  AssistantExecutableAction,
  parseAssistantReplyActions,
  formatAssistantTextForPlainCopy,
  getWorkshopSessions,
  getSessionById,
  saveSession,
  createNewSession,
  deleteSession,
  getActiveSessionId,
  setActiveSessionId,
} from '../utils/assistantStorage';
import {
  buildAssistantScopedAnalytics,
  buildAssistantRecordsIndex,
  AssistantScopedAnalytics,
} from '../utils/assistantAnalytics';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';
import {
  playAtelierSound,
  isAudioFeedbackEnabled,
  setAudioFeedbackEnabled,
  subscribeAudioFeedback,
} from '../utils/atelierAudio';
import {
  getAdminBearerToken,
  getPreferredAuthHeader,
  setWorkshopBearerToken,
} from '../utils/sessionTokens';
import { simulateWorkshopOnServer } from '../utils/authStorage';
import { fetchWithTimeout } from '../utils/offlineAuth';
import { STRESS_WORKSHOP_ID } from '../utils/stressWorkshopMeta';
import {
  getSmartUiContextSnapshot,
  subscribeSmartUiContext,
  clearSmartUiError,
} from '../utils/smartUiContext';
import {
  GuideWorkflowId,
  getAvailableGuidesForRole,
} from '../utils/smartGuideRegistry';
import { streamDirectOpenRouterChat } from '../utils/openRouterAssistantClient';

export type { AssistantResponseMode };

interface ExtendedAssistantMessage extends AssistantMessage {
  needsReauth?: boolean;
}

interface KhayatSmartAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  workshopType: WorkshopType;
  shop: TailorShop;
  currentUser: User | null;
  orders?: Order[];
  clients?: Client[];
  fabrics?: InventoryFabric[];
  activeTab?: AppTab;
  onNavigateTab: (tab: AppTab) => void;
  onOpenNewOrder: () => void;
  onOpenNewClient: () => void;
  onOpenDeliveryAlerts?: () => void;
  onOpenWhatsAppModal?: (orderNumber?: string) => void;
  onOpenOrderByNumber?: (orderNumber: string) => void;
  onOpenQuickPosByNumber?: (orderNumber?: string) => void;
  onOpenProductionBoard?: () => void;
  onOpenShopProfile?: () => void;
  onRequestReauth?: () => void;
  onStartInteractiveGuide?: (workflowId: GuideWorkflowId) => void;
  activeGuideTitle?: string | null;
  pausedGuideTitle?: string | null;
  onResumePausedGuide?: () => void;
  onExecuteAssistantAction?: (
    action: AssistantExecutableAction
  ) => Promise<{ success: boolean; message: string }>;
  initialPrompt?: string;
  shopLiveStats?: {
    totalOrdersCount: number;
    urgentOrdersCount: number;
    lowStockCount: number;
    criticalDeliveriesCount: number;
    clientsCount: number;
  };
}

interface StarterCard {
  category: string;
  label: string;
  prompt: string;
  icon: React.FC<{ className?: string }>;
}

interface SlashCommandItem {
  command: string;
  title: string;
  description: string;
  prompt: string;
  mode?: AssistantResponseMode;
}

const ORDER_STATUS_AR: Record<string, string> = {
  received: 'استلام وقماش',
  cutting: 'قص',
  sewing: 'خياطة',
  fitting: 'بروفة',
  ready: 'جاهز للاستلام',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

function normalizeSearchToken(val: string): string {
  return val
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s#-]/gu, ' ')
    .trim();
}

function getTimeAwareGreeting(firstName: string): string {
  const hour = new Date().getHours();
  const base = hour < 12 ? 'صباح الخير' : 'مساء الخير';
  return firstName ? `${base}، يا ${firstName}` : `${base}، كيف أساعدك اليوم؟`;
}

function getSessionTimeBucket(isoDate: string): 'اليوم' | 'أمس' | 'آخر 7 أيام' | 'أقدم' {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'أقدم';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / 86_400_000);
  if (diffDays <= 0) return 'اليوم';
  if (diffDays === 1) return 'أمس';
  if (diffDays <= 7) return 'آخر 7 أيام';
  return 'أقدم';
}

function formatMeasurementsBrief(
  source: Partial<
    Pick<
      Client,
      | 'measurements'
      | 'yalakMeasurements'
      | 'shirtMeasurements'
      | 'pantsMeasurements'
      | 'suitJacketMeasurements'
    >
  > & { suitDetails?: Order['suitDetails'] },
  defaultUnit: 'cm' | 'inch' = 'cm'
): string | undefined {
  const parts: string[] = [];
  const m = source.measurements;
  if (m) {
    const u = m.unit === 'inch' ? 'إنش' : defaultUnit === 'inch' ? 'إنش' : 'سم';
    if (Number(m.totalLength) > 0) parts.push(`الطول ${m.totalLength}`);
    if (Number(m.shoulder) > 0) parts.push(`الكتف ${m.shoulder}`);
    if (Number(m.sleeveLength) > 0) parts.push(`الكم ${m.sleeveLength}`);
    if (Number(m.chest) > 0) parts.push(`الصدر ${m.chest}`);
    if (Number(m.waist) > 0) parts.push(`الخصر ${m.waist}`);
    if (Number(m.neck) > 0) parts.push(`الرقبة ${m.neck}`);
    if (Number(m.wrist) > 0) parts.push(`المعصم ${m.wrist}`);
    if (Number(m.thobeBottomWidth) > 0) parts.push(`الجلوة ${m.thobeBottomWidth}`);
    if (parts.length > 0) return `${parts.join(' · ')} (${u})`;
  }
  const ym = source.yalakMeasurements;
  if (ym && (Number(ym.length) > 0 || Number(ym.chest) > 0)) {
    const u = ym.unit === 'inch' ? 'إنش' : 'سم';
    if (Number(ym.length) > 0) parts.push(`طول اليلق ${ym.length}`);
    if (Number(ym.chest) > 0) parts.push(`الصدر ${ym.chest}`);
    if (Number(ym.waist) > 0) parts.push(`الخصر ${ym.waist}`);
    if (Number(ym.shoulder) > 0) parts.push(`الكتف ${ym.shoulder}`);
    if (parts.length > 0) return `${parts.join(' · ')} (${u})`;
  }
  const sm = source.shirtMeasurements;
  if (sm && (Number(sm.length) > 0 || Number(sm.chest) > 0)) {
    const u = sm.unit === 'inch' ? 'إنش' : 'سم';
    if (Number(sm.length) > 0) parts.push(`طول القميص ${sm.length}`);
    if (Number(sm.chest) > 0) parts.push(`الصدر ${sm.chest}`);
    if (Number(sm.sleeveLength) > 0) parts.push(`الكم ${sm.sleeveLength}`);
    if (Number(sm.neck) > 0) parts.push(`الرقبة ${sm.neck}`);
    if (parts.length > 0) return `${parts.join(' · ')} (${u})`;
  }
  const pm = source.pantsMeasurements;
  if (pm && (Number(pm.length) > 0 || Number(pm.waist) > 0)) {
    const u = pm.unit === 'inch' ? 'إنش' : 'سم';
    if (Number(pm.length) > 0) parts.push(`طول البنطال ${pm.length}`);
    if (Number(pm.waist) > 0) parts.push(`الخصر ${pm.waist}`);
    if (Number(pm.hips) > 0) parts.push(`الأرداف ${pm.hips}`);
    if (parts.length > 0) return `${parts.join(' · ')} (${u})`;
  }
  const sjm = source.suitJacketMeasurements || source.suitDetails?.jacket?.measurements;
  if (sjm && (Number(sjm.length) > 0 || Number(sjm.chest) > 0)) {
    const u = sjm.unit === 'inch' ? 'إنش' : 'سم';
    if (Number(sjm.length) > 0) parts.push(`طول الجاكيت ${sjm.length}`);
    if (Number(sjm.chest) > 0) parts.push(`الصدر ${sjm.chest}`);
    if (Number(sjm.shoulder) > 0) parts.push(`الكتف ${sjm.shoulder}`);
    if (parts.length > 0) return `${parts.join(' · ')} (${u})`;
  }
  return undefined;
}

function formatOrderDesignSummary(o: Order): string | undefined {
  const parts: string[] = [];
  if (o.thobeDesign) {
    const d = o.thobeDesign;
    if (d.cutName) parts.push(`القصة: ${d.cutName}`);
    if (d.collarName) parts.push(`الياقة: ${d.collarName}`);
    if (d.cuffName) parts.push(`الكبك: ${d.cuffName}`);
    if (d.pocketName) parts.push(`الجيب: ${d.pocketName}`);
    if (d.placketName) parts.push(`الجبزور: ${d.placketName}`);
    if (d.buttonTypeName) parts.push(`الأزرار: ${d.buttonTypeName}`);
  } else if (o.yalakDetails) {
    const y = o.yalakDetails;
    if (y.modelName) parts.push(y.modelName);
    if (y.collarName) parts.push(`الياقة: ${y.collarName}`);
    if (y.faceOneColorName) parts.push(`اللون: ${y.faceOneColorName}`);
  } else if (o.shirtDetails) {
    if (o.shirtDetails.collarName) parts.push(`الياقة: ${o.shirtDetails.collarName}`);
    if (o.shirtDetails.cuffName) parts.push(`الكبك: ${o.shirtDetails.cuffName}`);
  } else if (o.pantsDetails) {
    if (o.pantsDetails.cutName) parts.push(`القصة: ${o.pantsDetails.cutName}`);
    if (o.pantsDetails.riseName) parts.push(`الخصر: ${o.pantsDetails.riseName}`);
    if (o.pantsDetails.pleatName) parts.push(`الثنيات: ${o.pantsDetails.pleatName}`);
    if (o.pantsDetails.hemName) parts.push(`النهاية: ${o.pantsDetails.hemName}`);
  } else if (o.suitDetails) {
    if (o.suitDetails.jacket?.design?.collarName) parts.push(`الياقة: ${o.suitDetails.jacket.design.collarName}`);
    if (o.suitDetails.jacket?.design?.buttonName) parts.push(`الأزرار: ${o.suitDetails.jacket.design.buttonName}`);
  }
  if (o.notes) parts.push(`ملاحظة: ${o.notes.slice(0, 60)}`);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function buildMatchedQueryContext(params: {
  prompt: string;
  shopId: string;
  canViewFinancials: boolean;
  canViewCost: boolean;
  measurementUnit?: 'cm' | 'inch';
  orders: Order[];
  clients: Client[];
  fabrics: InventoryFabric[];
}) {
  const {
    prompt,
    shopId,
    canViewFinancials,
    canViewCost,
    measurementUnit = 'cm',
    orders,
    clients,
    fabrics,
  } = params;
  const normPrompt = normalizeSearchToken(prompt);
  if (!normPrompt) return undefined;

  const digitsMatches = prompt.match(/\d{2,}/g) || [];
  const promptWords = normPrompt.split(/\s+/).filter((w) => w.length >= 2);

  const scopedOrders = orders.filter((o) => !o.workshopId || o.workshopId === shopId);
  const scopedClients = clients.filter((c) => !c.workshopId || c.workshopId === shopId);
  const scopedFabrics = fabrics.filter((f) => !f.workshopId || f.workshopId === shopId);

  const matchedOrders = scopedOrders
    .filter((o) => {
      const num = String(o.orderNumber || '').toLowerCase();
      if (num && (normPrompt.includes(num) || digitsMatches.some((d) => num.includes(d)))) {
        return true;
      }
      const phone = String(o.clientPhone || '').replace(/\D/g, '');
      if (phone && digitsMatches.some((d) => d.length >= 4 && phone.includes(d))) {
        return true;
      }
      const cName = normalizeSearchToken(o.clientName || '');
      if (cName && promptWords.some((w) => w.length >= 3 && cName.includes(w))) {
        return true;
      }
      return false;
    })
    .slice(0, 5)
    .map((o) => {
      const fin = canViewFinancials ? calculateOrderFinancials(o) : undefined;
      return {
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        clientPhone: o.clientPhone || undefined,
        garmentType:
          o.garmentType ||
          o.thobeModelName ||
          (isYalakOrder(o)
            ? 'يلق'
            : isSuitOrder(o)
            ? 'بدلة رجالية'
            : isShirtOrder(o)
            ? 'قميص رجالي'
            : isPantsOrder(o)
            ? 'بنطال رجالي'
            : 'ثوب'),
        fabricDetails: o.inventoryFabricName || o.fabricDetails || 'غير محدد',
        deliveryDate: o.deliveryDate?.slice(0, 10) || '',
        fittingDate: o.fittingDate?.slice(0, 10) || undefined,
        statusLabel: ORDER_STATUS_AR[o.status] || o.status,
        isUrgent: Boolean(o.isUrgent),
        designSummary: formatOrderDesignSummary(o),
        measurementsSummary: formatMeasurementsBrief(o, measurementUnit),
        totalPrice: fin ? fin.totalPrice : undefined,
        paidPrice: fin ? fin.totalPaid : undefined,
        remainingPrice: fin ? fin.remainingPrice : undefined,
      };
    });

  const matchedClientSet = scopedClients
    .filter((c) => {
      const cName = normalizeSearchToken(c.name || '');
      const phone = String(c.phone || '').replace(/\D/g, '');
      if (phone && digitsMatches.some((d) => d.length >= 4 && phone.includes(d))) {
        return true;
      }
      return Boolean(cName && promptWords.some((w) => w.length >= 3 && cName.includes(w)));
    })
    .slice(0, 4);

  const ordersByClientKey = new Map<string, Order[]>();
  if (matchedClientSet.length > 0) {
    const wantedIds = new Set(matchedClientSet.map((c) => c.id));
    const wantedNames = new Set(matchedClientSet.map((c) => c.name));
    for (const o of scopedOrders) {
      if (o.status === 'cancelled') continue;
      if (o.clientId && wantedIds.has(o.clientId)) {
        const key = `id:${o.clientId}`;
        const list = ordersByClientKey.get(key);
        if (list) list.push(o);
        else ordersByClientKey.set(key, [o]);
      }
      if (o.clientName && wantedNames.has(o.clientName)) {
        const key = `name:${o.clientName}`;
        const list = ordersByClientKey.get(key);
        if (list) list.push(o);
        else ordersByClientKey.set(key, [o]);
      }
    }
  }

  const matchedClients = matchedClientSet.map((c) => {
    const byId = ordersByClientKey.get(`id:${c.id}`) || [];
    const byName = ordersByClientKey.get(`name:${c.name}`) || [];
    const cOrders =
      byId.length === 0
        ? byName
        : byName.length === 0
        ? byId
        : Array.from(new Set([...byId, ...byName]));

    let remainingBalance = 0;
    let totalSpent = 0;
    if (canViewFinancials) {
      for (const o of cOrders) {
        const fin = calculateOrderFinancials(o);
        remainingBalance += fin.remainingPrice;
        totalSpent += fin.totalPrice;
      }
    }
    const measurementsSummary = formatMeasurementsBrief(c, measurementUnit);
    return {
      name: c.name,
      phone: c.phone || undefined,
      ordersCount: cOrders.length,
      remainingBalance: canViewFinancials ? Math.round(remainingBalance * 100) / 100 : undefined,
      totalSpent: canViewFinancials ? Math.round(totalSpent * 100) / 100 : undefined,
      hasMeasurements: Boolean(measurementsSummary),
      measurementsSummary,
      recentOrderNumbers: cOrders.slice(0, 4).map((o) => `#${o.orderNumber}`),
    };
  });

  const matchedFabrics = scopedFabrics
    .filter((f) => {
      const fName = normalizeSearchToken(`${f.name || ''} ${f.color || ''}`);
      return Boolean(fName && promptWords.some((w) => w.length >= 3 && fName.includes(w)));
    })
    .slice(0, 4)
    .map((f) => ({
      name: f.name,
      color: f.color || '',
      quantity: Number(f.quantity) || 0,
      threshold: typeof f.minAlertThreshold === 'number' ? f.minAlertThreshold : undefined,
      unit:
        f.unit === 'meter'
          ? 'متر'
          : f.unit === 'yard'
          ? 'ياردة'
          : f.unit === 'roll'
          ? 'طاقة'
          : 'قطعة',
      location: f.location || undefined,
      purchasePrice: canViewCost && typeof f.purchasePrice === 'number' ? f.purchasePrice : undefined,
    }));

  if (matchedOrders.length === 0 && matchedClients.length === 0 && matchedFabrics.length === 0) {
    return undefined;
  }

  return {
    orders: matchedOrders.length > 0 ? matchedOrders : undefined,
    clients: matchedClients.length > 0 ? matchedClients : undefined,
    fabrics: matchedFabrics.length > 0 ? matchedFabrics : undefined,
  };
}

async function compressImageFileToAttachment(file: File): Promise<AssistantAttachment | null> {
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const targetMime: AssistantAttachment['mimeType'] = allowedTypes.has(file.type)
    ? (file.type as AssistantAttachment['mimeType'])
    : 'image/jpeg';

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const resultUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!resultUrl) {
        resolve(null);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            mimeType: targetMime,
            dataUrl: resultUrl,
            name: file.name,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime: AssistantAttachment['mimeType'] =
          targetMime === 'image/png' && file.size < 450_000 ? 'image/png' : 'image/jpeg';
        const compressedUrl = canvas.toDataURL(outputMime, 0.85);
        resolve({
          id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          mimeType: outputMime,
          dataUrl: compressedUrl,
          name: file.name,
        });
      };
      img.src = resultUrl;
    };
    reader.readAsDataURL(file);
  });
}

function buildContextInspectionSteps(
  analytics: AssistantScopedAnalytics,
  matched: ReturnType<typeof buildMatchedQueryContext>,
  canViewFinancials: boolean,
  attachmentsCount = 0
): string[] {
  const steps: string[] = [
    `فحص سجل الطلبات (${analytics.operations.activeOrdersCount} قيد العمل، ${analytics.operations.overdueOrdersCount} متأخرة)`,
    `مراجعة مخزون الأقمشة (${analytics.inventory.totalFabricItems} صنف، ${analytics.inventory.lowStockCount} نواقص)`,
  ];
  if (canViewFinancials && analytics.financials) {
    steps.push(
      `تدقيق التحصيل والذمم (نسبة التحصيل ${analytics.financials.allTime.collectionRate}%)`
    );
  }
  if (attachmentsCount > 0) {
    steps.push(`تحليل بصري لـ ${attachmentsCount} ${attachmentsCount === 1 ? 'صورة مرفقة' : 'صور مرفقة'}`);
  }
  if (matched?.orders?.length) {
    steps.push(`مطابقة مباشرة لـ ${matched.orders.length} طلب مرتبط بالسؤال (بالمقاسات والتفصيل)`);
  }
  if (matched?.clients?.length) {
    steps.push(`استرجاع ملف ${matched.clients.length} عميل مطابق ومقاساته`);
  }
  if (matched?.fabrics?.length) {
    steps.push(`فحص ${matched.fabrics.length} صنف قماش مذكور`);
  }
  return steps;
}

// Rich explanation & markdown blocks live in ./assistant/AssistantContentRenderer.tsx

interface UserMessageBubbleProps {
  msgId: string;
  content: string;
  attachments?: AssistantAttachment[];
  timestamp?: string;
  userInitial: string;
  isStreaming: boolean;
  onEditResend: (msgId: string, updatedText: string) => void;
}

const UserMessageBubble = React.memo<UserMessageBubbleProps>(
  ({ msgId, content, attachments, timestamp, userInitial, isStreaming, onEditResend }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [draft, setDraft] = useState(content);
    const [copied, setCopied] = useState(false);
    const copyTimerRef = useRef<number | null>(null);

    useEffect(() => {
      setDraft(content);
    }, [content]);

    useEffect(() => {
      return () => {
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
      };
    }, []);

    const handleCopy = async () => {
      const ok = await copyTextToClipboard(content);
      if (!ok) return;
      setCopied(true);
      playAtelierSound('pop');
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1600);
    };

    const handleCommitEdit = () => {
      const cleaned = draft.trim();
      if (!cleaned) return;
      setIsEditing(false);
      onEditResend(msgId, cleaned);
    };

    if (isEditing) {
      return (
        <div className="w-full rounded-2xl border border-[#A8531B] dark:border-[#C4A265] bg-[#FBF7EE] dark:bg-[#14222B] p-3.5 space-y-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleCommitEdit();
              } else if (e.key === 'Escape') {
                setIsEditing(false);
                setDraft(content);
              }
            }}
            rows={3}
            autoFocus
            className="assistant-composer-textarea w-full bg-transparent border-0 outline-none resize-none text-[16px] sm:text-[15px] text-[#141F26] dark:text-[#EEF3F6] leading-relaxed"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setDraft(content);
              }}
              className="min-h-[40px] sm:min-h-[32px] px-3.5 py-1.5 rounded-xl sm:rounded-lg text-xs font-semibold text-[#554C40] dark:text-[#9AB0BC] hover:bg-[#EAE0CE] dark:hover:bg-[#1E2E38] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleCommitEdit}
              disabled={!draft.trim()}
              className="min-h-[40px] sm:min-h-[32px] px-4 py-1.5 rounded-xl sm:rounded-lg text-xs font-bold bg-[#806237] hover:bg-[#6D522C] text-white disabled:opacity-50 cursor-pointer"
            >
              حفظ وإعادة الإرسال
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="ai-message-reveal group flex flex-col items-end gap-1.5">
        <div className="flex items-start gap-2.5 max-w-[90%] sm:max-w-[78%]">
          <div className="space-y-2 min-w-0">
            {attachments && attachments.length > 0 && (
              <div className="flex flex-wrap justify-end gap-2">
                {attachments.map((att) => (
                  <img
                    key={att.id}
                    src={att.dataUrl}
                    alt={att.name || 'صورة مرفقة للتحليل'}
                    referrerPolicy="no-referrer"
                    className="max-h-44 max-w-[220px] rounded-xl object-cover border border-[#D4C5AC] dark:border-[#2A3B47] shadow-xs"
                  />
                ))}
              </div>
            )}
            {content && (
              <div className="px-4 py-3 rounded-2xl bg-[#E7DCC7] dark:bg-[#1A2D36] border border-[#D3C3A7] dark:border-[#28404B] text-[#141F26] dark:text-[#F0F5F8] text-[15px] font-medium leading-[1.8] whitespace-pre-wrap [overflow-wrap:anywhere] break-words">
                {content}
              </div>
            )}
          </div>
          <div
            aria-hidden="true"
            className="w-7 h-7 rounded-full bg-[#154A52] dark:bg-[#226771] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-1 select-none"
          >
            {userInitial}
          </div>
        </div>

        <div className="flex items-center gap-1 px-9 sm:px-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {timestamp && (
            <span className="text-[11px] text-[#665C4E] dark:text-[#8699A5] tabular-nums ml-1">
              {timestamp}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1 min-h-[36px] min-w-[36px] sm:min-h-[26px] sm:min-w-0 px-2 py-1 rounded-lg text-[11px] font-medium text-[#5A5145] dark:text-[#8EA1AD] hover:text-[#141F26] dark:hover:text-white hover:bg-[#E7DCC7] dark:hover:bg-[#1B2B34] cursor-pointer"
            title="نسخ السؤال"
            aria-label="نسخ السؤال"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-[#14643E] dark:text-[#74C9A1]" />
            ) : (
              <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
            )}
          </button>
          {!isStreaming && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-[26px] px-2.5 sm:px-2 py-1 rounded-lg text-[11.5px] sm:text-[11px] font-medium text-[#5A5145] dark:text-[#8EA1AD] hover:text-[#141F26] dark:hover:text-white hover:bg-[#E7DCC7] dark:hover:bg-[#1B2B34] cursor-pointer"
              title="تعديل السؤال وإعادة الإرسال"
            >
              <Pencil className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              <span>تعديل</span>
            </button>
          )}
        </div>
      </div>
    );
  }
);

const FOCUS_LABELS: Record<AssistantFocusMode, string> = {
  general: 'شامل',
  tailor: 'كبير الخياطين',
  financial: 'المالية والتحصيل',
  client_care: 'علاقات العملاء',
};

const ACTION_CARD_META: Record<
  AssistantExecutableAction['type'],
  { badge: string; icon: React.FC<{ className?: string }> }
> = {
  UPDATE_ORDER_STATUS: { badge: 'تحديث مرحلة', icon: Layers },
  TOGGLE_ORDER_URGENT: { badge: 'أولوية عاجلة', icon: Zap },
  RECORD_ORDER_PAYMENT: { badge: 'تحصيل دفعة', icon: Wallet },
  UPDATE_ORDER_NOTES: { badge: 'ملاحظة طلب', icon: Pencil },
  ADJUST_FABRIC_STOCK: { badge: 'تعديل مخزون', icon: Package },
  ADD_WORKSHOP_EXPENSE: { badge: 'قيد مصروف', icon: Receipt },
  CREATE_CLIENT: { badge: 'عميل جديد', icon: UserPlus },
  PREPARE_ORDER_DRAFT: { badge: 'مسودة طلب للمراجعة', icon: ClipboardCheck },
  START_GUIDE: { badge: 'إرشاد تفاعلي', icon: Compass },
};

const ExecutableActionsPanel: React.FC<{
  msgId: string;
  executableActions: AssistantExecutableAction[];
  onExecuteAction?: (msgId: string, actionId: string) => Promise<void>;
  onDismissAction?: (msgId: string, actionId: string) => void;
  onExecuteAllActions?: (msgId: string) => Promise<void>;
}> = React.memo(
  ({ msgId, executableActions, onExecuteAction, onDismissAction, onExecuteAllActions }) => {
    const [busyId, setBusyId] = useState<string | null>(null);
    const [isRunningAll, setIsRunningAll] = useState(false);

    if (!executableActions || executableActions.length === 0) return null;

    const pendingActions = executableActions.filter(
      (a) => !a.status || a.status === 'pending' || a.status === 'error'
    );

    const handleRunSingle = async (actionId: string) => {
      if (!onExecuteAction || busyId || isRunningAll) return;
      setBusyId(actionId);
      try {
        await onExecuteAction(msgId, actionId);
      } finally {
        setBusyId(null);
      }
    };

    const handleRunAll = async () => {
      if (!onExecuteAllActions || isRunningAll || busyId) return;
      setIsRunningAll(true);
      try {
        await onExecuteAllActions(msgId);
      } finally {
        setIsRunningAll(false);
      }
    };

    return (
      <div className="mt-4 rounded-2xl border border-[#C6B99E] dark:border-[#264149] bg-[#F5EEDF] dark:bg-[#13222A] overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#ECE2CE] dark:bg-[#172832] border-b border-[#D8C8AE] dark:border-[#233A42]">
          <div className="flex items-center gap-2 text-xs font-bold text-[#154A52] dark:text-[#9FD0D7]">
            <Sparkles className="w-3.5 h-3.5 text-[#A8531B] dark:text-[#E5944D] shrink-0" />
            <span>إجراءات مقترحة للتنفيذ</span>
            <span className="text-[11px] font-medium text-[#5A5145] dark:text-[#8EA1AD] tabular-nums">
              ({executableActions.length})
            </span>
          </div>
          {pendingActions.length >= 2 && onExecuteAllActions && (
            <button
              type="button"
              disabled={isRunningAll || Boolean(busyId)}
              onClick={handleRunAll}
              className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-xl sm:rounded-lg bg-[#154A52] hover:bg-[#103A41] text-white text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{isRunningAll ? 'جاري التنفيذ...' : `تنفيذ الكل (${pendingActions.length})`}</span>
            </button>
          )}
        </div>

        <div className="p-3 space-y-2.5">
          {executableActions.map((act) => {
            const meta = ACTION_CARD_META[act.type] || { badge: 'إجراء', icon: Sparkles };
            const IconComp = meta.icon;
            const isExecuted = act.status === 'executed';
            const isDismissed = act.status === 'dismissed';
            const isError = act.status === 'error';
            const isBusy = busyId === act.id || isRunningAll;

            return (
              <div
                key={act.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isExecuted
                    ? 'bg-[#EDF5F0] dark:bg-[#12221B] border-[#A9D1BA] dark:border-[#244A37]'
                    : isDismissed
                    ? 'bg-[#EFE7D8] dark:bg-[#141D23] border-[#D8CBB4] dark:border-[#23303A] opacity-70'
                    : isError
                    ? 'bg-[#FAECEE] dark:bg-[#28171B] border-[#DFB2BA] dark:border-[#5D2E36]'
                    : 'bg-[#FBF7EE] dark:bg-[#16242D] border-[#D6C7AE] dark:border-[#283945]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isExecuted
                          ? 'bg-[#14643E]/12 text-[#14643E] dark:text-[#74C9A1]'
                          : 'bg-[#154A52]/10 dark:bg-[#E5944D]/15 text-[#154A52] dark:text-[#E5944D]'
                      }`}
                    >
                      {isExecuted ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : isError ? (
                        <AlertCircle className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
                      ) : (
                        <IconComp className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-bold text-[#141F26] dark:text-[#EEF3F6]">
                          {act.title}
                        </span>
                        <span className="text-[11px] font-medium text-[#665C4E] dark:text-[#96A8B3]">
                          · {meta.badge}
                        </span>
                      </div>
                      <p className="text-xs text-[#4C443A] dark:text-[#9AB0BC] leading-relaxed">
                        {act.summary}
                      </p>
                      {act.resultMessage && (
                        <p
                          className={`text-[11.5px] font-semibold pt-1 ${
                            isExecuted
                              ? 'text-[#14643E] dark:text-[#74C9A1]'
                              : 'text-[#B91C1C] dark:text-[#F87171]'
                          }`}
                        >
                          {act.resultMessage}
                        </p>
                      )}
                    </div>
                  </div>

                  {!isExecuted && !isDismissed && (
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {onDismissAction && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDismissAction(msgId, act.id)}
                          className="min-h-[42px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl border border-[#D4C5AC] dark:border-[#2A3944] text-xs font-semibold text-[#4C443A] dark:text-[#9AB0BC] hover:bg-[#EFE6D5] dark:hover:bg-[#1E2E38] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          تجاهل
                        </button>
                      )}
                      {onExecuteAction && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRunSingle(act.id)}
                          className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-4 py-1.5 rounded-xl bg-[#806237] hover:bg-[#6D522C] text-white text-xs font-bold shadow-xs disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{isBusy ? 'جاري التنفيذ...' : isError ? 'إعادة المحاولة' : 'تنفيذ الآن'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {isExecuted && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#14643E] dark:text-[#74C9A1] shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>تم التطبيق</span>
                    </span>
                  )}
                  {isDismissed && (
                    <span className="text-[11px] font-semibold text-[#665C4E] dark:text-[#7E929E] shrink-0">
                      تم التجاهل
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

interface AssistantMessageBubbleProps {
  msg: ExtendedAssistantMessage;
  isLastMessage: boolean;
  isCurrentlyStreaming: boolean;
  showThinkingState: boolean;
  toolStatusLabel?: string | null;
  responseMode: AssistantResponseMode;
  isCopied: boolean;
  isSpeaking: boolean;
  supportsSpeechOutput: boolean;
  onRetry: (prompt: string) => void;
  onRestoreToComposer?: (prompt: string) => void;
  onRegenerate: () => void;
  onReauth?: () => void;
  onActionClick: (action: AssistantAction) => void;
  onExecuteActionCard?: (msgId: string, actionId: string) => Promise<void>;
  onDismissActionCard?: (msgId: string, actionId: string) => void;
  onExecuteAllActionCards?: (msgId: string) => Promise<void>;
  onCopy: (id: string, content: string) => void;
  onToggleSpeak: (id: string, content: string) => void;
  onSendFollowUp: (prompt: string) => void;
  onOpenWhatsAppDirect?: () => void;
}

const AssistantMessageBubble = React.memo<AssistantMessageBubbleProps>(
  ({
    msg,
    isLastMessage,
    isCurrentlyStreaming,
    showThinkingState,
    toolStatusLabel,
    responseMode,
    isCopied,
    isSpeaking,
    supportsSpeechOutput,
    onRetry,
    onRestoreToComposer,
    onRegenerate,
    onReauth,
    onActionClick,
    onExecuteActionCard,
    onDismissActionCard,
    onExecuteAllActionCards,
    onCopy,
    onToggleSpeak,
    onSendFollowUp,
    onOpenWhatsAppDirect,
  }) => {
    const activeMode = msg.mode || responseMode;
    const isThinkingPhase = Boolean(isCurrentlyStreaming && showThinkingState && !msg.content);
    const focusTitle = msg.focus && msg.focus !== 'general' ? FOCUS_LABELS[msg.focus] : null;

    return (
      <article className="ai-message-reveal space-y-2.5">
        {/* Author Header Row */}
        <div className="flex items-center gap-2.5">
          <div className="relative w-7 h-7 rounded-lg bg-[#CC7233]/14 dark:bg-[#E5944D]/15 border border-[#A8531B]/30 dark:border-[#E5944D]/30 flex items-center justify-center shrink-0 text-[#A8531B] dark:text-[#E5944D]">
            {isCurrentlyStreaming && (
              <span
                aria-hidden="true"
                className="ai-thinking-halo absolute inset-0 rounded-lg border border-[#A8531B]/45 dark:border-[#E5944D]/45 pointer-events-none"
              />
            )}
            <GhorzahAiMark className="w-4 h-4 relative z-10" spinning={isCurrentlyStreaming} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A5145] dark:text-[#96A8B3] min-w-0">
            <span className="font-bold text-[#141F26] dark:text-[#F0F5F8]">غُرزة الذكي</span>
            {activeMode === 'deep' && (
              <>
                <span aria-hidden="true">·</span>
                <span>تحليل عميق</span>
              </>
            )}
            {focusTitle && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#154A52] dark:text-[#8AC0C7] font-semibold">{focusTitle}</span>
              </>
            )}
            {msg.timestamp && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums opacity-80">{msg.timestamp}</span>
              </>
            )}
          </div>
        </div>

        {/* Editorial Reading Stream */}
        <div
          className={`pr-0 sm:pr-9 min-w-0 [overflow-wrap:anywhere] break-words ${
            msg.isError
              ? 'rounded-2xl p-4 bg-[#FCF0F2] dark:bg-[#28171B] border border-[#E2B4BC] dark:border-[#5D2E36]'
              : ''
          }`}
        >
          {!msg.isError && (
            <ThinkingAccordion
              isThinking={isThinkingPhase}
              responseMode={activeMode}
              durationSec={msg.thinkingDurationSec}
              steps={msg.thinkingSteps}
              toolStatusLabel={isCurrentlyStreaming ? toolStatusLabel : null}
            />
          )}

          <FormattedAssistantContent
            content={msg.content}
            isCurrentStreaming={isCurrentlyStreaming}
            onOpenWhatsApp={onOpenWhatsAppDirect}
          />

          {!isCurrentlyStreaming && !msg.isError && msg.executableActions && msg.executableActions.length > 0 && (
            <ExecutableActionsPanel
              msgId={msg.id}
              executableActions={msg.executableActions}
              onExecuteAction={onExecuteActionCard}
              onDismissAction={onDismissActionCard}
              onExecuteAllActions={onExecuteAllActionCards}
            />
          )}

          {!isCurrentlyStreaming &&
            (msg.actions?.length || msg.followUps?.length || msg.content || msg.isError) && (
              <div className="mt-4 pt-3 border-t border-[#DFD2BC] dark:border-[#21313B] space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex flex-wrap gap-2">
                    {msg.isError && msg.needsReauth && onReauth && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={onReauth}
                        leftIcon={<LogIn className="w-3.5 h-3.5" />}
                      >
                        تجديد تسجيل الدخول
                      </Button>
                    )}

                    {msg.isError && msg.retryPrompt && (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => onRetry(msg.retryPrompt!)}
                          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                        >
                          إعادة المحاولة
                        </Button>
                        {onRestoreToComposer && (
                          <button
                            type="button"
                            onClick={() => onRestoreToComposer(msg.retryPrompt!)}
                            className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl border border-[#D4C5AC] dark:border-[#30434E] bg-[#FBF7EE] dark:bg-[#17252E] hover:bg-[#EFE6D5] dark:hover:bg-[#1E2E39] text-xs font-semibold text-[#3A332A] dark:text-[#D5DFE6] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل السؤال</span>
                          </button>
                        )}
                      </>
                    )}

                    {msg.actions?.map((act, aIdx) => {
                      const isGuideAction = act.type === 'START_GUIDE';
                      const isDirectOrderAction =
                        act.type === 'OPEN_ORDER' ||
                        act.type === 'OPEN_QUICK_POS' ||
                        act.type === 'OPEN_WHATSAPP';
                      return (
                        <button
                          key={aIdx}
                          type="button"
                          onClick={() => onActionClick(act)}
                          className={`inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            isGuideAction
                              ? 'bg-[#FCF2EA] dark:bg-[#291E15] hover:bg-[#826438] hover:text-white border-[#E5944D]/65 dark:border-[#E5944D]/45 text-[#9E4F1B] dark:text-[#F0B173]'
                              : isDirectOrderAction
                              ? 'bg-[#E3EEF0] dark:bg-[#182D34] hover:bg-[#154A52] hover:text-white border-[#B4CDD1] dark:border-[#2A4850] text-[#154A52] dark:text-[#9FD0D7]'
                              : 'bg-[#FBF7EE] dark:bg-[#15232C] hover:bg-[#154A52] hover:text-white border-[#D4C5AC] dark:border-[#273842] text-[#1B252D] dark:text-[#D5DFE6]'
                          }`}
                        >
                          {isGuideAction && <Compass className="w-3.5 h-3.5 shrink-0" />}
                          {isDirectOrderAction && <ExternalLink className="w-3 h-3 shrink-0" />}
                          <span>{act.label}</span>
                          {!isDirectOrderAction && !isGuideAction && <ArrowLeft className="w-3.5 h-3.5 opacity-70" />}
                        </button>
                      );
                    })}
                  </div>

                  {msg.content && !msg.isError && (
                    <div className="flex items-center gap-1 shrink-0">
                      {supportsSpeechOutput && (
                        <button
                          type="button"
                          onClick={() => onToggleSpeak(msg.id, msg.content)}
                          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-0 px-2.5 py-1.5 rounded-xl sm:rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            isSpeaking
                              ? 'bg-[#CC7233]/15 text-[#A8531B] dark:text-[#E5944D]'
                              : 'text-[#5A5145] hover:text-[#141F26] dark:text-[#91A4B0] dark:hover:text-white hover:bg-[#E7DCC7] dark:hover:bg-[#1B2A34]'
                          }`}
                          title={isSpeaking ? 'إيقاف القراءة الصوتية' : 'استماع للرد صوتياً'}
                          aria-label={isSpeaking ? 'إيقاف القراءة الصوتية' : 'استماع للرد صوتياً'}
                        >
                          {isSpeaking ? (
                            <>
                              <Square className="w-3.5 h-3.5 sm:w-3 sm:h-3 fill-current" />
                              <span>إيقاف</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              <span className="hidden sm:inline">استماع</span>
                            </>
                          )}
                        </button>
                      )}
                      {isLastMessage && (
                        <button
                          type="button"
                          onClick={onRegenerate}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-0 px-2.5 py-1.5 rounded-xl sm:rounded-lg text-xs font-medium text-[#5A5145] hover:text-[#141F26] dark:text-[#91A4B0] dark:hover:text-white hover:bg-[#E7DCC7] dark:hover:bg-[#1B2A34] transition-colors cursor-pointer"
                          title="إعادة صياغة الرد"
                          aria-label="إعادة صياغة الرد"
                        >
                          <RefreshCw className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                          <span className="hidden sm:inline">إعادة التوليد</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCopy(msg.id, msg.content)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[32px] px-3 sm:px-2.5 py-1.5 rounded-xl sm:rounded-lg text-xs font-semibold text-[#4C443A] hover:text-[#141F26] dark:text-[#A4B7C2] dark:hover:text-white hover:bg-[#E7DCC7] dark:hover:bg-[#1B2A34] transition-colors cursor-pointer"
                        title="نسخ الرد"
                        aria-label="نسخ الرد"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#14643E] dark:text-[#74C9A1]" />
                            <span className="text-[#14643E] dark:text-[#74C9A1]">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            <span>نسخ</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {isLastMessage && msg.followUps && msg.followUps.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[11.5px] font-semibold text-[#5A5145] dark:text-[#8EA1AD]">
                      متابعة:
                    </span>
                    {msg.followUps.map((fu, fIdx) => (
                      <button
                        key={fIdx}
                        type="button"
                        onClick={() => onSendFollowUp(fu.prompt)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#EFE6D5] dark:bg-[#16242D] hover:bg-[#FBF7EE] dark:hover:bg-[#1E2E39] border border-[#D4C5AC] dark:border-[#273842] text-xs font-medium text-[#1B252D] dark:text-[#CBE0E8] transition-colors cursor-pointer"
                      >
                        <CornerDownLeft className="w-3.5 h-3.5 sm:w-3 sm:h-3 opacity-65 shrink-0" />
                        <span>{fu.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
        </div>
      </article>
    );
  }
);

interface AssistantComposerProps {
  isOpen: boolean;
  isStreaming: boolean;
  responseMode: AssistantResponseMode;
  focusMode: AssistantFocusMode;
  canViewFinancials: boolean;
  pendingAttachments: AssistantAttachment[];
  slashCommands: SlashCommandItem[];
  onChangeMode: (mode: AssistantResponseMode) => void;
  onChangeFocus: (focus: AssistantFocusMode) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: (text: string, overrideMode?: AssistantResponseMode) => void;
  onStop: () => void;
  onInputFocus?: () => void;
  restoredDraft?: { id: number; text: string; force?: boolean; clearIfMatches?: string } | null;
  centered?: boolean;
  focusTrigger?: number;
}

const AssistantComposer = React.memo<AssistantComposerProps>(
  ({
    isOpen,
    isStreaming,
    responseMode,
    focusMode,
    canViewFinancials,
    pendingAttachments,
    slashCommands,
    onChangeMode,
    onChangeFocus,
    onAddFiles,
    onRemoveAttachment,
    onSend,
    onStop,
    onInputFocus,
    restoredDraft,
    centered = false,
    focusTrigger = 0,
  }) => {
    const [inputText, setInputText] = useState('');
    const [isListeningVoice, setIsListeningVoice] = useState(false);
    const [showSlashMenu, setShowSlashMenu] = useState(false);
    const [showLensMenu, setShowLensMenu] = useState(false);
    const [activeSlashIdx, setActiveSlashIdx] = useState(0);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const lensMenuRef = useRef<HTMLDivElement>(null);
    const speechRecRef = useRef<any>(null);
    const lastRestoredIdRef = useRef<number>(0);

    // Restore failed prompt safely without overwriting newer text the user typed
    useEffect(() => {
      if (!restoredDraft || restoredDraft.id === lastRestoredIdRef.current) return;
      lastRestoredIdRef.current = restoredDraft.id;
      setInputText((prev) => {
        if (restoredDraft.clearIfMatches !== undefined) {
          return prev.trim() === restoredDraft.clearIfMatches.trim() ? '' : prev;
        }
        if (restoredDraft.force || prev.trim().length === 0) {
          return restoredDraft.text;
        }
        return prev;
      });
      if (restoredDraft.force) {
        requestAnimationFrame(() => {
          inputRef.current?.focus();
        });
      }
    }, [restoredDraft]);

    const focusOptions = useMemo(
      () =>
        [
          {
            id: 'general' as AssistantFocusMode,
            label: 'شامل',
            hint: 'نظرة عامة على المشغل والبيانات',
            icon: Compass,
          },
          {
            id: 'tailor' as AssistantFocusMode,
            label: 'كبير الخياطين',
            hint: 'المقاسات والقص وجودة الإنتاج',
            icon: Scissors,
          },
          ...(canViewFinancials
            ? [
                {
                  id: 'financial' as AssistantFocusMode,
                  label: 'المالية',
                  hint: 'المبيعات والذمم والتحصيل',
                  icon: Wallet,
                },
              ]
            : []),
          {
            id: 'client_care' as AssistantFocusMode,
            label: 'العملاء',
            hint: 'رسائل الواتساب ومتابعة الاستلام',
            icon: UserCheck,
          },
        ] as const,
      [canViewFinancials]
    );

    const activeFocusOption = useMemo(
      () => focusOptions.find((o) => o.id === focusMode) || focusOptions[0],
      [focusOptions, focusMode]
    );

    useEffect(() => {
      if (!showLensMenu) return;
      const onDocClick = (e: MouseEvent | TouchEvent) => {
        if (lensMenuRef.current && !lensMenuRef.current.contains(e.target as Node)) {
          setShowLensMenu(false);
        }
      };
      document.addEventListener('mousedown', onDocClick);
      document.addEventListener('touchstart', onDocClick);
      return () => {
        document.removeEventListener('mousedown', onDocClick);
        document.removeEventListener('touchstart', onDocClick);
      };
    }, [showLensMenu]);

    const supportsSpeechRecognition = useMemo(() => {
      if (typeof window === 'undefined') return false;
      return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    }, []);

    const filteredCommands = useMemo(() => {
      const trimmed = inputText.trim();
      if (!trimmed.startsWith('/')) return slashCommands;
      const query = trimmed.slice(1).toLowerCase();
      if (!query) return slashCommands;
      return slashCommands.filter(
        (c) =>
          c.command.toLowerCase().includes(query) ||
          c.title.toLowerCase().includes(query) ||
          c.description.toLowerCase().includes(query)
      );
    }, [inputText, slashCommands]);

    useEffect(() => {
      if (!isOpen) {
        if (speechRecRef.current) {
          try {
            speechRecRef.current.stop();
          } catch {}
          setIsListeningVoice(false);
        }
        setShowSlashMenu(false);
        setShowLensMenu(false);
        return;
      }
      // Auto-focus only on desktop/tablet viewports so mobile doesn't pop the virtual keyboard uninvited
      if (typeof window !== 'undefined' && !window.matchMedia('(min-width: 640px)').matches) {
        return;
      }
      const raf = requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }, [isOpen, focusTrigger, centered]);

    useEffect(() => {
      const el = inputRef.current;
      if (!el) return;
      el.style.height = 'auto';
      if (el.scrollHeight > 0) {
        const minH = centered ? 48 : 28;
        el.style.height = `${Math.max(minH, Math.min(el.scrollHeight, 148))}px`;
      } else {
        el.style.height = '';
      }
    }, [inputText, centered]);

    useEffect(() => {
      setActiveSlashIdx(0);
    }, [filteredCommands.length]);

    const handleTextChange = (val: string) => {
      setInputText(val);
      if (val.startsWith('/') && !val.includes('\n') && !val.includes(' ')) {
        setShowSlashMenu(true);
      } else if (showSlashMenu && !val.startsWith('/')) {
        setShowSlashMenu(false);
      }
    };

    const handleSelectSlashCommand = useCallback(
      (cmd: SlashCommandItem) => {
        playAtelierSound('pop');
        setShowSlashMenu(false);
        setInputText('');
        if (cmd.mode) {
          onChangeMode(cmd.mode);
        }
        onSend(cmd.prompt, cmd.mode);
      },
      [onChangeMode, onSend]
    );

    const handleToggleVoiceInput = useCallback(() => {
      if (!supportsSpeechRecognition) return;
      playAtelierSound('pop');

      if (isListeningVoice && speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {}
        setIsListeningVoice(false);
        return;
      }

      try {
        const SpeechRec =
          (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const recognition = new SpeechRec();
        recognition.lang = 'ar-SA';
        recognition.interimResults = true;
        recognition.continuous = false;

        const baseText = inputText.trim();
        recognition.onstart = () => setIsListeningVoice(true);
        recognition.onresult = (event: any) => {
          let transcript = '';
          for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          const combined = baseText ? `${baseText} ${transcript.trim()}` : transcript.trim();
          setInputText(combined);
        };
        recognition.onerror = () => setIsListeningVoice(false);
        recognition.onend = () => setIsListeningVoice(false);

        speechRecRef.current = recognition;
        recognition.start();
      } catch {
        setIsListeningVoice(false);
      }
    }, [supportsSpeechRecognition, isListeningVoice, inputText]);

    const canSend = Boolean(inputText.trim() || pendingAttachments.length > 0);

    const triggerSend = useCallback(() => {
      const trimmed = inputText.trim();
      if (!trimmed && pendingAttachments.length === 0) return;
      const prompt = trimmed || 'حلل الصورة المرفقة بدقة واقترح الخطوة الأنسب للمشغل.';
      if (speechRecRef.current && isListeningVoice) {
        try {
          speechRecRef.current.stop();
        } catch {}
        setIsListeningVoice(false);
      }
      setShowSlashMenu(false);
      setInputText('');
      onSend(prompt);
    }, [inputText, pendingAttachments.length, isListeningVoice, onSend]);

    const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedImages: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) pastedImages.push(f);
        }
      }
      if (pastedImages.length > 0) {
        e.preventDefault();
        onAddFiles(pastedImages);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (showSlashMenu && filteredCommands.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveSlashIdx((prev) => (prev + 1) % filteredCommands.length);
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveSlashIdx((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowSlashMenu(false);
          return;
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSelectSlashCommand(filteredCommands[activeSlashIdx]);
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        triggerSend();
      }
    };

    const composerCard = (
      <div className="relative w-full">
        {showSlashMenu && filteredCommands.length > 0 && (
          <div className="absolute bottom-full right-0 left-0 mb-2 z-30 rounded-2xl border border-[#D4C5AC] dark:border-[#2A3B46] bg-[#FBF7EE] dark:bg-[#14222B] shadow-xl overflow-hidden animate-in slide-in-from-top-1 duration-150">
            <div className="px-3.5 py-2.5 border-b border-[#E3D6C0] dark:border-[#21313B] bg-[#EFE6D5] dark:bg-[#182832] flex items-center justify-between text-xs font-semibold text-[#4C443A] dark:text-[#96A8B3]">
              <span>اختصارات سريعة</span>
              <button
                type="button"
                onClick={() => setShowSlashMenu(false)}
                className="min-h-[32px] px-2 hover:text-[#141F26] dark:hover:text-white cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
              {filteredCommands.map((cmd, idx) => (
                <button
                  key={cmd.command}
                  type="button"
                  onClick={() => handleSelectSlashCommand(cmd)}
                  className={`w-full flex items-center justify-between gap-3 min-h-[44px] px-3 py-2.5 rounded-xl text-right transition-colors cursor-pointer ${
                    idx === activeSlashIdx
                      ? 'bg-[#EAE0CE] dark:bg-[#1E2F3A] text-[#141F26] dark:text-white'
                      : 'hover:bg-[#F3EBDC] dark:hover:bg-[#192832] text-[#26201A] dark:text-[#DCE4EA]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{cmd.title}</div>
                    <div className="text-[11px] text-[#5C5347] dark:text-[#8EA1AD] truncate mt-0.5">
                      {cmd.description}
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className="font-mono text-[11px] font-semibold text-[#A8531B] dark:text-[#E5944D] shrink-0"
                  >
                    /{cmd.command}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-[#FBF7EE] dark:bg-[#14222B] border border-[#D4C5AC] dark:border-[#293B47] shadow-[0_8px_24px_-8px_rgba(20,31,38,0.10)] dark:shadow-[0_6px_24px_-6px_rgba(0,0,0,0.45)] focus-within:border-[#B55B1E] dark:focus-within:border-[#E5944D] transition-colors">
          {pendingAttachments.length > 0 && (
            <div className="px-4 pt-3 pb-1 flex flex-wrap items-center gap-2.5">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="relative group rounded-xl overflow-hidden border border-[#D4C5AC] dark:border-[#2A3B46] bg-[#EFE6D5] dark:bg-[#0F1B23]"
                >
                  <img
                    src={att.dataUrl}
                    alt={att.name || 'صورة مرفقة'}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 object-cover block"
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    className="absolute top-1 left-1 w-6 h-6 rounded-full bg-[#0B1419]/85 hover:bg-[#C44B5C] text-white flex items-center justify-center transition-colors cursor-pointer"
                    title="إزالة الصورة"
                    aria-label="إزالة الصورة"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <span className="text-[11px] text-[#5A5145] dark:text-[#8EA1AD]">
                تحليل بصري تلقائي للصور ({pendingAttachments.length}/2)
              </span>
            </div>
          )}

          <div
            className="px-3.5 sm:px-4 pt-3 sm:pt-3.5 pb-1.5 sm:pb-2 cursor-text"
            onClick={() => inputRef.current?.focus()}
          >
            <textarea
              ref={inputRef}
              value={inputText}
              onChange={(e) => handleTextChange(e.target.value)}
              onFocus={() => onInputFocus?.()}
              onPaste={handlePaste}
              onKeyDown={handleKeyDown}
              placeholder="اكتب سؤالك أو اطلب شرحاً، أو أرفق صورة..."
              rows={centered ? 2 : 1}
              className={`assistant-composer-textarea w-full bg-transparent border-0 outline-none resize-none text-[16px] sm:text-[15px] text-[#141F26] dark:text-[#EEF3F6] placeholder:text-[#756A5B] dark:placeholder:text-[#7B8E9B] max-h-36 leading-relaxed ${
                centered ? 'min-h-[48px]' : 'min-h-[28px]'
              }`}
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onAddFiles(e.target.files);
              }
              e.target.value = '';
            }}
          />

          {/* Mobile-First Touch-Friendly Composer Bar (zero overflow or icon crushing on 320px+) */}
          <div className="flex flex-wrap xs:flex-nowrap items-center justify-between gap-1 sm:gap-2 px-1.5 xs:px-2 sm:px-3 pb-2 sm:pb-2.5 pt-1">
            <div className="flex items-center gap-0 xs:gap-0.5 sm:gap-1 shrink-0 sm:min-w-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={pendingAttachments.length >= 2}
                className="w-9 h-9 xs:w-10 xs:h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg flex items-center justify-center text-[#554C40] dark:text-[#91A4B0] hover:bg-[#EFE6D5] dark:hover:bg-[#1D2C36] hover:text-[#141F26] dark:hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                title="إرفاق صورة للتحليل (بحد أقصى 2)"
                aria-label="إرفاق صورة للتحليل"
              >
                <ImagePlus className="w-[18px] h-[18px] sm:w-4 sm:h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playAtelierSound('modeSwitch');
                  setShowLensMenu(false);
                  setShowSlashMenu((v) => !v);
                }}
                className={`w-9 h-9 xs:w-10 xs:h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  showSlashMenu
                    ? 'bg-[#E7DCC7] dark:bg-[#1E2F3A] text-[#141F26] dark:text-white'
                    : 'text-[#554C40] dark:text-[#91A4B0] hover:bg-[#EFE6D5] dark:hover:bg-[#1D2C36] hover:text-[#141F26] dark:hover:text-white'
                }`}
                title="الاختصارات السريعة (/)"
                aria-label="الاختصارات السريعة"
              >
                <Slash className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
              </button>

              {supportsSpeechRecognition && (
                <button
                  type="button"
                  onClick={handleToggleVoiceInput}
                  className={`w-9 h-9 xs:w-10 xs:h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    isListeningVoice
                      ? 'bg-[#C44B5C] text-white'
                      : 'text-[#554C40] dark:text-[#91A4B0] hover:bg-[#EFE6D5] dark:hover:bg-[#1D2C36] hover:text-[#141F26] dark:hover:text-white'
                  }`}
                  title={isListeningVoice ? 'إيقاف الإملاء الصوتي' : 'إملاء صوتي'}
                  aria-label={isListeningVoice ? 'إيقاف الإملاء الصوتي' : 'إملاء صوتي'}
                >
                  {isListeningVoice ? (
                    <MicOff className="w-[18px] h-[18px] sm:w-4 sm:h-4 shrink-0" />
                  ) : (
                    <Mic className="w-[18px] h-[18px] sm:w-4 sm:h-4 shrink-0" />
                  )}
                </button>
              )}

              {/* Specialist Focus Popover */}
              <div ref={lensMenuRef} className="relative shrink-0 sm:min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    playAtelierSound('modeSwitch');
                    setShowSlashMenu(false);
                    setShowLensMenu((v) => !v);
                  }}
                  className={`w-9 h-9 xs:w-10 xs:h-10 sm:w-auto sm:h-8 sm:px-2.5 rounded-xl sm:rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 sm:max-w-full ${
                    focusMode !== 'general'
                      ? 'bg-[#154A52]/12 dark:bg-[#8AC0C7]/15 text-[#154A52] dark:text-[#9CD1D8] border border-[#154A52]/25 dark:border-[#8AC0C7]/25'
                      : 'text-[#554C40] dark:text-[#91A4B0] hover:bg-[#EFE6D5] dark:hover:bg-[#1D2C36] hover:text-[#141F26] dark:hover:text-white border border-transparent'
                  }`}
                  title="اختيار تخصص المساعد"
                  aria-label="اختيار تخصص المساعد"
                >
                  <activeFocusOption.icon className="w-[18px] h-[18px] sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{activeFocusOption.label}</span>
                  <ChevronDown className="hidden sm:inline-block w-3 h-3 opacity-65 shrink-0" />
                </button>

                {showLensMenu && (
                  <div className="absolute bottom-full right-0 mb-2 w-[min(16.5rem,calc(100vw-2rem))] sm:w-60 z-30 rounded-2xl border border-[#D4C5AC] dark:border-[#2A3B46] bg-[#FBF7EE] dark:bg-[#14222B] shadow-xl p-1.5 space-y-0.5 animate-in slide-in-from-top-1 duration-150">
                    {focusOptions.map((opt) => {
                      const IconComp = opt.icon;
                      const isActive = focusMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playAtelierSound('modeSwitch');
                            onChangeFocus(opt.id);
                            setShowLensMenu(false);
                          }}
                          className={`w-full flex items-start gap-2.5 min-h-[44px] sm:min-h-0 px-2.5 py-2.5 sm:py-2 rounded-xl sm:rounded-lg text-right transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#E3EEF0] dark:bg-[#182E35] text-[#154A52] dark:text-[#9FD0D7]'
                              : 'hover:bg-[#F1E8D7] dark:hover:bg-[#1A2A34] text-[#1B252D] dark:text-[#DCE4EA]'
                          }`}
                        >
                          <IconComp className="w-4 h-4 sm:w-3.5 sm:h-3.5 mt-0.5 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold leading-tight">{opt.label}</div>
                            <div className="text-[11px] text-[#5C5347] dark:text-[#8EA1AD] mt-0.5 leading-snug">
                              {opt.hint}
                            </div>
                          </div>
                          {isActive && <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {isListeningVoice && (
                <span className="hidden sm:inline text-[11px] font-semibold text-[#BD2B3F] truncate pr-1">
                  جاري الاستماع...
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 xs:gap-1.5 shrink-0">
              {/* Compact Fast / Deep Mode Toggle */}
              <div
                className="flex items-center p-0.5 rounded-xl sm:rounded-lg bg-[#EFE6D5] dark:bg-[#0F1B23] border border-[#D8C8AE] dark:border-[#243640]"
                role="group"
                aria-label="وضع استجابة المساعد"
              >
                <button
                  type="button"
                  onClick={() => {
                    playAtelierSound('modeSwitch');
                    onChangeMode('fast');
                  }}
                  className={`min-h-[34px] xs:min-h-[36px] sm:min-h-[28px] px-2 xs:px-2.5 sm:px-2 rounded-lg sm:rounded-md text-[11px] xs:text-[11.5px] sm:text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    responseMode === 'fast'
                      ? 'bg-[#FBF7EE] dark:bg-[#1B2D37] text-[#141F26] dark:text-white shadow-2xs'
                      : 'text-[#5A5145] dark:text-[#8EA1AD] hover:text-[#141F26] dark:hover:text-white'
                  }`}
                  title="استجابة سريعة للمهام والأسئلة اليومية"
                >
                  <Zap className="hidden xs:inline-block w-3 h-3 text-[#A8531B] dark:text-[#E5944D] shrink-0" />
                  <span>سريع</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playAtelierSound('modeSwitch');
                    onChangeMode('deep');
                  }}
                  className={`min-h-[34px] xs:min-h-[36px] sm:min-h-[28px] px-2 xs:px-2.5 sm:px-2 rounded-lg sm:rounded-md text-[11px] xs:text-[11.5px] sm:text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    responseMode === 'deep'
                      ? 'bg-[#FBF7EE] dark:bg-[#1B2D37] text-[#141F26] dark:text-white shadow-2xs'
                      : 'text-[#5A5145] dark:text-[#8EA1AD] hover:text-[#141F26] dark:hover:text-white'
                  }`}
                  title="تحليل متعمق للأرقام والمقارنات والشروحات"
                >
                  <Brain className="hidden xs:inline-block w-3 h-3 text-[#154A52] dark:text-[#8AC0C7] shrink-0" />
                  <span>عميق</span>
                </button>
              </div>

              {isStreaming && canSend && (
                <button
                  type="button"
                  onClick={triggerSend}
                  className="w-9 h-9 xs:w-11 xs:h-11 sm:w-8 sm:h-8 rounded-xl bg-[#806237] hover:bg-[#6D522C] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  title="إرسال وإلغاء الرد الحالي"
                  aria-label="إرسال وإلغاء الرد الحالي"
                >
                  <ArrowUp className="w-4 h-4 shrink-0" />
                </button>
              )}
              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="w-9 h-9 xs:w-11 xs:h-11 sm:w-8 sm:h-8 rounded-xl bg-[#C44B5C] hover:bg-[#A63D4C] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  title="إيقاف التوليد"
                  aria-label="إيقاف التوليد"
                >
                  <Square className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={triggerSend}
                  disabled={!canSend}
                  className={`w-9 h-9 xs:w-11 xs:h-11 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    canSend
                      ? 'bg-[#806237] hover:bg-[#6D522C] text-white cursor-pointer'
                      : 'bg-[#E7DCC7] dark:bg-[#1D2D36] text-[#8B7E6E] dark:text-[#5C707C] cursor-not-allowed'
                  }`}
                  title="إرسال"
                  aria-label="إرسال"
                >
                  <ArrowUp className="w-4 h-4 shrink-0" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );

    if (centered) {
      return composerCard;
    }

    return (
      <div className="px-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4 pt-2 bg-gradient-to-t from-[#F3EBD9] via-[#F3EBD9] to-transparent dark:from-[#0F1B23] dark:via-[#0F1B23] shrink-0">
        <div className="max-w-[760px] mx-auto">
          {composerCard}
        </div>
      </div>
    );
  }
);

export const KhayatSmartAssistantModal: React.FC<KhayatSmartAssistantModalProps> = ({
  isOpen,
  onClose,
  workshopType,
  shop,
  currentUser,
  orders = [],
  clients = [],
  fabrics = [],
  activeTab = 'dashboard',
  onNavigateTab,
  onOpenNewOrder,
  onOpenNewClient,
  onOpenDeliveryAlerts,
  onOpenWhatsAppModal,
  onOpenOrderByNumber,
  onOpenQuickPosByNumber,
  onOpenProductionBoard,
  onOpenShopProfile,
  onRequestReauth,
  onStartInteractiveGuide,
  activeGuideTitle,
  pausedGuideTitle,
  onResumePausedGuide,
  onExecuteAssistantAction,
  initialPrompt,
  shopLiveStats,
}) => {
  const uiContextSnapshot = useSyncExternalStore(
    subscribeSmartUiContext,
    getSmartUiContextSnapshot,
    getSmartUiContextSnapshot
  );
  const [currentSession, setCurrentSession] = useState<AssistantSession | null>(null);
  const [sessionsList, setSessionsList] = useState<AssistantSession[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showMobileHistory, setShowMobileHistory] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [responseMode, setResponseMode] = useState<AssistantResponseMode>('fast');
  const [focusMode, setFocusMode] = useState<AssistantFocusMode>('general');
  const [pendingAttachments, setPendingAttachments] = useState<AssistantAttachment[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [toolStatusLabel, setToolStatusLabel] = useState<string | null>(null);
  const [showCapabilitiesMenu, setShowCapabilitiesMenu] = useState(false);
  const capabilitiesMenuRef = useRef<HTMLDivElement | null>(null);
  const [showAllGuidesDrawer, setShowAllGuidesDrawer] = useState(false);
  const [showMobileGuides, setShowMobileGuides] = useState(false);
  const [composerFocusTrigger, setComposerFocusTrigger] = useState(0);
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 640px)').matches : true
  );
  const [streamingContent, setStreamingContent] = useState<{ id: string; text: string } | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isAudioFeedbackEnabled());
  const [restoredDraft, setRestoredDraft] = useState<{
    id: number;
    text: string;
    force?: boolean;
    clearIfMatches?: string;
  } | null>(null);
  const [mobileViewportStyle, setMobileViewportStyle] = useState<{
    height: number;
    top: number;
  } | null>(null);
  const copyMsgTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktopViewport(e.matches);
    setIsDesktopViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Lock background page scroll while assistant overlay is open
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Mobile Visual Viewport Engine: keeps dialog height and composer cleanly above virtual keyboard
  useEffect(() => {
    if (!isOpen || isDesktopViewport || typeof window === 'undefined') {
      setMobileViewportStyle(null);
      return;
    }

    const syncViewport = () => {
      const vv = window.visualViewport;
      const height = Math.round(vv ? vv.height : window.innerHeight);
      const top = Math.round(vv ? vv.offsetTop : 0);
      setMobileViewportStyle((prev) =>
        prev && prev.height === height && prev.top === top ? prev : { height, top }
      );
      if (!userScrolledUpRef.current && chatScrollRef.current) {
        requestAnimationFrame(() => {
          if (chatScrollRef.current) {
            chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
          }
        });
      }
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [isOpen, isDesktopViewport]);

  useEffect(() => {
    return () => {
      if (copyMsgTimerRef.current !== null) {
        window.clearTimeout(copyMsgTimerRef.current);
      }
    };
  }, []);

  const supportsSpeechOutput = useMemo(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    []
  );

  useEffect(() => {
    return subscribeAudioFeedback(setSoundEnabled);
  }, []);

  useEffect(() => {
    if (!isOpen && supportsSpeechOutput) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
      setSpeakingMsgId(null);
    }
  }, [isOpen, supportsSpeechOutput]);

  useEffect(() => {
    return () => {
      if (supportsSpeechOutput) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, [supportsSpeechOutput]);

  const handleToggleSound = useCallback(() => {
    const next = !soundEnabled;
    setAudioFeedbackEnabled(next);
    setSoundEnabled(next);
    if (next) {
      playAtelierSound('aiComplete');
    }
  }, [soundEnabled]);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const handledInitialPromptRef = useRef<string | null>(null);
  const userScrolledUpRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);
  const streamTextBufferRef = useRef('');
  const streamRafRef = useRef<number | null>(null);
  const streamFlushTimerRef = useRef<number | null>(null);
  const lastStreamFlushAtRef = useRef(0);
  const hasFirstTokenRef = useRef(false);
  const lastSendSignatureRef = useRef<{ sig: string; at: number }>({ sig: '', at: 0 });
  const activeRequestIdRef = useRef(0);

  const currentSessionRef = useRef<AssistantSession | null>(currentSession);
  currentSessionRef.current = currentSession;

  const isStreamingRef = useRef(isStreaming);
  isStreamingRef.current = isStreaming;

  const responseModeRef = useRef(responseMode);
  responseModeRef.current = responseMode;

  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;

  const pendingAttachmentsRef = useRef(pendingAttachments);
  pendingAttachmentsRef.current = pendingAttachments;

  const shopRef = useRef(shop);
  shopRef.current = shop;
  const workshopTypeRef = useRef(workshopType);
  workshopTypeRef.current = workshopType;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const clientsRef = useRef(clients);
  clientsRef.current = clients;
  const fabricsRef = useRef(fabrics);
  fabricsRef.current = fabrics;
  const shopLiveStatsRef = useRef(shopLiveStats);
  shopLiveStatsRef.current = shopLiveStats;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const activeGuideTitleRef = useRef(activeGuideTitle);
  activeGuideTitleRef.current = activeGuideTitle;
  const pausedGuideTitleRef = useRef(pausedGuideTitle);
  pausedGuideTitleRef.current = pausedGuideTitle;

  const userRole = currentUser?.role || 'owner';
  const availableGuides = useMemo(
    () => getAvailableGuidesForRole(userRole, shop),
    [userRole, shop]
  );
  const canViewFinancials = userRole === 'owner' || userRole === 'receptionist';
  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || '';
  const userInitial = (firstName || currentUser?.name || 'م').charAt(0).toUpperCase();
  const roleLabel =
    userRole === 'tailor' ? 'خياط' : userRole === 'receptionist' ? 'استقبال' : 'الإدارة';

  useEffect(() => {
    if (!canViewFinancials && focusMode === 'financial') {
      setFocusMode('general');
    }
  }, [canViewFinancials, focusMode]);

  const handleAddFiles = useCallback(async (filesInput: FileList | File[]) => {
    const files = Array.from(filesInput).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    const remainingSlots = Math.max(0, 2 - pendingAttachmentsRef.current.length);
    if (remainingSlots === 0) return;
    const compressed = await Promise.all(
      files.slice(0, remainingSlots).map((f) => compressImageFileToAttachment(f))
    );
    const valid = compressed.filter((a): a is AssistantAttachment => Boolean(a));
    if (valid.length > 0) {
      playAtelierSound('pop');
      setPendingAttachments((prev) => [...prev, ...valid].slice(0, 2));
    }
  }, []);

  const handleRemoveAttachment = useCallback((id: string) => {
    playAtelierSound('pop');
    setPendingAttachments((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleToggleSpeak = useCallback(
    (msgId: string, content: string) => {
      if (!supportsSpeechOutput) return;
      try {
        window.speechSynthesis.cancel();
      } catch {}
      if (speakingMsgId === msgId) {
        setSpeakingMsgId(null);
        playAtelierSound('pop');
        return;
      }
      const plainText = formatAssistantTextForPlainCopy(content)
        .replace(/[*_`#>]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!plainText) return;
      const utterance = new SpeechSynthesisUtterance(plainText);
      utterance.lang = 'ar-SA';
      utterance.rate = 1.02;
      utterance.onend = () => setSpeakingMsgId(null);
      utterance.onerror = () => setSpeakingMsgId(null);
      setSpeakingMsgId(msgId);
      playAtelierSound('pop');
      window.speechSynthesis.speak(utterance);
    },
    [supportsSpeechOutput, speakingMsgId]
  );

  const handleExportBriefing = useCallback(() => {
    const session = currentSessionRef.current;
    if (!session || session.messages.length === 0) return;
    const lines: string[] = [
      `تقرير ومحادثة مساعد غُرزة الذكي — ${shop.name}`,
      `العنوان: ${session.title}`,
      `التاريخ: ${new Date().toLocaleDateString('ar-SA')}`,
      '='.repeat(44),
      '',
    ];
    for (const msg of session.messages) {
      if (msg.isError) continue;
      const speaker = msg.role === 'user' ? currentUser?.name || 'المستخدم' : 'غُرزة الذكي';
      lines.push(`### ${speaker} (${msg.timestamp})`);
      lines.push(formatAssistantTextForPlainCopy(msg.content));
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ghorzah-ai-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    playAtelierSound('aiComplete');
  }, [shop.name, currentUser?.name]);

  const scopedAnalytics = useMemo(() => {
    if (!isOpen) return null;
    return buildAssistantScopedAnalytics({
      shop,
      workshopType,
      currentUser,
      orders,
      clients,
      fabrics,
    });
  }, [isOpen, shop, workshopType, currentUser, orders, clients, fabrics]);

  const scopedAnalyticsRef = useRef(scopedAnalytics);
  scopedAnalyticsRef.current = scopedAnalytics;

  const recordsIndex = useMemo(() => {
    if (!isOpen) return null;
    return buildAssistantRecordsIndex({
      shop,
      currentUser,
      orders,
      clients,
      fabrics,
    });
  }, [isOpen, shop, currentUser, orders, clients, fabrics]);

  const recordsIndexRef = useRef(recordsIndex);
  recordsIndexRef.current = recordsIndex;

  const filteredSessions = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return sessionsList;
    return sessionsList.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [sessionsList, historyQuery]);

  const groupedSessions = useMemo(() => {
    const order: Array<'اليوم' | 'أمس' | 'آخر 7 أيام' | 'أقدم'> = [
      'اليوم',
      'أمس',
      'آخر 7 أيام',
      'أقدم',
    ];
    const map = new Map<string, AssistantSession[]>();
    for (const bucket of order) map.set(bucket, []);
    for (const s of filteredSessions) {
      const bucket = getSessionTimeBucket(s.updatedAt);
      map.get(bucket)?.push(s);
    }
    return order
      .map((bucket) => ({ label: bucket, items: map.get(bucket) || [] }))
      .filter((g) => g.items.length > 0);
  }, [filteredSessions]);

  const starterCards: StarterCard[] = useMemo(() => {
    if (userRole === 'tailor') {
      return [
        {
          category: 'دليل التطبيق',
          label: 'كيف أستخدم غُرزة وأتابع الطلبات؟',
          prompt: 'اشرح لي باختصار كيف أستخدم التطبيق في استلام الطلبات وتحديث مراحل القص والخياطة والجاهزية؟',
          icon: Compass,
        },
        {
          category: 'المواعيد والعمل',
          label: 'الطلبات المتأخرة ومواعيد اليوم',
          prompt: 'وش الطلبات المتأخرة ومواعيد التسليم والبروفة اليوم؟',
          icon: BarChart3,
        },
        {
          category: 'المخزون',
          label: 'نواقص الأقمشة بالمخزون',
          prompt: 'وش الأقمشة اللي قاربت تخلص أو نفدت الحين؟',
          icon: Package,
        },
        {
          category: 'حساب القص',
          label: 'حساب أمتار الثوب ومعالجة الأخطاء',
          prompt: 'كم متر قماش يحتاج الثوب عرضين وعرض واحد، وكيف أعالج خطأ في المقاس؟',
          icon: Scissors,
        },
      ];
    }

    return [
      {
        category: 'دليل التطبيق',
        label: 'كيف أستخدم غُرزة وأدير المشغل؟',
        prompt: 'اشرح لي طريقة استخدام تطبيق غُرزة من إضافة الطلب وتحديث مراحله إلى التحصيل والطباعة والواتساب.',
        icon: Compass,
      },
      {
        category: 'متابعة اليوم',
        label: 'وضع المشغل والطلبات المتأخرة',
        prompt: 'أعطني خلاصة سريعة لوضع المشغل اليوم: الطلبات المتأخرة، التسليمات، ونواقص القماش.',
        icon: BarChart3,
      },
      {
        category: canViewFinancials ? 'المالية والتحصيل' : 'الطلبات',
        label: canViewFinancials ? 'المبيعات والتحصيل والذمم المتبقية' : 'ملخص الطلبات والمواعيد',
        prompt: canViewFinancials
          ? 'كم مبيعاتنا وتحصيلنا ومن أكثر العملاء والطلبات اللي عليهم مبالغ متبقية؟'
          : 'أعطني ملخصاً سريعاً للطلبات والمواعيد.',
        icon: Wallet,
      },
      {
        category: 'مراسلة العملاء',
        label: 'صياغة رسالة واتساب جاهزة للعميل',
        prompt: 'اكتب لي رسالة واتساب لبقة وحلوة أرسلها للعميل لما يجهز ثوبه.',
        icon: MessageCircle,
      },
    ];
  }, [userRole, canViewFinancials]);

  const slashCommands: SlashCommandItem[] = useMemo(() => {
    const base: SlashCommandItem[] = [
      {
        command: 'دليل',
        title: 'كيف أستخدم تطبيق غُرزة؟',
        description: 'شرح خطوة بخطوة للطلبات والمراحل والمقاسات والطباعة والتحصيل',
        prompt: 'اشرح لي طريقة استخدام تطبيق غُرزة خطوة بخطوة: الطلبات، المراحل، المقاسات، الطباعة، والتحصيل.',
        mode: 'fast',
      },
      {
        command: 'تأخير',
        title: 'الطلبات المتأخرة ومواعيد اليوم',
        description: 'عرض الطلبات الحرجة ومواعيد البروفة والتسليم',
        prompt: 'وش الطلبات المتأخرة ومواعيد التسليم والبروفة اليوم؟',
        mode: 'fast',
      },
      {
        command: 'قماش',
        title: 'نواقص ومخزون الأقمشة',
        description: 'الأصناف المنخفضة والنافدة في المستودع',
        prompt: 'وش الأقمشة التي وصلت لحد التنبيه أو نفدت الآن؟',
        mode: 'fast',
      },
      {
        command: 'أمتار',
        title: 'حساب أمتار الثوب والقص',
        description: 'دليل الأمتار لعرضين وعرض واحد وتفاصيل القص',
        prompt: 'كم متر قماش يحتاج الثوب عرضين وعرض واحد؟',
        mode: 'fast',
      },
    ];

    if (canViewFinancials) {
      base.unshift(
        {
          command: 'يومي',
          title: 'ملخص اليوم السريع للمشغل',
          description: 'مواعيد اليوم، المتأخرة، القماش الناقص، والتحصيل',
          prompt: 'أعطني خلاصة سريعة لوضع المشغل اليوم: مواعيد اليوم، المتأخرة، الأقمشة الناقصة، وحالة التحصيل.',
          mode: 'fast',
        },
        {
          command: 'تحليل',
          title: 'تحليل عميق لأداء المشغل',
          description: 'مقارنة المبيعات والتحصيل وحركة الإنتاج',
          prompt: 'أعطني تحليلاً عميقاً لأداء المشغل والمبيعات والاختناقات الحالية.',
          mode: 'deep',
        },
        {
          command: 'ذمم',
          title: 'كشف الذمم المتبقية والتحصيل',
          description: 'أعلى العملاء والطلبات بالمبالغ المتبقية',
          prompt: 'حلل المبيعات والتحصيل وأعلى الطلبات والعملاء بالذمم المتبقية.',
          mode: 'deep',
        },
        {
          command: 'واتساب',
          title: 'صياغة رسالة واتساب جاهزة',
          description: 'رسالة ودودة لإبلاغ العميل بجاهزية الطلب',
          prompt: 'اكتب لي رسالة واتساب حلوة ولبقة أرسلها للعميل لما يجهز ثوبه.',
          mode: 'fast',
        },
        {
          command: 'عميل',
          title: 'إضافة عميل أو فحص مقاساته',
          description: 'إنشاء ملف عميل جديد بالاسم والجوال فوراً',
          prompt: 'أريد إضافة عميل جديد، وش البيانات المطلوبة أو جهز لي بطاقة إضافة.',
          mode: 'fast',
        }
      );
      if (userRole === 'owner') {
        base.push({
          command: 'مصروف',
          title: 'قيد مصروف تشغيلي جديد',
          description: 'تسجيل مصروفات الرواتب، الإيجار، أو المشتريات',
          prompt: 'اعرض لي ملخص المصروفات المسجلة أو ساعدني بتسجيل مصروف جديد.',
          mode: 'fast',
        });
      }
    }
    base.push({
      command: 'تحديث',
      title: 'تحديث مرحلة طلب أو استعجاله',
      description: 'تغيير حالة الطلب أو تعديل كمية القماش بضغطة واحدة',
      prompt: 'وش أحدث الطلبات النشطة اللي تنصح بتحديث مرحلتها أو استعجالها الآن؟',
      mode: 'fast',
    });
    return base;
  }, [canViewFinancials, userRole]);

  const ensureServerAuthToken = useCallback(async (forceRefresh = false): Promise<string | null> => {
    if (!forceRefresh) {
      const existing = getPreferredAuthHeader();
      if (existing) return existing;
    }

    const activeShop = shopRef.current;
    const activeUser = currentUserRef.current;
    const shopId = activeShop?.id || activeUser?.shopId || '';
    const userId = activeUser?.id || '';

    // 1. Refresh simulation session token if admin session is active
    if (activeUser?.isSimulation && shopId && getAdminBearerToken()) {
      const simRes = await simulateWorkshopOnServer(shopId).catch(() => null);
      if (simRes?.success && simRes.token) {
        return simRes.token;
      }
    }

    // 2. Restore token silently for stress workshop without overwriting local workspace data
    if (shopId === STRESS_WORKSHOP_ID || userId === 'usr-stress-tailor') {
      try {
        const resp = await fetchWithTimeout('/api/workshops/stress-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }, 5000);
        const data = await resp.json().catch(() => null);
        if (resp.ok && data?.success && typeof data?.token === 'string' && data.token.trim()) {
          setWorkshopBearerToken(data.token.trim());
          return data.token.trim();
        }
      } catch {
        // ignore network error and fall through
      }
    }

    // 3. Restore token silently for demo / default workshop without overwriting local workspace data
    if (
      shopId === 'shop-demo-1' ||
      shopId === 'shop-main' ||
      userId === 'demo-user-alwessam' ||
      userId === 'guest-preview' ||
      !activeUser
    ) {
      try {
        const resp = await fetchWithTimeout('/api/workshops/demo-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }, 5000);
        const data = await resp.json().catch(() => null);
        if (resp.ok && data?.success && typeof data?.token === 'string' && data.token.trim()) {
          setWorkshopBearerToken(data.token.trim());
          return data.token.trim();
        }
      } catch {
        // ignore network error and fall through
      }
    }

    const adminFallback = getAdminBearerToken();
    if (!forceRefresh && adminFallback) return adminFallback;
    return forceRefresh ? null : getPreferredAuthHeader();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const hasDirectOpenRouterKey = Boolean(String(import.meta.env.VITE_OPENROUTER_API_KEY || '').trim());
    if (!getPreferredAuthHeader() && !hasDirectOpenRouterKey) {
      void ensureServerAuthToken(false);
    }
  }, [isOpen, ensureServerAuthToken]);

  const clearStreamScheduledFlushes = useCallback(() => {
    if (streamRafRef.current !== null) {
      cancelAnimationFrame(streamRafRef.current);
      streamRafRef.current = null;
    }
    if (streamFlushTimerRef.current !== null) {
      window.clearTimeout(streamFlushTimerRef.current);
      streamFlushTimerRef.current = null;
    }
  }, []);

  const cancelOngoingStream = useCallback(() => {
    activeRequestIdRef.current += 1;
    clearStreamScheduledFlushes();
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStreamingContent(null);
    setIsStreaming(false);
    setIsThinking(false);
    setToolStatusLabel(null);
  }, [clearStreamScheduledFlushes]);

  useEffect(() => {
    return () => {
      cancelOngoingStream();
    };
  }, [cancelOngoingStream]);

  const handleSendMessage = useCallback(
    async (
      textToSend?: string,
      targetSession?: AssistantSession,
      overrideMode?: AssistantResponseMode
    ) => {
      const attachmentsToSend = targetSession ? [] : pendingAttachmentsRef.current.slice(0, 2);
      const rawPrompt = (textToSend ?? '').trim();
      const prompt =
        rawPrompt ||
        (attachmentsToSend.length > 0
          ? 'حلل الصورة المرفقة بدقة واقترح الخطوة الأنسب للمشغل.'
          : '');
      if (!prompt) return;

      const effectiveMode = overrideMode || responseModeRef.current;
      const nowMs = Date.now();
      const sendSignature = `${effectiveMode}:${prompt}:${attachmentsToSend.length}`;
      if (
        isStreamingRef.current &&
        lastSendSignatureRef.current.sig === sendSignature &&
        nowMs - lastSendSignatureRef.current.at < 900
      ) {
        return;
      }
      lastSendSignatureRef.current = { sig: sendSignature, at: nowMs };

      // Interrupt any active stream cleanly before starting a fresh request
      if (isStreamingRef.current || abortControllerRef.current) {
        clearStreamScheduledFlushes();
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
          abortControllerRef.current = null;
        }
        const interruptedText = streamTextBufferRef.current.trim();
        if (!targetSession && currentSessionRef.current) {
          const cleanedMsgs = currentSessionRef.current.messages
            .map((m) =>
              m.role === 'assistant' && !m.content.trim() && interruptedText
                ? { ...m, content: interruptedText }
                : m
            )
            .filter((m) => m.role !== 'assistant' || m.content.trim().length > 0 || m.isError);
          currentSessionRef.current = { ...currentSessionRef.current, messages: cleanedMsgs };
        }
        setStreamingContent(null);
      }

      if (attachmentsToSend.length > 0) {
        setPendingAttachments([]);
      }

      const activeShop = shopRef.current;
      const activeWorkshopType = workshopTypeRef.current;
      const activeUser = currentUserRef.current;
      const activeOrders = ordersRef.current;
      const activeClients = clientsRef.current;
      const activeFabrics = fabricsRef.current;
      const activeLiveStats = shopLiveStatsRef.current;

      const effectiveFocus =
        !canViewFinancials && focusModeRef.current === 'financial'
          ? 'general'
          : focusModeRef.current;
      playAtelierSound(effectiveMode === 'deep' || attachmentsToSend.length > 0 ? 'aiThink' : 'aiSend');
      userScrolledUpRef.current = false;

      const sessionToUse =
        targetSession ||
        currentSessionRef.current ||
        createNewSession(activeWorkshopType, 'محادثة جديدة', activeShop.id);
      const startedAt = Date.now();
      const timeNow = new Date().toLocaleTimeString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const analyticsSnapshot =
        scopedAnalyticsRef.current ||
        buildAssistantScopedAnalytics({
          shop: activeShop,
          workshopType: activeWorkshopType,
          currentUser: activeUser,
          orders: activeOrders,
          clients: activeClients,
          fabrics: activeFabrics,
        });

      const matchedQueryContext = buildMatchedQueryContext({
        prompt,
        shopId: activeShop.id,
        canViewFinancials,
        canViewCost: userRole === 'owner',
        orders: activeOrders,
        clients: activeClients,
        fabrics: activeFabrics,
      });

      const thinkingSteps = buildContextInspectionSteps(
        analyticsSnapshot,
        matchedQueryContext,
        canViewFinancials,
        attachmentsToSend.length
      );

      const userMessage: AssistantMessage = {
        id: `usr_${Date.now()}`,
        role: 'user',
        content: prompt,
        timestamp: timeNow,
        attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
      };

      const assistantMsgId = `asst_${Date.now()}`;
      const assistantMessage: AssistantMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        timestamp: timeNow,
        mode: effectiveMode,
        focus: effectiveFocus,
        thinkingSteps:
          effectiveMode === 'deep' || matchedQueryContext || attachmentsToSend.length > 0
            ? thinkingSteps
            : undefined,
      };

      const updatedMessages = [...sessionToUse.messages, userMessage, assistantMessage];
      const isFirstUserMsg = sessionToUse.messages.filter((m) => m.role === 'user').length === 0;
      const newTitle = isFirstUserMsg ? prompt.slice(0, 44) : sessionToUse.title;

      const interimSession: AssistantSession = {
        ...sessionToUse,
        shopId: activeShop.id,
        title: newTitle,
        messages: updatedMessages,
      };

      const requestId = ++activeRequestIdRef.current;
      setCurrentSession(interimSession);
      setComposerFocusTrigger((n) => n + 1);
      setStreamingContent({ id: assistantMsgId, text: '' });
      setIsStreaming(true);
      setIsThinking(true);
      setToolStatusLabel(null);
      hasFirstTokenRef.current = false;
      streamTextBufferRef.current = '';
      lastStreamFlushAtRef.current = 0;

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const flushStreamTextNow = () => {
        if (activeRequestIdRef.current !== requestId) return;
        lastStreamFlushAtRef.current = performance.now();
        setStreamingContent({ id: assistantMsgId, text: streamTextBufferRef.current });
      };

      const scheduleStreamFlush = (immediate = false) => {
        if (immediate) {
          clearStreamScheduledFlushes();
          streamRafRef.current = requestAnimationFrame(() => {
            streamRafRef.current = null;
            flushStreamTextNow();
          });
          return;
        }
        const elapsed = performance.now() - lastStreamFlushAtRef.current;
        if (elapsed >= 20) {
          if (streamRafRef.current === null && streamFlushTimerRef.current === null) {
            streamRafRef.current = requestAnimationFrame(() => {
              streamRafRef.current = null;
              flushStreamTextNow();
            });
          }
          return;
        }
        if (streamFlushTimerRef.current === null) {
          streamFlushTimerRef.current = window.setTimeout(() => {
            streamFlushTimerRef.current = null;
            if (streamRafRef.current === null) {
              streamRafRef.current = requestAnimationFrame(() => {
                streamRafRef.current = null;
                flushStreamTextNow();
              });
            }
          }, Math.max(10, Math.round(20 - elapsed)));
        }
      };

      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          const offlineLines: string[] = [
            `**وضع العمل دون اتصال — قراءة مباشرة من بيانات المشغل المحلية (${activeShop.name})**`,
            '',
            `- الطلبات قيد العمل حالياً: **${analyticsSnapshot.operations.activeOrdersCount}** طلب (منها **${analyticsSnapshot.operations.overdueOrdersCount}** متأخرة عن الموعد)`,
            `- مخزون الأقمشة: **${analyticsSnapshot.inventory.totalFabricItems}** صنف (منها **${analyticsSnapshot.inventory.lowStockCount}** بنواقص وتحتاج تزويداً)`,
          ];

          if (canViewFinancials && analyticsSnapshot.financials) {
            offlineLines.push(
              `- نسبة التحصيل الإجمالية: **${analyticsSnapshot.financials.allTime.collectionRate}%** · الرصيد المتبقي: **${analyticsSnapshot.financials.allTime.totalRemaining.toLocaleString('en-US')}**`
            );
          }

          if (matchedQueryContext?.orders?.length) {
            offlineLines.push('', '**الطلبات المطابقة في السجل المحلي:**');
            matchedQueryContext.orders.forEach((o) => {
              offlineLines.push(
                `- طلب **#${o.orderNumber}** (${o.clientName}) · ${o.garmentType} · الحالة: **${o.statusLabel}** · التسليم: \`${o.deliveryDate || 'غير محدد'}\``
              );
            });
          }

          if (matchedQueryContext?.clients?.length) {
            offlineLines.push('', '**العملاء المطابقون في السجل المحلي:**');
            matchedQueryContext.clients.forEach((c) => {
              offlineLines.push(
                `- **${c.name}**${c.phone ? ` (\`${c.phone}\`)` : ''} · عدد الطلبات: **${c.ordersCount}**${c.hasMeasurements && c.measurementsSummary ? ` · المقاس: ${c.measurementsSummary}` : ''}`
              );
            });
          }

          if (matchedQueryContext?.fabrics?.length) {
            offlineLines.push('', '**الأقمشة المطابقة في المخزون:**');
            matchedQueryContext.fabrics.forEach((f) => {
              offlineLines.push(
                `- **${f.name}**${f.color ? ` (${f.color})` : ''} · الكمية المتوفرة: **${f.quantity} ${f.unit}**`
              );
            });
          }

          offlineLines.push(
            '',
            '> ملاحظة: جميع شاشات النظام والطلبات والمقاسات تعمل محلياً بالكامل الآن، وسيعود التحليل الذكي المتقدم وتحليل الصور تلقائياً فور توفر الإنترنت.'
          );

          const offlineMessages = interimSession.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: offlineLines.join('\n'),
                  thinkingDurationSec: 0.2,
                }
              : m
          );
          const offlineSession: AssistantSession = {
            ...interimSession,
            messages: offlineMessages,
          };
          setStreamingContent(null);
          setCurrentSession(offlineSession);
          saveSession(offlineSession);
          setSessionsList(getWorkshopSessions(activeWorkshopType, activeShop.id));
          playAtelierSound('aiComplete');
          return;
        }

        const turnWindow = effectiveMode === 'fast' ? 6 : 12;
        const recentHistory = sessionToUse.messages
          .filter((m) => !m.isError && m.content.trim().length > 0)
          .concat(userMessage)
          .slice(-turnWindow);

        const apiMessages = recentHistory.map((m, idx) => {
          const keepImages = idx >= recentHistory.length - 2 && m.attachments && m.attachments.length > 0;
          return {
            role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
            content: m.content,
            attachments: keepImages
              ? m.attachments!.slice(0, 2).map((att) => ({
                  mimeType: att.mimeType,
                  data: att.dataUrl.replace(/^data:image\/[a-zA-Z+]+;base64,/, ''),
                }))
              : undefined,
          };
        });

        const directOpenRouterKey = String(import.meta.env.VITE_OPENROUTER_API_KEY || '').trim();
        let activeAuthToken = getPreferredAuthHeader();
        if (!activeAuthToken && !directOpenRouterKey) {
          activeAuthToken = await ensureServerAuthToken();
        }
        if (controller.signal.aborted || activeRequestIdRef.current !== requestId) return;
        if (!activeAuthToken && !directOpenRouterKey) {
          const err = new Error('يرجى تسجيل الدخول لتفعيل المساعد الذكي.');
          (err as any).needsReauth = true;
          throw err;
        }

        const recordsIndex =
          recordsIndexRef.current ||
          buildAssistantRecordsIndex({
            shop: activeShop,
            currentUser: activeUser,
            orders: activeOrders,
            clients: activeClients,
            fabrics: activeFabrics,
          });

        const liveUiSnap = getSmartUiContextSnapshot();
        const requestPayload = {
          messages: apiMessages,
          workshopType: activeWorkshopType,
          mode: effectiveMode,
          focus: effectiveFocus,
          shopContext: {
            name: activeShop.name,
            role: userRole,
            city: activeShop.city,
            liveStats: activeLiveStats,
            analytics: analyticsSnapshot,
            matchedQueryContext,
            recordsIndex,
            uiContext: {
              activeTab: liveUiSnap.activeTab || activeTabRef.current,
              openScreen: liveUiSnap.openScreen,
              wizardStep: liveUiSnap.wizardStep,
              lastError: liveUiSnap.lastError,
              activeTourTitle: activeGuideTitleRef.current || undefined,
              pausedTourTitle: pausedGuideTitleRef.current || undefined,
            },
          },
        };

        const hasImages = attachmentsToSend.length > 0;
        const firstByteTimeoutMs = effectiveMode === 'deep' || hasImages ? 42000 : 28000;
        const streamIdleTimeoutMs = effectiveMode === 'deep' || hasImages ? 38000 : 28000;
        const jsonFallbackTimeoutMs = effectiveMode === 'deep' || hasImages ? 52000 : 35000;

        let accumulatedReply = '';
        let streamErrorMsg = '';
        let collectedExecutableActions: AssistantExecutableAction[] = [];
        let streamFailedBeforeContent = false;
        let streamErrCode = '';

        const runDirectOpenRouter = async () => {
          const directResult = await streamDirectOpenRouterChat({
            apiKey: directOpenRouterKey,
            messages: apiMessages,
            workshopType: activeWorkshopType,
            mode: effectiveMode,
            focus: effectiveFocus,
            shopContext: requestPayload.shopContext,
            signal: controller.signal,
            onToolStatus: (label) => {
              if (activeRequestIdRef.current !== requestId) return;
              setToolStatusLabel(label);
            },
            onExecutableActions: (actions) => {
              if (activeRequestIdRef.current !== requestId) return;
              collectedExecutableActions = actions;
              setIsThinking(false);
              setToolStatusLabel(null);
            },
            onText: (deltaText) => {
              if (activeRequestIdRef.current !== requestId) return;
              const isFirst = !hasFirstTokenRef.current;
              if (isFirst) {
                hasFirstTokenRef.current = true;
                setIsThinking(false);
                setToolStatusLabel(null);
              }
              accumulatedReply += deltaText;
              streamTextBufferRef.current = accumulatedReply;
              scheduleStreamFlush(isFirst);
            },
          });
          clearStreamScheduledFlushes();
          if (!accumulatedReply.trim() && directResult.reply) {
            accumulatedReply = directResult.reply;
          }
          if (collectedExecutableActions.length === 0 && directResult.executableActions.length > 0) {
            collectedExecutableActions = directResult.executableActions;
          }
          streamErrorMsg = '';
        };

        if (!activeAuthToken && directOpenRouterKey) {
          await runDirectOpenRouter();
        } else {
          try {

        const nonFallbackErrorCodes = new Set([
          'AI_SERVICE_UNCONFIGURED',
          'AI_AUTH_ERROR',
          'ASSISTANT_EMPTY_MESSAGES',
        ]);

        const performStreamAttempt = async (allowRetry: boolean): Promise<void> => {
          const attemptController = new AbortController();
          let timedOutKind: 'connect' | 'idle' | null = null;
          const onParentAbort = () => attemptController.abort();
          if (controller.signal.aborted) {
            attemptController.abort();
          } else {
            controller.signal.addEventListener('abort', onParentAbort, { once: true });
          }

          const connectTimer = window.setTimeout(() => {
            timedOutKind = 'connect';
            attemptController.abort();
          }, firstByteTimeoutMs);

          try {
            const res = await fetch('/api/assistant/chat?stream=true', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'text/event-stream',
                Authorization: `Bearer ${activeAuthToken}`,
              },
              body: JSON.stringify({ ...requestPayload, stream: true }),
              signal: attemptController.signal,
            });
            window.clearTimeout(connectTimer);

            if (!res.ok) {
              if (res.status === 401 && allowRetry && !controller.signal.aborted) {
                const refreshed = await ensureServerAuthToken(true);
                if (refreshed && refreshed !== activeAuthToken && !controller.signal.aborted) {
                  activeAuthToken = refreshed;
                  return performStreamAttempt(false);
                }
              }

              const errPayload = await res.json().catch(() => null);
              streamErrCode = String(errPayload?.code || '');
              const serverErrorMsg =
                errPayload && typeof errPayload.error === 'string' && errPayload.error.trim()
                  ? errPayload.error.trim()
                  : res.status === 401
                  ? 'انتهت جلسة المصادقة، يرجى تسجيل الدخول لتشغيل المساعد الذكي.'
                  : res.status === 429
                  ? 'تم تجاوز حد الطلبات المؤقت، يرجى الانتظار لحظات ثم المحاولة.'
                  : 'تعذر الاتصال بخدمة المساعد الذكي حالياً.';

              if (
                allowRetry &&
                (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504) &&
                !controller.signal.aborted
              ) {
                await new Promise((r) => window.setTimeout(r, res.status === 429 ? 800 : 400));
                if (!controller.signal.aborted) {
                  return performStreamAttempt(false);
                }
              }

              const err = new Error(serverErrorMsg);
              if (res.status === 401) {
                (err as any).needsReauth = true;
              }
              if (
                res.status === 401 ||
                res.status === 403 ||
                nonFallbackErrorCodes.has(streamErrCode)
              ) {
                throw err;
              }
              streamErrorMsg = serverErrorMsg;
              streamFailedBeforeContent = true;
              return;
            }

            if (!res.body) {
              streamFailedBeforeContent = true;
              streamErrorMsg = 'تعذر فتح قناة البث المباشر، جارٍ المحاولة بطريقة بديلة.';
              return;
            }

            const reader = res.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let doneReading = false;
            let buffer = '';

            const processSseLines = (lines: string[]) => {
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || !trimmed.startsWith('data:')) continue;
                const dataStr = trimmed.slice(5).trim();

                if (dataStr === '[DONE]') {
                  doneReading = true;
                  break;
                }

                try {
                  const parsed = JSON.parse(dataStr);
                  if (parsed.status === 'thinking') {
                    continue;
                  }
                  if (parsed.status === 'tool' && parsed.label) {
                    setToolStatusLabel(String(parsed.label));
                    continue;
                  }
                  if (Array.isArray(parsed.executableActions)) {
                    collectedExecutableActions = parsed.executableActions;
                    setIsThinking(false);
                    setToolStatusLabel(null);
                    continue;
                  }
                  if (parsed.error) {
                    streamErrorMsg = String(parsed.error);
                    streamErrCode = String(parsed.code || '');
                    doneReading = true;
                    break;
                  }
                  if (parsed.text) {
                    const isFirst = !hasFirstTokenRef.current;
                    if (isFirst) {
                      hasFirstTokenRef.current = true;
                      setIsThinking(false);
                      setToolStatusLabel(null);
                    }
                    accumulatedReply += parsed.text;
                    streamTextBufferRef.current = accumulatedReply;
                    scheduleStreamFlush(isFirst);
                  }
                } catch {
                  // Ignore partial JSON chunk
                }
              }
            };

            const readChunkWithIdleTimeout = () => {
              return new Promise<ReadableStreamReadResult<Uint8Array>>((resolve, reject) => {
                const idleTimer = window.setTimeout(() => {
                  timedOutKind = 'idle';
                  attemptController.abort();
                  reject(new Error('انتهت مهلة انتظار استجابة المساعد الذكي.'));
                }, streamIdleTimeoutMs);

                reader
                  .read()
                  .then((result) => {
                    window.clearTimeout(idleTimer);
                    resolve(result);
                  })
                  .catch((readErr) => {
                    window.clearTimeout(idleTimer);
                    reject(readErr);
                  });
              });
            };

            try {
              while (!doneReading) {
                const { value, done } = await readChunkWithIdleTimeout();
                if (done) {
                  buffer += decoder.decode();
                  if (buffer.trim()) {
                    processSseLines(buffer.split('\n'));
                    buffer = '';
                  }
                  doneReading = true;
                  break;
                }

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';
                processSseLines(lines);
              }
            } finally {
              try {
                reader.releaseLock();
              } catch {}
            }
          } catch (streamNetErr: any) {
            window.clearTimeout(connectTimer);
            if (controller.signal.aborted || streamNetErr?.needsReauth) {
              throw streamNetErr;
            }
            if (timedOutKind === 'connect') {
              if (allowRetry && !controller.signal.aborted) {
                await new Promise((r) => window.setTimeout(r, 400));
                if (!controller.signal.aborted) {
                  return performStreamAttempt(false);
                }
              }
              streamFailedBeforeContent = true;
              streamErrorMsg = 'استغرق بدء الرد وقتاً أطول من المعتاد، جارٍ المحاولة مجدداً...';
              return;
            }
            if (timedOutKind === 'idle') {
              if (!accumulatedReply.trim() && collectedExecutableActions.length === 0) {
                streamFailedBeforeContent = true;
                streamErrorMsg = 'انقطع البث أو تأخر الرد عن المهلة المحددة.';
                return;
              }
              // Preserve partial answer streamed before idle timeout with clear Arabic note
              accumulatedReply +=
                '\n\n> انقطع البث قبل إتمام نهاية الرد بسبب بطء الاتصال؛ ما سبق هو الجزء المستلم.';
              streamTextBufferRef.current = accumulatedReply;
              return;
            }
            if (
              allowRetry &&
              !accumulatedReply.trim() &&
              collectedExecutableActions.length === 0 &&
              !controller.signal.aborted
            ) {
              await new Promise((r) => window.setTimeout(r, 400));
              if (!controller.signal.aborted) {
                return performStreamAttempt(false);
              }
            }
            if (!accumulatedReply.trim() && collectedExecutableActions.length === 0) {
              streamFailedBeforeContent = true;
              streamErrorMsg = streamNetErr?.message || streamErrorMsg;
            } else {
              throw streamNetErr;
            }
          } finally {
            window.clearTimeout(connectTimer);
            controller.signal.removeEventListener('abort', onParentAbort);
          }
        };

        await performStreamAttempt(true);
        clearStreamScheduledFlushes();

        // Silent JSON fallback recovery (up to 2 passes: full payload -> clean minimal text-only fast rescue)
        const shouldAttemptJsonFallback =
          !controller.signal.aborted &&
          activeRequestIdRef.current === requestId &&
          !accumulatedReply.trim() &&
          collectedExecutableActions.length === 0 &&
          !nonFallbackErrorCodes.has(streamErrCode) &&
          (streamFailedBeforeContent || Boolean(streamErrorMsg));

        if (shouldAttemptJsonFallback) {
          const fallbackPayloads = [
            { ...requestPayload, stream: false },
            {
              ...requestPayload,
              mode: 'fast' as const,
              messages: [{ role: 'user', content: prompt }],
              stream: false,
            },
          ];

          for (let fbIdx = 0; fbIdx < fallbackPayloads.length; fbIdx++) {
            if (
              controller.signal.aborted ||
              activeRequestIdRef.current !== requestId ||
              accumulatedReply.trim() ||
              collectedExecutableActions.length > 0
            ) {
              break;
            }

            if (fbIdx > 0) {
              await new Promise((r) => window.setTimeout(r, 700));
              if (controller.signal.aborted || activeRequestIdRef.current !== requestId) break;
            }

            const fallbackController = new AbortController();
            const onParentAbortFallback = () => fallbackController.abort();
            controller.signal.addEventListener('abort', onParentAbortFallback, { once: true });
            const fallbackTimer = window.setTimeout(() => fallbackController.abort(), jsonFallbackTimeoutMs);
            try {
              setToolStatusLabel(fbIdx === 0 ? 'أعيد الاتصال بشكل سريع...' : 'محاولة استعادة سريعة...');
              const jsonRes = await fetch('/api/assistant/chat', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json',
                  Authorization: `Bearer ${activeAuthToken}`,
                },
                body: JSON.stringify(fallbackPayloads[fbIdx]),
                signal: fallbackController.signal,
              });
              const jsonData = await jsonRes.json().catch(() => null);
              if (jsonRes.status === 401 || jsonRes.status === 403) {
                if (jsonRes.status === 401 && fbIdx === 0 && !controller.signal.aborted) {
                  const refreshed = await ensureServerAuthToken(true);
                  if (refreshed && refreshed !== activeAuthToken && !controller.signal.aborted) {
                    activeAuthToken = refreshed;
                    continue;
                  }
                }
                const authErr = new Error(
                  String(jsonData?.error || 'انتهت جلسة المصادقة، يرجى تسجيل الدخول لتشغيل المساعد الذكي.')
                );
                if (jsonRes.status === 401) (authErr as any).needsReauth = true;
                throw authErr;
              }
              const jsonCode = String(jsonData?.code || '');
              if (nonFallbackErrorCodes.has(jsonCode)) {
                streamErrorMsg = String(jsonData?.error || streamErrorMsg);
                break;
              }
              if (jsonRes.ok && jsonData?.success && typeof jsonData.reply === 'string' && jsonData.reply.trim()) {
                accumulatedReply = jsonData.reply;
                if (Array.isArray(jsonData.executableActions)) {
                  collectedExecutableActions = jsonData.executableActions;
                }
                streamErrorMsg = '';
                break;
              } else if (jsonData?.error) {
                streamErrorMsg = String(jsonData.error);
              }
            } catch (fallbackErr: any) {
              if (controller.signal.aborted || fallbackErr?.needsReauth) throw fallbackErr;
            } finally {
              window.clearTimeout(fallbackTimer);
              controller.signal.removeEventListener('abort', onParentAbortFallback);
            }
          }
        }
          } catch (serverPathErr: any) {
            if (controller.signal.aborted || !directOpenRouterKey) {
              throw serverPathErr;
            }
          }
        }

        if (
          !controller.signal.aborted &&
          activeRequestIdRef.current === requestId &&
          !accumulatedReply.trim() &&
          collectedExecutableActions.length === 0 &&
          directOpenRouterKey
        ) {
          await runDirectOpenRouter();
        }

        if (controller.signal.aborted || activeRequestIdRef.current !== requestId) {
          return;
        }

        if (streamErrorMsg && !accumulatedReply.trim() && collectedExecutableActions.length === 0) {
          throw new Error(streamErrorMsg);
        }

        const { cleanText, actions, followUps } = parseAssistantReplyActions(accumulatedReply);
        const finalizedContent =
          cleanText ||
          accumulatedReply.trim() ||
          (collectedExecutableActions.length > 0
            ? 'جهّزت لك زر التنفيذ بالأسفل، اضغط عليه للتطبيق مباشرة.'
            : '');

        if (!finalizedContent) {
          throw new Error(streamErrorMsg || 'لم يصل رد من الخادم، يرجى إعادة المحاولة.');
        }

        const durationSec = Math.max(0.2, Math.round(((Date.now() - startedAt) / 1000) * 10) / 10);

        const finalizedMessages = interimSession.messages.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: finalizedContent,
                actions: actions.length > 0 ? actions.slice(0, 2) : undefined,
                executableActions:
                  collectedExecutableActions.length > 0 ? collectedExecutableActions : undefined,
                followUps: followUps.length > 0 ? followUps.slice(0, 2) : undefined,
                thinkingDurationSec: durationSec,
              }
            : m
        );

        const finalSession: AssistantSession = {
          ...interimSession,
          messages: finalizedMessages,
        };

        setStreamingContent(null);
        setCurrentSession(finalSession);
        saveSession(finalSession);
        setSessionsList(getWorkshopSessions(activeWorkshopType, activeShop.id));
        playAtelierSound('aiComplete');
      } catch (err: any) {
        clearStreamScheduledFlushes();

        if (err?.name === 'AbortError' || activeRequestIdRef.current !== requestId) {
          const partialText = streamTextBufferRef.current.trim();
          setStreamingContent(null);
          if (activeRequestIdRef.current === requestId) {
            setCurrentSession((prev) => {
              if (!prev) return prev;
              const cleaned = prev.messages
                .map((m) =>
                  m.id === assistantMsgId && partialText ? { ...m, content: partialText } : m
                )
                .filter((m) => m.id !== assistantMsgId || m.content.trim().length > 0);
              const updated = { ...prev, messages: cleaned };
              saveSession(updated);
              return updated;
            });
          }
          return;
        }

        const rawErrMsg = typeof err?.message === 'string' ? err.message.trim() : '';
        const errMessage =
          rawErrMsg && /[\u0600-\u06FF]/.test(rawErrMsg)
            ? rawErrMsg
            : 'تعذر إكمال الاتصال بخدمة المساعد الذكي حالياً. تحقق من الشبكة أو اضغط إعادة المحاولة.';

        const fallbackMsg: ExtendedAssistantMessage = {
          id: `asst_err_${Date.now()}`,
          role: 'assistant',
          content: errMessage,
          timestamp: new Date().toLocaleTimeString('ar-SA', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          isError: true,
          retryPrompt: prompt,
          needsReauth: Boolean(err?.needsReauth),
        };

        const withErrorSession: AssistantSession = {
          ...sessionToUse,
          shopId: activeShop.id,
          title: newTitle,
          messages: [...sessionToUse.messages, userMessage, fallbackMsg],
        };
        setStreamingContent(null);
        setCurrentSession(withErrorSession);
        saveSession(withErrorSession);
        // Preserve user's typed draft if composer is still empty so text is never lost on failure
        if (prompt.trim()) {
          setRestoredDraft({ id: Date.now(), text: prompt, force: false });
        }
      } finally {
        if (activeRequestIdRef.current === requestId) {
          setIsStreaming(false);
          setIsThinking(false);
          setToolStatusLabel(null);
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
        }
      }
    },
    [canViewFinancials, userRole, ensureServerAuthToken, clearStreamScheduledFlushes]
  );

  const updateExecutableActionStatus = useCallback(
    (
      msgId: string,
      actionId: string,
      status: 'pending' | 'executed' | 'dismissed' | 'error',
      resultMessage?: string
    ) => {
      const session = currentSessionRef.current;
      if (!session) return;
      const updatedMessages = session.messages.map((m) => {
        if (m.id !== msgId || !m.executableActions) return m;
        return {
          ...m,
          executableActions: m.executableActions.map((act) =>
            act.id === actionId ? { ...act, status, resultMessage } : act
          ),
        };
      });
      const updatedSession: AssistantSession = { ...session, messages: updatedMessages };
      setCurrentSession(updatedSession);
      saveSession(updatedSession);
    },
    []
  );

  const handleExecuteActionCard = useCallback(
    async (msgId: string, actionId: string) => {
      const session = currentSessionRef.current;
      const msg = session?.messages.find((m) => m.id === msgId);
      const targetAction = msg?.executableActions?.find((a) => a.id === actionId);
      if (!targetAction || targetAction.status === 'executed') return;

      if (targetAction.type === 'START_GUIDE') {
        const wfId = targetAction.payload?.workflowId as GuideWorkflowId | undefined;
        if (wfId && onStartInteractiveGuide) {
          playAtelierSound('pop');
          updateExecutableActionStatus(msgId, actionId, 'executed', 'تم تشغيل الجولة التفاعلية على الشاشة');
          onClose();
          onStartInteractiveGuide(wfId);
          return;
        }
      }

      if (!onExecuteAssistantAction) return;
      playAtelierSound('pop');
      const result = await onExecuteAssistantAction(targetAction);
      updateExecutableActionStatus(
        msgId,
        actionId,
        result.success ? 'executed' : 'error',
        result.message
      );
      if (result.success) {
        playAtelierSound('aiComplete');
      }
    },
    [onExecuteAssistantAction, onStartInteractiveGuide, onClose, updateExecutableActionStatus]
  );

  const handleDismissActionCard = useCallback(
    (msgId: string, actionId: string) => {
      playAtelierSound('pop');
      updateExecutableActionStatus(msgId, actionId, 'dismissed');
    },
    [updateExecutableActionStatus]
  );

  const handleExecuteAllActionCards = useCallback(
    async (msgId: string) => {
      if (!onExecuteAssistantAction) return;
      const session = currentSessionRef.current;
      const msg = session?.messages.find((m) => m.id === msgId);
      const pending = (msg?.executableActions || []).filter(
        (a) => !a.status || a.status === 'pending' || a.status === 'error'
      );
      for (const act of pending) {
        const result = await onExecuteAssistantAction(act);
        updateExecutableActionStatus(
          msgId,
          act.id,
          result.success ? 'executed' : 'error',
          result.message
        );
      }
      playAtelierSound('aiComplete');
    },
    [onExecuteAssistantAction, updateExecutableActionStatus]
  );

  const handleSendMessageRef = useRef(handleSendMessage);
  handleSendMessageRef.current = handleSendMessage;

  useEffect(() => {
    if (!isOpen) {
      cancelOngoingStream();
      handledInitialPromptRef.current = null;
      setShowMobileHistory(false);
      setRenamingSessionId(null);
      setShowCapabilitiesMenu(false);
      return;
    }

    const available = getWorkshopSessions(workshopType, shop.id);
    setSessionsList(available);

    const activeId = getActiveSessionId(shop.id);
    let session = activeId ? getSessionById(activeId, shop.id) : null;

    if (!session || session.workshopType !== workshopType) {
      if (available.length > 0) {
        session = available[0];
        setActiveSessionId(session.id, shop.id);
      } else {
        session = createNewSession(workshopType, 'محادثة جديدة', shop.id);
      }
    }

    setCurrentSession(session);
    userScrolledUpRef.current = false;

    if (
      typeof initialPrompt === 'string' &&
      initialPrompt.trim() &&
      handledInitialPromptRef.current !== initialPrompt.trim()
    ) {
      handledInitialPromptRef.current = initialPrompt.trim();
      handleSendMessageRef.current(initialPrompt.trim(), session);
    }
  }, [isOpen, workshopType, shop.id, initialPrompt, cancelOngoingStream]);

  useEffect(() => {
    if (userScrolledUpRef.current) return;
    const container = chatScrollRef.current;
    if (!container) return;

    if (scrollRafRef.current) {
      cancelAnimationFrame(scrollRafRef.current);
    }

    scrollRafRef.current = requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
      scrollRafRef.current = null;
    });

    return () => {
      if (scrollRafRef.current) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, [currentSession?.messages, streamingContent, isStreaming, isThinking]);

  const handleChatScroll = useCallback(() => {
    const container = chatScrollRef.current;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    const isAwayFromBottom = distanceFromBottom > 120;
    userScrolledUpRef.current = isAwayFromBottom;
    setShowScrollBottom((prev) => (prev === isAwayFromBottom ? prev : isAwayFromBottom));
  }, []);

  const scrollToBottom = useCallback(() => {
    userScrolledUpRef.current = false;
    setShowScrollBottom(false);
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleStartNewChat = useCallback(() => {
    playAtelierSound('pop');
    cancelOngoingStream();
    const newSession = createNewSession(workshopType, 'محادثة جديدة', shop.id);
    setCurrentSession(newSession);
    setSessionsList(getWorkshopSessions(workshopType, shop.id));
    setShowMobileHistory(false);
    userScrolledUpRef.current = false;
  }, [cancelOngoingStream, workshopType, shop.id]);

  const handleSelectSession = useCallback(
    (s: AssistantSession) => {
      playAtelierSound('pop');
      cancelOngoingStream();
      userScrolledUpRef.current = false;
      setCurrentSession(s);
      setActiveSessionId(s.id, shop.id);
      setShowMobileHistory(false);
    },
    [cancelOngoingStream, shop.id]
  );

  const handleCommitRename = useCallback(
    (session: AssistantSession) => {
      const cleaned = renameDraft.trim();
      setRenamingSessionId(null);
      if (!cleaned || cleaned === session.title) return;
      const updated: AssistantSession = { ...session, title: cleaned };
      saveSession(updated);
      setSessionsList(getWorkshopSessions(workshopType, shop.id));
      if (currentSessionRef.current?.id === session.id) {
        setCurrentSession(updated);
      }
    },
    [renameDraft, workshopType, shop.id]
  );

  const handleDeleteSession = useCallback(
    (e: React.MouseEvent, sId: string) => {
      e.stopPropagation();
      deleteSession(sId, shop.id);
      const updated = getWorkshopSessions(workshopType, shop.id);
      setSessionsList(updated);

      if (currentSessionRef.current?.id === sId) {
        if (updated.length > 0) {
          setCurrentSession(updated[0]);
          setActiveSessionId(updated[0].id, shop.id);
        } else {
          const fresh = createNewSession(workshopType, 'محادثة جديدة', shop.id);
          setCurrentSession(fresh);
          setSessionsList(getWorkshopSessions(workshopType, shop.id));
        }
      }
    },
    [workshopType, shop.id]
  );

  const handleEditUserMessage = useCallback(
    (msgId: string, updatedText: string) => {
      cancelOngoingStream();
      const session = currentSessionRef.current;
      if (!session) return;
      const idx = session.messages.findIndex((m) => m.id === msgId);
      if (idx === -1) return;
      const priorMessages = session.messages.slice(0, idx);
      const truncatedSession: AssistantSession = {
        ...session,
        messages: priorMessages,
      };
      setCurrentSession(truncatedSession);
      handleSendMessage(updatedText, truncatedSession);
    },
    [cancelOngoingStream, handleSendMessage]
  );

  const handleRetryMessage = useCallback(
    (retryPrompt: string) => {
      cancelOngoingStream();
      const session = currentSessionRef.current;
      if (!session) return;
      const msgs = [...session.messages];
      if (msgs.length > 0 && msgs[msgs.length - 1].isError) {
        msgs.pop();
        if (msgs.length > 0 && msgs[msgs.length - 1].role === 'user') {
          msgs.pop();
        }
      }
      const cleanedSession: AssistantSession = {
        ...session,
        messages: msgs,
      };
      setCurrentSession(cleanedSession);
      setRestoredDraft({ id: Date.now(), text: '', clearIfMatches: retryPrompt });
      handleSendMessage(retryPrompt, cleanedSession);
    },
    [cancelOngoingStream, handleSendMessage]
  );

  const handleRegenerateLast = useCallback(() => {
    cancelOngoingStream();
    const session = currentSessionRef.current;
    if (!session) return;
    const msgs = [...session.messages];
    if (msgs.length < 2) return;
    const lastMsg = msgs[msgs.length - 1];
    const prevUserMsg = msgs[msgs.length - 2];
    if (lastMsg.role !== 'assistant' || prevUserMsg.role !== 'user') return;

    const promptToResend = prevUserMsg.content;
    const trimmedMsgs = msgs.slice(0, -2);
    const cleanedSession: AssistantSession = {
      ...session,
      messages: trimmedMsgs,
    };
    setCurrentSession(cleanedSession);
    handleSendMessage(promptToResend, cleanedSession);
  }, [cancelOngoingStream, handleSendMessage]);

  const handleActionClick = useCallback(
    (action: AssistantAction) => {
      playAtelierSound('pop');

      if (action.type === 'ASK_QUESTION') {
        handleSendMessage(action.target || action.label);
        return;
      }

      switch (action.type) {
        case 'OPEN_ORDER':
          if (action.target && onOpenOrderByNumber) {
            onOpenOrderByNumber(String(action.target));
            onClose();
          } else {
            onNavigateTab('orders');
            onClose();
          }
          break;
        case 'OPEN_QUICK_POS':
          if (onOpenQuickPosByNumber) {
            onOpenQuickPosByNumber(action.target ? String(action.target) : undefined);
            onClose();
          } else {
            onNavigateTab('accounts');
            onClose();
          }
          break;
        case 'OPEN_WHATSAPP':
          if (onOpenWhatsAppModal) {
            onOpenWhatsAppModal(action.target ? String(action.target) : undefined);
            onClose();
          } else {
            onNavigateTab('orders');
            onClose();
          }
          break;
        case 'OPEN_PRODUCTION_BOARD':
          if (onOpenProductionBoard) {
            onOpenProductionBoard();
            onClose();
          } else {
            onNavigateTab('orders');
            onClose();
          }
          break;
        case 'NAVIGATE_TAB': {
          const validTabs: AppTab[] = [
            'dashboard',
            'orders',
            'yalak',
            'graduation',
            'neckties',
            'clients',
            'inventory',
            'customizer',
            'accounts',
            'reports',
            'settings',
          ];
          const targetTab = action.target as AppTab | undefined;
          if (targetTab && validTabs.includes(targetTab)) {
            onNavigateTab(targetTab);
            onClose();
          }
          break;
        }
        case 'TRIGGER_NEW_ORDER':
          onOpenNewOrder();
          onClose();
          break;
        case 'TRIGGER_NEW_CLIENT':
          onOpenNewClient();
          onClose();
          break;
        case 'TRIGGER_DELIVERY_ALERTS':
          if (onOpenDeliveryAlerts) {
            onOpenDeliveryAlerts();
            onClose();
          }
          break;
        case 'TRIGGER_WHATSAPP':
          if (onOpenWhatsAppModal) {
            onOpenWhatsAppModal();
          } else {
            onNavigateTab('orders');
          }
          onClose();
          break;
        case 'START_GUIDE':
          if (action.target && onStartInteractiveGuide) {
            onClose();
            onStartInteractiveGuide(String(action.target) as GuideWorkflowId);
          }
          break;
        case 'TRIGGER_SHOP_PROFILE':
          if (onOpenShopProfile) {
            onOpenShopProfile();
          } else {
            onNavigateTab('settings');
          }
          onClose();
          break;
      }
    },
    [
      handleSendMessage,
      onNavigateTab,
      onClose,
      onOpenNewOrder,
      onOpenNewClient,
      onOpenDeliveryAlerts,
      onOpenWhatsAppModal,
      onOpenOrderByNumber,
      onOpenQuickPosByNumber,
      onOpenProductionBoard,
      onOpenShopProfile,
      onStartInteractiveGuide,
    ]
  );

  const handleCopyMessage = useCallback(async (msgId: string, content: string) => {
    const ok = await copyTextToClipboard(formatAssistantTextForPlainCopy(content));
    if (!ok) return;
    setCopiedMsgId(msgId);
    playAtelierSound('pop');
    if (copyMsgTimerRef.current !== null) {
      window.clearTimeout(copyMsgTimerRef.current);
    }
    copyMsgTimerRef.current = window.setTimeout(() => {
      copyMsgTimerRef.current = null;
      setCopiedMsgId(null);
    }, 1800);
  }, []);

  const handleRestoreDraftToComposer = useCallback((promptText: string) => {
    setRestoredDraft({ id: Date.now(), text: promptText, force: true });
  }, []);

  const handleComposerFocus = useCallback(() => {
    if (!isDesktopViewport && !userScrolledUpRef.current) {
      window.setTimeout(() => {
        if (chatScrollRef.current) {
          chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
        }
      }, 120);
    }
  }, [isDesktopViewport]);

  const handleSendFollowUp = useCallback(
    (prompt: string) => {
      handleSendMessage(prompt);
    },
    [handleSendMessage]
  );

  const handleReauth = useCallback(() => {
    if (!onRequestReauth) return;
    onClose();
    onRequestReauth();
  }, [onClose, onRequestReauth]);

  const handleOpenWhatsAppDirect = useMemo(() => {
    if (!onOpenWhatsAppModal) return undefined;
    return () => {
      onOpenWhatsAppModal();
      onClose();
    };
  }, [onOpenWhatsAppModal, onClose]);

  useEffect(() => {
    if (!showCapabilitiesMenu) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (capabilitiesMenuRef.current && !capabilitiesMenuRef.current.contains(e.target as Node)) {
        setShowCapabilitiesMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [showCapabilitiesMenu]);

  useEffect(() => {
    if (!isOpen) return;
    const onWinKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showCapabilitiesMenu) {
        setShowCapabilitiesMenu(false);
        return;
      }
      if (showMobileHistory) {
        setShowMobileHistory(false);
        return;
      }
      if (!renamingSessionId) onClose();
    };
    window.addEventListener('keydown', onWinKeyDown);
    return () => window.removeEventListener('keydown', onWinKeyDown);
  }, [isOpen, onClose, renamingSessionId, showCapabilitiesMenu, showMobileHistory]);

  if (!isOpen || typeof document === 'undefined') return null;

  const userMessagesCount = currentSession?.messages.filter((m) => m.role === 'user').length || 0;
  const isEmptySession = userMessagesCount === 0;
  const headerTitle =
    isEmptySession || !currentSession?.title || currentSession.title === 'محادثة جديدة'
      ? 'مساعد غُرزة الذكي'
      : currentSession.title;

  const backdropStyle: React.CSSProperties | undefined =
    !isDesktopViewport && mobileViewportStyle
      ? {
          top: `${mobileViewportStyle.top}px`,
          height: `${mobileViewportStyle.height}px`,
          bottom: 'auto',
        }
      : undefined;

  return createPortal(
    <div
      style={backdropStyle}
      className={`fixed inset-0 z-[70] flex items-center justify-center bg-[#060E14]/72 dark:bg-[#050C11]/86 md:bg-[#060E14]/65 md:dark:bg-[#050C11]/82 md:backdrop-blur-[5px] overscroll-contain ai-portal-backdrop select-text ${
        isExpanded ? 'p-0' : 'p-0 sm:p-4'
      }`}
      dir="rtl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="مساعد غُرزة الذكي"
        className={`relative bg-[#F3EBD9] dark:bg-[#0F1B23] text-[#1B252D] dark:text-[#E4ECF0] flex overflow-hidden ai-portal-dialog-enter transition-[width,height,border-radius] duration-150 ${
          isExpanded
            ? 'w-screen h-full rounded-none border-0'
            : 'w-full sm:w-[95vw] sm:max-w-[1200px] h-full sm:h-[90vh] sm:max-h-[880px] rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-[#C9B99B]/80 dark:border-[#E5944D]/25'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Collapsible Conversation Sidebar (Desktop) */}
        {isSidebarOpen && (
          <aside className="hidden lg:flex w-[264px] shrink-0 flex-col bg-[#ECE2CE] dark:bg-[#0B141B] border-l border-[#D6C7AE] dark:border-[#1E2E38] ai-portal-sidebar-glide">
            <div className="p-3 space-y-2 border-b border-[#D6C7AE] dark:border-[#1C2A34]">
              <button
                type="button"
                onClick={handleStartNewChat}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#FBF7EE] dark:bg-[#14222B] hover:bg-white dark:hover:bg-[#1B2D38] border border-[#D4C5AC] dark:border-[#263843] text-xs font-bold text-[#141F26] dark:text-white transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#A8531B] dark:text-[#E5944D]" />
                  <span>محادثة جديدة</span>
                </span>
              </button>

              {sessionsList.length >= 2 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#665C4E] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={historyQuery}
                    onChange={(e) => setHistoryQuery(e.target.value)}
                    placeholder="بحث في السجل..."
                    className="w-full pr-8 pl-2.5 py-1.5 rounded-xl bg-[#FBF7EE] dark:bg-[#132028] border border-[#D4C5AC] dark:border-[#243640] text-xs text-[#141F26] dark:text-[#DDE4EA] placeholder:text-[#756A5B] outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-4">
              {groupedSessions.length === 0 ? (
                <p className="text-[11.5px] text-[#5C5347] dark:text-[#7E929E] text-center py-8 px-2">
                  {historyQuery ? 'لا توجد نتائج مطابقة' : 'لا توجد محادثات محفوظة بعد'}
                </p>
              ) : (
                groupedSessions.map((group) => (
                  <div key={group.label} className="space-y-1">
                    <div className="px-2.5 text-[11px] font-bold text-[#665C4E] dark:text-[#7B8F9C]">
                      {group.label}
                    </div>
                    {group.items.map((s) => {
                      const isSelected = currentSession?.id === s.id;
                      const isRenaming = renamingSessionId === s.id;
                      return (
                        <div
                          key={s.id}
                          onClick={() => {
                            if (!isRenaming) handleSelectSession(s);
                          }}
                          className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl cursor-pointer transition-colors border ${
                            isSelected
                              ? 'bg-[#FBF7EE] dark:bg-[#15242E] border-[#CFC0A5] dark:border-[#2B404C] shadow-2xs'
                              : 'bg-transparent border-transparent hover:bg-[#F3EBDC] dark:hover:bg-[#121E26]'
                          }`}
                        >
                          {isRenaming ? (
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              onBlur={() => handleCommitRename(s)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCommitRename(s);
                                if (e.key === 'Escape') setRenamingSessionId(null);
                              }}
                              autoFocus
                              className="w-full px-2 py-1 rounded-lg bg-white dark:bg-[#0F1B23] border border-[#A8531B] text-xs font-semibold text-[#141F26] dark:text-white outline-none"
                            />
                          ) : (
                            <>
                              <span className="text-xs font-semibold text-[#1B252D] dark:text-[#E2EAEF] truncate flex-1">
                                {s.title}
                              </span>
                              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setRenamingSessionId(s.id);
                                    setRenameDraft(s.title);
                                  }}
                                  className="w-6 h-6 flex items-center justify-center text-[#5C5347] hover:text-[#141F26] dark:hover:text-white rounded-md hover:bg-[#E4D8C3] dark:hover:bg-[#1E2E38] cursor-pointer"
                                  title="إعادة تسمية"
                                  aria-label="إعادة تسمية"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteSession(e, s.id)}
                                  className="w-6 h-6 flex items-center justify-center text-[#5C5347] hover:text-[#C44B5C] rounded-md hover:bg-[#C44B5C]/12 cursor-pointer"
                                  title="حذف المحادثة"
                                  aria-label="حذف المحادثة"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Quiet Workspace Identity Footer */}
            <div className="px-3.5 py-3 border-t border-[#D6C7AE] dark:border-[#1C2A34] flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#154A52] dark:bg-[#226771] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#141F26] dark:text-[#EEF3F6] truncate">
                  {currentUser?.name || shop.ownerName || 'إدارة المشغل'}
                </div>
                <div className="text-[11px] text-[#5C5347] dark:text-[#7E929E] truncate">
                  {shop.name} · {roleLabel}
                </div>
              </div>
            </div>
          </aside>
        )}

        {/* Main Conversation Workspace */}
        <div
          className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden"
          onDragOver={(e) => {
            if (e.dataTransfer?.types?.includes('Files')) {
              e.preventDefault();
              if (!isDragOver) setIsDragOver(true);
            }
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDragOver(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            if (e.dataTransfer?.files?.length) {
              handleAddFiles(e.dataTransfer.files);
            }
          }}
        >
          {isDragOver && (
            <div className="absolute inset-0 z-40 bg-[#F3EBD9]/95 dark:bg-[#0F1B23]/94 border-2 border-dashed border-[#A8531B] dark:border-[#C4A265] m-3 rounded-2xl flex flex-col items-center justify-center gap-3 pointer-events-none">
              <div className="w-14 h-14 rounded-2xl bg-[#CC7233]/15 dark:bg-[#E5944D]/15 text-[#A8531B] dark:text-[#E5944D] flex items-center justify-center">
                <ImagePlus className="w-7 h-7" />
              </div>
              <div className="text-base font-bold text-[#141F26] dark:text-white">
                أفلت الصورة هنا للتحليل الفوري
              </div>
              <div className="text-xs text-[#5A5145] dark:text-[#8EA1AD]">
                صور الأقمشة، موديلات الثياب، أو أوراق المقاسات
              </div>
            </div>
          )}

          {/* Minimalist Top Bar — Safe-Area Aware & 44px Mobile Touch Targets */}
          <header className="min-h-[56px] sm:min-h-[52px] pt-[env(safe-area-inset-top)] px-2.5 sm:px-5 border-b border-[#D6C7AE] dark:border-[#1E2E38] bg-[#ECE2CE]/95 dark:bg-[#0F1B23]/95 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsSidebarOpen((v) => !v)}
                className="hidden lg:flex w-8 h-8 rounded-lg items-center justify-center text-[#4C443A] dark:text-[#96A8B3] hover:bg-[#E0D3BC] dark:hover:bg-[#1A2A34] hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer shrink-0"
                title={isSidebarOpen ? 'إخفاء السجل' : 'إظهار السجل'}
                aria-label={isSidebarOpen ? 'إخفاء السجل' : 'إظهار السجل'}
              >
                {isSidebarOpen ? (
                  <PanelRightClose className="w-4 h-4" />
                ) : (
                  <PanelRightOpen className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowMobileHistory((v) => !v)}
                className={`lg:hidden w-10 h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  showMobileHistory
                    ? 'bg-[#154A52] text-white border-[#154A52]'
                    : 'border-[#D4C5AC] dark:border-[#263843] bg-[#FBF7EE] dark:bg-[#14222B] text-[#1B252D] dark:text-[#DCE4EA]'
                }`}
                title="سجل المحادثات"
                aria-label="سجل المحادثات"
              >
                <Clock className="w-[18px] h-[18px] sm:w-4 sm:h-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <GhorzahAiMark className="hidden sm:inline-block lg:hidden w-4 h-4 text-[#A8531B] dark:text-[#E5944D] shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-[14px] sm:text-sm font-bold text-[#141F26] dark:text-[#F0F5F8] truncate leading-tight">
                    {headerTitle}
                  </h2>
                </div>
              </div>
            </div>

            <div ref={capabilitiesMenuRef} className="flex items-center gap-1 sm:gap-1 shrink-0 relative">
              <button
                type="button"
                onClick={() => {
                  playAtelierSound('pop');
                  setShowCapabilitiesMenu((v) => !v);
                }}
                className={`flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:h-8 sm:px-2.5 rounded-xl sm:rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showCapabilitiesMenu
                    ? 'bg-[#154A52] text-white border-[#154A52]'
                    : 'border-[#D4C5AC] dark:border-[#263843] bg-[#FBF7EE] dark:bg-[#14222B] hover:bg-white dark:hover:bg-[#1C2C36] text-[#154A52] dark:text-[#9FD0D7]'
                }`}
                title="صلاحيات وخيارات المساعد"
                aria-label="صلاحيات وخيارات المساعد"
              >
                <ShieldCheck className="w-[18px] h-[18px] sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden md:inline">صلاحيات الذكاء ({roleLabel})</span>
              </button>

              {showCapabilitiesMenu && (
                <div className="absolute left-0 top-12 sm:top-10 z-30 w-[min(21rem,calc(100vw-1.5rem))] sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[#D4C5AC] dark:border-[#283945] bg-[#FBF7EE] dark:bg-[#14222B] shadow-xl p-4 space-y-3 text-right">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E3D6C0] dark:border-[#23323C]">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#154A52] dark:text-[#E5944D]" />
                      <span className="text-xs font-bold text-[#141F26] dark:text-white">
                        صلاحيات وقدرات غُرزة الذكي ({roleLabel})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCapabilitiesMenu(false)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5C5347] hover:text-[#141F26] dark:hover:text-white cursor-pointer"
                      aria-label="إغلاق القائمة"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Mobile Quick Utilities tucked neatly out of top bar */}
                  <div className="flex sm:hidden items-center gap-2 pb-2.5 border-b border-[#E3D6C0] dark:border-[#23323C]">
                    <button
                      type="button"
                      onClick={handleToggleSound}
                      className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D4C5AC] dark:border-[#273842] bg-[#F3EBD9] dark:bg-[#192832] text-xs font-semibold text-[#141F26] dark:text-[#E2EAEF] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-[#154A52] dark:text-[#8AC0C7]" /> : <VolumeX className="w-3.5 h-3.5" />}
                      <span>{soundEnabled ? 'الصوت مفعّل' : 'الصوت مكتوم'}</span>
                    </button>
                    {!isEmptySession && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCapabilitiesMenu(false);
                          handleExportBriefing();
                        }}
                        className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D4C5AC] dark:border-[#273842] bg-[#F3EBD9] dark:bg-[#192832] text-xs font-semibold text-[#141F26] dark:text-[#E2EAEF] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#A8531B] dark:text-[#E5944D]" />
                        <span>تصدير المحادثة</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 text-[12px] text-[#3A332A] dark:text-[#B4C3CD]">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1] shrink-0 mt-0.5" />
                      <span>بحث حي في الطلبات، العملاء، المقاسات، الأقمشة، والكرفتات.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1] shrink-0 mt-0.5" />
                      <span>شروحات منظمة خطوة بخطوة وجولات إرشادية داخل شاشات غُرزة.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1] shrink-0 mt-0.5" />
                      <span>تحديث المراحل، الاستعجال، والملاحظات ببطاقات موافقة قبل التنفيذ.</span>
                    </div>
                    {canViewFinancials && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1] shrink-0 mt-0.5" />
                        <span>متابعة التحصيل والذمم وإضافة عملاء جدد.</span>
                      </div>
                    )}
                    {userRole === 'owner' && (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#14643E] dark:text-[#74C9A1] shrink-0 mt-0.5" />
                        <span>تحليل المصروفات التشغيلية وتكلفة الأقمشة وصافي التدفق.</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  handleStartNewChat();
                  setComposerFocusTrigger((n) => n + 1);
                }}
                className={`${
                  isSidebarOpen ? 'lg:hidden flex' : 'flex'
                } items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:h-8 sm:px-2.5 rounded-xl sm:rounded-lg border border-[#D4C5AC] dark:border-[#263843] bg-[#FBF7EE] dark:bg-[#14222B] hover:bg-white dark:hover:bg-[#1C2C36] text-xs font-semibold text-[#141F26] dark:text-[#E2EAEF] transition-colors cursor-pointer whitespace-nowrap`}
                title="محادثة جديدة"
                aria-label="محادثة جديدة"
              >
                <Plus className="w-[18px] h-[18px] sm:w-3.5 sm:h-3.5 text-[#A8531B] dark:text-[#E5944D]" />
                <span className="hidden sm:inline">جديد</span>
              </button>

              {!isEmptySession && (
                <button
                  type="button"
                  onClick={handleExportBriefing}
                  className="hidden sm:flex w-8 h-8 rounded-lg items-center justify-center text-[#4C443A] dark:text-[#96A8B3] hover:bg-[#E0D3BC] dark:hover:bg-[#1A2A34] hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer"
                  title="تصدير المحادثة"
                  aria-label="تصدير المحادثة"
                >
                  <Download className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleSound}
                className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'text-[#154A52] dark:text-[#8AC0C7] hover:bg-[#E0D3BC] dark:hover:bg-[#1A2A34]'
                    : 'text-[#6B6153] dark:text-[#667985] hover:bg-[#E0D3BC] dark:hover:bg-[#1A2A34]'
                }`}
                title={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
                aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  playAtelierSound('modeSwitch');
                  setIsExpanded((v) => !v);
                }}
                className="hidden sm:flex w-8 h-8 rounded-lg items-center justify-center text-[#4C443A] dark:text-[#96A8B3] hover:bg-[#E0D3BC] dark:hover:bg-[#1A2A34] hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer"
                title={isExpanded ? 'تصغير' : 'ملء الشاشة'}
                aria-label={isExpanded ? 'تصغير' : 'ملء الشاشة'}
              >
                {isExpanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg text-[#4C443A] dark:text-[#96A8B3] hover:text-[#141F26] dark:hover:text-white hover:bg-[#E0D3BC] dark:hover:bg-[#1A2A34] flex items-center justify-center transition-colors cursor-pointer"
                title="إغلاق"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </header>

          {/* Contextual Error Diagnosis & Paused Tour Strip */}
          {(uiContextSnapshot.lastError || (pausedGuideTitle && onResumePausedGuide)) && (
            <div className="px-3 sm:px-5 py-2 border-b border-[#D6C7AE] dark:border-[#1E2E38] bg-[#F8F2E6] dark:bg-[#132028] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              {uiContextSnapshot.lastError && (
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <AlertCircle className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
                  <span className="text-[#1B252D] dark:text-[#DCE4EA] truncate">
                    تنبيه حالي: <strong className="font-bold">{uiContextSnapshot.lastError.message}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const errText = uiContextSnapshot.lastError?.message || '';
                      clearSmartUiError();
                      handleSendMessage(`ظهر لي هذا الخطأ في الشاشة الحالية: «${errText}». اشرح لي السبب وكيف أصلحه خطوة بخطوة؟`);
                    }}
                    className="min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg bg-[#FAECEE] dark:bg-[#2E1A1E] hover:bg-[#C44B5C] hover:text-white border border-[#DFB2BA] dark:border-[#5D2E36] text-[11px] font-bold text-[#9F1239] dark:text-[#FCA5A5] transition-colors shrink-0 cursor-pointer"
                  >
                    تشخيص وإصلاح
                  </button>
                  <button
                    type="button"
                    onClick={() => clearSmartUiError()}
                    className="text-[#5C5347] hover:text-[#141F26] dark:hover:text-white p-1.5 rounded cursor-pointer shrink-0"
                    title="تجاهل التنبيه"
                    aria-label="تجاهل التنبيه"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {pausedGuideTitle && onResumePausedGuide && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-semibold text-[#5A5145] dark:text-[#96A8B3]">
                    جولة متوقفة: {pausedGuideTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playAtelierSound('pop');
                      onClose();
                      onResumePausedGuide();
                    }}
                    className="inline-flex items-center gap-1 min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg bg-[#154A52] hover:bg-[#103A41] text-white text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>استكمال</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Body Container (anchors Mobile History & Scroll-to-Bottom accurately without hardcoded offsets) */}
          <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Mobile History Slide-Over with Search, Rename & Delete */}
            {showMobileHistory && (
              <div className="lg:hidden absolute inset-0 z-20 bg-[#F3EBD9] dark:bg-[#0F1B23] flex flex-col p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain animate-in fade-in duration-150">
                <div className="flex items-center justify-between pb-3.5 mb-3 border-b border-[#D6C7AE] dark:border-[#243640]">
                  <div>
                    <h3 className="text-sm font-bold text-[#141F26] dark:text-[#EEF3F6]">
                      المحادثات السابقة
                    </h3>
                    <p className="text-[11px] text-[#5C5347] dark:text-[#8EA1AD] mt-0.5">
                      {shop.name} · {sessionsList.length} محادثة
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setShowMobileHistory(false)}>
                    عودة للمحادثة
                  </Button>
                </div>

                {sessionsList.length >= 2 && (
                  <div className="relative mb-3.5">
                    <Search className="w-4 h-4 text-[#665C4E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={historyQuery}
                      onChange={(e) => setHistoryQuery(e.target.value)}
                      placeholder="ابحث في المحادثات السابقة..."
                      className="w-full min-h-[44px] pr-9 pl-3 py-2 rounded-xl bg-[#FBF7EE] dark:bg-[#14222B] border border-[#D4C5AC] dark:border-[#263843] text-[14px] text-[#141F26] dark:text-[#EEF3F6] placeholder:text-[#756A5B] outline-none"
                    />
                  </div>
                )}

                {groupedSessions.length === 0 ? (
                  <EmptyState
                    icon={<Clock className="w-6 h-6" />}
                    title={historyQuery ? 'لا توجد نتائج مطابقة' : 'لا توجد محادثات سابقة بعد'}
                    description={
                      historyQuery
                        ? 'جرّب كلمة بحث أخرى أو امسح مربع البحث.'
                        : 'ابدأ بسؤال المساعد وسنقوم بحفظ المحادثات هنا للرجوع إليها في أي وقت.'
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    {groupedSessions.map((group) => (
                      <div key={group.label} className="space-y-2">
                        <div className="text-[11px] font-bold text-[#665C4E] dark:text-[#7E929E]">
                          {group.label}
                        </div>
                        {group.items.map((s) => {
                          const isSelected = currentSession?.id === s.id;
                          const isRenaming = renamingSessionId === s.id;
                          return (
                            <div
                              key={s.id}
                              onClick={() => {
                                if (!isRenaming) handleSelectSession(s);
                              }}
                              className={`flex items-center justify-between gap-2 min-h-[58px] p-3.5 rounded-xl border cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#E3EEF0] dark:bg-[#182C33] border-[#9FBCC4] dark:border-[#2E4952]'
                                  : 'bg-[#FBF7EE] dark:bg-[#14222B] border-[#D6C7AE] dark:border-[#243640]'
                              }`}
                            >
                              {isRenaming ? (
                                <input
                                  type="text"
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  onBlur={() => handleCommitRename(s)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleCommitRename(s);
                                    if (e.key === 'Escape') setRenamingSessionId(null);
                                  }}
                                  autoFocus
                                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0F1B23] border border-[#A8531B] text-[14px] font-semibold text-[#141F26] dark:text-white outline-none"
                                />
                              ) : (
                                <>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-[14px] font-semibold text-[#141F26] dark:text-[#EEF3F6] truncate">
                                      {s.title}
                                    </div>
                                    <div className="text-[11.5px] text-[#5C5347] dark:text-[#8EA1AD] mt-0.5 tabular-nums">
                                      {s.messages.filter((m) => m.role === 'user').length} سؤال
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setRenamingSessionId(s.id);
                                        setRenameDraft(s.title);
                                      }}
                                      className="min-h-[42px] min-w-[42px] flex items-center justify-center text-[#5C5347] hover:text-[#141F26] dark:hover:text-white rounded-xl hover:bg-[#E7DCC7] dark:hover:bg-[#1E2E38] transition-colors cursor-pointer"
                                      title="إعادة تسمية"
                                      aria-label="إعادة تسمية"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => handleDeleteSession(e, s.id)}
                                      className="min-h-[42px] min-w-[42px] flex items-center justify-center text-[#5C5347] hover:text-[#C44B5C] rounded-xl hover:bg-[#C44B5C]/12 transition-colors cursor-pointer"
                                      title="حذف المحادثة"
                                      aria-label="حذف المحادثة"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Chat Feed / Empty Home Canvas */}
            <div
              ref={chatScrollRef}
              onScroll={handleChatScroll}
              className={`flex-1 overflow-y-auto overscroll-contain touch-pan-y px-3.5 sm:px-8 py-4 sm:py-6 ${
                !isEmptySession ? 'ai-scroll-fade-mask' : ''
              }`}
            >
              {isEmptySession ? (
                <div className="relative min-h-full flex flex-col items-center justify-center max-w-[680px] mx-auto py-3 sm:py-6 space-y-5 sm:space-y-7">
                  {/* Centered Signature Mark + Calm Greeting + Quiet Live Summary */}
                  <div className="relative z-10 text-center space-y-2.5 px-1">
                    <div className="w-11 h-11 mx-auto rounded-2xl bg-[#154A52]/10 dark:bg-[#E5944D]/14 border border-[#154A52]/20 dark:border-[#E5944D]/25 flex items-center justify-center text-[#A8531B] dark:text-[#E5944D]">
                      <GhorzahAiMark className="w-6 h-6" />
                    </div>
                    <h3 className="text-[21px] sm:text-[26px] font-extrabold text-[#141F26] dark:text-[#F4F8FA] tracking-tight text-balance leading-tight">
                      {getTimeAwareGreeting(firstName)}
                    </h3>

                    {scopedAnalytics && (
                      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-[#5A5145] dark:text-[#8EA1AD] tabular-nums">
                        <button
                          type="button"
                          onClick={() => handleSendMessage('ما هي الطلبات الجارية الآن وحالة كل طلب؟')}
                          className="min-h-[36px] sm:min-h-0 px-1 py-1 hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer"
                        >
                          قيد العمل:{' '}
                          <strong className="text-[#154A52] dark:text-[#8AC0C7]">
                            {scopedAnalytics.operations.activeOrdersCount}
                          </strong>
                        </button>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleSendMessage('اذكر لي الطلبات المتأخرة ومواعيد اليوم بالتفصيل؟')
                          }
                          className="min-h-[36px] sm:min-h-0 px-1 py-1 hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer"
                        >
                          متأخرة:{' '}
                          <strong
                            className={
                              scopedAnalytics.operations.overdueOrdersCount > 0
                                ? 'text-[#B91C1C] dark:text-[#F87171]'
                                : 'text-[#15803D] dark:text-[#4ADE80]'
                            }
                          >
                            {scopedAnalytics.operations.overdueOrdersCount}
                          </strong>
                        </button>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleSendMessage('ما هي الأقمشة الناقصة أو التي أوشكت على النفاد؟')
                          }
                          className="min-h-[36px] sm:min-h-0 px-1 py-1 hover:text-[#141F26] dark:hover:text-white transition-colors cursor-pointer"
                        >
                          نواقص:{' '}
                          <strong
                            className={
                              scopedAnalytics.inventory.lowStockCount > 0
                                ? 'text-[#B45309] dark:text-[#FBBF24]'
                                : 'text-[#15803D] dark:text-[#4ADE80]'
                            }
                          >
                            {scopedAnalytics.inventory.lowStockCount}
                          </strong>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Centered Composer on Desktop Empty State */}
                  {isDesktopViewport && (
                    <div className="w-full">
                      <AssistantComposer
                        isOpen={isOpen}
                        isStreaming={isStreaming}
                        responseMode={responseMode}
                        focusMode={focusMode}
                        canViewFinancials={canViewFinancials}
                        pendingAttachments={pendingAttachments}
                        slashCommands={slashCommands}
                        onChangeMode={setResponseMode}
                        onChangeFocus={setFocusMode}
                        onAddFiles={handleAddFiles}
                        onRemoveAttachment={handleRemoveAttachment}
                        onSend={(txt, mode) => handleSendMessage(txt, undefined, mode)}
                        onStop={cancelOngoingStream}
                        onInputFocus={handleComposerFocus}
                        restoredDraft={restoredDraft}
                        centered={true}
                        focusTrigger={composerFocusTrigger}
                      />
                    </div>
                  )}

                  {/* Clean 2x2 Starter Prompt Grid */}
                  <div className="w-full grid grid-cols-1 xs:grid-cols-2 gap-2.5">
                    {starterCards.map((item, idx) => {
                      const IconComp = item.icon;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSendMessage(item.prompt)}
                          className="ai-card-interactive group p-3.5 rounded-2xl bg-[#FBF7EE] dark:bg-[#14222B] hover:bg-white dark:hover:bg-[#1A2B36] border border-[#D6C7AE] dark:border-[#243640] hover:border-[#B55B1E]/55 dark:hover:border-[#E5944D]/45 text-right cursor-pointer flex flex-row sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 min-h-[60px] xs:min-h-[88px] sm:min-h-0"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0 w-full">
                            <div className="w-8 h-8 rounded-lg bg-[#EFE6D5] dark:bg-[#1B2C36] text-[#A8531B] dark:text-[#E5944D] flex items-center justify-center shrink-0">
                              <IconComp className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-[#141F26] dark:text-[#E8EFF3] leading-snug line-clamp-2 sm:truncate">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-[#665C4E] dark:text-[#8EA1AD] mt-0.5 truncate">
                                {item.category}
                              </div>
                            </div>
                          </div>
                          <ArrowLeft className="hidden sm:block w-4 h-4 text-[#7A6F60] group-hover:text-[#A8531B] dark:group-hover:text-[#E5944D] shrink-0 transition-transform group-hover:-translate-x-0.5" />
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Step-by-Step Guide Launcher — Collapsible on mobile */}
                  {onStartInteractiveGuide && availableGuides.length > 0 && (
                    <div className="w-full rounded-2xl border border-[#D4C5AC] dark:border-[#243640] bg-[#FBF7EE]/90 dark:bg-[#14222B]/90 p-3 sm:p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setShowMobileGuides((v) => !v)}
                          className="flex items-center gap-2 min-h-[38px] sm:min-h-0 text-xs font-extrabold text-[#154A52] dark:text-[#9FD0D7] cursor-pointer sm:cursor-default flex-1 text-right"
                        >
                          <Compass className="w-4 h-4 text-[#A8531B] dark:text-[#E5944D] shrink-0" />
                          <span>جولات إرشادية خطوة بخطوة</span>
                          <span className="sm:hidden mr-auto text-[#665C4E] dark:text-[#8EA1AD]">
                            {showMobileGuides ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </span>
                        </button>
                        {availableGuides.length > 3 && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMobileGuides(true);
                              setShowAllGuidesDrawer((v) => !v);
                            }}
                            className="hidden sm:inline-block text-[11px] font-bold text-[#A8531B] dark:text-[#E5944D] hover:underline cursor-pointer"
                          >
                            {showAllGuidesDrawer ? 'عرض أقل' : `عرض الكل (${availableGuides.length})`}
                          </button>
                        )}
                      </div>
                      <div
                        className={`${
                          showMobileGuides ? 'grid' : 'hidden sm:grid'
                        } grid-cols-1 sm:grid-cols-3 gap-2`}
                      >
                        {(showAllGuidesDrawer || showMobileGuides
                          ? availableGuides.slice(0, showAllGuidesDrawer ? availableGuides.length : 4)
                          : availableGuides.slice(0, 3)
                        ).map((wf) => (
                          <button
                            key={wf.id}
                            type="button"
                            onClick={() => {
                              playAtelierSound('pop');
                              onClose();
                              onStartInteractiveGuide(wf.id);
                            }}
                            className="flex items-center justify-between gap-2 min-h-[46px] px-3 py-2 rounded-xl border border-[#D8C8AE] dark:border-[#283B47] bg-[#F5EEDF] dark:bg-[#182832] hover:border-[#8A6B3E] dark:hover:border-[#E5944D] text-right transition-colors cursor-pointer group"
                          >
                            <div className="min-w-0">
                              <div className="text-[12.5px] font-bold text-[#141F26] dark:text-[#EEF3F6] truncate">
                                {wf.title}
                              </div>
                              <div className="text-[10.5px] text-[#5C5347] dark:text-[#8EA1AD] truncate">
                                {wf.estimatedLabel}
                              </div>
                            </div>
                            <Play className="w-3.5 h-3.5 text-[#A8531B] dark:text-[#E5944D] shrink-0 fill-current group-hover:scale-110 transition-transform" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6 sm:space-y-8 max-w-[760px] mx-auto pb-6">
                  {currentSession?.messages.map((msg, index) => {
                    const isLastMessage = index === currentSession.messages.length - 1;
                    if (msg.role !== 'assistant') {
                      return (
                        <UserMessageBubble
                          key={msg.id}
                          msgId={msg.id}
                          content={msg.content}
                          attachments={msg.attachments}
                          timestamp={msg.timestamp}
                          userInitial={userInitial}
                          isStreaming={isStreaming}
                          onEditResend={handleEditUserMessage}
                        />
                      );
                    }
                    const isCurrentlyStreaming =
                      isLastMessage && isStreaming && streamingContent?.id === msg.id;
                    const displayMsg = isCurrentlyStreaming
                      ? { ...msg, content: streamingContent?.text || '' }
                      : msg;

                    return (
                      <AssistantMessageBubble
                        key={msg.id}
                        msg={displayMsg as ExtendedAssistantMessage}
                        isLastMessage={isLastMessage}
                        isCurrentlyStreaming={isCurrentlyStreaming}
                        showThinkingState={isLastMessage && isThinking}
                        toolStatusLabel={isLastMessage ? toolStatusLabel : null}
                        responseMode={responseMode}
                        isCopied={copiedMsgId === msg.id}
                        isSpeaking={speakingMsgId === msg.id}
                        supportsSpeechOutput={supportsSpeechOutput}
                        onRetry={handleRetryMessage}
                        onRestoreToComposer={handleRestoreDraftToComposer}
                        onRegenerate={handleRegenerateLast}
                        onReauth={onRequestReauth ? handleReauth : undefined}
                        onActionClick={handleActionClick}
                        onExecuteActionCard={onExecuteAssistantAction ? handleExecuteActionCard : undefined}
                        onDismissActionCard={handleDismissActionCard}
                        onExecuteAllActionCards={
                          onExecuteAssistantAction ? handleExecuteAllActionCards : undefined
                        }
                        onCopy={handleCopyMessage}
                        onToggleSpeak={handleToggleSpeak}
                        onSendFollowUp={handleSendFollowUp}
                        onOpenWhatsAppDirect={handleOpenWhatsAppDirect}
                      />
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {showScrollBottom && !isEmptySession && !showMobileHistory && (
              <button
                type="button"
                onClick={scrollToBottom}
                className="absolute bottom-3 left-3.5 sm:left-6 z-10 w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-[#FBF7EE] dark:bg-[#14222B] border border-[#D4C5AC] dark:border-[#2A3B47] shadow-md flex items-center justify-center text-[#141F26] dark:text-[#DDE4EA] hover:bg-white dark:hover:bg-[#1E2E38] cursor-pointer"
                title="الانتقال للأسفل"
                aria-label="الانتقال للأسفل"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Bottom Docked Composer — Always docked cleanly on mobile and active desktop chats */}
          {(!isEmptySession || !isDesktopViewport) && !showMobileHistory && (
            <AssistantComposer
              isOpen={isOpen}
              isStreaming={isStreaming}
              responseMode={responseMode}
              focusMode={focusMode}
              canViewFinancials={canViewFinancials}
              pendingAttachments={pendingAttachments}
              slashCommands={slashCommands}
              onChangeMode={setResponseMode}
              onChangeFocus={setFocusMode}
              onAddFiles={handleAddFiles}
              onRemoveAttachment={handleRemoveAttachment}
              onSend={(txt, mode) => handleSendMessage(txt, undefined, mode)}
              onStop={cancelOngoingStream}
              onInputFocus={handleComposerFocus}
              restoredDraft={restoredDraft}
              focusTrigger={composerFocusTrigger}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
