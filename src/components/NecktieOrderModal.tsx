import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  Check,
  CreditCard,
  FileText,
  Package,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import {
  Client,
  InventoryFabric,
  NecktiePattern,
  NecktieType,
  Order,
  OrderPaymentRecord,
  OrderStatus,
  User as UserType,
} from '../types';
import {
  NECKTIE_CATEGORIES,
  NECKTIE_COLOR_PRESETS,
  NECKTIE_MATERIALS,
  NECKTIE_PATTERNS,
  NecktieProductView,
  NecktieStudioDesign,
  getNecktieCategoryMeta,
  getNecktiePatternLabel,
  normalizeNecktieStudioDesign,
  parseNecktieFromFabric,
} from '../data/necktieOptions';
import { NecktiePreviewSVG } from './NecktiePreviewSVG';
import {
  Button,
  ModalShell,
  ORDER_MODAL_BODY_CLASS,
  ORDER_MODAL_CARD_CLASS,
  ORDER_MODAL_VIEWPORT_CLASS,
  SegmentedTabs,
  Select,
} from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';
import { AtelierColorPicker } from './ui/AtelierColorPicker';
import { getCurrencySymbol } from '../utils/currency';
import { recordThobeFabricMovement } from '../utils/thobeInventoryStorage';

interface NecktieOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleteOrder: (
    order: Order,
    options?: {
      openReceipt?: boolean;
      clientHint?: { existingClientId?: string; name: string; phone: string };
    }
  ) => void;
  onRefreshInventory?: () => void;
  necktieFabrics: InventoryFabric[];
  existingClients: Client[];
  workshopId: string;
  preselectedClient?: Client | null;
  initialDesign?: Partial<NecktieStudioDesign> | null;
  currentUser?: UserType | null;
}

type OrderSourceMode = 'inventory' | 'custom';
type PaymentMethod = 'cash' | 'card' | 'transfer';

