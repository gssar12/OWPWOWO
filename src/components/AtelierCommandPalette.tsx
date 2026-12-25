import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Scissors,
  Users,
  DollarSign,
  Package,
  BarChart3,
  Bell,
  Building2,
  ArrowUpRight,
  X,
  Sparkles,
  Shirt,
  ClipboardList,
  Moon,
  Sun,
  Tag,
} from 'lucide-react';
import { Order, Client, InventoryFabric, AppTab, WorkshopType, TailorShop } from '../types';
import { isNecktieFabric } from '../data/necktieOptions';
import { formatMoney } from '../utils/currency';
import { normalizeArabicText } from '../utils/searchUtils';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import { playAtelierSound } from '../utils/atelierAudio';
import { getWorkshopPreferences, saveWorkshopPreferences } from '../utils/themeStorage';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled } from '../utils/productTypes';
import { EmptyState, StatusBadge } from './ui/DesignSystem';
import { GhorzahAiMark } from './AppLogo';
import { OrderFabricSwatch } from './OrderFabricSwatch';
import { isTextileSearchQuery, searchFabricsForPalette } from '../utils/fabricSearch';
import { applyInventorySearchFilter } from '../utils/tabViewStateStore';

interface AtelierCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  clients: Client[];
  fabrics: InventoryFabric[];
  onSelectOrder: (order: Order) => void;
  onSelectClient: (client: Client) => void;
  onOpenNewOrder: () => void;
  onOpenNewClient: () => void;
  onOpenQuickPos: () => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenDeliveryAlerts?: () => void;
  onOpenShopProfile?: () => void;
  onOpenSmartAssistant?: () => void;
  workshopType?: WorkshopType;
  shop?: TailorShop | null;
}

interface ActionItem {
  id: string;
  type: 'action';
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  badge?: string;
  handler: () => void;
}

