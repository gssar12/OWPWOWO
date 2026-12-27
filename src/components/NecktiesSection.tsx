import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  Check,
  CreditCard,
  Edit3,
  Eye,
  FileText,
  History,
  ImagePlus,
  Minus,
  Package,
  Plus,
  Printer,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import {
  Client,
  InventoryFabric,
  NecktieType,
  Order,
  OrderPaymentRecord,
} from '../types';
import {
  buildFabricInputFromNecktie,
  compressNecktieImageFile,
  getNecktieCategoryMeta,
  isNecktieOrder,
  NECKTIE_CATEGORIES,
  NECKTIE_COLOR_PRESETS,
  NECKTIE_MATERIALS,
  NECKTIE_PATTERNS,
  NECKTIE_STUDIO_PRESETS,
  NecktieDraftInput,
  NecktieProductView,
  parseNecktieFromFabric,
} from '../data/necktieOptions';
import {
  Button,
  EmptyState,
  FilterToolbar,
  ModalShell,
  PageHeader,
  SegmentedTabs,
  Select,
  StatStrip,
} from './ui/DesignSystem';
import necktiesAtelierHeroImg from '../assets/images/ghurza_neckties_couture_4k_1798351348603.jpg';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import { AtelierColorPicker } from './ui/AtelierColorPicker';
import { toast } from './ui/ToastNotification';
import { getCurrencySymbol } from '../utils/currency';
import { recordThobeFabricMovement } from '../utils/thobeInventoryStorage';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { NecktiePreviewSVG } from './NecktiePreviewSVG';
import { playAtelierSound } from '../utils/atelierAudio';
import { dispatchAtelierBurst, dispatchAtelierCelebration } from '../utils/transitionLogic';

