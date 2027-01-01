import React, { useState, useEffect, useMemo } from 'react';
import {
  Phone,
  MessageCircle,
  Printer,
  Ruler,
  Layers,
  Scissors,
  CheckCircle2,
  Check,
  Copy,
  ArrowRight,
  CreditCard,
  Plus,
  Eye,
  Edit3,
  Trash2,
  Clock,
  Shirt,
  Receipt,
  RotateCcw,
  TrendingUp,
  QrCode,
  Sparkles,
  Calendar,
  Tag,
  Building2,
  ArrowLeftRight,
  Star,
  GraduationCap,
  Wallet,
} from 'lucide-react';
import {
  Order,
  Client,
  TailorShop,
  OrderStatus,
  ThobeOrderStatus,
  User as UserType,
  OrderPaymentRecord,
  GraduationMember,
} from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { getGraduationSafeStartDate, isGraduationOrder } from '../utils/graduationOrder';
import { getCurrencySymbol, formatNumber, formatMoney } from '../utils/currency';
import {
  calculateOrderFinancials,
  formatRemainingBalanceReminderText,
  addOrderPayment,
  updateOrderPayment,
  deleteOrderPayment
} from '../utils/orderFinancials';
import { copyTextToClipboard } from '../utils/clipboard';
import { appendStatusHistory } from '../utils/trackingUtils';
import { normalizeThobeDesign } from '../utils/thobeGeometry';
import {
  getDeliveryScheduleInfo,
  getFittingScheduleInfo,
  getOrderSwatchColors,
} from '../utils/orderPresentation';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { getDateDiffDays } from './ui/OrderDatesFieldGroup';
import { WorkshopBranch, resolveRecordBranchId } from '../utils/branchStorage';
import {
  getOrderRating,
  ORDER_RATINGS_CHANGE_EVENT,
  OrderCustomerRating,
} from '../utils/orderRatingsStorage';
import {
  Button,
  ModalShell,
  OptionTile,
  SectionHeading,
  Select,
  StatusBadge
} from './ui/DesignSystem';
import { getOrderPreviousMeasurementComparison } from '../utils/measurementHistory';
import { isYalakOrder, YALAK_MEASUREMENT_FIELDS } from '../data/yalakModels';
import { isShirtOrder, normalizeShirtDesign, SHIRT_MEASUREMENT_FIELDS } from '../data/shirtOptions';
import { isPantsOrder, normalizePantsDesign, PANTS_MEASUREMENT_FIELDS } from '../data/pantsOptions';
import { isSuitOrder, SUIT_JACKET_MEASUREMENT_FIELDS, SUIT_VEST_MEASUREMENT_FIELDS, computeSuitOrderPricing, deriveSuitOverallStatus, normalizeSuitJacketDesign, normalizeSuitOrderDetails, normalizeSuitVestDesign } from '../data/suitOptions';
import { isNecktieOrder, resolveNecktieImageSrc } from '../data/necktieOptions';
import { getGraduationDesignSummaryItems } from '../data/graduationOptions';
import { normalizeYalakDesign } from '../utils/yalakGeometry';
import { isProductTypeEnabled, resolveOrderProductType } from '../utils/productTypes';

import { WhatsAppTemplateModal } from './WhatsAppTemplateModal';
import { OrderBarcodeModal } from './OrderBarcodeModal';
import { ShirtPreviewSVG } from './ShirtPreviewSVG';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { SuitJacketPreviewSVG } from './SuitJacketPreviewSVG';
import { SuitVestPreviewSVG } from './SuitVestPreviewSVG';
import { NecktiePreviewSVG } from './NecktiePreviewSVG';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { toast } from './ui/ToastNotification';
import { AtelierBrandLoaderSVG } from './ui/GhurzahAestheticArt';
import { hasStaffPermission } from '../utils/staffPermissions';
import { fetchWorkshopStaffRoster, RegisteredAccount } from '../utils/authStorage';
import { saveTailorDeliveryAssignment } from '../utils/workshopOperationsStorage';

const LazySimple2DPreview = lazyWithRetry(() =>
  import('./Simple2DPreview').then(m => ({ default: m.Simple2DPreview }))
);
const LazyYalakPreviewStudio = lazyWithRetry(() =>
  import('./YalakPreviewStudio').then(m => ({ default: m.YalakPreviewStudio }))
);
const LazyPaymentVoucherModal = lazyWithRetry(() =>
  import('./PaymentVoucherModal').then(m => ({ default: m.PaymentVoucherModal }))
);
const LazyScrapFabricModal = lazyWithRetry(() =>
  import('./ScrapFabricModal').then(m => ({ default: m.ScrapFabricModal }))
);

interface ThobeOrderDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  client?: Client | null;
  clientOrders?: Order[];
  shop: TailorShop;
  onAdvanceStatus?: (orderId: string) => void;
  onUpdateStatus?: (orderId: string, status: OrderStatus) => void;
  onPrintReceipt?: (order: Order) => void;
  onOrderUpdated?: (updatedOrder: Order) => void;
  onEditOrder?: (order: Order) => void;
  onRepeatOrder?: (order: Order) => void;
  currentUser?: UserType | null;
  onScrapFabric?: (orderId: string, reason: string) => void;
  onUnscrapFabric?: (orderId: string) => void;
  onOpenBarcodeModal?: (order: Order) => void;
  onPreviewCustomerView?: (trackingToken: string) => void;
  linkedOrder?: Order | null;
  onSelectOrder?: (order: Order) => void;
  branches?: WorkshopBranch[];
  onTransferBranch?: (orderId: string, branchId: string) => void;
}

const THOBE_STATUS_ORDER: ThobeOrderStatus[] = [
  'received',
  'cutting',
  'sewing',
  'fitting',
  'ready',
  'delivered'
];