export const AtelierCommandPalette: React.FC<AtelierCommandPaletteProps> = ({
  isOpen,
  onClose,
  orders,
  clients,
  fabrics,
  onSelectOrder,
  onSelectClient,
  onOpenNewOrder,
  onOpenNewClient,
  onOpenQuickPos,
  onNavigateTab,
  onOpenDeliveryAlerts,
  onOpenShopProfile,
  onOpenSmartAssistant,
  workshopType = 'thobe',
  shop
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listViewportRef = useRef<HTMLDivElement>(null);
  const [isDarkMode, setIsDarkMode] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark') || getWorkshopPreferences().theme === 'dark'
      : false
  );
  const canUseSmartAssistant = Boolean(onOpenSmartAssistant) && isShopFeatureEnabled(shop, 'tailorGuide');
  const canUseCustomizer = isShopFeatureEnabled(shop, 'thobeCustomizer');

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      if (typeof document !== 'undefined') {
        setIsDarkMode(document.documentElement.classList.contains('dark'));
      }
      playAtelierSound('pop');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onWinKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onWinKeyDown);
    return () => window.removeEventListener('keydown', onWinKeyDown);
  }, [isOpen, onClose]);

  // Base list of quick actions
  const quickActions: ActionItem[] = useMemo(() => [
    ...(canUseSmartAssistant && onOpenSmartAssistant ? [{
      id: 'act-smart-assistant',
      type: 'action' as const,
      title: 'مساعد غُرزة الذكي',
      subtitle: 'اسأل الخبير عن أي ميزة في النظام، تدريب العاملين، وحل المشكلات',
      icon: GhorzahAiMark,
      iconBg: 'bg-[#CC7233]/15',
      iconColor: 'text-[#B55E24] dark:text-[#E5944D]',
      badge: 'الذكاء الاصطناعي',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onOpenSmartAssistant();
      }
    }] : []),
    {
      id: 'act-new-order',
      type: 'action',
      title: 'إنشاء طلب تفصيل جديد',
      subtitle: 'اختيار نوع القطعة، المقاسات، القماش والموديل',
      icon: Scissors,
      iconBg: 'bg-[#B87542]/15',
      iconColor: 'text-[#8B5128] dark:text-[#C0AA96]',
      badge: 'الأساسي',
      handler: () => {
        playAtelierSound('snip');
        onClose();
        onOpenNewOrder();
      }
    },
    {
      id: 'act-new-client',
      type: 'action',
      title: 'إضافة زبون جديد',
      subtitle: 'تسجيل اسم الزبون، هاتفه، ومقاساته الدائمة',
      icon: Users,
      iconBg: 'bg-[#143C42]/12 dark:bg-[#224A4F]/35',
      iconColor: 'text-[#143C42] dark:text-[#89C4CC]',
      badge: 'الزبائن',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onOpenNewClient();
      }
    },
    {
      id: 'act-quick-pos',
      type: 'action',
      title: 'سند قبض ودفعات',
      subtitle: 'تسجيل دفعة سريعة وإصدار سند قبض فوري للزبون',
      icon: DollarSign,
      iconBg: 'bg-[#65B58F]/15',
      iconColor: 'text-[#226345] dark:text-[#65B58F]',
      badge: 'المالية',
      handler: () => {
        playAtelierSound('cash');
        onClose();
        onOpenQuickPos();
      }
    },
    {
      id: 'act-inventory',
      type: 'action',
      title: 'طاقات الأقمشة والمستودع',
      subtitle: 'متابعة الأمتار المتوفرة، طاقات الثياب، ونواقص المخزون',
      icon: Package,
      iconBg: 'bg-[#154A52]/12 dark:bg-[#154A52]/30',
      iconColor: 'text-[#154A52] dark:text-[#78D3DC]',
      badge: 'المستودع',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('inventory');
      }
    },
    {
      id: 'act-graduation',
      type: 'action',
      title: 'قسم طلبات لبس التخرج',
      subtitle: 'إدارة أطقم التخرج وتطريز الأوشحة وقوائم الخريجين',
      icon: Sparkles,
      iconBg: 'bg-[#154A52]/12 dark:bg-[#154A52]/35',
      iconColor: 'text-[#154A52] dark:text-[#78D3DC]',
      badge: 'التخرج',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('graduation');
      }
    },
    ...(canUseCustomizer ? [{
      id: 'act-customizer',
      type: 'action' as const,
      title: 'المخصص البصري للثوب واليلق',
      subtitle: 'تصميم الياقات والكبك والجيوب والألوان بصرياً قبل التفصيل',
      icon: Scissors,
      iconBg: 'bg-[#B87542]/15',
      iconColor: 'text-[#8B5128] dark:text-[#C0AA96]',
      badge: 'استوديو التصميم',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('customizer');
      }
    }] : []),
    {
      id: 'act-reports',
      type: 'action',
      title: 'كشف الأرباح والتقارير المالية',
      subtitle: 'المبيعات، المتبقي عند الزبائن، وأداء ورشة العمل',
      icon: BarChart3,
      iconBg: 'bg-[#143C42]/12 dark:bg-[#224A4F]/35',
      iconColor: 'text-[#143C42] dark:text-[#89C4CC]',
      badge: 'محاسبة',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('reports');
      }
    },
    ...(onOpenDeliveryAlerts ? [{
      id: 'act-delivery',
      type: 'action' as const,
      title: 'مواعيد التسليم والتنبيهات',
      subtitle: 'متابعة الطلبات الجاهزة والمتأخرة ومواعيد البروفات',
      icon: Bell,
      iconBg: 'bg-[#C44B5C]/15',
      iconColor: 'text-[#992F3E] dark:text-[#E28592]',
      badge: 'تنبيهات',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onOpenDeliveryAlerts();
      }
    }] : []),
    {
      id: 'act-orders-tab',
      type: 'action',
      title: 'إدارة الطلبات وسجل التنفيذ',
      subtitle: 'عرض جميع الطلبات في جدول موحد قابل للفرز والتصفية',
      icon: ClipboardList,
      iconBg: 'bg-[#154A52]/12 dark:bg-[#1E616B]/40',
      iconColor: 'text-[#154A52] dark:text-[#78D3DC]',
      badge: 'الأقسام',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('orders');
      }
    },
    {
      id: 'act-clients-tab',
      type: 'action',
      title: 'دفتر العملاء والمقاسات',
      subtitle: 'البحث عن عميل وفتح سجل المقاسات الدائمة',
      icon: Users,
      iconBg: 'bg-[#154A52]/12 dark:bg-[#1E616B]/40',
      iconColor: 'text-[#154A52] dark:text-[#78D3DC]',
      badge: 'العملاء',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('clients');
      }
    },
    ...(onOpenShopProfile ? [{
      id: 'act-profile',
      type: 'action' as const,
      title: 'ملف المشغل والشعار',
      subtitle: 'تعديل اسم المشغل، الشعار، الهيدر، وإعدادات الفواتير',
      icon: Building2,
      iconBg: 'bg-[#B87542]/15',
      iconColor: 'text-[#8B5128] dark:text-[#C0AA96]',
      badge: 'إعدادات',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onOpenShopProfile();
      }
    }] : []),
    {
      id: 'act-toggle-theme',
      type: 'action',
      title: isDarkMode ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي',
      subtitle: 'تغيير مظهر الواجهة فوراً لراحة العين أثناء العمل',
      icon: isDarkMode ? Sun : Moon,
      iconBg: 'bg-[#CC7233]/14',
      iconColor: 'text-[#B55E24] dark:text-[#E5944D]',
      badge: 'المظهر',
      handler: () => {
        playAtelierSound('modeSwitch');
        const nextTheme = isDarkMode ? 'light' : 'dark';
        saveWorkshopPreferences({ theme: nextTheme });
        setIsDarkMode(nextTheme === 'dark');
        onClose();
      }
    }
  ], [workshopType, shop, isDarkMode, canUseSmartAssistant, canUseCustomizer, onClose, onOpenNewOrder, onOpenNewClient, onOpenQuickPos, onNavigateTab, onOpenDeliveryAlerts, onOpenShopProfile, onOpenSmartAssistant]);

  // Search filtered results (Arabic + Eastern/Persian numeral tolerant)
  const qNorm = normalizeArabicText(query);
  const qDigits = normalizePhoneDigits(query).replace(/\D/g, '');

  const matchingActions = useMemo(() => {
    if (!qNorm && !qDigits) return quickActions;
    return quickActions.filter(a =>
      qNorm
        ? normalizeArabicText(a.title).includes(qNorm) ||
          normalizeArabicText(a.subtitle).includes(qNorm)
        : false
    );
  }, [quickActions, qNorm, qDigits]);

  const matchingOrders = useMemo(() => {
    if (!qNorm && !qDigits) return [];
    return orders.filter(o => {
      const numStr = normalizePhoneDigits(String(o.orderNumber || '')).toLowerCase();
      const phoneDigits = normalizePhoneDigits(o.clientPhone || '').replace(/\D/g, '');
      const textHit = qNorm
        ? normalizeArabicText(o.clientName || '').includes(qNorm) ||
          normalizeArabicText(o.garmentType || '').includes(qNorm) ||
          normalizeArabicText(o.inventoryFabricName || o.fabricDetails || o.fabricType || '').includes(qNorm) ||
          numStr.includes(qNorm)
        : false;
      const digitHit = qDigits
        ? numStr.includes(qDigits) || phoneDigits.includes(qDigits)
        : false;
      return textHit || digitHit;
    }).slice(0, 5);
  }, [orders, qNorm, qDigits]);

  const matchingClients = useMemo(() => {
    if (!qNorm && !qDigits) return [];
    return clients.filter(c => {
      const textHit = qNorm ? normalizeArabicText(c.name || '').includes(qNorm) : false;
      const digitHit = qDigits ? normalizePhoneDigits(c.phone || '').replace(/\D/g, '').includes(qDigits) : false;
      return textHit || digitHit;
    }).slice(0, 4);
  }, [clients, qNorm, qDigits]);

  const isTextile = useMemo(() => isTextileSearchQuery(query), [query]);

  const matchingFabrics = useMemo(() => {
    if (!query.trim()) return [];
    return searchFabricsForPalette(fabrics, query, 8);
  }, [fabrics, query]);

  // Combined flat items list for keyboard navigation
  const flatItems = useMemo(() => {
    const list: Array<{ id: string; run: () => void }> = [];
    matchingActions.forEach(a => list.push({ id: a.id, run: a.handler }));

    const pushFabrics = () => {
      matchingFabrics.forEach(f => list.push({
        id: `fab-${f.id}`,
        run: () => {
          playAtelierSound('pop');
          applyInventorySearchFilter(f.name, shop?.id);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('ghorzah:focus-fabric', {
              detail: { fabricId: f.id, fabricName: f.name }
            }));
          }
          onClose();
          onNavigateTab('inventory');
        }
      }));
    };

    const pushOrders = () => {
      matchingOrders.forEach(o => list.push({
        id: `ord-${o.id}`,
        run: () => {
          playAtelierSound('pop');
          onClose();
          onSelectOrder(o);
        }
      }));
    };

    const pushClients = () => {
      matchingClients.forEach(c => list.push({
        id: `cli-${c.id}`,
        run: () => {
          playAtelierSound('pop');
          onClose();
          onSelectClient(c);
        }
      }));
    };

    if (isTextile) {
      pushFabrics();
      pushOrders();
      pushClients();
    } else {
      pushOrders();
      pushClients();
      pushFabrics();
    }

    return list;
  }, [matchingActions, matchingOrders, matchingClients, matchingFabrics, isTextile, shop?.id, onClose, onSelectOrder, onSelectClient, onNavigateTab]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen || !listViewportRef.current) return;
    const activeEl = listViewportRef.current.querySelector('[data-palette-selected="true"]');
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, isOpen]);

  // Keyboard navigation handler
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % Math.max(1, flatItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + flatItems.length) % Math.max(1, flatItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems[selectedIndex]) {
        flatItems[selectedIndex].run();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const renderFabricsSection = () => {
    if (matchingFabrics.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="text-[11px] font-black text-[#666B6E] dark:text-[#93A1AA] px-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-[#226345] dark:text-[#65B58F]" />
            <span className="text-[#171C20] dark:text-white font-bold">طاقات الأقمشة والمخزون ({matchingFabrics.length})</span>
          </div>
          <span className="text-[10px] text-[#8B5128] dark:text-[#C0AA96] font-medium hidden sm:inline">
            اضغط للفتح المباشر في المخزون
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {matchingFabrics.map((fabric) => {
            const itemIndex = flatItems.findIndex(fi => fi.id === `fab-${fabric.id}`);
            const isSelected = itemIndex === selectedIndex;
            const isLow = (fabric.quantity ?? 0) <= (fabric.minAlertThreshold ?? 5);
            return (
              <button
                key={fabric.id}
                type="button"
                data-palette-selected={isSelected ? 'true' : undefined}
                onClick={() => {
                  playAtelierSound('pop');
                  applyInventorySearchFilter(fabric.name, shop?.id);
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('ghorzah:focus-fabric', {
                      detail: { fabricId: fabric.id, fabricName: fabric.name }
                    }));
                  }
                  onClose();
                  onNavigateTab('inventory');
                }}
                className={`min-h-[58px] p-3 rounded-2xl text-right transition-colors cursor-pointer border flex flex-col justify-between gap-1.5 ${
                  isSelected
                    ? 'bg-[#226345]/12 dark:bg-[#65B58F]/20 border-[#226345]/70 dark:border-[#65B58F]/70 shadow-xs'
                    : 'bg-[#F9F3E6] dark:bg-[#0F1B23] border-[#C9B99B] dark:border-[#304750] hover:bg-[#ECE2CE] dark:hover:bg-[#22353E]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0 shadow-2xs"
                      style={{ backgroundColor: fabric.colorHex || '#CBD5E1' }}
                      title={fabric.color}
                    />
                    <span className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white truncate">
                      {fabric.name}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-[11px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                      isLow
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                        : 'bg-[#226345]/12 text-[#226345] dark:text-[#65B58F] border border-[#226345]/20 dark:border-[#65B58F]/30'
                    }`}
                    dir="ltr"
                    lang="en"
                  >
                    {fabric.quantity} {isNecktieFabric(fabric) ? 'قطعة' : 'م'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-[#666B6E] dark:text-[#93A1AA]">
                  <div className="truncate">
                    <span>{fabric.color}</span>
                    {fabric.category && <span> • {fabric.category}</span>}
                    {fabric.originCountry && <span> • {fabric.originCountry}</span>}
                  </div>
                  {fabric.location && (
                    <span className="shrink-0 text-[10px] font-mono bg-[#EFE4CF] dark:bg-[#1B2B34] px-1.5 py-0.5 rounded text-[#8B5128] dark:text-[#C0AA96]">
                      {fabric.location}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#0A171D]/82 p-2.5 sm:p-6 flex items-start justify-center pt-3 sm:pt-16 modal-backdrop-animate select-text"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="لوحة الأوامر والبحث السريع"
      onClick={onClose}
    >
      <div
        className="relative atelier-luxe-frame atelier-copper-edge-highlight w-full max-w-2xl bg-[#F3EBD9] dark:bg-[#1B2B34] text-[#171C20] dark:text-[#C5CDD2] rounded-2xl sm:rounded-3xl shadow-2xl border border-[#C9B99B] dark:border-[#304750] overflow-hidden flex flex-col max-h-[88dvh] sm:max-h-[82vh] modal-content-animate"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Top Input Bar */}
        <div className="relative atelier-silk-grid border-b border-[#C9B99B] dark:border-[#304750] px-4 py-3.5 sm:px-5 sm:py-4 flex items-center gap-3 bg-[#ECE2CE] dark:bg-[#0F1B23]">
          <Search className="w-5 h-5 text-[#B87542] dark:text-[#C0AA96] shrink-0 stroke-[2.2]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن طلب، زبون، قماش، أو عملية سريعة..."
            className="w-full min-h-[38px] bg-transparent text-sm sm:text-base font-bold text-[#171C20] dark:text-white placeholder:text-[#666B6E] dark:placeholder:text-[#93A1AA] focus:outline-none"
          />

          <div className="flex items-center gap-1.5 shrink-0">
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="px-2 py-1 rounded-lg bg-[#DDD0B8] dark:bg-[#22353E] text-[11px] font-bold text-[#4F565B] dark:text-[#C5CDD2] hover:text-[#171C20] dark:hover:text-white cursor-pointer"
                title="مسح البحث"
              >
                مسح
              </button>
            )}

            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F9F3E6] dark:bg-[#1B2B34] text-[10px] font-mono text-[#4F565B] dark:text-[#C5CDD2] font-bold border border-[#C9B99B] dark:border-[#304750]">
              ESC
            </span>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              title="إغلاق"
              className="min-h-[42px] min-w-[42px] rounded-xl hover:bg-[#DDD0B8] dark:hover:bg-[#22353E] text-[#666B6E] hover:text-[#171C20] dark:text-[#93A1AA] dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Viewport */}
        <div
          ref={listViewportRef}
          className="overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-4 max-h-[65dvh] sm:max-h-[60vh]"
        >
          {/* Quick Actions Section */}
          {matchingActions.length > 0 && (
            <div>
              <div className="text-[11px] font-black text-[#666B6E] dark:text-[#93A1AA] px-2 pb-2 flex items-center justify-between">
                <span>الإجراءات السريعة للمشغل</span>
                <span className="text-[10px] font-semibold text-[#666B6E] dark:text-[#93A1AA]">تنقل بالأسهم ثم Enter</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchingActions.map((action) => {
                  const Icon = action.icon;
                  const itemIndex = flatItems.findIndex(fi => fi.id === action.id);
                  const isSelected = itemIndex === selectedIndex;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      data-palette-selected={isSelected ? 'true' : undefined}
                      onClick={action.handler}
                      className={`min-h-[56px] flex items-center justify-between p-3 rounded-2xl text-right transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[#B87542]/12 dark:bg-[#B87542]/15 border-[#B87542]/60 ring-1 ring-[#B87542]/20'
                          : 'bg-[#F9F3E6] dark:bg-[#0F1B23] border-[#C9B99B] dark:border-[#304750] hover:bg-[#ECE2CE] dark:hover:bg-[#22353E]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl ${action.iconBg} ${action.iconColor} flex items-center justify-center shrink-0`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white truncate">
                            {action.title}
                          </div>
                          <div className="text-[11px] text-[#666B6E] dark:text-[#93A1AA] truncate mt-0.5">
                            {action.subtitle}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 mr-2">
                        {action.badge && (
                          <StatusBadge tone="neutral" size="xs">
                            {action.badge}
                          </StatusBadge>
                        )}
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#857862] dark:text-[#93A1AA]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fabrics Section (when isTextile is true: rendered immediately after actions) */}
          {isTextile && renderFabricsSection()}

          {/* Orders Section */}
          {matchingOrders.length > 0 && (
            <div>
              <div className="text-[11px] font-black text-[#666B6E] dark:text-[#93A1AA] px-2 pb-2 flex items-center gap-1.5">
                <Shirt className="w-3.5 h-3.5 text-[#B87542] dark:text-[#C0AA96]" />
                <span>الطلبات المطابقة ({matchingOrders.length})</span>
              </div>
              <div className="space-y-1.5">
                {matchingOrders.map((order) => {
                  const itemIndex = flatItems.findIndex(fi => fi.id === `ord-${order.id}`);
                  const isSelected = itemIndex === selectedIndex;
                  return (
                    <button
                      key={order.id}
                      type="button"
                      data-palette-selected={isSelected ? 'true' : undefined}
                      onClick={() => {
                        playAtelierSound('pop');
                        onClose();
                        onSelectOrder(order);
                      }}
                      className={`w-full min-h-[54px] flex items-center justify-between p-3 rounded-2xl text-right transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[#B87542]/12 dark:bg-[#B87542]/15 border-[#B87542]/60'
                          : 'bg-[#F9F3E6] dark:bg-[#0F1B23] border-[#C9B99B] dark:border-[#304750] hover:bg-[#ECE2CE] dark:hover:bg-[#22353E]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <OrderFabricSwatch order={order} size="sm" />
                        <StatusBadge tone="amber" size="xs" className="font-mono shrink-0">
                          <span dir="ltr" lang="en">#{order.orderNumber}</span>
                        </StatusBadge>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white truncate">
                            {order.clientName}
                          </div>
                          <div className="text-[11px] text-[#666B6E] dark:text-[#93A1AA] truncate mt-0.5 flex items-center gap-1.5">
                            <span>{order.garmentType || 'تفصيل'}</span>
                            <span>·</span>
                            <span>{order.inventoryFabricName || order.fabricDetails || order.fabricType || 'قماش المشغل'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-left shrink-0 font-mono font-black text-xs text-[#8B5128] dark:text-[#C0AA96] tabular-nums" dir="ltr" lang="en">
                        {formatMoney(order.totalPrice)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clients Section */}
          {matchingClients.length > 0 && (
            <div>
              <div className="text-[11px] font-black text-[#666B6E] dark:text-[#93A1AA] px-2 pb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#143C42] dark:text-[#89C4CC]" />
                <span>الزبائن ({matchingClients.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchingClients.map((client) => {
                  const itemIndex = flatItems.findIndex(fi => fi.id === `cli-${client.id}`);
                  const isSelected = itemIndex === selectedIndex;
                  return (
                    <button
                      key={client.id}
                      type="button"
                      data-palette-selected={isSelected ? 'true' : undefined}
                      onClick={() => {
                        playAtelierSound('pop');
                        onClose();
                        onSelectClient(client);
                      }}
                      className={`min-h-[54px] flex items-center justify-between p-3 rounded-2xl text-right transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[#143C42]/10 dark:bg-[#224A4F]/35 border-[#143C42]/50 dark:border-[#89C4CC]/50'
                          : 'bg-[#F9F3E6] dark:bg-[#0F1B23] border-[#C9B99B] dark:border-[#304750] hover:bg-[#ECE2CE] dark:hover:bg-[#22353E]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white truncate">
                          {client.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#666B6E] dark:text-[#93A1AA] truncate mt-0.5 tabular-nums" dir="ltr" lang="en">
                          {client.phone}
                        </div>
                      </div>
                      <StatusBadge tone="sky" size="xs" className="shrink-0">
                        عرض المقاسات
                      </StatusBadge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fabrics Section (when isTextile is false: rendered after clients) */}
          {!isTextile && renderFabricsSection()}

          {/* Empty Search Result */}
          {(qNorm || qDigits) && flatItems.length === 0 && (
            <EmptyState
              icon={<Search className="w-6 h-6" />}
              title={`لا توجد نتائج مطابقة لـ «${query}»`}
              description="جرب البحث برقم جوال الزبون، أو رقم الطلب المباشر، أو اسم القماش."
              className="!py-10"
            />
          )}
        </div>

        {/* Footer Hints */}
        <div className="border-t border-[#C9B99B] dark:border-[#304750] px-4 py-2.5 bg-[#ECE2CE] dark:bg-[#0F1B23] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4F565B] dark:text-[#93A1AA]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#F9F3E6] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] text-[10px] font-mono font-bold">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-[#F9F3E6] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] text-[10px] font-mono font-bold">↓</kbd>
              <span>للتنقل</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#F9F3E6] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] text-[10px] font-mono font-bold">↵</kbd>
              <span>للاختيار والتنفيذ</span>
            </span>
          </div>

          <div className="text-[#8B5128] dark:text-[#C0AA96] font-bold flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#B87542] dark:text-[#C0AA96]" />
            <span>نظام غرزة للأزياء الراقية</span>
          </div>
        </div>
      </div>
    </div>
  );
};