interface NecktiesSectionProps {
  necktieFabrics: InventoryFabric[];
  orders: Order[];
  clients: Client[];
  workshopId: string;
  performedBy: string;
  canDelete?: boolean;
  onAddNecktie: (data: Omit<InventoryFabric, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateNecktie: (id: string, updates: Partial<InventoryFabric>) => void;
  onDeleteNecktie: (id: string) => void;
  onRefreshInventory: () => void;
  onCompleteSale: (order: Order, options?: { openReceipt?: boolean }) => void;
  onViewOrderDetail: (order: Order) => void;
  onPrintReceipt: (order: Order) => void;
}

type PaymentMethod = 'cash' | 'card' | 'transfer';
type ActiveSubView = 'catalog' | 'sales';
type StockFilter = 'all' | 'available' | 'low' | 'out';
type SortOption = 'newest' | 'stock_asc' | 'stock_desc' | 'price_asc' | 'price_desc' | 'name';

const createEmptyDraft = (tieType: NecktieType = 'classic'): NecktieDraftInput => {
  const meta = getNecktieCategoryMeta(tieType);
  return {
    name: '',
    tieType,
    color: 'كحلي ملكي',
    colorHex: '#18345E',
    pattern: tieType === 'knitted' ? 'knitted_weave' : 'solid',
    material: tieType === 'knitted' ? 'صوف' : 'حرير طبيعي',
    price: 95,
    quantity: 10,
    minAlertThreshold: 3,
    description: '',
    imageUrl: meta.presetKey,
  };
};

export const NecktiesSection: React.FC<NecktiesSectionProps> = ({
  necktieFabrics,
  orders,
  clients,
  workshopId,
  performedBy,
  canDelete = true,
  onAddNecktie,
  onUpdateNecktie,
  onDeleteNecktie,
  onRefreshInventory,
  onCompleteSale,
  onViewOrderDetail,
  onPrintReceipt,
}) => {
  const currencySymbol = getCurrencySymbol();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [subView, setSubView] = useState<ActiveSubView>('catalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [materialFilter, setMaterialFilter] = useState<string>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // Add / Edit product modal state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<NecktieProductView | null>(null);
  const [draft, setDraft] = useState<NecktieDraftInput>(() => createEmptyDraft('classic'));
  const [isCompressingImage, setIsCompressingImage] = useState(false);

  // Delete confirm modal & interactive live preview modal
  const [productToDelete, setProductToDelete] = useState<NecktieProductView | null>(null);
  const [previewingProduct, setPreviewingProduct] = useState<NecktieProductView | null>(null);

  // Sale modal state
  const [sellingProduct, setSellingProduct] = useState<NecktieProductView | null>(null);
  const [saleQty, setSaleQty] = useState<number>(1);
  const [saleUnitPrice, setSaleUnitPrice] = useState<number>(0);
  const [saleDiscount, setSaleDiscount] = useState<number>(0);
  const [clientMode, setClientMode] = useState<'walkin' | 'registered'>('walkin');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [walkinName, setWalkinName] = useState<string>('');
  const [walkinPhone, setWalkinPhone] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paidAmountInput, setPaidAmountInput] = useState<string>('');
  const [isPaidEditedManually, setIsPaidEditedManually] = useState<boolean>(false);
  const [saleNotes, setSaleNotes] = useState<string>('');
  const [openReceiptOnSave, setOpenReceiptOnSave] = useState<boolean>(true);
  const [isSubmittingSale, setIsSubmittingSale] = useState<boolean>(false);

  const products = useMemo(
    () => necktieFabrics.map(parseNecktieFromFabric),
    [necktieFabrics]
  );

  const necktieOrders = useMemo(
    () =>
      orders
        .filter((o) => isNecktieOrder(o))
        .sort((a, b) => {
          const tA = new Date(a.updatedAt || a.createdAt || a.receivedDate || 0).getTime();
          const tB = new Date(b.updatedAt || b.createdAt || b.receivedDate || 0).getTime();
          return tB - tA;
        }),
    [orders]
  );

  const stats = useMemo(() => {
    const totalModels = products.length;
    const totalPieces = products.reduce((sum, p) => sum + p.quantity, 0);
    const lowStockCount = products.filter((p) => p.isLowStock).length;
    const outOfStockCount = products.filter((p) => p.isOutOfStock).length;
    const activeSales = necktieOrders.filter((o) => o.status !== 'cancelled');
    const salesRevenue = activeSales.reduce(
      (sum, o) => sum + calculateOrderFinancials(o).totalPrice,
      0
    );
    const piecesSold = activeSales.reduce(
      (sum, o) => sum + Math.max(1, Number(o.necktieDetails?.quantity ?? o.inventoryUsedQuantity ?? 1)),
      0
    );
    return {
      totalModels,
      totalPieces,
      lowStockCount,
      outOfStockCount,
      alertCount: lowStockCount + outOfStockCount,
      salesCount: activeSales.length,
      salesRevenue,
      piecesSold,
    };
  }, [products, necktieOrders]);

  const distinctMaterials = useMemo(() => {
    const set = new Set<string>(NECKTIE_MATERIALS);
    products.forEach((p) => {
      if (p.material.trim()) set.add(p.material.trim());
    });
    return Array.from(set);
  }, [products]);

  const distinctColors = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => {
      if (p.color.trim()) map.set(p.color.trim(), p.colorHex);
    });
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      if (typeFilter !== 'all' && p.tieType !== typeFilter) return false;
      if (materialFilter !== 'all' && p.material !== materialFilter) return false;
      if (colorFilter !== 'all' && p.color !== colorFilter) return false;
      if (stockFilter === 'available' && p.quantity === 0) return false;
      if (stockFilter === 'low' && !p.isLowStock && !p.isOutOfStock) return false;
      if (stockFilter === 'out' && !p.isOutOfStock) return false;
      if (q) {
        const haystack = [
          p.name,
          p.tieTypeLabel,
          p.color,
          p.patternLabel,
          p.material,
          p.description,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'stock_asc') return a.quantity - b.quantity;
      if (sortBy === 'stock_desc') return b.quantity - a.quantity;
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'ar');
      const tA = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const tB = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return tB - tA;
    });
  }, [products, typeFilter, materialFilter, colorFilter, stockFilter, searchTerm, sortBy]);

  const filteredSales = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return necktieOrders.filter((o) => {
      if (typeFilter !== 'all' && o.necktieDetails?.tieType !== typeFilter) return false;
      if (!q) return true;
      const haystack = [
        o.orderNumber,
        o.clientName,
        o.clientPhone,
        o.garmentType,
        o.inventoryFabricName,
        o.necktieDetails?.tieTypeLabel,
        o.necktieDetails?.colorName,
        o.necktieDetails?.material,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [necktieOrders, typeFilter, searchTerm]);

  const openAddModal = () => {
    const defaultType: NecktieType =
      typeFilter !== 'all' ? (typeFilter as NecktieType) : 'classic';
    setEditingProduct(null);
    setDraft(createEmptyDraft(defaultType));
    setIsProductModalOpen(true);
  };

  const openEditModal = (product: NecktieProductView) => {
    setEditingProduct(product);
    setDraft({
      name: product.name,
      tieType: product.tieType,
      color: product.color,
      colorHex: product.colorHex,
      pattern: product.pattern,
      material: product.material,
      price: product.price,
      quantity: product.quantity,
      minAlertThreshold: product.minAlertThreshold,
      description: product.description,
      imageUrl: product.imageUrl,
    });
    setIsProductModalOpen(true);
  };

  const handleSelectTieTypeInForm = (nextType: NecktieType) => {
    const nextMeta = getNecktieCategoryMeta(nextType);
    const isUsingPreset = draft.imageUrl.startsWith('preset:') || !draft.imageUrl.trim();
    setDraft((prev) => ({
      ...prev,
      tieType: nextType,
      imageUrl: isUsingPreset ? nextMeta.presetKey : prev.imageUrl,
      pattern: nextType === 'knitted' && prev.pattern === 'solid' ? 'knitted_weave' : prev.pattern,
    }));
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressingImage(true);
    try {
      const compressed = await compressNecktieImageFile(file);
      setDraft((prev) => ({ ...prev, imageUrl: compressed }));
      toast.success('تم تجهيز صورة الكرفتة');
    } catch (err: any) {
      toast.error('تعذر رفع الصورة', err?.message || 'تحقق من صيغة الصورة المختارة');
    } finally {
      setIsCompressingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      toast.warning('يرجى كتابة اسم الكرفتة');
      return;
    }
    if (Number(draft.price) < 0 || !Number.isFinite(Number(draft.price))) {
      toast.warning('يرجى إدخال سعر صحيح');
      return;
    }

    const payload = buildFabricInputFromNecktie(draft, workshopId);
    if (editingProduct) {
      onUpdateNecktie(editingProduct.id, payload);
      toast.success('تم تحديث بيانات الكرفتة', draft.name.trim());
    } else {
      onAddNecktie(payload);
      toast.success('تمت إضافة الكرفتة للمخزون', draft.name.trim());
    }
    setIsProductModalOpen(false);
  };

  const handleQuickStockAdjust = (product: NecktieProductView, delta: number) => {
    if (delta < 0 && product.quantity <= 0) return;
    const res = recordThobeFabricMovement({
      workshopId,
      fabricId: product.id,
      type: delta > 0 ? 'in' : 'out',
      quantity: Math.abs(delta),
      reason: delta > 0 ? 'توريد سريع لمخزون الكرفتات' : 'سحب سريع من مخزون الكرفتات',
      performedBy,
    });
    if (!res.success) {
      toast.error('تعذر تحديث المخزون', res.error);
      return;
    }
    playAtelierSound('threadSnap');
    onRefreshInventory();
  };

  const openSellModal = (product: NecktieProductView) => {
    if (product.quantity <= 0) {
      toast.warning('نفد المخزون', 'يرجى توريد كمية قبل إتمام البيع.');
      return;
    }
    setSellingProduct(product);
    setSaleQty(1);
    setSaleUnitPrice(product.price);
    setSaleDiscount(0);
    setClientMode('walkin');
    setSelectedClientId(clients[0]?.id || '');
    setWalkinName('');
    setWalkinPhone('');
    setPaymentMethod('cash');
    setPaidAmountInput(String(product.price));
    setIsPaidEditedManually(false);
    setSaleNotes('');
    setOpenReceiptOnSave(true);
  };

  const saleSubtotal = useMemo(() => {
    const qty = Math.max(1, Math.round(Number(saleQty) || 1));
    const unit = Math.max(0, Number(saleUnitPrice) || 0);
    return parseFloat((qty * unit).toFixed(2));
  }, [saleQty, saleUnitPrice]);

  const effectiveDiscount = useMemo(() => {
    const raw = Math.max(0, Number(saleDiscount) || 0);
    return Math.min(saleSubtotal, parseFloat(raw.toFixed(2)));
  }, [saleDiscount, saleSubtotal]);

  const saleNetTotal = useMemo(
    () => Math.max(0, parseFloat((saleSubtotal - effectiveDiscount).toFixed(2))),
    [saleSubtotal, effectiveDiscount]
  );

  const effectivePaidAmount = useMemo(() => {
    const raw = isPaidEditedManually ? Number(paidAmountInput) : saleNetTotal;
    if (!Number.isFinite(raw)) return 0;
    return Math.min(saleNetTotal, Math.max(0, parseFloat(raw.toFixed(2))));
  }, [isPaidEditedManually, paidAmountInput, saleNetTotal]);

  const saleRemainingAmount = useMemo(
    () => Math.max(0, parseFloat((saleNetTotal - effectivePaidAmount).toFixed(2))),
    [saleNetTotal, effectivePaidAmount]
  );

  const handleConfirmSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellingProduct || isSubmittingSale) return;

    const qty = Math.max(1, Math.round(Number(saleQty) || 0));
    if (qty > sellingProduct.quantity) {
      toast.error(
        'الكمية غير متوفرة',
        `المتوفر حالياً (${sellingProduct.quantity}) قطعة فقط من «${sellingProduct.name}».`
      );
      return;
    }

    const chosenClient =
      clientMode === 'registered'
        ? clients.find((c) => c.id === selectedClientId)
        : undefined;
    const customerName =
      chosenClient?.name || walkinName.trim() || 'عميل مبيعات فورية';
    const customerPhone = chosenClient?.phone || walkinPhone.trim();

    setIsSubmittingSale(true);
    try {
      const orderId = `ord-tie-${Date.now()}`;
      const orderNumber = `TIE-${String(Date.now()).slice(-6)}`;
      const todayIso = new Date().toISOString().slice(0, 10);
      const nowTime = new Date().toTimeString().slice(0, 5);

      const moveRes = recordThobeFabricMovement({
        workshopId,
        fabricId: sellingProduct.id,
        type: 'out',
        quantity: qty,
        reason: `بيع كرفتة (${sellingProduct.name}) — فاتورة #${orderNumber}`,
        performedBy,
        notes: saleNotes.trim() || undefined,
        orderId,
        orderNumber,
      });

      if (!moveRes.success) {
        toast.error('تعذر خصم المخزون', moveRes.error || 'الكمية المتوفرة غير كافية');
        return;
      }

      const payments: OrderPaymentRecord[] =
        effectivePaidAmount > 0
          ? [
              {
                id: `pay-tie-${Date.now()}`,
                orderId,
                amount: effectivePaidAmount,
                date: todayIso,
                paymentMethod,
                recordedBy: performedBy,
                note: `دفعة بيع كرفتة (${sellingProduct.name})`,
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
        garmentType: `كرفتة — ${sellingProduct.name}`,
        fabricSource: 'inventory',
        inventoryFabricId: sellingProduct.id,
        inventoryFabricName: sellingProduct.name,
        inventoryFabricColorName: sellingProduct.color,
        inventoryFabricColorHex: sellingProduct.colorHex,
        fabricColor: sellingProduct.color,
        inventoryUsedQuantity: qty,
        inventoryDeducted: true,
        fabricDetails: `${sellingProduct.tieTypeLabel} · ${sellingProduct.material} · ${sellingProduct.patternLabel}`,
        status: 'delivered',
        isUrgent: false,
        receivedDate: todayIso,
        deliveryDate: todayIso,
        totalPrice: saleNetTotal,
        deposit: effectivePaidAmount,
        remainingPrice: saleRemainingAmount,
        paymentMethod,
        payments,
        notes: saleNotes.trim() || undefined,
        necktieDetails: {
          productId: sellingProduct.id,
          productName: sellingProduct.name,
          tieType: sellingProduct.tieType,
          tieTypeLabel: sellingProduct.tieTypeLabel,
          colorName: sellingProduct.color,
          colorHex: sellingProduct.colorHex,
          pattern: sellingProduct.pattern,
          patternName: sellingProduct.patternLabel,
          material: sellingProduct.material,
          imageUrl: sellingProduct.imageUrl,
          quantity: qty,
          unitPrice: Math.max(0, Number(saleUnitPrice) || 0),
          discount: effectiveDiscount,
          subtotal: saleSubtotal,
          netTotal: saleNetTotal,
        },
        createdAt: todayIso,
        updatedAt: new Date().toISOString(),
      };

      playAtelierSound('goldCelebrate');
      dispatchAtelierCelebration({ label: 'تم بيع الكرفتة وتحديث المخزون', tone: 'gold' });
      onRefreshInventory();
      onCompleteSale(newOrder, { openReceipt: openReceiptOnSave });
      setSellingProduct(null);
    } finally {
      setIsSubmittingSale(false);
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setTypeFilter('all');
    setMaterialFilter('all');
    setColorFilter('all');
    setStockFilter('all');
    setSortBy('newest');
  };

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    typeFilter !== 'all' ||
    materialFilter !== 'all' ||
    colorFilter !== 'all' ||
    stockFilter !== 'all';

  return (
    <div className="space-y-4 sm:space-y-5" dir="rtl">
      <PageHeader
        tone="navy"
        icon={<Tag className="w-6 h-6" />}
        title="قسم الكرفتات (ربطات العنق)"
        subtitle="إدارة منتجات الكرفتات بأنواعها وخاماتها، متابعة المخزون، والبيع المباشر مع الفوترة التلقائية"
        backdropImage={necktiesAtelierHeroImg}
        backdropAlt="تشكيلة كرفتات وربطات عنق حريرية فاخرة"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="luxury"
              size="md"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openAddModal}
            >
              إضافة كرفتة جديدة
            </Button>
          </div>
        }
        bottomSlot={
          <StatStrip
            items={[
              {
                label: 'أنواع الكرفتات المسجلة',
                value: `${stats.totalModels}`,
                hint: 'موديل جاهز للبيع',
                tone: 'sky',
              },
              {
                label: 'القطع المتوفرة بالمخزون',
                value: `${stats.totalPieces}`,
                hint: 'قطعة جاهزة',
                tone: 'emerald',
              },
              {
                label: 'تنبيهات المخزون المنخفض',
                value: `${stats.alertCount}`,
                hint:
                  stats.outOfStockCount > 0
                    ? `${stats.outOfStockCount} نفد · ${stats.lowStockCount} منخفض`
                    : 'انقر للتصفية السريعة',
                tone: stats.alertCount > 0 ? 'rose' : 'default',
              },
              {
                label: 'إجمالي مبيعات الكرفتات',
                value: `${stats.salesRevenue.toLocaleString('en-US')} ${currencySymbol}`,
                hint: `${stats.salesCount} فاتورة (${stats.piecesSold} قطعة)`,
                tone: 'amber',
              },
            ]}
          />
        }
      />

      {stats.alertCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-[#B94A58]/10 dark:bg-[#E87E8B]/12 border border-[#B94A58]/30 dark:border-[#E87E8B]/35 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-[#8F1D2C] dark:text-[#F594A1] font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              يوجد {stats.alertCount} صنف من الكرفتات{' '}
              {stats.outOfStockCount > 0
                ? `(${stats.outOfStockCount} نفد مخزونه و${stats.lowStockCount} قارب على النفاد)`
                : 'وصل إلى حد التنبيه لانخفاض الكمية'}
              .
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant={stockFilter === 'low' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setSubView('catalog');
                setStockFilter(stockFilter === 'low' ? 'all' : 'low');
              }}
            >
              {stockFilter === 'low' ? 'عرض جميع الأصناف' : 'عرض الأصناف المنخفضة'}
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedTabs<ActiveSubView>
          value={subView}
          onChange={setSubView}
          items={[
            {
              id: 'catalog',
              label: 'المنتجات والمخزون',
              count: products.length,
              icon: <Package className="w-3.5 h-3.5" />,
            },
            {
              id: 'sales',
              label: 'سجل مبيعات الكرفتات',
              count: necktieOrders.length,
              icon: <History className="w-3.5 h-3.5" />,
            },
          ]}
        />

        <div>
          <SegmentedTabs<string>
            size="sm"
            value={typeFilter}
            onChange={setTypeFilter}
            items={[
              { id: 'all', label: 'كل الأنواع' },
              ...NECKTIE_CATEGORIES.map((c) => ({
                id: c.id,
                label: c.shortLabel,
              })),
            ]}
          />
        </div>
      </div>

      <FilterToolbar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder={
          subView === 'catalog'
            ? 'ابحث بالاسم أو اللون أو الخامة أو النقشة...'
            : 'ابحث برقم الفاتورة أو اسم العميل أو الكرفتة...'
        }
        rightSlot={
          subView === 'catalog' ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full">
              <div className="grid grid-cols-2 sm:flex sm:flex-row items-center gap-2 w-full sm:w-auto">
                <Select
                  value={materialFilter}
                  onValueChange={setMaterialFilter}
                  options={[
                    { value: 'all', label: 'كل الخامات' },
                    ...distinctMaterials.map((m) => ({ value: m, label: m })),
                  ]}
                  className="w-full sm:min-w-[125px]"
                />
                <Select
                  value={colorFilter}
                  onValueChange={setColorFilter}
                  options={[
                    { value: 'all', label: 'كل الألوان' },
                    ...distinctColors.map((c) => ({ value: c.name, label: c.name })),
                  ]}
                  className="w-full sm:min-w-[125px]"
                />
                <Select
                  value={stockFilter}
                  onValueChange={(v) => setStockFilter(v as StockFilter)}
                  options={[
                    { value: 'all', label: 'كل المخزون' },
                    { value: 'available', label: 'متوفر للبيع' },
                    { value: 'low', label: 'مخزون منخفض' },
                    { value: 'out', label: 'نفد المخزون' },
                  ]}
                  className="w-full sm:min-w-[130px]"
                />
                <Select
                  value={sortBy}
                  onValueChange={(v) => setSortBy(v as SortOption)}
                  options={[
                    { value: 'newest', label: 'الأحدث' },
                    { value: 'stock_asc', label: 'الأقل كمية' },
                    { value: 'stock_desc', label: 'الأكثر كمية' },
                    { value: 'price_asc', label: 'السعر: الأقل' },
                    { value: 'price_desc', label: 'السعر: الأعلى' },
                    { value: 'name', label: 'الاسم' },
                  ]}
                  className="w-full sm:min-w-[120px]"
                />
              </div>
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={resetFilters}
                  className="shrink-0"
                >
                  إعادة ضبط
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      {subView === 'catalog' ? (
        filteredProducts.length === 0 ? (
          <EmptyState
            icon={<Tag className="w-7 h-7" />}
            backdropImage={necktiesAtelierHeroImg}
            backdropAlt="تشكيلة كرفتات وربطات عنق حريرية فاخرة"
            title={
              products.length === 0
                ? 'لا توجد كرفتات مسجلة بعد'
                : 'لا توجد نتائج مطابقة للتصفية'
            }
            description={
              products.length === 0
                ? 'ابدأ بإضافة أول منتج كرفتة مع تحديد النوع واللون والخامة والسعر والكمية المتوفرة.'
                : 'جرّب تعديل كلمات البحث أو إعادة ضبط فلاتر النوع والخامة واللون.'
            }
            action={
              products.length === 0 ? (
                <Button
                  variant="luxury"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={openAddModal}
                >
                  إضافة أول كرفتة
                </Button>
              ) : (
                <Button variant="secondary" onClick={resetFilters}>
                  مسح الفلاتر
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((product) => {
              const isOut = product.isOutOfStock;
              const isLow = product.isLowStock;

              return (
                <div
                  key={product.id}
                  className="bg-[#F0E2C6] dark:bg-[#1B2B34] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] p-4 flex flex-col justify-between gap-3.5 atelier-luxe-frame"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setPreviewingProduct(product)}
                      title="فتح المعاينة التفاعلية للكرفتة"
                      className="w-16 h-16 rounded-xl border border-[#D1BC8E] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-1.5 flex items-center justify-center shrink-0 cursor-pointer hover:border-[#E08A3C]"
                    >
                      <NecktiePreviewSVG
                        design={{
                          tieType: product.tieType,
                          tieTypeLabel: product.tieTypeLabel,
                          colorHex: product.colorHex,
                          colorName: product.color,
                          pattern: product.pattern,
                          patternName: product.patternLabel,
                          material: product.material,
                        }}
                        compact
                        className="h-full w-full"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-black text-sm text-[#1E2B33] dark:text-white truncate">
                          {product.name}
                        </h3>
                        <span className="font-black text-sm text-[#1B5363] dark:text-[#F0A85E] tabular-nums shrink-0">
                          {product.price.toLocaleString('en-US')}{' '}
                          <span className="text-[11px] font-bold">{currencySymbol}</span>
                        </span>
                      </div>
                      <div className="text-[11.5px] font-bold text-[#1B5363] dark:text-[#F0A85E] mt-0.5">
                        {product.tieTypeLabel}
                      </div>
                      <div className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] line-clamp-1 mt-0.5">
                        {product.description || getNecktieCategoryMeta(product.tieType).widthNote}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#E6DBC7]/65 dark:bg-[#141E26]/70 border border-[#D1BC8E]/70 dark:border-[#345E67] px-3 py-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                        style={{ backgroundColor: product.colorHex }}
                      />
                      <span className="font-bold text-[#1E2B33] dark:text-white truncate">{product.color}</span>
                      <span className="text-[#5B6368] dark:text-[#A6B6C0]">· {product.material} · {product.patternLabel}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {(isOut || isLow) && (
                        <span
                          className={`text-[10.5px] font-black ${
                            isOut ? 'text-[#B94A58] dark:text-[#E87E8B]' : 'text-[#B55E24] dark:text-[#E08A3C]'
                          }`}
                        >
                          {isOut ? 'نفد' : 'منخفض'}
                        </span>
                      )}
                      <div className="inline-flex items-center gap-1 bg-[#FBF3E2] dark:bg-[#1B2B34] border border-[#D1BC8E] dark:border-[#345E67] rounded-lg px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => handleQuickStockAdjust(product, -1)}
                          disabled={product.quantity <= 0}
                          title="إنقاص قطعة واحدة"
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[#7A6B50] dark:text-[#F2F4F5] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span
                          className={`px-1.5 text-xs font-black tabular-nums ${
                            isOut
                              ? 'text-[#B94A58] dark:text-[#E87E8B]'
                              : isLow
                                ? 'text-[#B55E24] dark:text-[#E08A3C]'
                                : 'text-[#1E2B33] dark:text-white'
                          }`}
                        >
                          {product.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickStockAdjust(product, 1)}
                          title="توريد قطعة واحدة"
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[#1B5363] dark:text-[#9AC9D6] hover:bg-[#DDD0B8] dark:hover:bg-[#233742] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#D1BC8E]/60 dark:border-[#345E67]">
                    <Button
                      variant={isOut ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={isOut}
                      leftIcon={<ShoppingBag className="w-3.5 h-3.5" />}
                      onClick={() => openSellModal(product)}
                      className="flex-1"
                    >
                      {isOut ? 'نفد' : 'بيع'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewingProduct(product)}
                      title="معاينة الكرفتة"
                      aria-label={`معاينة ${product.name}`}
                      className="!px-2.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(product)}
                      aria-label={`تعديل ${product.name}`}
                      title="تعديل"
                      className="!px-2.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                    {canDelete && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setProductToDelete(product)}
                        aria-label={`حذف ${product.name}`}
                        title="حذف"
                        className="!px-2.5 text-[#B94A58] dark:text-[#E87E8B] hover:!border-[#B94A58]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredSales.length === 0 ? (
        <EmptyState
          icon={<History className="w-7 h-7" />}
          backdropImage={necktiesAtelierHeroImg}
          backdropAlt="تشكيلة كرفتات وربطات عنق حريرية فاخرة"
          title="لا توجد عمليات بيع كرفتات مطابقة"
          description="عند تنفيذ أي عملية بيع من كتالوج الكرفتات ستظهر هنا مع رابط مباشر للفاتورة وسجل المدفوعات."
          action={
            <Button variant="secondary" onClick={() => setSubView('catalog')}>
              العودة للكتالوج
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredSales.map((order) => {
            const fin = calculateOrderFinancials(order);
            const qty = Math.max(
              1,
              Number(order.necktieDetails?.quantity ?? order.inventoryUsedQuantity ?? 1)
            );
            const discount = Number(order.necktieDetails?.discount ?? 0);
            const isCancelled = order.status === 'cancelled';

            return (
              <div
                key={order.id}
                className={`bg-[#F0E2C6] dark:bg-[#1B2B34] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] p-4 flex flex-col justify-between gap-3 atelier-luxe-frame ${
                  isCancelled ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-[#1E2B33] dark:text-white tabular-nums">
                        #{order.orderNumber}
                      </span>
                      <span className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0] tabular-nums">
                        {order.receivedDate}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-[#1E2B33] dark:text-white mt-1 truncate">
                      {order.necktieDetails?.productName ||
                        order.inventoryFabricName ||
                        order.garmentType}
                    </div>
                    <div className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0] truncate">
                      {order.necktieDetails
                        ? `${order.necktieDetails.tieTypeLabel} · ${order.necktieDetails.colorName} · ${order.necktieDetails.material}`
                        : order.fabricDetails}
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="font-bold text-xs text-[#1E2B33] dark:text-white">
                      {order.clientName}
                    </div>
                    {order.clientPhone && (
                      <div className="text-[11px] text-[#7A6B50] dark:text-[#A6B6C0] tabular-nums">
                        {order.clientPhone}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-[#E6DBC7]/65 dark:bg-[#141E26]/70 border border-[#D1BC8E]/70 dark:border-[#345E67] p-2.5 text-xs tabular-nums">
                  <div>
                    <div className="text-[10px] text-[#7A6B50] dark:text-[#A6B6C0]">الكمية</div>
                    <div className="font-black text-[#1E2B33] dark:text-white">{qty} قطعة</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#7A6B50] dark:text-[#A6B6C0]">الخصم</div>
                    <div className="font-bold text-[#B55E24] dark:text-[#E08A3C]">
                      {discount > 0 ? `${discount.toLocaleString('en-US')} ${currencySymbol}` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#7A6B50] dark:text-[#A6B6C0]">الصافي</div>
                    <div className="font-black text-[#1B5363] dark:text-[#F0A85E]">
                      {fin.totalPrice.toLocaleString('en-US')} {currencySymbol}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#7A6B50] dark:text-[#A6B6C0]">السداد</div>
                    {isCancelled ? (
                      <span className="text-[11px] font-bold text-[#B94A58] dark:text-[#E87E8B]">
                        ملغاة
                      </span>
                    ) : (
                      <div>
                        <span className="font-bold text-[#264B53] dark:text-[#A9B7C0]">
                          {fin.totalPaid.toLocaleString('en-US')} {currencySymbol}
                        </span>
                        {fin.remainingPrice > 0 && (
                          <span className="block text-[10.5px] text-[#B94A58] dark:text-[#E87E8B] font-bold">
                            متبقي: {fin.remainingPrice.toLocaleString('en-US')} {currencySymbol}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#D1BC8E]/60 dark:border-[#345E67]">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                    onClick={() => onViewOrderDetail(order)}
                  >
                    التفاصيل
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Printer className="w-3.5 h-3.5" />}
                    onClick={() => onPrintReceipt(order)}
                  >
                    الفاتورة
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Necktie Modal */}
      <ModalShell
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        size="2xl"
        headerTone="navy"
        bodyClassName="p-3.5 sm:p-6 space-y-3.5 sm:space-y-5"
        icon={<Tag className="w-5 h-5" />}
        title={editingProduct ? 'تعديل بيانات الكرفتة' : 'إضافة كرفتة جديدة للمخزون'}
        subtitle="حدد النوع والخامة واللون والنقشة والسعر والكمية المتوفرة"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsProductModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="luxury"
              type="submit"
              form="necktie-product-form"
              className="flex-1 sm:flex-initial"
              leftIcon={<Check className="w-4 h-4" />}
            >
              {editingProduct ? 'حفظ التعديلات' : 'حفظ الكرفتة بالمخزون'}
            </Button>
          </>
        }
      >
        <form id="necktie-product-form" onSubmit={handleSaveProduct} className="space-y-3.5 sm:space-y-5">
          {/* Live Interactive Preview + Name + Type */}
          <div className="grid grid-cols-[92px_1fr] md:grid-cols-12 gap-3 sm:gap-4 items-center p-2.5 sm:p-3.5 rounded-2xl bg-[#F9F3E6]/75 dark:bg-[#141E26]/70 border border-[#D1BC8E] dark:border-[#345E67]">
            <div className="md:col-span-4 md:row-span-2 flex flex-col items-center justify-center rounded-xl bg-[#EFE6D5] dark:bg-[#13222B] border border-[#D1BC8E]/80 dark:border-[#345E67] p-1.5 sm:p-2.5">
              <NecktiePreviewSVG
                design={{
                  tieType: draft.tieType,
                  colorHex: draft.colorHex,
                  colorName: draft.color,
                  pattern: draft.pattern,
                  material: draft.material,
                }}
                compact
                className="w-full max-w-[78px] md:max-w-[140px]"
              />
              <span className="mt-1 text-[10px] font-bold text-[#52585D] dark:text-[#A9B7C0] text-center leading-tight">
                معاينة حية
              </span>
            </div>

            <div className="md:col-span-8 min-w-0">
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                اسم الكرفتة *
              </label>
              <input
                type="text"
                required
                maxLength={95}
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                placeholder="مثال: كرفتة حرير إيطالي كحلي"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>

            <div className="col-span-2 md:col-span-8 min-w-0">
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                نوع الكرفتة *
              </label>
              <Select
                value={draft.tieType}
                onValueChange={(val) => handleSelectTieTypeInForm(val as NecktieType)}
                options={NECKTIE_CATEGORIES.map((c) => ({
                  value: c.id,
                  label: `${c.label} (${c.widthNote})`,
                }))}
              />
            </div>
          </div>

          {/* Image Studio Picker + Custom Upload */}
          <div className="p-3.5 rounded-2xl bg-[#E6DBC7]/65 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-black text-[#1E2B33] dark:text-white flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#E08A3C] dark:text-[#E08A3C]" />
                <span>صورة المنتج</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImage}
                  className="hidden"
                />
                <Button
                  variant="outline"
                  size="sm"
                  loading={isCompressingImage}
                  leftIcon={<Upload className="w-3.5 h-3.5" />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  رفع صورة خاصة
                </Button>
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1 snap-x no-scrollbar sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0">
              {NECKTIE_STUDIO_PRESETS.map((preset) => {
                const isSelected = draft.imageUrl === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={(e) => {
                      playAtelierSound('fabricSilk');
                      const rect = e.currentTarget.getBoundingClientRect();
                      dispatchAtelierBurst({
                        x: e.clientX || rect.left + rect.width / 2,
                        y: e.clientY || rect.top + rect.height / 2,
                        tone: 'gold',
                        intensity: 'subtle',
                      });
                      setDraft((p) => ({ ...p, imageUrl: preset.key }));
                    }}
                    className={`group relative w-[84px] shrink-0 snap-start sm:w-auto rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#E08A3C] ring-2 ring-[#E08A3C]/35'
                        : 'border-[#D1BC8E] dark:border-[#345E67] opacity-85 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={preset.src}
                      alt={preset.label}
                      className="w-full aspect-[4/3] object-cover"
                    />
                    <span className="block py-1 px-1.5 text-[10px] font-bold truncate bg-[#F9F3E6] dark:bg-[#1B2B34] text-[#1E2B33] dark:text-white">
                      {preset.label.replace('استوديو ', '')}
                    </span>
                  </button>
                );
              })}
            </div>

            {draft.imageUrl.startsWith('data:image/') && (
              <div className="flex items-center justify-between gap-3 pt-1 text-xs">
                <div className="flex items-center gap-2.5">
                  <img
                    src={draft.imageUrl}
                    alt="صورة مرفوعة"
                    className="w-16 h-12 rounded-lg object-cover border border-[#D1BC8E]"
                  />
                  <span className="font-bold text-[#264B53] dark:text-[#A9B7C0]">
                    تم إرفاق صورة مخصصة
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      imageUrl: getNecktieCategoryMeta(p.tieType).presetKey,
                    }))
                  }
                >
                  استخدام صورة الاستوديو
                </Button>
              </div>
            )}
          </div>

          {/* Material + Pattern */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                الخامة *
              </label>
              <input
                type="text"
                list="necktie-materials-list"
                value={draft.material}
                onChange={(e) => setDraft((p) => ({ ...p, material: e.target.value }))}
                placeholder="مثال: حرير طبيعي، قطن، بوليستر..."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
              <datalist id="necktie-materials-list">
                {NECKTIE_MATERIALS.map((mat) => (
                  <option key={mat} value={mat} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                النقشة *
              </label>
              <Select
                value={draft.pattern}
                onValueChange={(val) => setDraft((p) => ({ ...p, pattern: val }))}
                options={NECKTIE_PATTERNS.map((pt) => ({ value: pt.id, label: pt.label }))}
              />
            </div>
          </div>

          {/* Color Preset Swatches + Custom Color Name & Hex */}
          <div className="space-y-2">
            <label className="block text-xs font-black text-[#1E2B33] dark:text-white">
              اللون *
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {NECKTIE_COLOR_PRESETS.map((preset) => {
                const active = draft.color === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={(e) => {
                      playAtelierSound('fabricSilk');
                      const rect = e.currentTarget.getBoundingClientRect();
                      dispatchAtelierBurst({
                        x: e.clientX || rect.left + rect.width / 2,
                        y: e.clientY || rect.top + rect.height / 2,
                        tone: 'gold',
                        intensity: 'subtle',
                      });
                      setDraft((p) => ({ ...p, color: preset.name, colorHex: preset.hex }));
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1B5363] text-white border-[#1B5363]'
                        : 'bg-[#F9F3E6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/20"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-[1fr_auto] sm:grid-cols-3 gap-2.5 pt-1">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={draft.color}
                  onChange={(e) => setDraft((p) => ({ ...p, color: e.target.value }))}
                  placeholder="اسم اللون"
                  className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                />
              </div>
              <AtelierColorPicker
                value={draft.colorHex}
                onChange={(hex) => setDraft((p) => ({ ...p, colorHex: hex }))}
                label="درجة اللون"
                showHex
                colorName={draft.color}
                onColorNameChange={(name) => setDraft((p) => ({ ...p, color: name }))}
                className="min-h-[42px] shrink-0"
              />
            </div>
          </div>

          {/* Price, Quantity, Threshold */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
            <div>
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                سعر البيع ({currencySymbol}) *
              </label>
              <input
                type="number"
                min={0}
                step="0.5"
                required
                value={draft.price}
                onChange={(e) => setDraft((p) => ({ ...p, price: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                الكمية المتوفرة (قطعة) *
              </label>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={draft.quantity}
                onChange={(e) => setDraft((p) => ({ ...p, quantity: Number(e.target.value) }))}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                حد التنبيه لانخفاض الكمية
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={draft.minAlertThreshold}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, minAlertThreshold: Number(e.target.value) }))
                }
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
            </div>
          </div>

          {/* Brief Description */}
          <div>
            <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
              وصف مختصر
            </label>
            <textarea
              rows={2}
              maxLength={450}
              value={draft.description}
              onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
              placeholder="ملاحظات عن الملمس أو التنسيق المناسب للبدلات والقمصان..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs sm:text-sm font-medium text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
            />
          </div>
        </form>
      </ModalShell>

      {/* Sell Necktie Modal */}
      <ModalShell
        isOpen={Boolean(sellingProduct)}
        onClose={() => setSellingProduct(null)}
        size="xl"
        headerTone="sky"
        icon={<ShoppingBag className="w-5 h-5" />}
        title="إتمام بيع كرفتة"
        subtitle={
          sellingProduct
            ? `${sellingProduct.name} · المتوفر بالمخزون: ${sellingProduct.quantity} قطعة`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setSellingProduct(null)}>
              إلغاء
            </Button>
            <Button
              variant="luxury"
              type="submit"
              form="necktie-sale-form"
              loading={isSubmittingSale}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              تأكيد البيع وخصم المخزون
            </Button>
          </>
        }
      >
        {sellingProduct && (
          <form id="necktie-sale-form" onSubmit={handleConfirmSale} className="space-y-4">
            {/* Selected Product Preview */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#E6DBC7] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]">
              <div className="w-20 h-20 rounded-xl bg-[#F4ECE0] dark:bg-[#13222B] border border-[#D1BC8E] dark:border-[#345E67] p-1 flex items-center justify-center shrink-0">
                <NecktiePreviewSVG
                  design={{
                    tieType: sellingProduct.tieType,
                    tieTypeLabel: sellingProduct.tieTypeLabel,
                    colorHex: sellingProduct.colorHex,
                    colorName: sellingProduct.color,
                    pattern: sellingProduct.pattern,
                    patternName: sellingProduct.patternLabel,
                    material: sellingProduct.material,
                  }}
                  compact
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black text-[#1E2B33] dark:text-white truncate">
                  {sellingProduct.name}
                </div>
                <div className="text-xs text-[#7A6B50] dark:text-[#F2F4F5] mt-0.5">
                  {sellingProduct.tieTypeLabel} · {sellingProduct.color} · {sellingProduct.patternLabel} · {sellingProduct.material}
                </div>
                <div className="text-xs font-bold text-[#1B5363] dark:text-[#9AC9D6] mt-1 tabular-nums">
                  المخزون الحالي: {sellingProduct.quantity} قطعة
                </div>
              </div>
            </div>

            {/* Qty, Unit Price, Discount */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                  الكمية (أقصى حد {sellingProduct.quantity})
                </label>
                <input
                  type="number"
                  min={1}
                  max={sellingProduct.quantity}
                  step={1}
                  required
                  value={saleQty}
                  onChange={(e) => {
                    const next = Math.max(
                      1,
                      Math.min(sellingProduct.quantity, Math.round(Number(e.target.value) || 1))
                    );
                    setSaleQty(next);
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                  سعر القطعة ({currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={saleUnitPrice}
                  onChange={(e) => setSaleUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
                  الخصم ({currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  max={saleSubtotal}
                  step="0.5"
                  value={saleDiscount}
                  onChange={(e) => setSaleDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                />
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="grid grid-cols-3 gap-2 p-3 rounded-2xl bg-[#E6DBC7]/75 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-center">
              <div>
                <div className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                  الإجمالي الفرعي
                </div>
                <div className="text-sm font-black tabular-nums text-[#1E2B33] dark:text-white mt-0.5">
                  {saleSubtotal.toLocaleString('en-US')} {currencySymbol}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                  الخصم
                </div>
                <div className="text-sm font-black tabular-nums text-[#B55E24] dark:text-[#E08A3C] mt-0.5">
                  -{effectiveDiscount.toLocaleString('en-US')} {currencySymbol}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0]">
                  الصافي المطلوب
                </div>
                <div className="text-base font-black tabular-nums text-[#1B5363] dark:text-[#A9B7C0] mt-0.5">
                  {saleNetTotal.toLocaleString('en-US')} {currencySymbol}
                </div>
              </div>
            </div>

            {/* Client Selection */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-[#E6DBC7]/50 dark:bg-[#141E26]/70 border border-[#D1BC8E] dark:border-[#345E67]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#1E2B33] dark:text-white flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#E08A3C]" />
                  بيانات العميل
                </span>
                <SegmentedTabs<'walkin' | 'registered'>
                  size="sm"
                  value={clientMode}
                  onChange={setClientMode}
                  items={[
                    { id: 'walkin', label: 'عميل فوري' },
                    { id: 'registered', label: 'عميل مسجل', count: clients.length },
                  ]}
                />
              </div>

              {clientMode === 'registered' && clients.length > 0 ? (
                <Select
                  value={selectedClientId}
                  onValueChange={setSelectedClientId}
                  options={clients.map((c) => ({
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

            {/* Payment Method & Paid Amount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-[#1E2B33] dark:text-white mb-1.5">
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
                      className={`min-h-[40px] px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        paymentMethod === m.id
                          ? 'bg-[#1B5363] text-white border-[#1B5363]'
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
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-black text-[#1E2B33] dark:text-white">
                    المبلغ المدفوع الآن ({currencySymbol})
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPaidEditedManually(false);
                      setPaidAmountInput(String(saleNetTotal));
                    }}
                    className="text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] hover:underline cursor-pointer"
                  >
                    سداد كامل
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={saleNetTotal}
                  step="0.5"
                  value={isPaidEditedManually ? paidAmountInput : saleNetTotal}
                  onChange={(e) => {
                    setIsPaidEditedManually(true);
                    setPaidAmountInput(e.target.value);
                  }}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-sm font-black tabular-nums text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
                />
                {saleNetTotal > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPaidEditedManually(true);
                        setPaidAmountInput('0');
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] cursor-pointer"
                    >
                      بدون (0)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPaidEditedManually(true);
                        setPaidAmountInput(String(parseFloat((saleNetTotal * 0.5).toFixed(2))));
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-[#EDF2F6] dark:bg-[#141E26] hover:bg-[#DCE5EC] text-[11px] font-bold text-[#1B5363] dark:text-[#9AC9D6] cursor-pointer"
                    >
                      نصف (50%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPaidEditedManually(false);
                        setPaidAmountInput(String(saleNetTotal));
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] sm:px-2 sm:py-0.5 sm:min-h-0 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                    >
                      كامل المبلغ
                    </button>
                  </div>
                )}
                {saleRemainingAmount > 0 && (
                  <div className="text-[11px] font-bold text-[#B94A58] dark:text-[#E87E8B] mt-1 tabular-nums">
                    المتبقي على العميل: {saleRemainingAmount.toLocaleString('en-US')} {currencySymbol}
                  </div>
                )}
              </div>
            </div>

            {/* Notes + Open Receipt checkbox */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <input
                type="text"
                maxLength={250}
                value={saleNotes}
                onChange={(e) => setSaleNotes(e.target.value)}
                placeholder="ملاحظات الفاتورة (اختياري)..."
                className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-medium text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#E08A3C]"
              />
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1E2B33] dark:text-white cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={openReceiptOnSave}
                  onChange={(e) => setOpenReceiptOnSave(e.target.checked)}
                  className="w-4 h-4 accent-[#1B5363]"
                />
                <FileText className="w-3.5 h-3.5 text-[#E08A3C]" />
                <span>عرض الفاتورة بعد البيع</span>
              </label>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Interactive Studio Preview Modal */}
      <ModalShell
        isOpen={Boolean(previewingProduct)}
        onClose={() => setPreviewingProduct(null)}
        size="3xl"
        headerTone="navy"
        icon={<Eye className="w-5 h-5" />}
        title={previewingProduct ? `معاينة: ${previewingProduct.name}` : 'معاينة الكرفتة'}
        subtitle={
          previewingProduct
            ? `${previewingProduct.tieTypeLabel} · ${previewingProduct.color} · ${previewingProduct.material}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setPreviewingProduct(null)}>
              إغلاق
            </Button>
            {previewingProduct && (
              <Button
                variant="luxury"
                disabled={previewingProduct.isOutOfStock}
                leftIcon={<ShoppingBag className="w-4 h-4" />}
                onClick={() => {
                  const target = previewingProduct;
                  setPreviewingProduct(null);
                  openSellModal(target);
                }}
              >
                {previewingProduct.isOutOfStock ? 'نفد المخزون' : 'بيع هذه الكرفتة'}
              </Button>
            )}
          </>
        }
      >
        {previewingProduct && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-7">
              <NecktiePreviewSVG
                design={{
                  tieType: previewingProduct.tieType,
                  tieTypeLabel: previewingProduct.tieTypeLabel,
                  colorHex: previewingProduct.colorHex,
                  colorName: previewingProduct.color,
                  pattern: previewingProduct.pattern,
                  patternName: previewingProduct.patternLabel,
                  material: previewingProduct.material,
                }}
                showStudioControls
                className="w-full"
              />
            </div>
            <div className="md:col-span-5 space-y-3">
              <div className="rounded-2xl overflow-hidden bg-[#E8DEC8] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]">
                <img
                  src={previewingProduct.resolvedImageSrc}
                  alt={previewingProduct.name}
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[#7A6B50] dark:text-[#A9B7C0]">النوع</span>
                  <strong className="font-bold text-[#1E2B33] dark:text-white">{previewingProduct.tieTypeLabel}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#7A6B50] dark:text-[#A9B7C0]">اللون والنقشة</span>
                  <strong className="inline-flex items-center gap-1.5 font-bold text-[#1E2B33] dark:text-white">
                    <span className="w-3 h-3 rounded-full border border-black/20" style={{ backgroundColor: previewingProduct.colorHex }} />
                    {previewingProduct.color} · {previewingProduct.patternLabel}
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#7A6B50] dark:text-[#A9B7C0]">الخامة</span>
                  <strong className="font-bold text-[#1E2B33] dark:text-white">{previewingProduct.material}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#7A6B50] dark:text-[#A9B7C0]">السعر</span>
                  <strong className="font-black text-[#1B5363] dark:text-[#F0A85E] tabular-nums">
                    {previewingProduct.price.toLocaleString('en-US')} {currencySymbol}
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#7A6B50] dark:text-[#A9B7C0]">المتوفر بالمخزون</span>
                  <strong className="font-black tabular-nums text-[#1E2B33] dark:text-white">
                    {previewingProduct.quantity} قطعة
                  </strong>
                </div>
                {previewingProduct.description && (
                  <p className="pt-2 border-t border-[#D1BC8E]/60 dark:border-[#345E67] text-[#7A6B50] dark:text-[#A6B6C0] leading-relaxed">
                    {previewingProduct.description}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      <ConfirmDialogModal
        isOpen={Boolean(productToDelete)}
        title="حذف الكرفتة من المخزون"
        description={
          productToDelete
            ? `هل أنت متأكد من حذف «${productToDelete.name}»؟ لن تتأثر الفواتير السابقة المسجلة لها.`
            : ''
        }
        confirmLabel="حذف المنتج"
        variant="danger"
        onConfirm={() => {
          if (productToDelete) {
            onDeleteNecktie(productToDelete.id);
            toast.success('تم حذف الكرفتة', productToDelete.name);
            setProductToDelete(null);
          }
        }}
        onCancel={() => setProductToDelete(null)}
      />
    </div>
  );
};