export const ThobeOrderDetailModal: React.FC<ThobeOrderDetailModalProps> = ({
  isOpen,
  onClose,
  order,
  client,
  clientOrders,
  shop,
  onAdvanceStatus,
  onUpdateStatus,
  onPrintReceipt,
  onOrderUpdated,
  currentUser,
  onEditOrder,
  onRepeatOrder,
  onScrapFabric,
  onUnscrapFabric,
  onPreviewCustomerView,
  linkedOrder,
  onSelectOrder,
  branches = [],
  onTransferBranch,
}) => {
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());
  const [currentOrder, setCurrentOrder] = useState<Order | null>(order);
  const [customerRating, setCustomerRating] = useState<OrderCustomerRating | null>(() =>
    order ? getOrderRating(order.id, order.trackingToken) : null
  );
  const [isScrapModalOpen, setIsScrapModalOpen] = useState(false);

  useEffect(() => {
    const syncRating = () => {
      if (!currentOrder) {
        setCustomerRating(null);
        return;
      }
      setCustomerRating(getOrderRating(currentOrder.id, currentOrder.trackingToken));
    };
    syncRating();
    window.addEventListener(ORDER_RATINGS_CHANGE_EVENT, syncRating);
    return () => window.removeEventListener(ORDER_RATINGS_CHANGE_EVENT, syncRating);
  }, [currentOrder?.id, currentOrder?.trackingToken]);
  const [isUnscrapConfirmOpen, setIsUnscrapConfirmOpen] = useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [isCancelOrderConfirmOpen, setIsCancelOrderConfirmOpen] = useState(false);

  // New Payment state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cash' | 'transfer'>('card');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  // Edit Payment state
  const [isEditPaymentModalOpen, setIsEditPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<OrderPaymentRecord | null>(null);
  const [editPaymentAmount, setEditPaymentAmount] = useState<number | ''>('');
  const [editPaymentMethod, setEditPaymentMethod] = useState<'card' | 'cash' | 'transfer'>('card');
  const [editPaymentDate, setEditPaymentDate] = useState('');
  const [editPaymentNote, setEditPaymentNote] = useState('');
  const [editPaymentError, setEditPaymentError] = useState<string | null>(null);

  // Delete Payment state
  const [isDeletePaymentModalOpen, setIsDeletePaymentModalOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<OrderPaymentRecord | null>(null);

  // Preview Modal state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [selectedVoucherPayment, setSelectedVoucherPayment] = useState<OrderPaymentRecord | null>(null);
  const [selectedVoucherAmount, setSelectedVoucherAmount] = useState<number | undefined>(undefined);

  const [copiedReminder, setCopiedReminder] = useState(false);

  // Toast feedback
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ text, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  useEffect(() => {
    setCurrentOrder(order);
    if (!isOpen) {
      setIsScrapModalOpen(false);
      setIsUnscrapConfirmOpen(false);
      setIsBarcodeModalOpen(false);
      setIsCancelOrderConfirmOpen(false);
      setIsPaymentModalOpen(false);
      setIsEditPaymentModalOpen(false);
      setIsDeletePaymentModalOpen(false);
      setIsPreviewOpen(false);
      setIsWhatsAppModalOpen(false);
      setIsVoucherModalOpen(false);
      setPaymentError(null);
      setEditPaymentError(null);
      setFeedback(null);
    } else {
      setIsScrapModalOpen(false);
      setIsUnscrapConfirmOpen(false);
      setIsBarcodeModalOpen(false);
      setIsCancelOrderConfirmOpen(false);
      setIsPaymentModalOpen(false);
      setIsEditPaymentModalOpen(false);
      setIsDeletePaymentModalOpen(false);
      setIsWhatsAppModalOpen(false);
      setIsVoucherModalOpen(false);
      setPaymentError(null);
      setEditPaymentError(null);
      setFeedback(null);
    }
  }, [order, isOpen]);

  useEffect(() => {
    const handleCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', handleCurr);
    return () => window.removeEventListener('currencyChange', handleCurr);
  }, []);

  const [workshopTailors, setWorkshopTailors] = useState<RegisteredAccount[]>([]);
  useEffect(() => {
    if (!isOpen || !shop?.id) return;
    let cancelled = false;
    fetchWorkshopStaffRoster(shop.id)
      .then((list) => {
        if (cancelled) return;
        setWorkshopTailors(list.filter((u) => u.isActive !== false && u.role !== 'accountant'));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, shop?.id]);

  const thobeDesign = useMemo(
    () => normalizeThobeDesign(currentOrder?.thobeDesign),
    [currentOrder?.thobeDesign]
  );

  const yalakDesign = useMemo(
    () => normalizeYalakDesign(currentOrder?.yalakDetails),
    [currentOrder?.yalakDetails]
  );

  const shirtDesign = useMemo(
    () => normalizeShirtDesign(currentOrder?.shirtDetails),
    [currentOrder?.shirtDetails]
  );

  const pantsDesign = useMemo(
    () => normalizePantsDesign(currentOrder?.pantsDetails),
    [currentOrder?.pantsDetails]
  );

  const suitDetails = useMemo(
    () =>
      currentOrder?.suitDetails
        ? normalizeSuitOrderDetails(currentOrder.suitDetails, currentOrder.status)
        : null,
    [currentOrder?.suitDetails, currentOrder?.status]
  );

  if (!isOpen || !currentOrder) return null;

  const yalakOrder = isYalakOrder(currentOrder);
  const shirtOrder = !yalakOrder && isShirtOrder(currentOrder);
  const suitOrder = !yalakOrder && !shirtOrder && isSuitOrder(currentOrder);
  const pantsOrder = !yalakOrder && !shirtOrder && !suitOrder && isPantsOrder(currentOrder);
  const necktieOrder = !yalakOrder && !shirtOrder && !suitOrder && !pantsOrder && isNecktieOrder(currentOrder);
  const necktieDetails = necktieOrder ? currentOrder.necktieDetails : undefined;
  const financials = calculateOrderFinancials(currentOrder);
  const suitPricing = suitOrder && suitDetails ? computeSuitOrderPricing(suitDetails) : null;
  const isInventoryFabricOrder = currentOrder.fabricSource === 'inventory' && Boolean(currentOrder.inventoryFabricId);
  const canManagePayments =
    currentOrder.status !== 'cancelled' &&
    (!currentUser || hasStaffPermission(currentUser, 'finance.payments'));
  const canEditOrderDetails =
    !currentUser || hasStaffPermission(currentUser, 'orders.create');
  const canAssignTailor =
    !currentUser || hasStaffPermission(currentUser, 'orders.assign_tailor');
  const canUpdateStage =
    !currentUser || hasStaffPermission(currentUser, 'orders.edit_status');

  const handleAssignTailorChange = (selectedId: string) => {
    if (!canAssignTailor || !currentOrder) return;
    const matched = workshopTailors.find((u) => u.id === selectedId);
    const updatedOrder: Order = {
      ...currentOrder,
      assignedTailorId: matched ? matched.id : undefined,
      assignedTailorName: matched ? matched.name : undefined,
      updatedAt: new Date().toISOString(),
    };
    setCurrentOrder(updatedOrder);
    onOrderUpdated?.(updatedOrder);
    if (shop?.id && matched) {
      saveTailorDeliveryAssignment(shop.id, currentOrder.id, {
        tailorName: matched.name,
        isDeliveredToTailor: true,
        isReceivedFromTailor: false,
        assignedAt: new Date().toISOString().slice(0, 10),
        notes: 'تم الإسناد من بطاقة الطلب',
      });
    }
    showToast(
      matched ? `تم إسناد الطلب إلى الخياط: ${matched.name}` : 'تم إلغاء إسناد الخياط عن الطلب'
    );
  };
  const m = currentOrder.measurements;
  const ym = currentOrder.yalakMeasurements;
  const sm = currentOrder.shirtMeasurements || client?.shirtMeasurements;
  const pm = currentOrder.pantsMeasurements || client?.pantsMeasurements;
  const yDetails = currentOrder.yalakDetails;
  const currentStatusIndex = THOBE_STATUS_ORDER.indexOf(currentOrder.status as ThobeOrderStatus);

  const handleAdvance = () => {
    if (!canUpdateStage) {
      toast.warning('حسابك لا يملك صلاحية تحديث مراحل الخياطة');
      return;
    }
    if (currentStatusIndex < THOBE_STATUS_ORDER.length - 1) {
      const nextStatus = THOBE_STATUS_ORDER[currentStatusIndex + 1];
      if (onUpdateStatus) {
        onUpdateStatus(currentOrder.id, nextStatus);
        setCurrentOrder({
          ...currentOrder,
          status: nextStatus,
          statusHistory: appendStatusHistory(currentOrder.statusHistory, nextStatus),
          updatedAt: new Date().toISOString()
        });
        showToast(`تم تقديم مرحلة الطلب إلى: ${ORDER_STATUS_CONFIG[nextStatus]?.label || nextStatus}`);
      } else if (onAdvanceStatus) {
        onAdvanceStatus(currentOrder.id);
      }
    }
  };

  const handleStatusChange = (newStatus: OrderStatus) => {
    if (!canUpdateStage) {
      toast.warning('حسابك لا يملك صلاحية تحديث مراحل الخياطة');
      return;
    }
    if (onUpdateStatus) {
      onUpdateStatus(currentOrder.id, newStatus);
      setCurrentOrder({
        ...currentOrder,
        status: newStatus,
        statusHistory: appendStatusHistory(currentOrder.statusHistory, newStatus),
        updatedAt: new Date().toISOString()
      });
      showToast(`تم تحديث حالة الطلب إلى: ${ORDER_STATUS_CONFIG[newStatus]?.label || newStatus}`);
    }
  };

  const handleUpdateSuitPieceStatus = (
    pieceKey: 'jacket' | 'pants' | 'vest',
    nextPieceStatus: OrderStatus
  ) => {
    if (!suitDetails) return;
    const nextSuitDetails = normalizeSuitOrderDetails(
      {
        ...suitDetails,
        jacket: pieceKey === 'jacket' ? { ...suitDetails.jacket, status: nextPieceStatus } : suitDetails.jacket,
        pants: pieceKey === 'pants' ? { ...suitDetails.pants, status: nextPieceStatus } : suitDetails.pants,
        vest:
          suitDetails.vest && pieceKey === 'vest'
            ? { ...suitDetails.vest, status: nextPieceStatus }
            : suitDetails.vest,
      },
      currentOrder.status
    );
    const derivedOrderStatus =
      currentOrder.status === 'cancelled'
        ? 'cancelled'
        : deriveSuitOverallStatus(nextSuitDetails);

    const updatedOrder: Order = {
      ...currentOrder,
      status: derivedOrderStatus,
      suitDetails: nextSuitDetails,
      updatedAt: new Date().toISOString(),
    };
    setCurrentOrder(updatedOrder);
    if (onOrderUpdated) {
      onOrderUpdated(updatedOrder);
    }
    const pieceAr = pieceKey === 'jacket' ? 'الجاكيت' : pieceKey === 'pants' ? 'البنطال' : 'الصديري';
    showToast(`تم تحديث حالة ${pieceAr} إلى: ${ORDER_STATUS_CONFIG[nextPieceStatus]?.label || nextPieceStatus}`);
  };

  const handleWhatsApp = () => {
    setIsWhatsAppModalOpen(true);
  };

  // Add new payment
  const handleSaveNewPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPayment) return;
    if (!canManagePayments) {
      setPaymentError('لا يمكن تسجيل دفعات لهذا الطلب أو بدورك الحالي.');
      return;
    }
    const cleanAmt = Math.max(0, parseFloat((Number(paymentAmount) || 0).toFixed(2)));
    if (paymentAmount === '' || cleanAmt <= 0) {
      setPaymentError('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
      return;
    }
    if (cleanAmt > financials.remainingPrice + 0.001) {
      setPaymentError(
        `المبلغ المدخل (${cleanAmt}) يتجاوز المتبقي على العميل (${financials.remainingPrice} ${currencySymbol}).`
      );
      return;
    }

    setIsSavingPayment(true);
    try {
      const result = addOrderPayment({
        workshopId: shop.id,
        order: currentOrder,
        amount: cleanAmt,
        paymentMethod,
        recordedBy: currentUser?.name || shop.ownerName || 'استقبال المشغل',
        note: paymentNote.trim() || 'دفعة على الحساب'
      });

      if (!result.success) {
        setPaymentError(result.message);
        return;
      }

      setCurrentOrder(result.updatedOrder);
      if (onOrderUpdated) {
        onOrderUpdated(result.updatedOrder);
      }

      setIsPaymentModalOpen(false);
      setPaymentAmount('');
      setPaymentNote('');
      setPaymentError(null);
      showToast(`تم تسجيل الدفعة (${cleanAmt} ${currencySymbol}) بنجاح`);
    } finally {
      setIsSavingPayment(false);
    }
  };

  // Edit payment
  const handleOpenEditPayment = (p: OrderPaymentRecord) => {
    if (!canManagePayments) return;
    setEditingPayment(p);
    setEditPaymentAmount(p.amount);
    setEditPaymentMethod((p.paymentMethod as any) || 'card');
    setEditPaymentDate(p.date);
    setEditPaymentNote(p.note || '');
    setEditPaymentError(null);
    setIsEditPaymentModalOpen(true);
  };

  const handleSaveEditPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment || !canManagePayments || isSavingPayment) return;
    setEditPaymentError(null);
    const cleanAmt = Math.max(0, parseFloat((Number(editPaymentAmount) || 0).toFixed(2)));
    if (editPaymentAmount === '' || cleanAmt <= 0) {
      setEditPaymentError('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
      return;
    }

    setIsSavingPayment(true);
    try {
      const result = updateOrderPayment({
        workshopId: shop.id,
        order: currentOrder,
        paymentId: editingPayment.id,
        amount: cleanAmt,
        paymentMethod: editPaymentMethod,
        date: editPaymentDate || editingPayment.date,
        note: editPaymentNote,
        recordedBy: currentUser?.name || editingPayment.recordedBy
      });

      if (!result.success) {
        setEditPaymentError(result.message);
        showToast(result.message, 'error');
        return;
      }

      setCurrentOrder(result.updatedOrder);
      if (onOrderUpdated) {
        onOrderUpdated(result.updatedOrder);
      }

      setIsEditPaymentModalOpen(false);
      setEditingPayment(null);
      setEditPaymentError(null);
      showToast('تم تعديل الدفعة بنجاح');
    } finally {
      setIsSavingPayment(false);
    }
  };

  // Delete payment
  const handleConfirmDeletePayment = () => {
    if (!paymentToDelete || !canManagePayments) return;
    const result = deleteOrderPayment({
      workshopId: shop.id,
      order: currentOrder,
      paymentId: paymentToDelete.id,
      userName: currentUser?.name || shop.ownerName || 'إدارة المشغل'
    });

    if (!result.success) {
      showToast(result.message, 'error');
      setIsDeletePaymentModalOpen(false);
      setPaymentToDelete(null);
      return;
    }

    setCurrentOrder(result.updatedOrder);
    if (onOrderUpdated) {
      onOrderUpdated(result.updatedOrder);
    }

    setIsDeletePaymentModalOpen(false);
    setPaymentToDelete(null);
    showToast('تم حذف الدفعة وتحديث الرصيد المتبقي');
  };

  const getStatusBadgeTone = (status: string) => {
    switch (status) {
      case 'ready':
      case 'delivered':
        return 'emerald';
      case 'cancelled':
        return 'rose';
      case 'cutting':
      case 'sewing':
        return 'amber';
      case 'fitting':
        return 'sky';
      default:
        return 'neutral';
    }
  };

  const orderTypePrefix = necktieOrder
    ? 'فاتورة بيع كرفتة'
    : yalakOrder
    ? 'طلب يلق (سديري)'
    : shirtOrder
    ? 'طلب قميص رجالي'
    : pantsOrder
    ? 'طلب بنطال رجالي'
    : suitOrder
    ? 'طلب بدلة رجالية'
    : 'طلب ثوب';

  const orderTypeLabel = (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span>{orderTypePrefix}</span>
      <bdi dir="ltr" className="tabular-nums">#{currentOrder.orderNumber}</bdi>
    </span>
  );

  const orderSubtypeLabel = necktieOrder
    ? necktieDetails?.tieTypeLabel || 'منتج جاهز'
    : yalakOrder
    ? yDetails?.modelName || 'يلق مستقل'
    : shirtOrder
    ? shirtDesign.collarName
    : pantsOrder
    ? pantsDesign.cutName
    : suitOrder && suitDetails
    ? suitDetails.hasVest
      ? '3 قطع'
      : 'قطعتين'
    : null;

  const nextStatusKey =
    currentStatusIndex >= 0 && currentStatusIndex < THOBE_STATUS_ORDER.length - 1
      ? THOBE_STATUS_ORDER[currentStatusIndex + 1]
      : null;
  const nextStatusLabel = nextStatusKey ? ORDER_STATUS_CONFIG[nextStatusKey]?.label || nextStatusKey : null;

  const formatMeasureVal = (val: number | string | undefined | null, unitLabel: string) => {
    if (val === undefined || val === null || val === '') return '—';
    return `${val} ${unitLabel}`;
  };

  const displayMeters = currentOrder.fabricMeters || currentOrder.inventoryUsedQuantity;

  const handleCopyBalanceReminder = async () => {
    if (currentOrder.status === 'cancelled' || financials.remainingPrice <= 0) return;
    const text = formatRemainingBalanceReminderText({
      clientName: currentOrder.clientName,
      orderNumber: currentOrder.orderNumber,
      remainingAmount: financials.remainingPrice,
      currencySymbol,
    });
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedReminder(true);
      showToast('تم نسخ تذكير المتبقي إلى الحافظة');
      setTimeout(() => setCopiedReminder(false), 2000);
    } else {
      showToast('تعذر النسخ التلقائي إلى الحافظة', 'error');
    }
  };

  const [copiedGradDetailType, setCopiedGradDetailType] = useState<'embroidery' | 'sizes' | null>(null);

  const handleCopyGradEmbroideryList = async (members: GraduationMember[]) => {
    const names = members
      .map((m) => (m.name || '').trim())
      .filter((n): n is string => Boolean(n));
    if (names.length === 0) return;
    const ok = await copyTextToClipboard(names.join('\n'));
    if (ok) {
      setCopiedGradDetailType('embroidery');
      showToast('تم نسخ قائمة التطريز إلى الحافظة');
      setTimeout(() => setCopiedGradDetailType((prev) => (prev === 'embroidery' ? null : prev)), 2000);
    }
  };

  const handleCopyGradSizesSummary = async (members: GraduationMember[]) => {
    const sizeMap = new Map<string, number>();
    let missingCount = 0;

    members.forEach((m) => {
      const s = (m.sizeOrHeight || '').trim();
      if (s) {
        const formattedKey = s.startsWith('مقاس') ? s : `مقاس ${s}`;
        sizeMap.set(formattedKey, (sizeMap.get(formattedKey) || 0) + 1);
      } else {
        missingCount++;
      }
    });

    const parts: string[] = [];
    for (const [sizeLabel, count] of sizeMap.entries()) {
      parts.push(`${sizeLabel}: ${count}`);
    }
    if (missingCount > 0) {
      parts.push(`لم يكتمل مقاسهم: ${missingCount}`);
    }

    if (parts.length === 0) return;
    const ok = await copyTextToClipboard(parts.join('، '));
    if (ok) {
      setCopiedGradDetailType('sizes');
      showToast('تم نسخ ملخص المقاسات إلى الحافظة');
      setTimeout(() => setCopiedGradDetailType((prev) => (prev === 'sizes' ? null : prev)), 2000);
    }
  };

  const nowForDetail = new Date();
  const detailTodayStr = `${nowForDetail.getFullYear()}-${String(nowForDetail.getMonth() + 1).padStart(2, '0')}-${String(nowForDetail.getDate()).padStart(2, '0')}`;
  const detailDeliveryInfo = getDeliveryScheduleInfo(
    currentOrder.deliveryDate,
    currentOrder.status,
    detailTodayStr
  );
  const detailFittingInfo = getFittingScheduleInfo(
    currentOrder.fittingDate,
    currentOrder.status,
    detailTodayStr
  );
  const detailSwatch = getOrderSwatchColors(currentOrder);

  const quickMeasurementSummary = (() => {
    if (necktieOrder && necktieDetails) return `${necktieDetails.quantity} قطعة`;
    if (suitOrder && suitDetails?.jacket?.measurements) {
      const jm = suitDetails.jacket.measurements;
      const parts = [
        jm.chest ? `صدر ${jm.chest}` : null,
        jm.shoulder ? `كتف ${jm.shoulder}` : null,
        jm.length ? `طول ${jm.length}` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.slice(0, 2).join(' · ') : 'غير مسجّل';
    }
    if (pantsOrder && pm) {
      const parts = [
        pm.waist ? `خصر ${pm.waist}` : null,
        pm.length ? `طول ${pm.length}` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(' · ') : 'غير مسجّل';
    }
    if (shirtOrder && sm) {
      const parts = [
        sm.neck ? `رقبة ${sm.neck}` : null,
        sm.chest ? `صدر ${sm.chest}` : null,
        sm.length ? `طول ${sm.length}` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.slice(0, 2).join(' · ') : 'غير مسجّل';
    }
    if (yalakOrder && ym) {
      const parts = [
        ym.chest ? `صدر ${ym.chest}` : null,
        ym.length ? `طول ${ym.length}` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(' · ') : 'غير مسجّل';
    }
    if (m) {
      const len = m.totalLength ?? m.thobeFrontLength;
      const parts = [
        len ? `طول ${len}` : null,
        m.shoulder ? `كتف ${m.shoulder}` : null,
        m.chest ? `صدر ${m.chest}` : null,
      ].filter(Boolean);
      return parts.length > 0 ? parts.slice(0, 2).join(' · ') : 'غير مسجّل';
    }
    return 'غير مسجّل';
  })();

  const quickFabricSummary = (() => {
    const raw = necktieOrder
      ? necktieDetails?.productName || currentOrder.fabricDetails
      : currentOrder.fabricDetails || currentOrder.inventoryFabricName;
    if (!raw && !displayMeters) return 'غير محدد';
    const metersPart = !necktieOrder && displayMeters ? ` (${displayMeters} م)` : '';
    return `${raw || 'قماش الطلب'}${metersPart}`;
  })();

  const renderSpecRows = (rows: Array<{ label: string; value: React.ReactNode; swatchColor?: string }>) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 text-xs">
      {rows.map((row, index) => (
        <div
          key={`${row.label}-${index}`}
          className="flex items-center justify-between gap-3 py-2.5 border-b border-[#DECDA6]/75 dark:border-[#345E67]/80"
        >
          <span className="text-[#7A6B50] dark:text-[#A9B7C0] font-medium shrink-0">{row.label}</span>
          <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-1.5 min-w-0 text-left">
            {row.swatchColor && (
              <span
                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: row.swatchColor }}
              />
            )}
            <span className="truncate">{row.value || '—'}</span>
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <ModalShell
        isOpen={isOpen && !!currentOrder}
        onClose={onClose}
        size="4xl"
        mobileFullScreen
        headerTone={yalakOrder ? 'sky' : shirtOrder ? 'emerald' : pantsOrder || necktieOrder ? 'amber' : 'navy'}
        icon={
          necktieOrder ? (
            <Tag className="w-5 h-5 text-amber-300" />
          ) : yalakOrder || shirtOrder ? (
            <Shirt className={`w-5 h-5 ${shirtOrder ? 'text-emerald-300' : 'text-[#F0A85E]'}`} />
          ) : (
            <Scissors className="w-5 h-5 text-amber-400" />
          )
        }
        title={orderTypeLabel}
        badge={
          <div className="flex items-center gap-1.5 flex-wrap">
            <StatusBadge tone={getStatusBadgeTone(currentOrder.status)} size="xs">
              {ORDER_STATUS_CONFIG[currentOrder.status]?.label || currentOrder.status}
            </StatusBadge>
            {currentOrder.isUrgent && (
              <StatusBadge tone="rose" size="xs" icon={<Clock className="w-3 h-3" />}>
                مستعجل
              </StatusBadge>
            )}
            {isGraduationOrder(currentOrder) && (
              <StatusBadge tone="sky" size="xs" icon={<GraduationCap className="w-3 h-3" />}>
                تخرج
              </StatusBadge>
            )}
            {currentOrder.linkedOrderNumber && (() => {
              const targetLinkedOrder =
                linkedOrder ||
                clientOrders?.find(
                  (o) =>
                    o.id === currentOrder.linkedOrderId ||
                    o.orderNumber === currentOrder.linkedOrderNumber
                ) ||
                null;
              return (
                <button
                  type="button"
                  onClick={() => {
                    if (targetLinkedOrder && onSelectOrder) {
                      onSelectOrder(targetLinkedOrder);
                    } else {
                      toast.info(`رقم الطلب المرتبط #${currentOrder.linkedOrderNumber} — لم يعد متاحاً في القائمة الحالية`);
                    }
                  }}
                  className="px-2 py-0.5 text-[10px] font-bold rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/40 hover:bg-amber-500/30 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {targetLinkedOrder
                    ? isYalakOrder(targetLinkedOrder)
                      ? `مرتبط بيلق #${currentOrder.linkedOrderNumber}`
                      : isShirtOrder(targetLinkedOrder)
                      ? `مرتبط بقميص #${currentOrder.linkedOrderNumber}`
                      : isPantsOrder(targetLinkedOrder)
                      ? `مرتبط ببنطال #${currentOrder.linkedOrderNumber}`
                      : `مرتبط بثوب #${currentOrder.linkedOrderNumber}`
                    : `مرتبط بطلب #${currentOrder.linkedOrderNumber}`}
                </button>
              );
            })()}
          </div>
        }
        subtitle={
          <span className="flex items-center gap-2 flex-wrap text-[#DFD5BE]">
            <span>
              العميل: <strong className="text-white">{currentOrder.clientName}</strong>
            </span>
            {orderSubtypeLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{orderSubtypeLabel}</span>
              </>
            )}
            {currentOrder.clientPhone && (
              <>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="tabular-nums">{currentOrder.clientPhone}</span>
              </>
            )}
          </span>
        }
        headerActions={
          <div className="hidden sm:flex items-center gap-1.5">
            <Button
              id="guide-detail-barcode-btn"
              variant="ghost"
              size="icon"
              onClick={() => setIsBarcodeModalOpen(true)}
              className="!bg-[#1E2B33]/85 hover:!bg-[#264B53] !text-[#F5ECD7] !border !border-[#E08A3C]/40"
              title="باركود تتبع الطلب للعميل"
              aria-label="باركود تتبع الطلب للعميل"
            >
              <QrCode className="w-4 h-4" />
            </Button>
            {(shop?.featuresEnabled?.whatsappAlerts !== false) && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleWhatsApp}
                className="!bg-[#1E2B33]/85 hover:!bg-[#264B53] !text-[#A9B7C0] !border !border-[#E08A3C]/40"
                title="إشعار واتساب للعميل"
                aria-label="إشعار واتساب للعميل"
              >
                <MessageCircle className="w-4 h-4" />
              </Button>
            )}
            {onPrintReceipt && (
              <Button
                id="guide-detail-receipt-btn"
                variant="ghost"
                size="icon"
                onClick={() => onPrintReceipt(currentOrder)}
                className="!bg-[#1E2B33]/85 hover:!bg-[#264B53] !text-[#F5ECD7] !border !border-[#E08A3C]/40"
                title="طباعة سند الطلب"
                aria-label="طباعة سند الطلب"
              >
                <Printer className="w-4 h-4" />
              </Button>
            )}
            {!necktieOrder && onEditOrder && canEditOrderDetails && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClose();
                  onEditOrder(currentOrder);
                }}
                leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                className="!bg-[#1E2B33]/85 hover:!bg-[#264B53] !text-[#F5ECD7] !border !border-[#E08A3C]/40"
              >
                تعديل
              </Button>
            )}
            {!necktieOrder && onRepeatOrder && canEditOrderDetails && isProductTypeEnabled(shop, resolveOrderProductType(currentOrder)) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClose();
                  onRepeatOrder(currentOrder);
                }}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                className="!bg-gradient-to-b !from-[#E08A3C] !to-[#A65C1B] hover:!from-[#F0A85E] hover:!to-[#B57B14] !text-white !border !border-[#F0A85E]/55 shadow-xs"
                title="إنشاء طلب جديد بنفس مواصفات ومقاسات هذا الطلب"
              >
                إعادة تفصيل
              </Button>
            )}
          </div>
        }
        bodyClassName="p-0 relative bg-[#FBF3E2] dark:bg-[#141E26]"
        footer={
          <>
            <span className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] truncate">
              تم الحفظ التلقائي لكافة التغييرات
            </span>
            <Button variant="primary" size="md" onClick={onClose}>
              إغلاق
            </Button>
          </>
        }
      >
        {/* Toast Feedback */}
        {feedback && (
          <div className="sticky top-3 z-40 mx-auto w-max max-w-[calc(100%-2rem)] text-center px-4 py-2 bg-[#1E2B33] dark:bg-[#244951] text-[#F5ECD7] text-xs font-bold rounded-2xl shadow-xl border border-[#E08A3C]/55 flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
            <CheckCircle2 className="w-4 h-4 text-[#A9B7C0] shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Mobile Quick Action Strip (Unified Calm Emerald + Gold Primary) */}
        <div className="sm:hidden bg-[#1E2B33] dark:bg-[#141E26] px-3 py-2 border-b border-[#E08A3C]/25 dark:border-[#345E67] flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsBarcodeModalOpen(true)}
            className="flex-1 flex flex-col items-center justify-center py-2 px-1 bg-[#264B53] hover:bg-[#0E6D5A] text-[#F5ECD7] border border-[#E08A3C]/30 rounded-xl text-[10px] font-bold min-h-[44px] cursor-pointer"
          >
            <QrCode className="w-4 h-4 mb-0.5 text-[#F0A85E]" />
            <span>باركود</span>
          </button>
          {(shop?.featuresEnabled?.whatsappAlerts !== false) && (
            <button
              type="button"
              onClick={handleWhatsApp}
              className="flex-1 flex flex-col items-center justify-center py-2 px-1 bg-[#264B53] hover:bg-[#0E6D5A] text-[#F5ECD7] border border-[#E08A3C]/30 rounded-xl text-[10px] font-bold min-h-[44px] cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 mb-0.5 text-[#A9B7C0]" />
              <span>واتساب</span>
            </button>
          )}
          {onPrintReceipt && (
            <button
              type="button"
              onClick={() => onPrintReceipt(currentOrder)}
              className="flex-1 flex flex-col items-center justify-center py-2 px-1 bg-[#264B53] hover:bg-[#0E6D5A] text-[#F5ECD7] border border-[#E08A3C]/30 rounded-xl text-[10px] font-bold min-h-[44px] cursor-pointer"
            >
              <Printer className="w-4 h-4 mb-0.5 text-[#F0A85E]" />
              <span>سند</span>
            </button>
          )}
          {!necktieOrder && onEditOrder && canEditOrderDetails && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditOrder(currentOrder);
              }}
              className="flex-1 flex flex-col items-center justify-center py-2 px-1 bg-[#264B53] hover:bg-[#0E6D5A] text-[#F5ECD7] border border-[#E08A3C]/30 rounded-xl text-[10px] font-bold min-h-[44px] cursor-pointer"
            >
              <Edit3 className="w-4 h-4 mb-0.5 text-[#F0A85E]" />
              <span>تعديل</span>
            </button>
          )}
          {!necktieOrder && onRepeatOrder && canEditOrderDetails && isProductTypeEnabled(shop, resolveOrderProductType(currentOrder)) && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRepeatOrder(currentOrder);
              }}
              className="flex-1 flex flex-col items-center justify-center py-2 px-1 bg-gradient-to-b from-[#E08A3C] to-[#A65C1B] text-white border border-[#F0A85E]/55 rounded-xl text-[10px] font-bold min-h-[44px] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 mb-0.5" />
              <span>إعادة</span>
            </button>
          )}
        </div>

        {/* Clean Stage Stepper & Primary Action Bar */}
        <div className="bg-[#FFFCF5] dark:bg-[#244951] border-b border-[#DECDA6] dark:border-[#345E67] px-4 py-3.5 sm:px-6">
          {necktieOrder ? (
            currentOrder.status === 'cancelled' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200/90 dark:border-rose-500/35 rounded-2xl p-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge tone="rose" size="sm">
                    بيع ملغي
                  </StatusBadge>
                  <span className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] font-medium">
                    تم إرجاع الكرفتات للمخزون
                  </span>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleStatusChange('delivered')}
                >
                  استئناف البيع
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>بيع جاهز من المخزون · تم التسليم ({necktieDetails?.quantity || currentOrder.inventoryUsedQuantity || 1} قطعة)</span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsCancelOrderConfirmOpen(true)}
                  className="!text-rose-700 hover:!bg-rose-50 dark:!text-rose-300 dark:hover:!bg-rose-950/40"
                >
                  إلغاء البيع وإرجاع للمخزون
                </Button>
              </div>
            )
          ) : currentOrder.status === 'cancelled' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200/90 dark:border-rose-500/35 rounded-2xl p-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge tone="rose" size="sm">
                  طلب ملغي
                </StatusBadge>
                {isInventoryFabricOrder ? (
                  currentOrder.isFabricScrapped ? (
                    <span className="text-xs text-rose-900 dark:text-rose-200 font-bold">
                      تم إتلاف المخزون ({currentOrder.scrappedQuantity || currentOrder.inventoryUsedQuantity || (suitOrder ? (suitDetails?.hasVest ? 4.1 : 3.35) : pantsOrder ? 1.45 : shirtOrder ? 1.75 : yalakOrder ? 1.5 : 3.5)} متر مقصوصة)
                    </span>
                  ) : (
                    <span className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] font-medium">
                      أمتار القماش مرتجعة للمخزون
                    </span>
                  )
                ) : (
                  <span className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] font-medium">
                    قماش أحضره العميل
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isInventoryFabricOrder && !currentOrder.isFabricScrapped && onScrapFabric && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setIsScrapModalOpen(true)}
                    leftIcon={<Scissors className="w-4 h-4" />}
                    title="إذا كان الخياط قد اشتغل على القماش وقصه ولا يمكن إرجاعه للمخزون"
                  >
                    إتلاف المخزون (مقصوص)
                  </Button>
                )}

                {isInventoryFabricOrder && currentOrder.isFabricScrapped && onUnscrapFabric && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsUnscrapConfirmOpen(true)}
                  >
                    تراجع عن الإتلاف
                  </Button>
                )}

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleStatusChange('received')}
                >
                  استئناف الطلب
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Warm 5-Stage Connected Progress Bar (استلام · قص · خياطة وبروفة · جاهز · تسليم) */}
              {(() => {
                const STAGE_STEPS = [
                  { key: 'received', label: 'استلام', targetStatus: 'received' as OrderStatus, statuses: ['received'] },
                  { key: 'cutting', label: 'قص', targetStatus: 'cutting' as OrderStatus, statuses: ['cutting'] },
                  { key: 'sewing_fitting', label: 'خياطة وبروفة', targetStatus: 'sewing' as OrderStatus, statuses: ['sewing', 'fitting'] },
                  { key: 'ready', label: 'جاهز', targetStatus: 'ready' as OrderStatus, statuses: ['ready'] },
                  { key: 'delivered', label: 'تسليم', targetStatus: 'delivered' as OrderStatus, statuses: ['delivered'] },
                ];
                const activeIdx = STAGE_STEPS.findIndex((s) => s.statuses.includes(currentOrder.status));
                const progressPct = activeIdx >= 0 ? Math.min(100, Math.max(0, (activeIdx / 4) * 100)) : 0;

                return (
                  <div className="relative pt-2.5 pb-2 px-1 sm:px-3 rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]">
                    {/* Connecting Line Track Base (passes through exact center of node badges at inset-x-[10%]) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[21px] sm:top-[23px] inset-x-[10%] h-[3px] bg-[#D1BC8E] dark:bg-[#345E67] rounded-full -translate-y-1/2 overflow-hidden"
                    >
                      {/* Smoothly Filling Progress Bar Line */}
                      <div
                        className="h-full bg-gradient-to-l from-[#264B53] via-[#B87355] to-[#E08A3C] dark:from-[#264B53] dark:via-[#B87355] dark:to-[#F0A85E] rounded-full transition-all duration-300 ease-out motion-reduce:transition-none shadow-[0_0_6px_rgba(223,163,42,0.22)]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    {/* 5 Stage Step Nodes */}
                    <div className="relative grid grid-cols-5 items-start gap-1">
                      {STAGE_STEPS.map((step, idx) => {
                        const isCurrent = idx === activeIdx;
                        const isPassed = activeIdx > -1 && idx < activeIdx;

                        return (
                          <button
                            key={step.key}
                            type="button"
                            onClick={() => handleStatusChange(step.targetStatus)}
                            aria-current={isCurrent ? 'step' : undefined}
                            title={`تحويل إلى مرحلة: ${step.label}`}
                            className="group/stage relative flex flex-col items-center justify-start gap-1 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E08A3C] rounded-xl p-1 transition-transform motion-reduce:transition-none"
                          >
                            {/* Stage Node Badge */}
                            <span
                              className={`relative z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border-2 border-[#FBF3E2] dark:border-[#141E26] transition-all duration-200 ease-out motion-reduce:transition-none ${
                                isCurrent
                                  ? 'bg-[#264B53] dark:bg-[#F0A85E] text-white dark:text-[#141E26] shadow-[0_0_0_3.5px_rgba(223,163,42,0.28)] ring-1 ring-[#B87355]/75 dark:ring-[#F0A85E] scale-105'
                                  : isPassed
                                  ? 'bg-[#264B53] dark:bg-[#264B53] text-white dark:text-[#141E26] shadow-2xs group-hover/stage:scale-105'
                                  : 'bg-[#F0E2C6] dark:bg-[#264B53] text-[#7A6B50] dark:text-[#A9B7C0] group-hover/stage:scale-105 opacity-90'
                              }`}
                            >
                              {isPassed ? (
                                <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
                              ) : isCurrent ? (
                                <span className="w-2 h-2 rounded-full bg-[#F0A85E] dark:bg-[#141E26]" />
                              ) : (
                                <span className="tabular-nums text-[11px] sm:text-xs font-bold opacity-80">{idx + 1}</span>
                              )}
                            </span>

                            {/* Stage Label */}
                            <span
                              className={`text-[10px] sm:text-xs leading-tight transition-all duration-200 ease-out whitespace-normal ${
                                isCurrent
                                  ? 'font-black text-[#264B53] dark:text-[#F0A85E] px-1.5 py-0.5 rounded-md bg-[#264B53]/10 dark:bg-[#F0A85E]/15'
                                  : isPassed
                                  ? 'font-bold text-[#264B53] dark:text-[#A9B7C0]'
                                  : 'font-medium text-[#7A6B50] dark:text-[#A9B7C0]'
                              }`}
                            >
                              {step.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Clean Stage Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0E2C6] dark:border-[#345E67]">
                <div className="flex flex-wrap items-center gap-2.5">
                  {nextStatusLabel ? (
                    <Button
                      variant="luxury"
                      size="sm"
                      onClick={handleAdvance}
                      rightIcon={<ArrowRight className="w-3.5 h-3.5 rotate-180" />}
                    >
                      الخطوة التالية: {nextStatusLabel}
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#264B53] dark:text-[#A9B7C0]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>مكتمل وتم التسليم</span>
                    </span>
                  )}

                  {detailFittingInfo && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold tabular-nums ${
                        detailFittingInfo.tone === 'rose'
                          ? 'text-[#B94A58] dark:text-[#E87E8B]'
                          : detailFittingInfo.tone === 'amber'
                          ? 'text-[#8E4F37] dark:text-[#E09F84]'
                          : 'text-[#264B53] dark:text-[#A9B7C0]'
                      }`}
                    >
                      <Scissors className="w-3 h-3 shrink-0 opacity-80" />
                      <span>{detailFittingInfo.label} <bdi dir="ltr">({detailFittingInfo.dateStr})</bdi></span>
                    </span>
                  )}

                  {(detailDeliveryInfo.isOverdue || detailDeliveryInfo.isDueToday || detailDeliveryInfo.isDueSoon) && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold tabular-nums ${
                        detailDeliveryInfo.isOverdue
                          ? 'text-[#B94A58] dark:text-[#E87E8B]'
                          : detailDeliveryInfo.isDueToday
                          ? 'text-[#8E4F37] dark:text-[#E09F84]'
                          : 'text-[#264B53] dark:text-[#A9B7C0]'
                      }`}
                    >
                      <Calendar className="w-3 h-3 shrink-0 opacity-80" />
                      <span>{detailDeliveryInfo.label}</span>
                    </span>
                  )}
                </div>

                {isInventoryFabricOrder ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsScrapModalOpen(true)}
                    leftIcon={<Scissors className="w-3.5 h-3.5" />}
                    className="!text-rose-700 hover:!bg-rose-50 dark:!text-rose-300 dark:hover:!bg-rose-950/40"
                    title="إذا ألغى العميل وكان الخياط قد باشر القص ولا يمكن إرجاع القماش"
                  >
                    إلغاء / إتلاف القماش
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsCancelOrderConfirmOpen(true)}
                    className="!text-rose-700 hover:!bg-rose-50 dark:!text-rose-300 dark:hover:!bg-rose-950/40"
                  >
                    إلغاء الطلب
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-5">
          {/* Customer Rating Banner (#73) & Branch Transfer Control (#12) */}
          {(customerRating || (branches.length > 1 && onTransferBranch && (!currentUser || currentUser.role === 'owner'))) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {customerRating && (
                <div className="bg-amber-50/90 dark:bg-amber-950/30 rounded-2xl border border-amber-300/60 dark:border-amber-500/35 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-amber-900 dark:text-amber-300">
                      تقييم العميل لهذا الطلب
                    </span>
                    <div className="flex items-center gap-0.5" aria-label={`التقييم ${customerRating.rating} من 5`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= customerRating.rating
                              ? 'text-amber-500 fill-amber-400'
                              : 'text-stone-300 dark:text-[#3E5358]'
                          }`}
                        />
                      ))}
                      <span className="text-xs font-black text-amber-800 dark:text-amber-200 mr-1 tabular-nums">
                        {customerRating.rating}/5
                      </span>
                    </div>
                  </div>
                  {customerRating.comment && (
                    <p className="text-xs text-[#3C464E] dark:text-[#F2F4F5] leading-relaxed">
                      «{customerRating.comment}»
                    </p>
                  )}
                </div>
              )}

              {branches.length > 1 && onTransferBranch && (!currentUser || currentUser.role === 'owner') && (
                <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#E08A3C]/45 dark:border-[#F0A85E]/35 p-3.5 flex flex-col justify-center gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#A65C1B] dark:text-[#F0A85E]">
                      <Building2 className="w-4 h-4 shrink-0" />
                      <span>نقل الطلب إلى فرع آخر</span>
                    </span>
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#7A6B50] dark:text-[#A9B7C0]" />
                  </div>
                  <select
                    aria-label="نقل الطلب إلى فرع آخر"
                    value={resolveRecordBranchId(currentOrder)}
                    onChange={(e) => {
                      const nextBranchId = e.target.value;
                      if (nextBranchId && nextBranchId !== resolveRecordBranchId(currentOrder)) {
                        const targetBranch = branches.find((b) => b.id === nextBranchId);
                        onTransferBranch(currentOrder.id, nextBranchId);
                        setCurrentOrder((prev) =>
                          prev
                            ? { ...prev, branchId: nextBranchId, branchName: targetBranch?.name }
                            : prev
                        );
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

          {/* Assigned Tailor Bar (Visible to Assigners & showing current tailor to everyone) */}
          {(canAssignTailor || currentOrder.assignedTailorName) && (
            <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#264B53]/12 dark:bg-[#141E26] border border-[#264B53]/25 dark:border-[#345E67] text-[#264B53] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                  <Scissors className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                    الخياط المسؤول عن التنفيذ
                  </span>
                  <span className="block text-[11px] text-[#6F6046] dark:text-[#A9B7C0]">
                    {currentOrder.assignedTailorName
                      ? `مُسند حالياً إلى: ${currentOrder.assignedTailorName}`
                      : 'اختر الخياط ليظهر هذا الطلب مباشرة في حسابه الخاص'}
                  </span>
                </div>
              </div>
              {canAssignTailor && (
                <select
                  aria-label="إسناد الطلب لخياط"
                  value={currentOrder.assignedTailorId || ''}
                  onChange={(e) => handleAssignTailorChange(e.target.value)}
                  className="kh-input min-h-[42px] sm:min-w-[210px] px-3 py-2 text-xs font-bold cursor-pointer"
                >
                  <option value="">غير مُسند بعد</option>
                  {workshopTailors.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.name} ({staff.role === 'tailor' ? 'خياط' : staff.role === 'owner' ? 'المالك' : 'استقبال'})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* 1. Unified Summary Strip: Client · Schedule · Financials */}
          <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] shadow-xs overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#F0E2C6] dark:divide-[#345E67]">
              {/* Client */}
              <div className="p-4 space-y-2">
                <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0] block">العميل</span>
                <div className="font-black text-base text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
                  {currentOrder.clientName}
                </div>
                <div className="flex items-center gap-3 text-xs text-[#7A6B50] dark:text-[#A9B7C0] flex-wrap">
                  <span className="inline-flex items-center gap-1.5 tabular-nums" dir="ltr">
                    <Phone className="w-3.5 h-3.5 text-[#7A6B50] dark:text-[#A9B7C0]" />
                    <span className="font-semibold">{currentOrder.clientPhone}</span>
                  </span>
                  {client?.city && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{client.city}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Production Dates */}
              <div className="p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                    <Calendar className="w-3.5 h-3.5 opacity-80" />
                    <span>مواعيد الاستلام والتسليم</span>
                  </span>
                  {(() => {
                    const spanDays = getDateDiffDays(currentOrder.receivedDate, currentOrder.deliveryDate);
                    if (spanDays === null || spanDays < 0) return null;
                    return (
                      <span className="px-2 py-0.5 rounded-full bg-[#F0E2C6] dark:bg-[#141E26] text-[10px] font-bold text-[#264B53] dark:text-[#F0A85E] tabular-nums">
                        {spanDays === 0 ? 'نفس اليوم' : spanDays === 1 ? 'يوم واحد' : `${spanDays} أيام`}
                      </span>
                    );
                  })()}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#7A6B50] dark:text-[#A9B7C0]">تاريخ الاستلام</span>
                    <span className="font-semibold text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">{currentOrder.receivedDate || '—'}</span>
                  </div>
                  {currentOrder.fittingDate && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7A6B50] dark:text-[#A9B7C0]">موعد البروفة</span>
                      <span className="font-bold text-[#8E4F37] dark:text-[#E09F84] tabular-nums">{currentOrder.fittingDate}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F0E2C6] dark:border-[#345E67]">
                    <span className="text-[#1E2B33] dark:text-[#F2F4F5] font-bold">تاريخ التسليم</span>
                    <span className="font-black text-[#264B53] dark:text-[#F0A85E] tabular-nums">{currentOrder.deliveryDate || '—'}</span>
                  </div>
                </div>

                {isGraduationOrder(currentOrder) && currentOrder.graduationDetails && (() => {
                  const gd = currentOrder.graduationDetails!;
                  const safeStart = getGraduationSafeStartDate(gd.ceremonyDate);
                  return (
                    <div className="mt-2.5 pt-2.5 border-t border-[#DECDA6] dark:border-[#345E67] space-y-1.5 text-xs">
                      <div className="flex items-center gap-1.5 font-black text-[#1E2B33] dark:text-[#A9B7C0]">
                        <GraduationCap className="w-3.5 h-3.5 shrink-0 text-[#E08A3C] dark:text-[#F0A85E]" />
                        <span>تفاصيل طلب التخرج</span>
                      </div>
                      {gd.ceremonyDate && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0]">تاريخ الحفل</span>
                          <span className="font-bold text-[#111820] dark:text-white tabular-nums">{gd.ceremonyDate}</span>
                        </div>
                      )}
                      {safeStart && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0]">آخر موعد آمن للبدء</span>
                          <span className="font-semibold text-[#A65C1B] dark:text-[#F0A85E] tabular-nums">{safeStart}</span>
                        </div>
                      )}
                      {gd.sashEmbroideryText && (
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0] shrink-0">نص تطريز الوشاح</span>
                          <span className="font-black text-[#111820] dark:text-white text-left break-words">{gd.sashEmbroideryText}</span>
                        </div>
                      )}
                      {gd.threadColor && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0]">لون خيط التطريز</span>
                          <span className="font-semibold text-[#111820] dark:text-white">{gd.threadColor}</span>
                        </div>
                      )}
                      {gd.batchName && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0]">الجهة / الدفعة</span>
                          <span className="font-semibold text-[#111820] dark:text-white">{gd.batchName}</span>
                        </div>
                      )}
                      {typeof gd.quantity === 'number' && gd.quantity > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0]">عدد القطع</span>
                          <span className="font-bold text-[#111820] dark:text-white tabular-nums">{gd.quantity}</span>
                        </div>
                      )}
                      {gd.design && (() => {
                        const designItems = getGraduationDesignSummaryItems(gd.design, gd.components);
                        if (designItems.length === 0) return null;
                        return (
                          <div className="pt-1.5 mt-1 border-t border-[#E4ECF2] dark:border-[#2B3F4A] space-y-1">
                            {designItems.map((item) => (
                              <div key={item.key} className="flex items-center justify-between gap-2">
                                <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{item.label}</span>
                                <span className="font-bold text-[#111820] dark:text-white">{item.value}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                      {typeof gd.bulkDiscountPct === 'number' && gd.bulkDiscountPct > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0]">خصم الكمية</span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{gd.bulkDiscountPct}%</span>
                        </div>
                      )}
                      {Array.isArray(gd.members) && gd.members.length > 0 && (() => {
                        const hasCompletedMember = gd.members.some(
                          (m) => Boolean(m.name?.trim() && m.sizeOrHeight?.trim())
                        );
                        return (
                          <div className="pt-2 border-t border-[#E4ECF2] dark:border-[#2B3F4A] space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[#7A6B50] dark:text-[#A9B7C0] text-[11px] font-bold">
                              <div className="flex items-center gap-2">
                                <span>أعضاء الطلب الجماعي:</span>
                                <span className="tabular-nums font-black text-[#1E2B33] dark:text-[#A9B7C0]">
                                  {gd.members.length} خريج
                                </span>
                              </div>
                              {hasCompletedMember && (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyGradEmbroideryList(gd.members || [])}
                                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition-all cursor-pointer ${
                                      copiedGradDetailType === 'embroidery'
                                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-white dark:bg-[#1A2A33] border-[#D9CCB7] dark:border-[#2E4350] text-[#4A4033] dark:text-[#CBD8E0] hover:bg-[#F2E8D5] dark:hover:bg-[#223541]'
                                    }`}
                                    title="نسخ الأسماء كما ستُطرَّز مرتبة كما هي في القائمة، كل اسم في سطر"
                                  >
                                    {copiedGradDetailType === 'embroidery' ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        <span>تم النسخ</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3 text-[#8A7963] dark:text-[#889DAA] shrink-0" />
                                        <span>نسخ قائمة التطريز</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyGradSizesSummary(gd.members || [])}
                                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition-all cursor-pointer ${
                                      copiedGradDetailType === 'sizes'
                                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-white dark:bg-[#1A2A33] border-[#D9CCB7] dark:border-[#2E4350] text-[#4A4033] dark:text-[#CBD8E0] hover:bg-[#F2E8D5] dark:hover:bg-[#223541]'
                                    }`}
                                    title="نسخ ملخص المقاسات بعدد كل مقاس في سطر واحد"
                                  >
                                    {copiedGradDetailType === 'sizes' ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                        <span>تم النسخ</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3 text-[#8A7963] dark:text-[#889DAA] shrink-0" />
                                        <span>نسخ ملخص المقاسات</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>
                            <div className="max-h-40 overflow-y-auto space-y-1 pe-1">
                              {gd.members.map((m, idx) => (
                                <div
                                  key={m.id || idx}
                                  className="p-1.5 rounded-lg bg-[#FAF4E8] dark:bg-[#15232B] border border-[#E4DCCF] dark:border-[#345E67] flex items-center justify-between gap-2 text-[11px]"
                                >
                                  <div className="min-w-0">
                                    <span className="font-bold text-[#111820] dark:text-white truncate block">{m.name}</span>
                                    {m.notes && <span className="text-[10px] text-[#7A8A96] block truncate">{m.notes}</span>}
                                  </div>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#1E2B33]/10 dark:bg-[#264B53]/15 text-[#1E2B33] dark:text-[#A9B7C0] shrink-0 tabular-nums">
                                    {m.sizeOrHeight}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}
              </div>

              {/* Financial Summary */}
              <div className="p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">الحساب المالي</span>
                  <span
                    className={`text-[11px] font-bold ${
                      financials.isFullyPaid
                        ? 'text-[#264B53] dark:text-[#A9B7C0]'
                        : 'text-[#8E4F37] dark:text-[#E09F84]'
                    }`}
                  >
                    {financials.isFullyPaid ? 'مدفوع بالكامل' : 'عربون / رصيد متبقي'}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-xl font-black text-[#1E2B33] dark:text-white tabular-nums">
                      {formatNumber(financials.totalPrice)}
                    </span>
                    <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0] mr-1">
                      {currencySymbol}
                    </span>
                  </div>
                  <div className="text-left">
                    <span className="text-[#7A6B50] dark:text-[#A9B7C0]">المتبقي: </span>
                    <strong
                      className={`tabular-nums ${
                        financials.remainingPrice > 0
                          ? 'text-[#8E4F37] dark:text-[#E09F84]'
                          : 'text-[#264B53] dark:text-[#A9B7C0]'
                      }`}
                    >
                      {formatMoney(financials.remainingPrice, currencySymbol)}
                    </strong>
                  </div>
                </div>

                <div className="w-full bg-[#F0E2C6] dark:bg-[#141E26] rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-l from-[#264B53] to-[#264B53] dark:from-[#264B53] dark:to-[#E08A3C] h-1.5 rounded-full transition-[width] duration-200"
                    style={{ width: `${financials.paymentProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Calm visual link bridge: العميل ← المقاس ← القماش ← المتبقي */}
            <div
              aria-label="ملخص ربط العميل بالمقاس والقماش والمتبقي"
              className="px-4 py-2.5 bg-[#FBF3E2] dark:bg-[#141E26] border-t border-[#DECDA6] dark:border-[#345E67] grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-x-2.5 gap-y-1.5 text-[11px]"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span className="text-[#7A6B50] dark:text-[#A9B7C0] font-semibold shrink-0">العميل:</span>
                <strong className="font-black text-[#1E2B33] dark:text-[#F2F4F5] truncate">{currentOrder.clientName}</strong>
              </span>
              <span className="hidden sm:inline text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">←</span>
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Ruler className="w-3 h-3 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                <span className="text-[#7A6B50] dark:text-[#A9B7C0] font-semibold shrink-0">المقاس:</span>
                <strong className="font-bold text-[#264B53] dark:text-[#A9B7C0] tabular-nums truncate">{quickMeasurementSummary}</strong>
              </span>
              <span className="hidden sm:inline text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">←</span>
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: detailSwatch.primaryColor }}
                />
                <span className="text-[#7A6B50] dark:text-[#A9B7C0] font-semibold shrink-0">القماش:</span>
                <strong className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] truncate max-w-[200px]">{quickFabricSummary}</strong>
              </span>
              <span className="hidden sm:inline text-[#D1BC8E] dark:text-[#345E67]" aria-hidden="true">←</span>
              <span className="inline-flex items-center gap-1.5 min-w-0 tabular-nums">
                <span className="text-[#7A6B50] dark:text-[#A9B7C0] font-semibold shrink-0">المتبقي:</span>
                <strong
                  className={`font-black ${
                    financials.remainingPrice > 0
                      ? 'text-[#8E4F37] dark:text-[#E09F84]'
                      : 'text-[#264B53] dark:text-[#A9B7C0]'
                  }`}
                >
                  {financials.remainingPrice > 0 ? (
                    formatMoney(financials.remainingPrice, currencySymbol)
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <span>مسدد</span>
                      <Check className="w-3 h-3 stroke-[2.75] shrink-0" aria-hidden="true" />
                    </span>
                  )}
                </strong>
              </span>
            </div>
          </div>

          {/* 2. Measurements & Garment Specs */}
          {yalakOrder ? (
            <>
              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#DECDA6]/80 dark:border-[#345E67]">
                  <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                    <span>مقاسات اليلق (السديري)</span>
                  </h3>
                  <span className="text-xs font-semibold text-[#7A6B50] dark:text-[#A9B7C0]">
                    الوحدة: {ym?.unit === 'inch' ? 'إنش' : 'سم'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 text-xs">
                  {YALAK_MEASUREMENT_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className="flex items-center justify-between gap-2 py-2.5 border-b border-[#DECDA6]/70 dark:border-[#345E67]/80"
                    >
                      <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{field.label}</span>
                      <strong className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                        {formatMeasureVal(ym?.[field.key], ym?.unit === 'inch' ? 'إنش' : 'سم')}
                      </strong>
                    </div>
                  ))}
                </div>

                {ym?.notes && (
                  <p className="text-xs text-[#1E2B33] dark:text-[#E6ECEF] bg-[#E6ECEF]/30 dark:bg-[#141E26] rounded-xl px-3 py-2 border border-[#264B53]/20 dark:border-[#345E67]">
                    <strong>ملاحظات المقاس:</strong> {ym.notes}
                  </p>
                )}
              </div>

              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-4">
                <SectionHeading
                  title="مواصفات اليلق والقماش"
                  icon={<Shirt className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />}
                  actions={
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#264B53] dark:text-[#A9B7C0]">
                        {yalakDesign.isReversible ? 'ذو وجهين' : 'وجه واحد'}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsPreviewOpen(true)}
                        leftIcon={<Eye className="w-3.5 h-3.5" />}
                      >
                        معاينة كاملة
                      </Button>
                    </div>
                  }
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
                  <div className="flex flex-col items-center justify-center rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-3">
                    <React.Suspense fallback={<div className="w-full min-h-[185px] rounded-xl atelier-shimmer" />}>
                      <LazyYalakPreviewStudio
                        compact
                        showControls={false}
                        showSummary={false}
                        yalakDesign={yalakDesign}
                        measurements={ym}
                        underThobeOptions={linkedOrder?.thobeDesign}
                        className="h-full min-h-[185px] w-full"
                      />
                    </React.Suspense>
                  </div>

                  <div className="md:col-span-2 space-y-4">
                    {renderSpecRows([
                      { label: 'موديل اليلق', value: yDetails?.modelName || currentOrder.garmentType },
                      { label: 'نوع القماش', value: yalakDesign.fabricTypeName },
                      {
                        label: 'لون الوجه الأول',
                        value: yDetails?.faceOneColorName || yalakDesign.faceOneColorName,
                        swatchColor: yalakDesign.faceOneColor,
                      },
                      ...(yalakDesign.isReversible
                        ? [
                            {
                              label: 'لون الوجه الثاني',
                              value: yDetails?.faceTwoColorName || yalakDesign.faceTwoColorName,
                              swatchColor: yalakDesign.faceTwoColor || '#c8b294',
                            },
                          ]
                        : []),
                      { label: 'الياقة', value: yalakDesign.collarName },
                      { label: 'فتحة الأمام', value: yalakDesign.frontOpeningName },
                      {
                        label: 'الأزرار',
                        value:
                          yalakDesign.frontOpeningStyle === 'open_drape'
                            ? 'بدون إغلاق (مفتوح)'
                            : `${yalakDesign.buttonTypeName} (${yalakDesign.buttonCount || 5})`,
                      },
                      { label: 'الحواف والقيطان', value: yalakDesign.edgeTrimName },
                      { label: 'الجيوب', value: yalakDesign.pocketName },
                      {
                        label: 'مصدر القماش',
                        value: currentOrder.fabricSource === 'inventory' ? 'مخزون المشغل' : 'قماش العميل',
                      },
                      {
                        label: 'تفاصيل القماش',
                        value: currentOrder.fabricDetails || 'قماش يلق / سديري',
                      },
                      ...(currentOrder.inventoryFabricColorName || currentOrder.fabricColor || yalakDesign.faceOneColorName
                        ? [
                            {
                              label: 'لون القماش',
                              value:
                                currentOrder.inventoryFabricColorName ||
                                currentOrder.fabricColor ||
                                yalakDesign.faceOneColorName ||
                                '—',
                              swatchColor: currentOrder.inventoryFabricColorHex || yalakDesign.faceOneColor,
                            },
                          ]
                        : []),
                      ...(displayMeters || currentOrder.fabricLocation
                        ? [
                            {
                              label: 'الكمية / الموقع',
                              value: `${displayMeters ? `${displayMeters} متر` : ''}${
                                currentOrder.fabricLocation
                                  ? ` (${/^(ال)?رف(\s|$)/.test(currentOrder.fabricLocation.trim()) ? currentOrder.fabricLocation.trim() : `رف: ${currentOrder.fabricLocation.trim()}`})`
                                  : ''
                              }`.trim(),
                            },
                          ]
                        : []),
                    ])}

                    {(yDetails?.additionalNotes || currentOrder.notes) && (
                      <div className="p-3 bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67] text-xs text-[#1E2B33] dark:text-[#F2F4F5] space-y-1">
                        {yDetails?.additionalNotes && (
                          <div><strong>تفاصيل إضافية:</strong> {yDetails.additionalNotes}</div>
                        )}
                        {currentOrder.notes && (
                          <div><strong>ملاحظات الطلب:</strong> {currentOrder.notes}</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : shirtOrder ? (
            <>
              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#DECDA6]/80 dark:border-[#345E67]">
                  <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                    <span>مقاسات القميص الرجالي</span>
                  </h3>
                  <span className="text-xs font-semibold text-[#7A6B50] dark:text-[#A9B7C0]">
                    الوحدة: {sm?.unit === 'inch' ? 'إنش' : 'سم'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 text-xs">
                  {SHIRT_MEASUREMENT_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className="flex items-center justify-between gap-2 py-2.5 border-b border-[#DECDA6]/70 dark:border-[#345E67]/80"
                    >
                      <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{field.label}</span>
                      <strong className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                        {formatMeasureVal(sm?.[field.key], sm?.unit === 'inch' ? 'إنش' : 'سم')}
                      </strong>
                    </div>
                  ))}
                </div>

                {sm?.notes && (
                  <p className="text-xs text-[#1E2B33] dark:text-[#E6ECEF] bg-[#E6ECEF]/30 dark:bg-[#141E26] rounded-xl px-3 py-2 border border-[#264B53]/20 dark:border-[#345E67]">
                    <strong>ملاحظات المقاس:</strong> {sm.notes}
                  </p>
                )}
              </div>

              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-4">
                <SectionHeading
                  title="مواصفات القميص والقماش"
                  icon={<Shirt className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />}
                  actions={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsPreviewOpen(true)}
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      معاينة كاملة
                    </Button>
                  }
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-4 h-[265px] sm:h-[295px] max-h-[340px]">
                    <ShirtPreviewSVG design={shirtDesign} compact className="w-full h-full max-w-[240px]" />
                  </div>

                  <div className="md:col-span-2 space-y-4">
                    {renderSpecRows([
                      { label: 'نوع الياقة', value: shirtDesign.collarName },
                      { label: 'الأساور', value: shirtDesign.cuffName },
                      { label: 'إغلاق الأسورة', value: shirtDesign.cuffClosureName },
                      ...(shirtDesign.cuffClosure === 'cufflink'
                        ? [
                            {
                              label: 'شكل الكبك',
                              value: shirtDesign.cufflinkNote
                                ? `${shirtDesign.cufflinkName} (${shirtDesign.cufflinkNote})`
                                : shirtDesign.cufflinkName,
                            },
                          ]
                        : []),
                      { label: 'الردة', value: shirtDesign.placketName || 'مرد أمامي كلاسيكي' },
                      { label: 'الجيب', value: shirtDesign.pocketName },
                      { label: 'الأزرار', value: shirtDesign.buttonTypeName },
                      { label: 'نسيج القماش', value: shirtDesign.fabricTypeName },
                      {
                        label: 'لون القميص',
                        value: shirtDesign.fabricColorName,
                        swatchColor: shirtDesign.fabricColor,
                      },
                      {
                        label: 'مصدر القماش',
                        value: currentOrder.fabricSource === 'inventory' ? 'مخزون المشغل' : 'قماش العميل',
                      },
                      {
                        label: 'تفاصيل القماش',
                        value: currentOrder.fabricDetails || 'قماش قميص رجالي',
                      },
                      ...(displayMeters || currentOrder.fabricLocation
                        ? [
                            {
                              label: 'الكمية / الموقع',
                              value: `${displayMeters ? `${displayMeters} متر` : ''}${
                                currentOrder.fabricLocation
                                  ? ` (${/^(ال)?رف(\s|$)/.test(currentOrder.fabricLocation.trim()) ? currentOrder.fabricLocation.trim() : `رف: ${currentOrder.fabricLocation.trim()}`})`
                                  : ''
                              }`.trim(),
                            },
                          ]
                        : []),
                    ])}

                    {(shirtDesign.additionalNotes || currentOrder.notes) && (
                      <div className="p-3 bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67] text-xs text-[#1E2B33] dark:text-[#F2F4F5] space-y-1">
                        {shirtDesign.additionalNotes && (
                          <div><strong>تفاصيل إضافية:</strong> {shirtDesign.additionalNotes}</div>
                        )}
                        {currentOrder.notes && (
                          <div><strong>ملاحظات الطلب:</strong> {currentOrder.notes}</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : pantsOrder ? (
            <>
              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#DECDA6]/80 dark:border-[#345E67]">
                  <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
                    <span>مقاسات البنطال الرجالي</span>
                  </h3>
                  <span className="text-xs font-semibold text-[#7A6B50] dark:text-[#A9B7C0]">
                    الوحدة: {pm?.unit === 'inch' ? 'إنش' : 'سم'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 text-xs">
                  {PANTS_MEASUREMENT_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className="flex items-center justify-between gap-2 py-2.5 border-b border-[#DECDA6]/70 dark:border-[#345E67]/80"
                    >
                      <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{field.label}</span>
                      <strong className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                        {formatMeasureVal(pm?.[field.key], pm?.unit === 'inch' ? 'إنش' : 'سم')}
                      </strong>
                    </div>
                  ))}
                </div>

                {pm?.notes && (
                  <p className="text-xs text-[#A65C1B] dark:text-[#F0A85E] bg-[#F5DCBB]/30 dark:bg-[#141E26] rounded-xl px-3 py-2 border border-[#E08A3C]/35 dark:border-[#345E67]">
                    <strong>ملاحظات المقاس:</strong> {pm.notes}
                  </p>
                )}
              </div>

              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-4">
                <SectionHeading
                  title="مواصفات البنطال والقماش"
                  icon={<Scissors className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />}
                  actions={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsPreviewOpen(true)}
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      معاينة كاملة
                    </Button>
                  }
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-4">
                    <PantsPreviewSVG design={pantsDesign} compact className="w-full max-w-[200px]" />
                  </div>

                  <div className="md:col-span-2 space-y-4">
                    {renderSpecRows([
                      { label: 'قصة البنطلون', value: pantsDesign.cutName },
                      { label: 'ارتفاع الخصر', value: pantsDesign.riseName },
                      { label: 'الثنيات الأمامية', value: pantsDesign.pleatName },
                      { label: 'تصميم الجيوب', value: pantsDesign.pocketName },
                      { label: 'نهاية البنطلون', value: pantsDesign.hemName },
                      { label: 'خط الكي', value: pantsDesign.creaseName },
                      { label: 'طريقة الإغلاق', value: pantsDesign.closureName },
                      { label: 'نوع القماش', value: pantsDesign.fabricTypeName },
                      {
                        label: 'لون البنطال',
                        value: pantsDesign.fabricColorName,
                        swatchColor: pantsDesign.fabricColor,
                      },
                      {
                        label: 'مصدر القماش',
                        value: currentOrder.fabricSource === 'inventory' ? 'مخزون المشغل' : 'قماش العميل',
                      },
                      {
                        label: 'تفاصيل القماش',
                        value: currentOrder.fabricDetails || 'قماش بنطال رجالي',
                      },
                      ...(displayMeters || currentOrder.fabricLocation
                        ? [
                            {
                              label: 'الكمية / الموقع',
                              value: `${displayMeters ? `${displayMeters} متر` : ''}${
                                currentOrder.fabricLocation
                                  ? ` (${/^(ال)?رف(\s|$)/.test(currentOrder.fabricLocation.trim()) ? currentOrder.fabricLocation.trim() : `رف: ${currentOrder.fabricLocation.trim()}`})`
                                  : ''
                              }`.trim(),
                            },
                          ]
                        : []),
                    ])}

                    {(pantsDesign.additionalNotes || currentOrder.notes) && (
                      <div className="p-3 bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67] text-xs text-[#1E2B33] dark:text-[#F2F4F5] space-y-1">
                        {pantsDesign.additionalNotes && (
                          <div><strong>تفاصيل إضافية:</strong> {pantsDesign.additionalNotes}</div>
                        )}
                        {currentOrder.notes && (
                          <div><strong>ملاحظات الطلب:</strong> {currentOrder.notes}</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : suitOrder && suitDetails ? (
            <>
              {/* Composite Suit Pieces */}
              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-4">
                <SectionHeading
                  title={
                    suitDetails.hasVest
                      ? 'مكوّنات البدلة (3 قطع: جاكيت + بنطال + صديري)'
                      : 'مكوّنات البدلة (قطعتين: جاكيت + بنطال)'
                  }
                  subtitle={
                    suitPricing?.isPackagePricing
                      ? `سعر باقة موحّد: ${formatNumber(suitPricing.packagePrice)} ${currencySymbol}`
                      : `الإجمالي: ${formatNumber(suitPricing?.effectiveTotal)} ${currencySymbol}`
                  }
                  icon={<Layers className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />}
                  actions={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsPreviewOpen(true)}
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      معاينة كاملة
                    </Button>
                  }
                />

                <div
                  className={`grid gap-4 items-stretch ${
                    suitDetails.hasVest ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'
                  }`}
                >
                  {/* 1. Jacket */}
                  {(() => {
                    const jd = normalizeSuitJacketDesign(suitDetails.jacket.design);
                    const jm = suitDetails.jacket.measurements;
                    const jUnit = jm.unit === 'inch' ? 'إنش' : 'سم';
                    return (
                      <div className="rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-4 space-y-3 flex flex-col">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DECDA6] dark:border-[#345E67]">
                          <div>
                            <strong className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5] block">
                              1. الجاكيت
                            </strong>
                            <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums">
                              {formatNumber(Number(suitDetails.jacket.price || 0))} {currencySymbol}
                            </span>
                          </div>
                          <StatusBadge tone="sky" size="xs">
                            {ORDER_STATUS_CONFIG[suitDetails.jacket.status]?.label || suitDetails.jacket.status}
                          </StatusBadge>
                        </div>

                        <div className="rounded-xl bg-[#FFFCF5] dark:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] p-3 flex items-center justify-center">
                          <SuitJacketPreviewSVG design={jd} compact className="w-full max-w-[155px]" />
                        </div>

                        <div className="space-y-0.5 text-[11px]">
                          {[
                            { k: 'الياقة', v: jd.collarName },
                            { k: 'فتحة الأمام', v: jd.frontOpeningName },
                            { k: 'الأكمام', v: jd.sleeveName },
                            { k: 'الأزرار', v: jd.buttonName },
                            { k: 'الجيوب', v: jd.pocketName },
                            { k: 'القماش', v: `${jd.fabricTypeName} · ${jd.fabricColorName}` },
                          ].map((item) => (
                            <div key={item.k} className="flex items-center justify-between gap-2 py-1 border-b border-[#DECDA6]/70 dark:border-[#345E67]/80">
                              <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{item.k}</span>
                              <strong className="text-[#1E2B33] dark:text-[#F2F4F5] truncate">{item.v}</strong>
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 xs:grid-cols-3 gap-x-2 gap-y-1 text-[10px] pt-1">
                          {SUIT_JACKET_MEASUREMENT_FIELDS.map((f) => (
                            <div key={f.key} className="py-1 border-b border-[#DECDA6]/60 dark:border-[#345E67]/70">
                              <span className="text-[#7A6B50] dark:text-[#A9B7C0] block">{f.label}</span>
                              <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                                {formatMeasureVal(jm[f.key], jUnit)}
                              </strong>
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 mt-auto border-t border-[#DECDA6] dark:border-[#345E67] space-y-1 text-xs">
                          <label className="block text-[10px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                            حالة الجاكيت
                          </label>
                          <Select
                            id="detail-suit-status-jacket"
                            value={suitDetails.jacket.status}
                            onChange={(e) =>
                              handleUpdateSuitPieceStatus('jacket', e.target.value as OrderStatus)
                            }
                            className="kh-input text-xs font-bold py-1.5"
                          >
                            {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
                              <option key={key} value={key}>
                                {cfg.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>
                    );
                  })()}

                  {/* 2. Pants */}
                  {(() => {
                    const pd = normalizePantsDesign(suitDetails.pants.design);
                    const pmPiece = suitDetails.pants.measurements;
                    const pUnit = pmPiece.unit === 'inch' ? 'إنش' : 'سم';
                    return (
                      <div className="rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-4 space-y-3 flex flex-col">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DECDA6] dark:border-[#345E67]">
                          <div>
                            <strong className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5] block">
                              2. البنطال
                            </strong>
                            <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums">
                              {formatNumber(Number(suitDetails.pants.price || 0))} {currencySymbol}
                            </span>
                          </div>
                          <StatusBadge tone="amber" size="xs">
                            {ORDER_STATUS_CONFIG[suitDetails.pants.status]?.label || suitDetails.pants.status}
                          </StatusBadge>
                        </div>

                        <div className="rounded-xl bg-[#FFFCF5] dark:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] p-3 flex items-center justify-center">
                          <PantsPreviewSVG design={pd} compact className="w-full max-w-[155px]" />
                        </div>

                        <div className="space-y-0.5 text-[11px]">
                          {[
                            { k: 'القَصّة', v: pd.cutName },
                            { k: 'فتحة الرجل', v: pd.hemName },
                            { k: 'الخصر', v: pd.waistName },
                            { k: 'الإغلاق', v: pd.closureName },
                            { k: 'الجيوب', v: pd.pocketName },
                            { k: 'القماش', v: `${pd.fabricTypeName} · ${pd.fabricColorName}` },
                          ].map((item) => (
                            <div key={item.k} className="flex items-center justify-between gap-2 py-1 border-b border-[#DECDA6]/70 dark:border-[#345E67]/80">
                              <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{item.k}</span>
                              <strong className="text-[#1E2B33] dark:text-[#F2F4F5] truncate">{item.v}</strong>
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 xs:grid-cols-3 gap-x-2 gap-y-1 text-[10px] pt-1">
                          {PANTS_MEASUREMENT_FIELDS.map((f) => (
                            <div key={f.key} className="py-1 border-b border-[#DECDA6]/60 dark:border-[#345E67]/70">
                              <span className="text-[#7A6B50] dark:text-[#A9B7C0] block">{f.label}</span>
                              <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                                {formatMeasureVal(pmPiece[f.key], pUnit)}
                              </strong>
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 mt-auto border-t border-[#DECDA6] dark:border-[#345E67] space-y-1 text-xs">
                          <label className="block text-[10px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                            حالة البنطال
                          </label>
                          <Select
                            id="detail-suit-status-pants"
                            value={suitDetails.pants.status}
                            onChange={(e) =>
                              handleUpdateSuitPieceStatus('pants', e.target.value as OrderStatus)
                            }
                            className="kh-input text-xs font-bold py-1.5"
                          >
                            {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
                              <option key={key} value={key}>
                                {cfg.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>
                    );
                  })()}

                  {/* 3. Vest */}
                  {suitDetails.hasVest && suitDetails.vest && (() => {
                    const vd = normalizeSuitVestDesign(suitDetails.vest.design);
                    const vmPiece = suitDetails.vest.measurements;
                    const vUnit = vmPiece.unit === 'inch' ? 'إنش' : 'سم';
                    return (
                      <div className="rounded-2xl border border-[#E08A3C]/60 dark:border-[#F0A85E]/45 bg-[#FBF3E2] dark:bg-[#141E26] p-4 space-y-3 flex flex-col">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DECDA6] dark:border-[#345E67]">
                          <div>
                            <strong className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5] block">
                              3. الصديري
                            </strong>
                            <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums">
                              {formatNumber(Number(suitDetails.vest.price || 0))} {currencySymbol}
                            </span>
                          </div>
                          <StatusBadge tone="amber" size="xs">
                            {ORDER_STATUS_CONFIG[suitDetails.vest.status]?.label || suitDetails.vest.status}
                          </StatusBadge>
                        </div>

                        <div className="rounded-xl bg-[#FFFCF5] dark:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] p-3 flex items-center justify-center">
                          <SuitVestPreviewSVG design={vd} compact className="w-full max-w-[150px]" />
                        </div>

                        <div className="space-y-0.5 text-[11px]">
                          {[
                            { k: 'الياقة', v: vd.collarName },
                            { k: 'الأزرار', v: vd.buttonName },
                            { k: 'الجيوب', v: vd.pocketName },
                            { k: 'اللون', v: vd.fabricColorName },
                          ].map((item) => (
                            <div key={item.k} className="flex items-center justify-between gap-2 py-1 border-b border-[#DECDA6]/70 dark:border-[#345E67]/80">
                              <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{item.k}</span>
                              <strong className="text-[#1E2B33] dark:text-[#F2F4F5] truncate">{item.v}</strong>
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] pt-1">
                          {SUIT_VEST_MEASUREMENT_FIELDS.map((f) => (
                            <div key={f.key} className="py-1 border-b border-[#DECDA6]/60 dark:border-[#345E67]/70">
                              <span className="text-[#7A6B50] dark:text-[#A9B7C0] block">{f.label}</span>
                              <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                                {formatMeasureVal(vmPiece[f.key], vUnit)}
                              </strong>
                            </div>
                          ))}
                        </div>

                        <div className="pt-2 mt-auto border-t border-[#DECDA6] dark:border-[#345E67] space-y-1 text-xs">
                          <label className="block text-[10px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                            حالة الصديري
                          </label>
                          <Select
                            id="detail-suit-status-vest"
                            value={suitDetails.vest.status}
                            onChange={(e) =>
                              handleUpdateSuitPieceStatus('vest', e.target.value as OrderStatus)
                            }
                            className="kh-input text-xs font-bold py-1.5"
                          >
                            {Object.entries(ORDER_STATUS_CONFIG).map(([key, cfg]) => (
                              <option key={key} value={key}>
                                {cfg.label}
                              </option>
                            ))}
                          </Select>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Fabric Strip for Suit */}
                <div className="pt-2 border-t border-[#DECDA6] dark:border-[#345E67] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[#7A6B50] dark:text-[#A9B7C0]">مصدر القماش: </span>
                    <strong className="text-[#1E2B33] dark:text-[#F2F4F5]">
                      {currentOrder.fabricSource === 'inventory' ? 'مخزون المشغل' : 'قماش العميل'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#7A6B50] dark:text-[#A9B7C0]">تفاصيل القماش: </span>
                    <strong className="text-[#1E2B33] dark:text-[#F2F4F5]">
                      {currentOrder.fabricDetails || 'قماش بدلات رجالية'}
                    </strong>
                  </div>
                  {(displayMeters || currentOrder.fabricLocation) && (
                    <div>
                      <span className="text-[#7A6B50] dark:text-[#A9B7C0]">الكمية / الموقع: </span>
                      <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                        {displayMeters ? `${displayMeters} متر` : '—'}
                        {currentOrder.fabricLocation
                          ? ` (${/^(ال)?رف(\s|$)/.test(currentOrder.fabricLocation.trim()) ? currentOrder.fabricLocation.trim() : `رف: ${currentOrder.fabricLocation.trim()}`})`
                          : ''}
                      </strong>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : necktieOrder && necktieDetails ? (
            <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-4">
              <SectionHeading
                title="تفاصيل الكرفتة المباعة"
                icon={<Tag className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />}
                actions={
                  <span className="text-xs font-bold text-[#A65C1B] dark:text-[#F0A85E]">
                    {necktieDetails.tieTypeLabel}
                  </span>
                }
              />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
                <div className="space-y-2.5">
                  <div className="rounded-2xl overflow-hidden bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-3 flex items-center justify-center">
                    <NecktiePreviewSVG
                      design={necktieDetails}
                      compact
                      className="w-full max-w-[210px]"
                    />
                  </div>
                  {necktieDetails.imageUrl?.startsWith('data:image/') && (
                    <div className="rounded-xl overflow-hidden bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] p-1.5 flex items-center gap-2">
                      <img
                        src={resolveNecktieImageSrc(necktieDetails.imageUrl, necktieDetails.tieType)}
                        alt={necktieDetails.productName}
                        className="w-12 h-10 object-cover rounded-lg shrink-0"
                      />
                      <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                        صورة المنتج المرفقة
                      </span>
                    </div>
                  )}
                </div>

                <div className="md:col-span-2 space-y-4">
                  {renderSpecRows([
                    { label: 'اسم المنتج', value: necktieDetails.productName },
                    { label: 'نوع الكرفتة', value: necktieDetails.tieTypeLabel },
                    {
                      label: 'اللون',
                      value: necktieDetails.colorName,
                      swatchColor: necktieDetails.colorHex,
                    },
                    { label: 'النقشة', value: necktieDetails.patternName },
                    { label: 'الخامة', value: necktieDetails.material },
                    { label: 'الكمية المباعة', value: `${necktieDetails.quantity} قطعة` },
                    {
                      label: 'سعر القطعة',
                      value: `${formatNumber(necktieDetails.unitPrice)} ${currencySymbol}`,
                    },
                    {
                      label: 'الإجمالي قبل الخصم',
                      value: `${formatNumber(necktieDetails.subtotal)} ${currencySymbol}`,
                    },
                    ...(necktieDetails.discount > 0
                      ? [
                          {
                            label: 'الخصم',
                            value: `-${formatNumber(necktieDetails.discount)} ${currencySymbol}`,
                          },
                        ]
                      : []),
                  ])}

                  {currentOrder.notes && (
                    <div className="p-3 bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67] text-xs text-[#1E2B33] dark:text-[#F2F4F5]">
                      <strong>ملاحظات الفاتورة:</strong> {currentOrder.notes}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Thobe Measurements — Clean Hairline Key-Value Grid */}
              {(() => {
                const prevComp = getOrderPreviousMeasurementComparison(clientOrders || [], currentOrder);
                const unitLabel = m?.unit === 'cm' ? 'سم' : 'إنش';
                const measurementTiles = [
                  { key: 'thobeFrontLength' as const, label: 'الطول (الأمام)', val: m?.thobeFrontLength ?? m?.totalLength },
                  { key: 'thobeBackLength' as const, label: 'الطول (الخلف)', val: m?.thobeBackLength },
                  { key: 'shoulder' as const, label: 'الكتف', val: m?.shoulder },
                  { key: 'sleeveLength' as const, label: 'طول الكم', val: m?.sleeveLength },
                  { key: 'chest' as const, label: 'الصدر', val: m?.chest },
                  { key: 'waist' as const, label: 'الوسط / الخصر', val: m?.waist },
                  { key: 'neck' as const, label: 'دوران الرقبة', val: m?.neck },
                  { key: 'wrist' as const, label: 'المعصم / الكبك', val: m?.wrist },
                  { key: 'thobeBottomWidth' as const, label: 'وسع الأسفل', val: m?.thobeBottomWidth ?? m?.flareWidth },
                ];
                return (
                  <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#DECDA6]/80 dark:border-[#345E67]">
                      <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-2">
                        <Ruler className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
                        <span>مقاسات الثوب المعتمدة</span>
                      </h3>
                      <span className="text-xs font-semibold text-[#7A6B50] dark:text-[#A9B7C0]">
                        الوحدة: {m?.unit === 'cm' ? 'سنتيمتر' : 'إنش'}
                      </span>
                    </div>

                    {prevComp.previousOrder && prevComp.deltas.length > 0 && (
                      <p className="text-[11px] font-semibold text-[#A65C1B] dark:text-[#F0A85E] flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          تغيّر عن الطلب السابق #{prevComp.previousOrder.orderNumber}:{' '}
                          {prevComp.deltas.map(d => `${d.shortLabel} ${d.formattedDelta}`).join(' · ')}
                        </span>
                      </p>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 text-xs">
                      {measurementTiles.map((tile) => {
                        const d = prevComp.deltaMap[tile.key];
                        const hasVal = tile.val !== undefined && tile.val !== null && String(tile.val) !== '';
                        return (
                          <div
                            key={tile.key}
                            className={`flex items-center justify-between gap-2 py-2.5 border-b ${
                              d
                                ? 'border-[#E08A3C] dark:border-[#F0A85E]/55'
                                : 'border-[#DECDA6]/70 dark:border-[#345E67]/80'
                            }`}
                          >
                            <span className="text-[#7A6B50] dark:text-[#A9B7C0]">{tile.label}</span>
                            <div className="flex items-center gap-1.5">
                              {d && (
                                <span
                                  dir="ltr"
                                  className={`text-[10px] font-black tabular-nums ${
                                    d.delta > 0 ? 'text-[#264B53] dark:text-[#A9B7C0]' : 'text-[#264B53] dark:text-[#F0A85E]'
                                  }`}
                                >
                                  ({d.formattedDelta})
                                </span>
                              )}
                              <strong
                                className={`text-sm font-black tabular-nums ${
                                  hasVal ? 'text-[#1E2B33] dark:text-[#F2F4F5]' : 'text-[#A08F6E] dark:text-[#5F7E77]'
                                }`}
                              >
                                {formatMeasureVal(tile.val, unitLabel)}
                              </strong>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {m?.specialNotes && (
                      <p className="text-xs text-[#A65C1B] dark:text-[#F0A85E] bg-[#F5DCBB]/30 dark:bg-[#141E26] rounded-xl px-3 py-2 border border-[#E08A3C]/35 dark:border-[#345E67]">
                        <strong>ملاحظات القياس:</strong> {m.specialNotes}
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* Thobe Design Specs & Fabric Unified Card */}
              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-4">
                <SectionHeading
                  title="مواصفات التفصيل والقماش"
                  icon={<Scissors className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E]" />}
                  actions={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsPreviewOpen(true)}
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      معاينة كاملة
                    </Button>
                  }
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
                  <div className="relative flex flex-col items-center justify-center rounded-2xl border border-[#DECDA6] dark:border-[#F0A85E]/30 overflow-hidden p-3 bg-gradient-to-b from-[#FFFCF5] via-[#FBF3E2] to-[#F0E2C6] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26]">
                    {/* Faint atelier cloth wall arch & subtle gold stitch pattern behind mannequin */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-2 rounded-t-[110px] rounded-b-xl border border-dashed border-[#E08A3C]/35"
                    />
                    <React.Suspense
                      fallback={
                        <div className="w-full h-[285px] sm:h-[315px] rounded-xl flex flex-col items-center justify-center gap-2 atelier-shimmer">
                          <AtelierBrandLoaderSVG variant="needle" size={56} />
                        </div>
                      }
                    >
                      <LazySimple2DPreview
                        compact
                        compactLayout="showcase"
                        showSummary={true}
                        workshopType="thobe"
                        thobeOptions={thobeDesign}
                        measurements={currentOrder.measurements || client?.measurements}
                        title={currentOrder.garmentType || 'معاينة تفصيل الثوب'}
                        className="relative z-10 w-full"
                      />
                    </React.Suspense>
                  </div>

                  <div className="md:col-span-2 space-y-4">
                    {renderSpecRows([
                      { label: 'الياقة', value: thobeDesign?.collarName || 'قلاب سعودي' },
                      { label: 'الكبك والأكمام', value: thobeDesign?.cuffName || 'كبك فرنسي مربع' },
                      { label: 'جيب الصدر', value: thobeDesign?.pocketName || 'جيب خارجي مدبب' },
                      { label: 'الردة والسحاب', value: thobeDesign?.placketName || 'سحاب مخفي' },
                      { label: 'الأزرار', value: thobeDesign?.buttonTypeName || 'صدف طبيعي' },
                      { label: 'خامة القماش', value: thobeDesign?.fabricTextureName || 'نصف واقف' },
                      ...(thobeDesign?.hasEmbroidery
                        ? [
                            {
                              label: 'تطريز مخصص',
                              value: `(${thobeDesign.embroideryInitial}) على ${
                                thobeDesign.embroideryPlacement === 'pocket'
                                  ? 'جيب الصدر'
                                  : thobeDesign.embroideryPlacement === 'cuff'
                                  ? 'الكبك'
                                  : 'الياقة'
                              }`,
                            },
                          ]
                        : []),
                      {
                        label: 'مصدر القماش',
                        value: currentOrder.fabricSource === 'inventory' ? 'مخزون المشغل' : 'قماش أحضره العميل',
                      },
                      {
                        label: 'تفاصيل القماش',
                        value: currentOrder.fabricDetails || '—',
                      },
                      ...(currentOrder.inventoryFabricColorName || currentOrder.fabricColor || thobeDesign?.thobeColorName
                        ? [
                            {
                              label: 'لون القماش',
                              value:
                                currentOrder.inventoryFabricColorName ||
                                currentOrder.fabricColor ||
                                thobeDesign?.thobeColorName ||
                                '—',
                              swatchColor: currentOrder.inventoryFabricColorHex || thobeDesign?.thobeColor,
                            },
                          ]
                        : []),
                      ...(displayMeters || currentOrder.fabricLocation
                        ? [
                            {
                              label: 'الكمية / الموقع',
                              value: `${displayMeters ? `${displayMeters} متر` : ''}${
                                currentOrder.fabricLocation
                                  ? ` (${/^(ال)?رف(\s|$)/.test(currentOrder.fabricLocation.trim()) ? currentOrder.fabricLocation.trim() : `رف: ${currentOrder.fabricLocation.trim()}`})`
                                  : ''
                              }`.trim(),
                            },
                          ]
                        : []),
                    ])}

                    {currentOrder.notes && (
                      <div className="p-3 bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67] text-xs text-[#1E2B33] dark:text-[#F2F4F5]">
                        <strong>ملاحظات الطلب:</strong> {currentOrder.notes}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Optional Merged Tie / Accessory Summary */}
          {(() => {
            const accessory = currentOrder.accessory || suitDetails?.accessory;
            if (
              !accessory ||
              (!accessory.label?.trim() &&
                !accessory.color?.trim() &&
                !(Number(accessory.price) > 0))
            ) {
              return null;
            }
            return (
              <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Tag className="w-4 h-4 text-[#8E4F37] dark:text-[#E09F84] shrink-0" />
                  <strong className="font-bold text-[#1E2B33] dark:text-[#F2F4F5] shrink-0">
                    كرفتة / إكسسوار:
                  </strong>
                  <span className="text-[#1E2B33] dark:text-[#DFD5BE] truncate">
                    {[accessory.label?.trim(), accessory.color?.trim()]
                      .filter(Boolean)
                      .join(' · ') || 'مضاف مع الطلب'}
                  </span>
                </div>
                {Number(accessory.price) > 0 && (
                  <span className="font-black text-[#8E4F37] dark:text-[#E09F84] tabular-nums shrink-0">
                    {formatNumber(Number(accessory.price))} {currencySymbol}
                  </span>
                )}
              </div>
            );
          })()}

          {/* 3. Payments & Financial Ledger */}
          <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 sm:p-5 shadow-[0_8px_22px_-16px_rgba(23,35,32,0.22)] space-y-4">
            <SectionHeading
              title="سجل الدفعات"
              icon={<Wallet className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />}
              actions={
                currentOrder.status !== 'cancelled' && financials.remainingPrice > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyBalanceReminder}
                      leftIcon={
                        copiedReminder ? (
                          <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )
                      }
                      title="نسخ تذكير لطيف بالمتبقي للحافظة فقط"
                    >
                      {copiedReminder ? 'تم النسخ' : 'نسخ تذكير بالمتبقي'}
                    </Button>
                    {canManagePayments && (
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => {
                          setPaymentAmount(financials.remainingPrice);
                          setIsPaymentModalOpen(true);
                        }}
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                      >
                        تسجيل دفعة
                      </Button>
                    )}
                  </div>
                ) : undefined
              }
            />

            {Array.isArray(currentOrder.payments) && currentOrder.payments.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentOrder.payments.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 bg-[#FBF3E2] dark:bg-[#141E26] rounded-xl border border-[#DECDA6] dark:border-[#345E67] flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0]">
                          #{p.id.slice(-6)}
                        </span>
                        <span aria-hidden="true" className="text-[#D1BC8E] dark:text-[#345E67]">·</span>
                        <span className="font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                          {p.paymentMethod === 'card' ? 'بطاقة / مدى' : p.paymentMethod === 'cash' ? 'نقداً (كاش)' : 'تحويل'}
                        </span>
                      </div>
                      <div className="font-black text-[#264B53] dark:text-[#A9B7C0] tabular-nums text-sm">
                        +{formatNumber(p.amount)} {currencySymbol}
                      </div>
                    </div>

                    {(p.recordedBy || p.note) && (
                      <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] space-y-0.5">
                        {p.note && <div className="text-[#1E2B33] dark:text-[#DFD5BE]">{p.note}</div>}
                        {p.recordedBy && <div>المستلم: {p.recordedBy}</div>}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A6B50] dark:text-[#A9B7C0] pt-2 border-t border-[#DECDA6]/80 dark:border-[#345E67]">
                      <span className="tabular-nums font-mono text-[11px]">{p.date}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedVoucherPayment(p);
                            setSelectedVoucherAmount(p.amount);
                            setIsVoucherModalOpen(true);
                          }}
                          className="p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#A65C1B] dark:text-[#F0A85E] hover:bg-[#F5DCBB]/35 dark:hover:bg-[#F0A85E]/15 rounded-lg cursor-pointer"
                          title="طباعة سند القبض"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                        </button>
                        {canManagePayments && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditPayment(p)}
                              className="p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#7A6B50] dark:text-[#DFD5BE] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] rounded-lg cursor-pointer"
                              title="تعديل الدفعة"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentToDelete(p);
                                setIsDeletePaymentModalOpen(true);
                              }}
                              className="p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#B94A58] dark:text-[#E87E8B] hover:bg-[#F7E7E1] dark:hover:bg-[#B94A58]/15 rounded-lg cursor-pointer"
                              title="حذف الدفعة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 text-xs text-[#7A6B50] dark:text-[#A9B7C0]">
                <span>
                  لا توجد دفعات منفصلة مسجلة · العربون المسجل:{' '}
                  <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                    {formatNumber(financials.totalPaid)} {currencySymbol}
                  </strong>
                </span>
                {financials.totalPaid > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedVoucherPayment(null);
                      setSelectedVoucherAmount(financials.totalPaid);
                      setIsVoucherModalOpen(true);
                    }}
                    leftIcon={<Receipt className="w-3.5 h-3.5" />}
                  >
                    طباعة سند العربون
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </ModalShell>

      {/* Record New Payment Modal */}
      <ModalShell
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        size="md"
        zIndexClass="z-[60]"
        headerTone="light"
        icon={<CreditCard className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />}
        title="تسجيل دفعة نقدية جديدة"
      >
        <form onSubmit={handleSaveNewPayment} noValidate className="space-y-4 text-xs">
          {paymentError && (
            <div role="alert" className="p-3 bg-[#F7E7E1] dark:bg-[#B94A58]/15 border border-[#DFB1A6] dark:border-[#B94A58]/40 text-[#9B2F25] dark:text-[#E87E8B] rounded-xl font-bold">
              {paymentError}
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] flex items-center justify-between">
            <span className="text-[#7A6B50] dark:text-[#A9B7C0] font-bold">المتبقي حالياً على العميل:</span>
            <strong className="text-sm font-black text-[#8E4F37] dark:text-[#E09F84] tabular-nums">
              {formatNumber(financials.remainingPrice)} {currencySymbol}
            </strong>
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-[#1E2B33] dark:text-[#F2F4F5]">المبلغ المدفوع ({currencySymbol}) *</label>
            <input
              type="number"
              step="1"
              min="0"
              value={paymentAmount}
              onChange={(e) => {
                setPaymentError(null);
                setPaymentAmount(e.target.value === '' ? '' : parseFloat(e.target.value));
              }}
              className="kh-input font-black text-base tabular-nums"
              autoFocus
            />
            {financials.remainingPrice > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentError(null);
                    setPaymentAmount(financials.remainingPrice);
                  }}
                  className="px-2.5 py-1.5 min-h-[36px] sm:py-1 sm:min-h-0 rounded-lg bg-[#E6ECEF]/50 dark:bg-[#264B53]/15 hover:bg-[#E6ECEF]/75 text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] cursor-pointer"
                >
                  كامل المتبقي ({financials.remainingPrice} {currencySymbol})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentError(null);
                    setPaymentAmount(parseFloat((financials.remainingPrice * 0.5).toFixed(2)));
                  }}
                  className="px-2.5 py-1.5 min-h-[36px] sm:py-1 sm:min-h-0 rounded-lg bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] hover:bg-[#F0E2C6] text-[11px] font-bold text-[#264B53] dark:text-[#A9B7C0] cursor-pointer"
                >
                  نصف المتبقي (50%)
                </button>
              </div>
            )}
          </div>

          {typeof paymentAmount === 'number' && paymentAmount > 0 && paymentAmount <= financials.remainingPrice + 0.001 && (
            <div className="p-2.5 rounded-xl bg-[#E6ECEF]/40 dark:bg-[#264B53]/10 border border-[#E6ECEF] dark:border-[#345E67]/35 flex items-center justify-between">
              <span className="font-bold text-[#1E2B33] dark:text-[#A9B7C0]">المتبقي بعد هذه الدفعة:</span>
              <strong className="font-black text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">
                {formatNumber(Math.max(0, parseFloat((financials.remainingPrice - paymentAmount).toFixed(2))))} {currencySymbol}
              </strong>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-bold text-[#1E2B33] dark:text-[#F2F4F5]">طريقة السداد</label>
            <div className="grid grid-cols-1 xs:grid-cols-3 gap-2">
              {[
                { id: 'card', label: 'بطاقة / مدى' },
                { id: 'cash', label: 'كاش' },
                { id: 'transfer', label: 'تحويل' }
              ].map(methodItem => (
                <OptionTile
                  key={methodItem.id}
                  selected={paymentMethod === methodItem.id}
                  tone="navy"
                  onClick={() => setPaymentMethod(methodItem.id as 'card' | 'cash' | 'transfer')}
                  className="!min-h-[42px] p-2 !text-center font-bold"
                >
                  {methodItem.label}
                </OptionTile>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-[#1E2B33] dark:text-[#F2F4F5]">البيان / ملاحظة السداد</label>
            <input
              type="text"
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              placeholder="مثال: دفعة بروفة / سداد نهائي عند الاستلام"
              className="kh-input"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
            <Button variant="secondary" size="md" onClick={() => setIsPaymentModalOpen(false)} className="w-full sm:w-auto">
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="success"
              size="md"
              loading={isSavingPayment}
              disabled={!paymentAmount || Number(paymentAmount) <= 0 || Number(paymentAmount) > financials.remainingPrice + 0.001}
              className="w-full sm:w-auto"
            >
              تأكيد وسداد الدفعة
            </Button>
          </div>
        </form>
      </ModalShell>

      {/* Edit Payment Modal */}
      <ModalShell
        isOpen={isEditPaymentModalOpen && !!editingPayment}
        onClose={() => setIsEditPaymentModalOpen(false)}
        size="md"
        zIndexClass="z-[60]"
        headerTone="light"
        icon={<Edit3 className="w-4 h-4 text-amber-400" />}
        title={editingPayment ? `تعديل الدفعة #${editingPayment.id}` : 'تعديل الدفعة'}
      >
        <form onSubmit={handleSaveEditPayment} noValidate className="space-y-4 text-xs">
          {editPaymentError && (
            <div role="alert" className="p-3 bg-[#F7E7E1] dark:bg-[#B94A58]/15 border border-[#DFB1A6] dark:border-[#B94A58]/40 text-[#9B2F25] dark:text-[#E87E8B] rounded-xl font-bold">
              {editPaymentError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-bold text-[#1E2B33] dark:text-[#F2F4F5]">المبلغ ({currencySymbol}) *</label>
            <input
              type="number"
              min="0"
              value={editPaymentAmount}
              onChange={(e) => {
                setEditPaymentError(null);
                setEditPaymentAmount(e.target.value === '' ? '' : parseFloat(e.target.value));
              }}
              className="kh-input font-black text-sm tabular-nums"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-[#1E2B33] dark:text-[#F2F4F5]">التاريخ</label>
            <input
              type="date"
              value={editPaymentDate}
              onChange={(e) => setEditPaymentDate(e.target.value)}
              className="kh-input font-bold"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-[#1E2B33] dark:text-[#F2F4F5]">البيان</label>
            <input
              type="text"
              value={editPaymentNote}
              onChange={(e) => setEditPaymentNote(e.target.value)}
              className="kh-input"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
            <Button variant="secondary" size="md" onClick={() => setIsEditPaymentModalOpen(false)} className="w-full sm:w-auto">
              إلغاء
            </Button>
            <Button type="submit" variant="primary" size="md" loading={isSavingPayment} className="w-full sm:w-auto">
              حفظ التعديل
            </Button>
          </div>
        </form>
      </ModalShell>

      {/* Delete Payment Confirm Modal */}
      <ConfirmDialogModal
        isOpen={isDeletePaymentModalOpen && !!paymentToDelete}
        title="تأكيد حذف الدفعة"
        description={
          paymentToDelete
            ? `سيتم حذف دفعة بقيمة ${paymentToDelete.amount} ${currencySymbol} وإعادة إضافة المبلغ للرصيد المتبقي على العميل.`
            : ''
        }
        confirmLabel="نعم، احذف الدفعة"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={handleConfirmDeletePayment}
        onCancel={() => {
          setIsDeletePaymentModalOpen(false);
          setPaymentToDelete(null);
        }}
      />

      {/* Full Preview Modal */}
      <ModalShell
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        size="4xl"
        mobileFullScreen
        zIndexClass="z-[60]"
        headerTone={yalakOrder ? 'sky' : shirtOrder ? 'emerald' : pantsOrder ? 'amber' : 'navy'}
        icon={
          yalakOrder || shirtOrder ? (
            <Shirt className={`w-4 h-4 ${shirtOrder ? 'text-[#A9B7C0]' : 'text-[#F0A85E]'}`} />
          ) : (
            <Scissors className="w-4 h-4 text-[#F0A85E]" />
          )
        }
        title={
          yalakOrder
            ? `معاينة تفصيل اليلق (السديري) • طلب #${currentOrder.orderNumber}`
            : shirtOrder
            ? `معاينة تفصيل القميص الرجالي • طلب #${currentOrder.orderNumber}`
            : pantsOrder
            ? `معاينة تفصيل البنطال الرجالي • طلب #${currentOrder.orderNumber}`
            : suitOrder
            ? `معاينة تفصيل البدلة الرجالية • طلب #${currentOrder.orderNumber}`
            : `معاينة تفصيل الثوب • طلب #${currentOrder.orderNumber}`
        }
        subtitle={`العميل: ${currentOrder.clientName} · ${
          yalakOrder
            ? yalakDesign.modelName
            : shirtOrder
            ? shirtDesign.collarName
            : pantsOrder
            ? pantsDesign.cutName
            : suitOrder
            ? suitDetails?.hasVest
              ? 'طقم بدلة 3 قطع'
              : 'طقم بدلة قطعتين'
            : thobeDesign?.collarName || currentOrder.garmentType
        }`}
        bodyClassName="p-3 sm:p-6 bg-[#FBF3E2] dark:bg-[#141E26]"
      >
        <React.Suspense fallback={<div className="w-full h-80 rounded-2xl atelier-shimmer" />}>
          {yalakOrder ? (
            <LazyYalakPreviewStudio
              yalakDesign={yalakDesign}
              measurements={ym}
              underThobeOptions={linkedOrder?.thobeDesign}
              initialShowMeasurements={true}
              title={`معاينة اليلق (السديري) • طلب #${currentOrder.orderNumber}`}
              subtitle={yalakDesign.isReversible ? 'قابل للارتداء على الوجهين' : 'فوق الثوب أو منفرداً'}
            />
          ) : shirtOrder ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-6 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-3 sm:p-3.5 flex items-center justify-center">
                <ShirtPreviewSVG design={shirtDesign} showStudioControls />
              </div>
              <div className="md:col-span-6 space-y-4">
                <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 space-y-2.5 text-xs">
                  <h4 className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5]">اختيارات القميص المعتمدة</h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">نوع القماش:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.fabricTypeName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">اللون:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.fabricColorName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">الياقة:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.collarName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">الأساور:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.cuffName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">إغلاق الأسورة:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.cuffClosureName}</strong></div>
                    {shirtDesign.cuffClosure === 'cufflink' && (
                      <div>
                        <span className="text-[#7A6B50] dark:text-[#A9B7C0] block">شكل الكبك:</span>
                        <strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.cufflinkName}</strong>
                        {shirtDesign.cufflinkNote && (
                          <span className="text-[10px] text-[#7A6B50] dark:text-[#A9B7C0] block mt-0.5">{shirtDesign.cufflinkNote}</span>
                        )}
                      </div>
                    )}
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">الردة:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.placketName || 'مرد أمامي كلاسيكي'}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">الجيب:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.pocketName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">الأزرار:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{shirtDesign.buttonTypeName}</strong></div>
                  </div>
                </div>
                {sm && (
                  <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 space-y-2.5 text-xs">
                    <h4 className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5]">
                      المقاسات ({sm.unit === 'inch' ? 'إنش' : 'سم'})
                    </h4>
                    <div className="grid grid-cols-2 xs:grid-cols-3 gap-2">
                      {SHIRT_MEASUREMENT_FIELDS.map((f) => (
                        <div key={f.key} className="p-2 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67]">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0] block text-[10px]">{f.label}</span>
                          <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">{sm[f.key] ?? '—'}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : pantsOrder ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-6 atelier-swatch-stage rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[radial-gradient(ellipse_at_top,_#FFFCF5_0%,_#F7EEDB_65%,_#EAD9B8_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#0E4039_0%,_#0B3530_75%,_#06231F_100%)] p-4 sm:p-5 flex items-center justify-center">
                <PantsPreviewSVG design={pantsDesign} measurements={pm} showStudioControls />
              </div>
              <div className="md:col-span-6 space-y-4">
                <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 space-y-2.5 text-xs">
                  <h4 className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5]">اختيارات البنطال المعتمدة</h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">قصة البنطلون:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.cutName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">ارتفاع الخصر:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.riseName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">الثنيات الأمامية:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.pleatName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">تصميم الجيوب:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.pocketName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">نهاية البنطلون:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.hemName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">خط الكي:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.creaseName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">طريقة الإغلاق:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.closureName}</strong></div>
                    <div><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">نوع القماش:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.fabricTypeName}</strong></div>
                    <div className="col-span-2"><span className="text-[#7A6B50] dark:text-[#A9B7C0] block">اللون:</span><strong className="text-[#1E2B33] dark:text-[#F2F4F5]">{pantsDesign.fabricColorName}</strong></div>
                  </div>
                </div>
                {pm && (
                  <div className="bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-4 space-y-2.5 text-xs">
                    <h4 className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5]">
                      المقاسات ({pm.unit === 'inch' ? 'إنش' : 'سم'})
                    </h4>
                    <div className="grid grid-cols-2 xs:grid-cols-3 gap-2">
                      {PANTS_MEASUREMENT_FIELDS.map((f) => (
                        <div key={f.key} className="p-2 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67]">
                          <span className="text-[#7A6B50] dark:text-[#A9B7C0] block text-[10px]">{f.label}</span>
                          <strong className="text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums">{pm[f.key] ?? '—'}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : suitOrder && suitDetails ? (
            <div className="space-y-5">
              <div
                className={`grid gap-4 items-stretch ${
                  suitDetails.hasVest ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                <div className="rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[radial-gradient(ellipse_at_top,_#FFFCF5_0%,_#F7EEDB_65%,_#EAD9B8_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#0E4039_0%,_#0B3530_75%,_#06231F_100%)] p-4 flex flex-col items-center gap-2 text-center">
                  <SuitJacketPreviewSVG design={suitDetails.jacket.design} showStudioControls />
                  <strong className="text-xs text-[#1E2B33] dark:text-[#F2F4F5]">الجاكيت</strong>
                  <span className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                    {suitDetails.jacket.design.collarName} · {suitDetails.jacket.design.frontOpeningName} · {suitDetails.jacket.design.sleeveName}
                  </span>
                </div>
                <div className="atelier-swatch-stage rounded-2xl border border-[#DECDA6] dark:border-[#345E67] bg-[radial-gradient(ellipse_at_top,_#FFFCF5_0%,_#F7EEDB_65%,_#EAD9B8_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#0E4039_0%,_#0B3530_75%,_#06231F_100%)] p-4 flex flex-col items-center gap-2 text-center">
                  <PantsPreviewSVG design={suitDetails.pants.design} measurements={suitDetails.pants.measurements} showStudioControls />
                  <strong className="text-xs text-[#1E2B33] dark:text-[#F2F4F5]">البنطال</strong>
                  <span className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                    {suitDetails.pants.design.cutName} · {suitDetails.pants.design.riseName || suitDetails.pants.design.waistName} · {suitDetails.pants.design.pleatName || 'بدون ثنيات'} · {suitDetails.pants.design.hemName}
                  </span>
                </div>
                {suitDetails.hasVest && suitDetails.vest && (
                  <div className="rounded-2xl border border-[#E08A3C]/60 dark:border-[#F0A85E]/45 bg-[radial-gradient(ellipse_at_top,_#FFFCF5_0%,_#F7EEDB_65%,_#EAD9B8_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#0E4039_0%,_#0B3530_75%,_#06231F_100%)] p-4 flex flex-col items-center gap-2 text-center">
                    <SuitVestPreviewSVG design={suitDetails.vest.design} showStudioControls />
                    <strong className="text-xs text-[#1E2B33] dark:text-[#F2F4F5]">الصديري</strong>
                    <span className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                      {suitDetails.vest.design.collarName} · {suitDetails.vest.design.buttonName} · {suitDetails.vest.design.pocketName}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <LazySimple2DPreview
              workshopType="thobe"
              thobeOptions={thobeDesign}
              measurements={currentOrder.measurements || client?.measurements}
              initialShowMeasurements={true}
              title={`معاينة تفصيل الثوب (2D) • طلب #${currentOrder.orderNumber}`}
            />
          )}
        </React.Suspense>
      </ModalShell>

      {/* WhatsApp Smart Templates Modal */}
      {isWhatsAppModalOpen && currentOrder && (
        <WhatsAppTemplateModal
          isOpen={isWhatsAppModalOpen}
          onClose={() => setIsWhatsAppModalOpen(false)}
          order={currentOrder}
          client={client}
          shop={shop}
        />
      )}

      <ConfirmDialogModal
        isOpen={isCancelOrderConfirmOpen}
        title="تأكيد إلغاء الطلب"
        description={`هل أنت متأكد من إلغاء الطلب رقم #${currentOrder.orderNumber} للعميل «${currentOrder.clientName}»؟`}
        confirmLabel="نعم، ألغِ الطلب"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={() => {
          handleStatusChange('cancelled');
          setIsCancelOrderConfirmOpen(false);
        }}
        onCancel={() => setIsCancelOrderConfirmOpen(false)}
      />

      <ConfirmDialogModal
        isOpen={isUnscrapConfirmOpen}
        title="التراجع عن إتلاف القماش"
        description="هل أنت متأكد من التراجع عن إتلاف القماش واسترجاع الأمتار إلى رصيد المخزون؟"
        confirmLabel="نعم، استرجع الأمتار"
        cancelLabel="تراجع"
        variant="warning"
        onConfirm={() => {
          if (currentOrder && onUnscrapFabric) {
            onUnscrapFabric(currentOrder.id);
            setCurrentOrder({ ...currentOrder, isFabricScrapped: false });
          }
        }}
        onCancel={() => setIsUnscrapConfirmOpen(false)}
      />

      {/* Official Payment Receipt Voucher Modal */}
      {isVoucherModalOpen && currentOrder && (
        <React.Suspense fallback={null}>
          <LazyPaymentVoucherModal
            isOpen={isVoucherModalOpen}
            onClose={() => {
              setIsVoucherModalOpen(false);
              setSelectedVoucherPayment(null);
              setSelectedVoucherAmount(undefined);
            }}
            order={currentOrder}
            paymentRecord={selectedVoucherPayment}
            amountOverride={selectedVoucherAmount}
          />
        </React.Suspense>
      )}

      {/* Scrap Fabric Confirmation Modal */}
      {isScrapModalOpen && currentOrder && (
        <React.Suspense fallback={null}>
          <LazyScrapFabricModal
            isOpen={isScrapModalOpen}
            onClose={() => setIsScrapModalOpen(false)}
            order={currentOrder}
            onConfirmScrap={(orderId, reason) => {
              if (onScrapFabric) {
                onScrapFabric(orderId, reason);
                setCurrentOrder({
                  ...currentOrder,
                  status: 'cancelled',
                  isFabricScrapped: true,
                  fabricScrappedReason: reason,
                  scrappedQuantity: Number(currentOrder.inventoryUsedQuantity || currentOrder.fabricMeters || (suitOrder ? (suitDetails?.hasVest ? 4.1 : 3.35) : pantsOrder ? 1.45 : shirtOrder ? 1.75 : yalakOrder ? 1.5 : 3.5))
                });
              }
            }}
          />
        </React.Suspense>
      )}

      {isBarcodeModalOpen && currentOrder && (
        <OrderBarcodeModal
          isOpen={isBarcodeModalOpen}
          onClose={() => setIsBarcodeModalOpen(false)}
          order={currentOrder}
          client={client || null}
          shop={shop}
          onPreviewCustomerView={onPreviewCustomerView}
        />
      )}
    </>
  );
};
