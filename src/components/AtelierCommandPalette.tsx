import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Scissors,
  Users,
  Banknote,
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
  Wallet,
  Settings,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { Order, Client, InventoryFabric, AppTab, WorkshopType, TailorShop } from '../types';
import { isNecktieFabric } from '../data/necktieOptions';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { formatCount, formatNumber } from '../utils/currency';
import { normalizeArabicText } from '../utils/searchUtils';
import { normalizePhoneDigits } from '../utils/phoneUtils';
import { playAtelierSound } from '../utils/atelierAudio';
import { getWorkshopPreferences, saveWorkshopPreferences } from '../utils/themeStorage';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { isProductTypeEnabled } from '../utils/productTypes';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import { isOrderOverdue } from '../utils/reportCalculations';
import { EmptyState, MoneyDisplay, StatusBadge } from './ui/DesignSystem';
import { GhorzahAiMark } from './AppLogo';
import { OrderFabricSwatch } from './OrderFabricSwatch';
import { isTextileSearchQuery, searchFabricsForPalette } from '../utils/fabricSearch';
import {
  applyInventoryLowStockFilter,
  applyInventorySearchFilter,
  applyOrdersQuickFilter,
} from '../utils/tabViewStateStore';
import {
  GarmentMiniGlyph,
  SearchNoResultsSVG,
  resolveOrderGarmentKind,
} from './ui/GhurzahAestheticArt';
import {
  FabricWeaveTextureOverlay,
  resolveFabricWeaveKind,
} from '../utils/fabricTextureAssets';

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
      iconBg: 'bg-[#F5DCBB] border border-[#E08A3C]/45 dark:bg-[#A65C1B]/30 dark:border-[#F0A85E]/35',
      iconColor: 'text-[#A65C1B] dark:text-[#F0A85E]',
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
      iconBg: 'bg-[#F5DCBB] border border-[#E08A3C]/40 dark:bg-[#B87355]/25 dark:border-[#B87355]/35',
      iconColor: 'text-[#8E4F37] dark:text-[#E09F84]',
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
      iconBg: 'bg-[#E6ECEF] border border-[#264B53]/25 dark:bg-[#264B53] dark:border-[#345E67]/28',
      iconColor: 'text-[#1E2B33] dark:text-[#A9B7C0]',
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
      icon: Banknote,
      iconBg: 'bg-[#E6ECEF] border border-[#264B53]/25 dark:bg-[#264B53]/25 dark:border-[#345E67]/30',
      iconColor: 'text-[#264B53] dark:text-[#A9B7C0]',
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
      iconBg: 'bg-[#F0E2C6] border border-[#D1BC8E] dark:bg-[#244951] dark:border-[#345E67]',
      iconColor: 'text-[#264B53] dark:text-[#F0A85E]',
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
      iconBg: 'bg-[#F5DCBB] border border-[#E08A3C]/45 dark:bg-[#A65C1B]/25 dark:border-[#F0A85E]/35',
      iconColor: 'text-[#A65C1B] dark:text-[#F0A85E]',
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
      iconBg: 'bg-[#E6ECEF] border border-[#264B53]/25 dark:bg-[#264B53] dark:border-[#6EE7B7]/25',
      iconColor: 'text-[#264B53] dark:text-[#6EE7B7]',
      badge: 'استوديو التصميم',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('customizer');
      }
    }] : []),
    {
      id: 'act-accounts',
      type: 'action',
      title: 'الحسابات والمصاريف والرواتب',
      subtitle: 'متابعة الدفعات المستلمة، المستحقات، المصاريف التشغيلية والرواتب',
      icon: Wallet,
      iconBg: 'bg-[#E7F6F1] border border-[#217860]/30 dark:bg-[#217860]/25 dark:border-[#5CD1B0]/35',
      iconColor: 'text-[#217860] dark:text-[#5CD1B0]',
      badge: 'المالية',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('accounts');
      }
    },
    {
      id: 'act-reports',
      type: 'action',
      title: 'كشف الأرباح والتقارير المالية',
      subtitle: 'المبيعات، المتبقي عند الزبائن، وأداء ورشة العمل',
      icon: BarChart3,
      iconBg: 'bg-[#E6ECEF] border border-[#264B53]/25 dark:bg-[#264B53] dark:border-[#345E67]/28',
      iconColor: 'text-[#1E2B33] dark:text-[#A9B7C0]',
      badge: 'محاسبة',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('reports');
      }
    },
    {
      id: 'act-settings',
      type: 'action',
      title: 'إعدادات النظام والمشغل',
      subtitle: 'العملة، الضريبة، النسخ الاحتياطي، قوالب الطباعة وصلاحيات الموظفين',
      icon: Settings,
      iconBg: 'bg-[#F0E2C6] border border-[#D1BC8E] dark:bg-[#244951] dark:border-[#345E67]',
      iconColor: 'text-[#1E2B33] dark:text-[#F0A85E]',
      badge: 'النظام',
      handler: () => {
        playAtelierSound('pop');
        onClose();
        onNavigateTab('settings');
      }
    },
    ...(onOpenDeliveryAlerts ? [{
      id: 'act-delivery',
      type: 'action' as const,
      title: 'مواعيد التسليم والتنبيهات',
      subtitle: 'متابعة الطلبات الجاهزة والمتأخرة ومواعيد البروفات',
      icon: Bell,
      iconBg: 'bg-[#DFB1A6] border border-[#B94A58]/35 dark:bg-[#3A1718]/65 dark:border-[#B87355]/40',
      iconColor: 'text-[#B94A58] dark:text-[#E87E8B]',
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
      iconBg: 'bg-[#1E2B33]/12 border border-[#264B53]/20 dark:bg-[#264B53] dark:border-[#E08A3C]/30',
      iconColor: 'text-[#1E2B33] dark:text-[#F0A85E]',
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
      iconBg: 'bg-[#1E2B33]/12 border border-[#264B53]/20 dark:bg-[#264B53] dark:border-[#E08A3C]/30',
      iconColor: 'text-[#1E2B33] dark:text-[#F0A85E]',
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
      iconBg: 'bg-[#E08A3C]/14',
      iconColor: 'text-[#B55E24] dark:text-[#E08A3C]',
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

  // Live operational counts for one-tap filtered jumps when palette opens
  const liveSignals = useMemo(() => {
    let readyCount = 0;
    let overdueCount = 0;
    let dueBalanceCount = 0;
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      if (o.status === 'ready') readyCount += 1;
      if (isOrderOverdue(o)) overdueCount += 1;
      if (calculateOrderFinancials(o).remainingPrice > 0) dueBalanceCount += 1;
    }
    let lowStockCount = 0;
    for (const f of fabrics) {
      if ((f.quantity ?? 0) <= (f.minAlertThreshold ?? 5)) lowStockCount += 1;
    }
    return { readyCount, overdueCount, dueBalanceCount, lowStockCount };
  }, [orders, fabrics]);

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
        <div className="text-xs font-black text-[#6F6046] dark:text-[#A9B7C0] px-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
            <span className="text-[#1E2B33] dark:text-white font-bold">طاقات الأقمشة والمخزون ({formatCount(matchingFabrics.length)})</span>
          </div>
          <span className="text-xs text-[#6F6046] dark:text-[#C0AA96] font-medium hidden sm:inline">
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
                onMouseEnter={() => {
                  if (itemIndex >= 0) setSelectedIndex(itemIndex);
                }}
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
                    ? 'bg-[#E6ECEF]/45 dark:bg-[#264B53] border-[#264B53] dark:border-[#F0A85E]/70 shadow-xs'
                    : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] hover:bg-[#F0E2C6]/65 dark:hover:bg-[#264B53]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="relative w-7 h-7 rounded-lg border border-black/15 dark:border-[#E08A3C]/45 overflow-hidden shrink-0 shadow-2xs"
                      style={{ backgroundColor: fabric.colorHex || '#CBD5E1' }}
                      title={fabric.color}
                    >
                      <FabricWeaveTextureOverlay
                        kind={resolveFabricWeaveKind({
                          name: fabric.name,
                          category: fabric.category,
                          composition: fabric.composition,
                          origin: fabric.originCountry,
                        })}
                        opacity={0.34}
                      />
                    </span>
                    <span className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white line-clamp-2 leading-snug">
                      {fabric.name}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-xs font-bold px-2.5 py-0.5 rounded-full tabular-nums ${
                      isLow
                        ? 'bg-[#F5DCBB] text-[#6B4A12] dark:bg-[#E08A3C]/20 dark:text-[#F0A85E] border border-[#DFBE91] dark:border-[#E08A3C]/40'
                        : 'bg-[#E6ECEF]/75 text-[#1E2B33] dark:bg-[#264B53]/40 dark:text-[#A9B7C0] border border-[#264B53]/25 dark:border-[#345E67]/35'
                    }`}
                    dir="ltr"
                    lang="en"
                  >
                    {formatNumber(fabric.quantity)} {isNecktieFabric(fabric) ? 'قطعة' : 'م'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                  <div className="truncate">
                    <span>{fabric.color}</span>
                    {fabric.category && <span> • {fabric.category}</span>}
                    {fabric.originCountry && <span> • {fabric.originCountry}</span>}
                  </div>
                  {fabric.location && (
                    <span className="shrink-0 text-xs font-mono bg-[#F0E2C6] dark:bg-[#141E26] px-1.5 py-0.5 rounded text-[#A65C1B] dark:text-[#F0A85E]">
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
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#141E26]/82 p-2.5 sm:p-6 flex items-start justify-center pt-3 sm:pt-16 modal-backdrop-animate select-text"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="لوحة الأوامر والبحث السريع"
      onClick={onClose}
    >
      <div
        className="relative atelier-luxe-frame atelier-copper-edge-highlight w-full max-w-2xl bg-[#FBF3E2] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] rounded-2xl sm:rounded-3xl shadow-2xl border border-[#D1BC8E] dark:border-[#345E67] overflow-hidden flex flex-col max-h-[88dvh] sm:max-h-[82vh] modal-content-animate"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Top Input Bar */}
        <div className="relative atelier-silk-grid border-b border-[#D1BC8E] dark:border-[#345E67] px-4 py-3.5 sm:px-5 sm:py-4 flex items-center gap-3 bg-[#F0E2C6] dark:bg-[#244951]">
          <Search className="w-5 h-5 text-[#A65C1B] dark:text-[#F0A85E] shrink-0 stroke-[2.2]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن طلب، زبون، قماش، أو عملية سريعة..."
            className="w-full min-h-[38px] bg-transparent text-sm sm:text-base font-bold text-[#1E2B33] dark:text-[#F2F4F5] placeholder:text-[#7A6B50] dark:placeholder:text-[#B9AD95] focus:outline-none"
          />

          <div className="flex items-center gap-1.5 shrink-0">
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[#FFFCF5] dark:bg-[#141E26] text-xs font-bold text-[#1E2B33] dark:text-[#E5D7BC] hover:text-[#1E2B33] dark:hover:text-white cursor-pointer"
                title="مسح البحث"
              >
                مسح
              </button>
            )}

            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFCF5] dark:bg-[#141E26] text-xs font-mono text-[#6F6046] dark:text-[#E5D7BC] font-bold border border-[#D1BC8E] dark:border-[#345E67]">
              ESC
            </span>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              title="إغلاق"
              className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#D1BC8E]/45 dark:hover:bg-[#12453E] text-[#6F6046] hover:text-[#1E2B33] dark:text-[#B9AD95] dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Operational Quick-Jumps Bar (shown when query is empty) */}
        {!qNorm && !qDigits && (liveSignals.readyCount > 0 || liveSignals.overdueCount > 0 || liveSignals.dueBalanceCount > 0 || liveSignals.lowStockCount > 0) && (
          <div className="border-b border-[#DECDA6] dark:border-[#345E67] px-3 sm:px-4 py-2 bg-[#F8EED8] dark:bg-[#192D35] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <span className="text-[11px] font-black text-[#6F6046] dark:text-[#A9B7C0] whitespace-nowrap ml-1">
              وصول فوري:
            </span>
            {liveSignals.readyCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  playAtelierSound('pop');
                  applyOrdersQuickFilter({ stageFilter: 'ready' }, shop?.id);
                  onClose();
                  onNavigateTab('orders');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E7F6F1] dark:bg-[#217860]/25 border border-[#B2DEC9] dark:border-[#5CD1B0]/35 text-[#217860] dark:text-[#5CD1B0] text-xs font-bold whitespace-nowrap hover:brightness-95 transition cursor-pointer tabular-nums"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>جاهز للتسليم ({formatCount(liveSignals.readyCount)})</span>
              </button>
            )}
            {liveSignals.overdueCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  playAtelierSound('pop');
                  applyOrdersQuickFilter({ overdueOnly: true }, shop?.id);
                  onClose();
                  onNavigateTab('orders');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAECEF] dark:bg-[#B94A58]/22 border border-[#E7B6BE] dark:border-[#E87E8B]/40 text-[#B94A58] dark:text-[#E87E8B] text-xs font-bold whitespace-nowrap hover:brightness-95 transition cursor-pointer tabular-nums"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>متأخرة ({formatCount(liveSignals.overdueCount)})</span>
              </button>
            )}
            {liveSignals.dueBalanceCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  playAtelierSound('pop');
                  applyOrdersQuickFilter({ paymentFilter: 'due_balance' }, shop?.id);
                  onClose();
                  onNavigateTab('orders');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5DCBB] dark:bg-[#E08A3C]/20 border border-[#DFBE91] dark:border-[#E08A3C]/42 text-[#6B4A12] dark:text-[#F0A85E] text-xs font-bold whitespace-nowrap hover:brightness-95 transition cursor-pointer tabular-nums"
              >
                <Banknote className="w-3.5 h-3.5 shrink-0" />
                <span>عليها متبقي ({formatCount(liveSignals.dueBalanceCount)})</span>
              </button>
            )}
            {liveSignals.lowStockCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  playAtelierSound('pop');
                  applyInventoryLowStockFilter(shop?.id);
                  onClose();
                  onNavigateTab('inventory');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F0E2C6] dark:bg-[#264B53] border border-[#D1BC8E] dark:border-[#345E67] text-[#1E2B33] dark:text-[#F2F4F5] text-xs font-bold whitespace-nowrap hover:brightness-95 transition cursor-pointer tabular-nums"
              >
                <Package className="w-3.5 h-3.5 shrink-0 text-[#A65C1B] dark:text-[#F0A85E]" />
                <span>نواقص المخزون ({formatCount(liveSignals.lowStockCount)})</span>
              </button>
            )}
          </div>
        )}

        {/* Content Viewport */}
        <div
          ref={listViewportRef}
          className="overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-4 max-h-[65dvh] sm:max-h-[60vh]"
        >
          {/* Quick Actions Section */}
          {matchingActions.length > 0 && (
            <div>
              <div className="text-xs font-black text-[#6F6046] dark:text-[#B9AD95] px-2 pb-2 flex items-center justify-between">
                <span>الإجراءات السريعة للمشغل</span>
                <span className="text-xs font-semibold text-[#6F6046] dark:text-[#B9AD95]">تنقل بالأسهم ثم Enter</span>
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
                      onMouseEnter={() => {
                        if (itemIndex >= 0) setSelectedIndex(itemIndex);
                      }}
                      onClick={action.handler}
                      className={`min-h-[56px] flex items-center justify-between p-3 rounded-2xl text-right transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[#E6ECEF]/40 dark:bg-[#264B53] border-[#264B53] ring-1 ring-[#264B53]/20 dark:border-[#F0A85E]/70'
                          : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] hover:bg-[#F0E2C6]/60 dark:hover:bg-[#264B53]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl ${action.iconBg} ${action.iconColor} flex items-center justify-center shrink-0`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white line-clamp-2 leading-snug">
                            {action.title}
                          </div>
                          <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] line-clamp-1 mt-0.5">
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
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#6F6046] dark:text-[#A9B7C0]" />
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
              <div className="text-xs font-black text-[#6F6046] dark:text-[#A9B7C0] px-2 pb-2 flex items-center gap-1.5">
                <Shirt className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E]" />
                <span>الطلبات المطابقة ({formatCount(matchingOrders.length)})</span>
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
                      onMouseEnter={() => {
                        if (itemIndex >= 0) setSelectedIndex(itemIndex);
                      }}
                      onClick={() => {
                        playAtelierSound('pop');
                        onClose();
                        onSelectOrder(order);
                      }}
                      className={`w-full min-h-[54px] flex items-center justify-between gap-2 p-3 rounded-2xl text-right transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[#E08A3C]/14 dark:bg-[#E08A3C]/18 border-[#E08A3C]/65'
                          : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] hover:bg-[#F0E2C6]/65 dark:hover:bg-[#264B53]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] inline-flex items-center justify-center shrink-0 relative">
                          <GarmentMiniGlyph kind={resolveOrderGarmentKind(order)} className="w-5 h-5" />
                        </span>
                        <OrderFabricSwatch order={order} size="sm" />
                        <StatusBadge tone="amber" size="xs" className="font-mono shrink-0">
                          <span dir="ltr" lang="en">#{order.orderNumber}</span>
                        </StatusBadge>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white line-clamp-1 leading-snug">
                            {order.clientName}
                          </div>
                          <div className="text-xs text-[#6F6046] dark:text-[#A9B7C0] truncate mt-0.5 flex items-center gap-1.5">
                            <span>{order.garmentType || 'تفصيل'}</span>
                            <span>·</span>
                            <span>{order.inventoryFabricName || order.fabricDetails || order.fabricType || 'قماش المشغل'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <div className="font-mono font-black text-xs text-[#A65C1B] dark:text-[#F0A85E] tabular-nums">
                          <MoneyDisplay amount={order.totalPrice} />
                        </div>
                        <StatusBadge
                          tone={
                            order.status === 'ready' || order.status === 'delivered'
                              ? 'emerald'
                              : order.status === 'cancelled'
                                ? 'rose'
                                : 'sky'
                          }
                          size="xs"
                        >
                          {ORDER_STATUS_CONFIG[order.status]?.label || order.status}
                        </StatusBadge>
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
              <div className="text-xs font-black text-[#6F6046] dark:text-[#A9B7C0] px-2 pb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#1E2B33] dark:text-[#A9B7C0]" />
                <span>الزبائن ({formatCount(matchingClients.length)})</span>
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
                      onMouseEnter={() => {
                        if (itemIndex >= 0) setSelectedIndex(itemIndex);
                      }}
                      onClick={() => {
                        playAtelierSound('pop');
                        onClose();
                        onSelectClient(client);
                      }}
                      className={`min-h-[54px] flex items-center justify-between p-3 rounded-2xl text-right transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[#E6ECEF]/45 dark:bg-[#264B53] border-[#264B53] dark:border-[#F0A85E]/70'
                          : 'bg-[#FFFCF5] dark:bg-[#244951] border-[#DECDA6] dark:border-[#345E67] hover:bg-[#F0E2C6]/65 dark:hover:bg-[#264B53]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white line-clamp-2 leading-snug">
                          {client.name}
                        </div>
                        <div className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0] truncate mt-0.5 tabular-nums" dir="ltr" lang="en">
                          {client.phone}
                        </div>
                      </div>
                      <StatusBadge tone="emerald" size="xs" className="shrink-0">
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
              icon={<SearchNoResultsSVG className="w-24 h-24" />}
              title={`لا توجد نتائج مطابقة لـ «${query}»`}
              description="جرب البحث برقم جوال الزبون، أو رقم الطلب المباشر، أو اسم القماش."
              className="!py-8"
            />
          )}
        </div>

        {/* Footer Hints */}
        <div className="border-t border-[#D1BC8E] dark:border-[#345E67] px-4 py-2.5 bg-[#F0E2C6] dark:bg-[#244951] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6F6046] dark:text-[#B9AD95]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-mono font-bold">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-mono font-bold">↓</kbd>
              <span>للتنقل</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#FFFCF5] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-mono font-bold">↵</kbd>
              <span>للاختيار والتنفيذ</span>
            </span>
          </div>

          <div className="text-[#A65C1B] dark:text-[#F0A85E] font-bold flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#8E4F37] dark:text-[#E09F84]" />
            <span>نظام غرزة للأزياء الراقية</span>
          </div>
        </div>
      </div>
    </div>
  );
};