export const NecktieOrderModal: React.FC<NecktieOrderModalProps> = ({
  isOpen,
  onClose,
  onCompleteOrder,
  onRefreshInventory,
  necktieFabrics,
  existingClients,
  workshopId,
  preselectedClient,
  initialDesign,
  currentUser,
}) => {
  const currencySymbol = getCurrencySymbol();

  const availableProducts = useMemo<NecktieProductView[]>(
    () =>
      necktieFabrics
        .map(parseNecktieFromFabric)
        .filter((p) => p.quantity > 0),
    [necktieFabrics]
  );

  const [sourceMode, setSourceMode] = useState<OrderSourceMode>(() =>
    initialDesign
      ? 'custom'
      : availableProducts.length > 0
        ? 'inventory'
        : 'custom'
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => availableProducts[0]?.id || ''
  );

  const [customName, setCustomName] = useState<string>('');
  const [customDesign, setCustomDesign] = useState<NecktieStudioDesign>(() =>
    normalizeNecktieStudioDesign(initialDesign)
  );

  const [quantity, setQuantity] = useState<number>(1);
  const [unitPrice, setUnitPrice] = useState<number>(() =>
    initialDesign?.price ?? availableProducts[0]?.price ?? 95
  );
  const [discount, setDiscount] = useState<number>(0);

  const [clientMode, setClientMode] = useState<'registered' | 'walkin'>(() =>
    preselectedClient ? 'registered' : existingClients.length > 0 ? 'registered' : 'walkin'
  );
  const [selectedClientId, setSelectedClientId] = useState<string>(
    () => preselectedClient?.id || existingClients[0]?.id || ''
  );
  const [walkinName, setWalkinName] = useState<string>(preselectedClient?.name || '');
  const [walkinPhone, setWalkinPhone] = useState<string>(preselectedClient?.phone || '');

  const [orderStatus, setOrderStatus] = useState<OrderStatus>(() =>
    initialDesign ? 'received' : 'delivered'
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(() => {
    const base = new Date();
    if (initialDesign) base.setDate(base.getDate() + 3);
    return base.toISOString().slice(0, 10);
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paidInput, setPaidInput] = useState<string>('');
  const [isPaidManual, setIsPaidManual] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>(initialDesign?.notes || '');
  const [openReceipt, setOpenReceipt] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Sync state when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const hasInitial = Boolean(initialDesign);
    const firstAvailable = availableProducts[0];
    const nextMode: OrderSourceMode = hasInitial
      ? 'custom'
      : firstAvailable
        ? 'inventory'
        : 'custom';
    setSourceMode(nextMode);
    setSelectedProductId(firstAvailable?.id || '');
    const normInit = normalizeNecktieStudioDesign(initialDesign);
    setCustomDesign(normInit);
    setCustomName(
      hasInitial
        ? `${getNecktieCategoryMeta(normInit.tieType).shortLabel} — ${normInit.colorName}`
        : ''
    );
    setQuantity(1);
    setUnitPrice(
      nextMode === 'inventory' && firstAvailable
        ? firstAvailable.price
        : normInit.price || 95
    );
    setDiscount(0);
    setIsPaidManual(false);
    setPaidInput('');
    setNotes(initialDesign?.notes || '');
    setOrderStatus(hasInitial ? 'received' : 'delivered');
    const del = new Date();
    if (hasInitial) del.setDate(del.getDate() + 3);
    setDeliveryDate(del.toISOString().slice(0, 10));

    if (preselectedClient) {
      setClientMode('registered');
      setSelectedClientId(preselectedClient.id);
      setWalkinName(preselectedClient.name);
      setWalkinPhone(preselectedClient.phone || '');
    } else if (existingClients.length > 0) {
      setClientMode('registered');
      setSelectedClientId(existingClients[0].id);
    } else {
      setClientMode('walkin');
      setWalkinName('');
      setWalkinPhone('');
    }
  }, [isOpen, initialDesign, preselectedClient, availableProducts, existingClients]);

  const selectedProduct = useMemo(
    () => availableProducts.find((p) => p.id === selectedProductId) || null,
    [availableProducts, selectedProductId]
  );

  // Sync unitPrice when picking another inventory item
  useEffect(() => {
    if (sourceMode === 'inventory' && selectedProduct) {
      setUnitPrice(selectedProduct.price);
      setQuantity((q) => Math.max(1, Math.min(selectedProduct.quantity, q)));
    }
  }, [sourceMode, selectedProduct]);

  const activePreviewInput = useMemo(() => {
    if (sourceMode === 'inventory' && selectedProduct) {
      return {
        tieType: selectedProduct.tieType,
        colorHex: selectedProduct.colorHex,
        colorName: selectedProduct.color,
        pattern: selectedProduct.pattern,
        material: selectedProduct.material,
      };
    }
    return customDesign;
  }, [sourceMode, selectedProduct, customDesign]);

  const subtotal = useMemo(() => {
    const q = Math.max(1, Math.round(Number(quantity) || 1));
    const u = Math.max(0, Number(unitPrice) || 0);
    return parseFloat((q * u).toFixed(2));
  }, [quantity, unitPrice]);

  const effectiveDiscount = useMemo(() => {
    const d = Math.max(0, Number(discount) || 0);
    return Math.min(subtotal, parseFloat(d.toFixed(2)));
  }, [discount, subtotal]);

  const netTotal = useMemo(
    () => Math.max(0, parseFloat((subtotal - effectiveDiscount).toFixed(2))),
    [subtotal, effectiveDiscount]
  );

  const paidAmount = useMemo(() => {
    const raw = isPaidManual ? Number(paidInput) : netTotal;
    if (!Number.isFinite(raw)) return 0;
    return Math.min(netTotal, Math.max(0, parseFloat(raw.toFixed(2))));
  }, [isPaidManual, paidInput, netTotal]);

  const remainingAmount = useMemo(
    () => Math.max(0, parseFloat((netTotal - paidAmount).toFixed(2))),
    [netTotal, paidAmount]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (sourceMode === 'inventory') {
      if (!selectedProduct) {
        toast.warning('اختر كرفتة من المخزون أو انتقل إلى التصميم المخصص');
        return;
      }
      if (quantity > selectedProduct.quantity) {
        toast.error(
          'الكمية المطلوبة غير متوفرة',
          `المتوفر حالياً (${selectedProduct.quantity}) قطعة فقط من «${selectedProduct.name}».`
        );
        return;
      }
    } else if (!customName.trim()) {
      toast.warning('يرجى كتابة مسمى الكرفتة');
      return;
    }

    const chosenClient =
      clientMode === 'registered'
        ? existingClients.find((c) => c.id === selectedClientId)
        : undefined;
    const customerName = chosenClient?.name || walkinName.trim() || 'عميل مبيعات';
    const customerPhone = chosenClient?.phone || walkinPhone.trim();
    const performedBy = currentUser?.name || 'إدارة المشغل';

    setIsSubmitting(true);
    try {
      const orderId = `ord-tie-${Date.now()}`;
      const orderNumber = `TIE-${String(Date.now()).slice(-6)}`;
      const todayIso = new Date().toISOString().slice(0, 10);
      const nowTime = new Date().toTimeString().slice(0, 5);
      const qty = Math.max(1, Math.round(Number(quantity) || 1));

      let inventoryDeducted = false;
      if (sourceMode === 'inventory' && selectedProduct) {
        const mv = recordThobeFabricMovement({
          workshopId,
          fabricId: selectedProduct.id,
          type: 'out',
          quantity: qty,
          reason: `طلب كرفتة (${selectedProduct.name}) — فاتورة #${orderNumber}`,
          performedBy,
          notes: notes.trim() || undefined,
          orderId,
          orderNumber,
        });
        if (!mv.success) {
          toast.error('تعذر خصم المخزون', mv.error || 'الرصيد غير كافٍ');
          return;
        }
        inventoryDeducted = true;
        onRefreshInventory?.();
      }

      const tieType =
        sourceMode === 'inventory' && selectedProduct
          ? selectedProduct.tieType
          : customDesign.tieType;
      const tieTypeMeta = getNecktieCategoryMeta(tieType);
      const productName =
        sourceMode === 'inventory' && selectedProduct
          ? selectedProduct.name
          : customName.trim();
      const colorName =
        sourceMode === 'inventory' && selectedProduct
          ? selectedProduct.color
          : customDesign.colorName;
      const colorHex =
        sourceMode === 'inventory' && selectedProduct
          ? selectedProduct.colorHex
          : customDesign.colorHex;
      const pattern =
        sourceMode === 'inventory' && selectedProduct
          ? selectedProduct.pattern
          : customDesign.pattern;
      const patternName = getNecktiePatternLabel(pattern);
      const material =
        sourceMode === 'inventory' && selectedProduct
          ? selectedProduct.material
          : customDesign.material;
      const imageUrl =
        sourceMode === 'inventory' && selectedProduct
          ? selectedProduct.imageUrl
          : tieTypeMeta.presetKey;

      const payments: OrderPaymentRecord[] =
        paidAmount > 0
          ? [
              {
                id: `pay-tie-${Date.now()}`,
                orderId,
                amount: paidAmount,
                date: todayIso,
                paymentMethod,
                recordedBy: performedBy,
                note: `دفعة طلب كرفتة (${productName})`,
                createdAt: `${todayIso} ${nowTime}`,
              },
            ]
          : [];

      const newOrder: Order = {
        id: orderId,
        workshopId,
        workshopType: 'thobe',
        type: 'necktie',
        category: 'necktie',
        orderNumber,
        clientId: chosenClient?.id || 'cli-unassigned',
        customerId: chosenClient?.id || 'cli-unassigned',
        clientName: customerName,
        clientPhone: customerPhone,
        garmentType: `كرفتة — ${productName}`,
        fabricSource: sourceMode === 'inventory' ? 'inventory' : 'client_provided',
        inventoryFabricId:
          sourceMode === 'inventory' && selectedProduct ? selectedProduct.id : undefined,
        inventoryFabricName:
          sourceMode === 'inventory' && selectedProduct ? selectedProduct.name : undefined,
        inventoryFabricColorName: colorName,
        inventoryFabricColorHex: colorHex,
        fabricColor: colorName,
        inventoryUsedQuantity: sourceMode === 'inventory' ? qty : undefined,
        inventoryDeducted,
        fabricDetails: `${tieTypeMeta.label} · ${material} · ${patternName}`,
        status: orderStatus,
        isUrgent: false,
        receivedDate: todayIso,
        deliveryDate: deliveryDate || todayIso,
        totalPrice: netTotal,
        deposit: paidAmount,
        remainingPrice: remainingAmount,
        paymentMethod,
        payments,
        notes: notes.trim() || undefined,
        necktieDetails: {
          productId:
            sourceMode === 'inventory' && selectedProduct ? selectedProduct.id : orderId,
          productName,
          tieType,
          tieTypeLabel: tieTypeMeta.label,
          colorName,
          colorHex,
          pattern,
          patternName,
          material,
          imageUrl,
          quantity: qty,
          unitPrice: Math.max(0, Number(unitPrice) || 0),
          discount: effectiveDiscount,
          subtotal,
          netTotal,
        },
        createdAt: todayIso,
        updatedAt: new Date().toISOString(),
      };

      onCompleteOrder(newOrder, {
        openReceipt,
        clientHint: {
          existingClientId: chosenClient?.id,
          name: customerName,
          phone: customerPhone,
        },
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="4xl"
      mobileFullScreen
      headerTone="navy"
      icon={<Tag className="w-5 h-5" />}
      title="طلب كرفتة (ربطة عنق)"
      subtitle="اختر كرفتة من المخزون أو خصّص تصميماً جديداً مع المعاينة المباشرة والفاتورة"
      bodyClassName={ORDER_MODAL_BODY_CLASS}
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto">
            إلغاء
          </Button>
          <Button
            variant="luxury"
            type="submit"
            form="necktie-order-modal-form"
            loading={isSubmitting}
            leftIcon={<Check className="w-4 h-4" />}
            className="w-full sm:w-auto"
          >
            اعتماد الطلب وإصدار الفاتورة
          </Button>
        </div>
      }
    >
      <form
        id="necktie-order-modal-form"
        onSubmit={handleSubmit}
        className={ORDER_MODAL_VIEWPORT_CLASS}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Live SVG Preview Column */}
          <div className="lg:col-span-5 lg:sticky lg:top-2 space-y-3">
            <div className={ORDER_MODAL_CARD_CLASS}>
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#D1BC8E]/70 dark:border-[#345E67]">
                <span className="text-xs font-black text-[#1E2B33] dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#E08A3C]" />
                  <span>المعاينة الحية للكرفتة</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5]">
                  <span
                    className="w-3 h-3 rounded-full border border-black/20"
                    style={{ backgroundColor: activePreviewInput.colorHex }}
                  />
                  <span>{activePreviewInput.colorName}</span>
                </span>
              </div>

              <div className="rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F9F3E6_0%,_#EFE5D1_65%,_#E4D7BF_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#182A35_0%,_#0E1A22_75%,_#091117_100%)] border border-[#D1BC8E] dark:border-[#345E67] p-3 flex items-center justify-center min-h-[210px] sm:min-h-[280px]">
                <NecktiePreviewSVG design={activePreviewInput} showStudioControls />
              </div>
            </div>
          </div>

          {/* Order Configuration Column */}
          <div className="lg:col-span-7 space-y-4">
            {/* Source Mode Switch */}
            <div className={ORDER_MODAL_CARD_CLASS + ' space-y-3.5'}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-[#1E2B33] dark:text-white">
                  1. اختيار الكرفتة أو التصميم
                </span>
                <SegmentedTabs<OrderSourceMode>
                  size="sm"
                  value={sourceMode}
                  onChange={setSourceMode}
                  items={[
                    {
                      id: 'inventory',
                      label: 'من المخزون الجاهز',
                      count: availableProducts.length,
                      icon: <Package className="w-3.5 h-3.5" />,
                    },
                    {
                      id: 'custom',
                      label: 'تصميم مخصص',
                      icon: <Sparkles className="w-3.5 h-3.5" />,
                    },
                  ]}
                />
              </div>

              {sourceMode === 'inventory' ? (
                availableProducts.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#E6DBC7] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-center space-y-2">
                    <p className="text-xs font-bold text-[#7A6B50] dark:text-[#F2F4F5]">
                      لا توجد كرفتات متوفرة حالياً في المخزون.
                    </p>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setSourceMode('custom')}
                    >
                      المتابعة بتصميم مخصص
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <Select
                      value={selectedProductId}
                      onValueChange={setSelectedProductId}
                      options={availableProducts.map((p) => ({
                        value: p.id,
                        label: `${p.name} — ${p.tieTypeLabel} (${p.quantity} متوفر · ${p.price} ${currencySymbol})`,
                      }))}
                    />
                    {selectedProduct && (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#E6DBC7]/75 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs">
                        <img
                          src={selectedProduct.resolvedImageSrc}
                          alt={selectedProduct.name}
                          className="w-14 h-11 rounded-lg object-cover border border-[#D1BC8E] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-black text-[#1E2B33] dark:text-white truncate">
                            {selectedProduct.name}
                          </div>
                          <div className="text-[11px] text-[#7A6B50] dark:text-[#F2F4F5]">
                            {selectedProduct.material} · {selectedProduct.patternLabel} · المتوفر:{' '}
                            <strong className="tabular-nums">{selectedProduct.quantity}</strong> قطعة
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-black text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                        مسمى الكرفتة *
                      </label>
                      <input
                        type="text"
                        required={sourceMode === 'custom'}
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="مثال: كرفتة مفصّلة خاصة"
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs sm:text-sm font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                        النوع
                      </label>
                      <Select
                        value={customDesign.tieType}
                        onValueChange={(v) =>
                          setCustomDesign((p) => ({
                            ...p,
                            tieType: v as NecktieType,
                          }))
                        }
                        options={NECKTIE_CATEGORIES.map((c) => ({
                          value: c.id,
                          label: `${c.label} (${c.widthNote})`,
                        }))}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-black text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                        النقشة
                      </label>
                      <Select
                        value={customDesign.pattern}
                        onValueChange={(v) =>
                          setCustomDesign((p) => ({
                            ...p,
                            pattern: v as NecktiePattern,
                          }))
                        }
                        options={NECKTIE_PATTERNS.map((pt) => ({
                          value: pt.id,
                          label: pt.label,
                        }))}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                        الخامة
                      </label>
                      <Select
                        value={customDesign.material}
                        onValueChange={(v) =>
                          setCustomDesign((p) => ({ ...p, material: v }))
                        }
                        options={NECKTIE_MATERIALS.map((m) => ({
                          value: m,
                          label: m,
                        }))}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {NECKTIE_COLOR_PRESETS.slice(0, 7).map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          setCustomDesign((p) => ({
                            ...p,
                            colorName: preset.name,
                            colorHex: preset.hex,
                          }))
                        }
                        className={`inline-flex items-center gap-1 px-2.5 sm:px-2 py-1.5 sm:py-1 min-h-[34px] sm:min-h-0 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          customDesign.colorName === preset.name
                            ? 'bg-[#1E2B33] text-white border-[#1E2B33]'
                            : 'bg-[#F9F3E6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span>{preset.name}</span>
                      </button>
                    ))}
                    <AtelierColorPicker
                      value={customDesign.colorHex}
                      onChange={(hex) =>
                        setCustomDesign((p) => ({ ...p, colorHex: hex }))
                      }
                      label="لون مخصص"
                      size="sm"
                      showHex
                      colorName={customDesign.colorName}
                      onColorNameChange={(name) =>
                        setCustomDesign((p) => ({ ...p, colorName: name }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Client Selection */}
            <div className={ORDER_MODAL_CARD_CLASS + ' space-y-2.5'}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-[#1E2B33] dark:text-white flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#E08A3C]" />
                  <span>2. بيانات العميل</span>
                </span>
                <SegmentedTabs<'registered' | 'walkin'>
                  size="sm"
                  value={clientMode}
                  onChange={setClientMode}
                  items={[
                    { id: 'registered', label: 'عميل مسجل', count: existingClients.length },
                    { id: 'walkin', label: 'عميل جديد / فوري' },
                  ]}
                />
              </div>

              {clientMode === 'registered' && existingClients.length > 0 ? (
                <Select
                  value={selectedClientId}
                  onValueChange={setSelectedClientId}
                  options={existingClients.map((c) => ({
                    value: c.id,
                    label: `${c.name}${c.phone ? ` — ${c.phone}` : ''}`,
                  }))}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={walkinName}
                    onChange={(e) => setWalkinName(e.target.value)}
                    placeholder="اسم العميل"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs sm:text-sm font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                  />
                  <input
                    type="tel"
                    value={walkinPhone}
                    onChange={(e) => setWalkinPhone(e.target.value)}
                    placeholder="رقم الجوال (اختياري)"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs sm:text-sm font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                  />
                </div>
              )}
            </div>

            {/* Qty, Price, Discount, Delivery & Payment */}
            <div className={ORDER_MODAL_CARD_CLASS + ' space-y-3.5'}>
              <span className="block text-xs font-black text-[#1E2B33] dark:text-white">
                3. الكمية والتسعير والسداد
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    الكمية
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={sourceMode === 'inventory' && selectedProduct ? selectedProduct.quantity : 500}
                    step={1}
                    value={quantity}
                    onChange={(e) => {
                      const maxQty =
                        sourceMode === 'inventory' && selectedProduct
                          ? selectedProduct.quantity
                          : 500;
                      setQuantity(Math.max(1, Math.min(maxQty, Math.round(Number(e.target.value) || 1))));
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    سعر القطعة ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    الخصم ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={subtotal}
                    step="0.5"
                    value={discount}
                    onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    حالة التسليم
                  </label>
                  <SegmentedTabs<OrderStatus>
                    size="sm"
                    fullWidth
                    value={orderStatus}
                    onChange={setOrderStatus}
                    items={[
                      { id: 'delivered', label: 'تسليم فوري' },
                      { id: 'received', label: 'قيد التجهيز' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    تاريخ التسليم
                  </label>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5] mb-1">
                    طريقة الدفع
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'cash', label: 'نقدي', icon: <Banknote className="w-3.5 h-3.5" /> },
                        { id: 'card', label: 'بطاقة', icon: <CreditCard className="w-3.5 h-3.5" /> },
                        { id: 'transfer', label: 'تحويل', icon: <Building2 className="w-3.5 h-3.5" /> },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`min-h-[42px] sm:min-h-[38px] px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          paymentMethod === m.id
                            ? 'bg-[#1E2B33] text-white border-[#1E2B33]'
                            : 'bg-[#F9F3E6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67]'
                        }`}
                      >
                        {m.icon}
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-[#7A6B50] dark:text-[#F2F4F5]">
                      المدفوع ({currencySymbol})
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPaidManual(false);
                        setPaidInput(String(netTotal));
                      }}
                      className="text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] hover:underline cursor-pointer"
                    >
                      الصافي: {netTotal.toLocaleString('en-US')}
                    </button>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={netTotal}
                    step="0.5"
                    value={isPaidManual ? paidInput : netTotal}
                    onChange={(e) => {
                      setIsPaidManual(true);
                      setPaidInput(e.target.value);
                    }}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                  />
                  {netTotal > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPaidManual(true);
                          setPaidInput('0');
                        }}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] cursor-pointer"
                      >
                        بدون (0)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPaidManual(true);
                          setPaidInput(String(parseFloat((netTotal * 0.5).toFixed(2))));
                        }}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#F0E2C6] dark:bg-[#141E26] hover:bg-[#E5D3AF] text-[11px] font-bold text-[#1E2B33] dark:text-[#A9B7C0] cursor-pointer"
                      >
                        نصف (50%)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPaidManual(false);
                          setPaidInput(String(netTotal));
                        }}
                        className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        كامل المبلغ
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <input
                  type="text"
                  maxLength={250}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظات الطلب (اختياري)..."
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-medium text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                />
                <label className="inline-flex items-center gap-2 min-h-[40px] sm:min-h-0 text-xs font-bold text-[#1E2B33] dark:text-white cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={openReceipt}
                    onChange={(e) => setOpenReceipt(e.target.checked)}
                    className="w-4 h-4 accent-[#1E2B33] dark:accent-[#E08A3C]"
                  />
                  <FileText className="w-3.5 h-3.5 text-[#E08A3C]" />
                  <span>عرض الفاتورة بعد الحفظ</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </form>
    </ModalShell>
  );
};
