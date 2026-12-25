import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  ClipboardList,
  CreditCard,
  Download,
  Globe,
  History,
  LayoutGrid,
  LifeBuoy,
  Lock,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X
} from 'lucide-react';
import type {
  AdminAccount,
  AdminActionLog,
  AdminPermission,
  FinanceLedgerEntry,
  SupportTicket,
  TailorShop
} from '../../types';
import type { RegisteredAccount } from '../../utils/authStorage';
import {
  ADMIN_NAV_ITEMS,
  ADMIN_SEARCH_CATEGORY_LABELS,
  canAccessAdminTab,
  searchAdminEntities,
  type AdminSearchCategory
} from '../../utils/adminNavigation';
import type { AdminTab } from './adminTypes';

export interface AdminCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  shops: TailorShop[];
  registeredAccounts: RegisteredAccount[];
  adminAccounts: AdminAccount[];
  financeLedger: FinanceLedgerEntry[];
  supportTickets: SupportTicket[];
  auditLogs: AdminActionLog[];
  hasPermission: (perm: AdminPermission) => boolean;
  onSelectTab: (tab: AdminTab) => void;
  onInspectShop: (shop: TailorShop) => void;
  onSelectUserSearch: (query: string) => void;
  onSelectSubscriptionSearch: (query: string) => void;
  onSelectSupportTicket: (ticketId: string) => void;
  onSelectLogSearch: (query: string) => void;
  onOpenNewShop: () => void;
  onOpenCreateUser: () => void;
  onExportBackup: () => void;
  onLockSession: () => void;
}

interface PaletteRow {
  id: string;
  sectionLabel: string;
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

const TAB_ICON_MAP: Record<AdminTab, React.ReactNode> = {
  dashboard: <LayoutGrid className="w-4 h-4 text-amber-400" />,
  alerts: <Bell className="w-4 h-4 text-rose-400" />,
  analytics: <TrendingUp className="w-4 h-4 text-emerald-400" />,
  shops: <Building2 className="w-4 h-4 text-amber-400" />,
  orders: <ClipboardList className="w-4 h-4 text-sky-400" />,
  inventory: <Package className="w-4 h-4 text-amber-400" />,
  subscriptions: <CreditCard className="w-4 h-4 text-amber-400" />,
  finance: <Wallet className="w-4 h-4 text-emerald-400" />,
  users: <Users className="w-4 h-4 text-sky-400" />,
  admins: <ShieldCheck className="w-4 h-4 text-amber-400" />,
  features: <Sliders className="w-4 h-4 text-sky-400" />,
  support: <LifeBuoy className="w-4 h-4 text-sky-400" />,
  monitoring: <Activity className="w-4 h-4 text-emerald-400" />,
  logs: <History className="w-4 h-4 text-[#93A1AA]" />,
  global_settings: <Globe className="w-4 h-4 text-amber-400" />,
  settings: <Settings className="w-4 h-4 text-amber-400" />
};

const CATEGORY_ICON_MAP: Record<AdminSearchCategory, React.ReactNode> = {
  workshops: <Building2 className="w-4 h-4 text-amber-400" />,
  subscriptions: <CreditCard className="w-4 h-4 text-amber-300" />,
  workshop_users: <Users className="w-4 h-4 text-sky-400" />,
  admin_accounts: <ShieldCheck className="w-4 h-4 text-amber-400" />,
  finance_entries: <Wallet className="w-4 h-4 text-emerald-400" />,
  support_tickets: <LifeBuoy className="w-4 h-4 text-sky-300" />,
  audit_logs: <History className="w-4 h-4 text-[#93A1AA]" />
};

export const AdminCommandPalette: React.FC<AdminCommandPaletteProps> = ({
  isOpen,
  onClose,
  shops,
  registeredAccounts,
  adminAccounts,
  financeLedger,
  supportTickets,
  auditLogs,
  hasPermission,
  onSelectTab,
  onInspectShop,
  onSelectUserSearch,
  onSelectSubscriptionSearch,
  onSelectSupportTicket,
  onSelectLogSearch,
  onOpenNewShop,
  onOpenCreateUser,
  onExportBackup,
  onLockSession
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const rows = useMemo<PaletteRow[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteRow[] = [];

    // 1. Quick Actions
    const quickActions: Array<{
      id: string;
      title: string;
      subtitle: string;
      visible: boolean;
      icon: React.ReactNode;
      onSelect: () => void;
    }> = [
      {
        id: 'act-new-shop',
        title: 'إضافة ورشة جديدة',
        subtitle: 'إنشاء حساب ورشة وتعيين الباقة وفترة الاشتراك',
        visible: hasPermission('EDIT_WORKSHOPS'),
        icon: <Plus className="w-4 h-4 text-amber-400" />,
        onSelect: onOpenNewShop
      },
      {
        id: 'act-new-user',
        title: 'إضافة مستخدم لورشة',
        subtitle: 'إنشاء حساب مالك أو خياط أو موظف استقبال',
        visible: hasPermission('EDIT_USERS'),
        icon: <UserPlus className="w-4 h-4 text-sky-400" />,
        onSelect: onOpenCreateUser
      },
      {
        id: 'act-export-backup',
        title: 'تصدير نسخة احتياطية كاملة (JSON)',
        subtitle: 'حفظ بيانات الورش والحسابات والإعدادات محلياً',
        visible: hasPermission('EXPORT_BACKUPS'),
        icon: <Download className="w-4 h-4 text-emerald-400" />,
        onSelect: onExportBackup
      },
      {
        id: 'act-lock',
        title: 'قفل الجلسة الإدارية فوراً',
        subtitle: 'تأمين الشاشة وإغلاق الوصول مؤقتاً',
        visible: true,
        icon: <Lock className="w-4 h-4 text-amber-400" />,
        onSelect: onLockSession
      }
    ];

    quickActions
      .filter((a) => a.visible && (!q || a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)))
      .forEach((a) => {
        list.push({
          id: a.id,
          sectionLabel: 'إجراءات سريعة',
          title: a.title,
          subtitle: a.subtitle,
          icon: a.icon,
          onSelect: () => {
            onClose();
            a.onSelect();
          }
        });
      });

    // 2. Categorized Entities Search (when user types a query)
    if (q) {
      const entityMatches = searchAdminEntities(
        q,
        {
          shops,
          registeredAccounts,
          adminAccounts,
          financeLedger,
          supportTickets,
          auditLogs
        },
        hasPermission,
        5
      );

      entityMatches.forEach((match) => {
        list.push({
          id: match.id,
          sectionLabel: ADMIN_SEARCH_CATEGORY_LABELS[match.category],
          title: match.title,
          subtitle: match.subtitle,
          badge: match.badge,
          icon: CATEGORY_ICON_MAP[match.category],
          onSelect: () => {
            onClose();
            if (match.category === 'workshops') {
              const target = shops.find((s) => s.id === match.entityId);
              if (target) {
                onInspectShop(target);
                return;
              }
            }
            if (match.category === 'subscriptions') {
              const target = shops.find((s) => s.id === match.entityId);
              onSelectTab('subscriptions');
              if (target) onSelectSubscriptionSearch(target.name);
              return;
            }
            if (match.category === 'workshop_users') {
              onSelectTab('users');
              onSelectUserSearch(match.title);
              return;
            }
            if (match.category === 'support_tickets') {
              onSelectSupportTicket(match.entityId);
              return;
            }
            if (match.category === 'audit_logs') {
              onSelectTab('logs');
              onSelectLogSearch(query.trim());
              return;
            }
            onSelectTab(match.targetTab);
          }
        });
      });
    }

    // 3. Authorized Admin Sections
    ADMIN_NAV_ITEMS.filter(
      (item) =>
        canAccessAdminTab(item.id, hasPermission) &&
        (!q ||
          item.label.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q))
    ).forEach((item) => {
      list.push({
        id: `nav:${item.id}`,
        sectionLabel: 'الأقسام والشاشات',
        title: item.label,
        subtitle: item.description,
        icon: TAB_ICON_MAP[item.id],
        onSelect: () => {
          onClose();
          onSelectTab(item.id);
        }
      });
    });

    return list;
  }, [
    query,
    shops,
    registeredAccounts,
    adminAccounts,
    financeLedger,
    supportTickets,
    auditLogs,
    hasPermission,
    onClose,
    onSelectTab,
    onInspectShop,
    onSelectUserSearch,
    onSelectSubscriptionSearch,
    onSelectSupportTicket,
    onSelectLogSearch,
    onOpenNewShop,
    onOpenCreateUser,
    onExportBackup,
    onLockSession
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (rows.length > 0 ? (prev + 1) % rows.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (rows.length > 0 ? (prev - 1 + rows.length) % rows.length : 0));
      } else if (e.key === 'Enter' && rows[activeIndex]) {
        e.preventDefault();
        rows[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, rows, activeIndex, onClose]);

  if (!isOpen) return null;

  const groupedSections: Array<{ label: string; items: Array<{ row: PaletteRow; flatIndex: number }> }> = [];
  const sectionIndexMap = new Map<string, number>();

  rows.forEach((row, flatIndex) => {
    const existing = sectionIndexMap.get(row.sectionLabel);
    if (existing !== undefined) {
      groupedSections[existing].items.push({ row, flatIndex });
    } else {
      sectionIndexMap.set(row.sectionLabel, groupedSections.length);
      groupedSections.push({ label: row.sectionLabel, items: [{ row, flatIndex }] });
    }
  });

  return (
    <div
      className="fixed inset-0 z-70 bg-[#071117]/80 backdrop-blur-[3px] flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-20 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#132028] border border-[#3B525C] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col max-h-[78vh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="البحث الشامل والانتقال السريع"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-l from-transparent via-[#E5944D]/70 to-transparent z-10"
        />

        <div className="p-3.5 sm:p-4 border-b border-[#2D424C] focus-within:border-[#E5944D]/45 flex items-center gap-3 bg-[#0D1820] transition-colors">
          <div className="w-8 h-8 rounded-xl bg-[#154A52]/60 border border-[#E5944D]/35 flex items-center justify-center shrink-0">
            <Search className="w-4 h-4 text-[#F0B173]" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في الورش، الاشتراكات، المستخدمين، الإداريين، الفواتير، التذاكر، أو الأقسام..."
            className="admin-palette-input flex-1 bg-transparent text-xs sm:text-sm font-medium text-white placeholder-[#7B919D] border-0 focus:outline-none focus-visible:!outline-none focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[11px] font-bold text-[#93A1AA] hover:text-white px-2.5 py-1 rounded-lg hover:bg-[#1B2C35] cursor-pointer transition-colors"
            >
              مسح
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[#93A1AA] hover:text-white hover:bg-[#1B2C35] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain p-3 space-y-3.5 flex-1">
          {groupedSections.length === 0 ? (
            <div className="py-12 text-center space-y-1.5">
              <div className="text-sm font-black text-white">لا توجد نتائج مطابقة لـ «{query}»</div>
              <div className="text-xs text-[#93A1AA]">
                جرّب البحث باسم ورشة، رقم جوال، رقم فاتورة، رقم تذكرة، أو اسم مستخدم.
              </div>
            </div>
          ) : (
            groupedSections.map((group, gIdx) => (
              <div
                key={group.label}
                className={`space-y-1 ${gIdx > 0 ? 'pt-2.5 border-t border-[#243740]' : ''}`}
              >
                <div className="px-2.5 py-0.5 text-[11px] font-bold text-[#E5944D]/90">
                  {group.label}
                </div>
                {group.items.map(({ row, flatIndex }) => {
                  const isHighlighted = flatIndex === activeIndex;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={row.onSelect}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-right transition-all duration-120 cursor-pointer ${
                        isHighlighted
                          ? 'bg-[#1D2F39] border-[#E5944D]/45 text-white shadow-[0_4px_14px_rgba(0,0,0,0.2)]'
                          : 'border-transparent text-[#C5CDD2] hover:bg-[#182730]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                            isHighlighted
                              ? 'bg-[#154A52]/70 border-[#E5944D]/45'
                              : 'bg-[#0C161D] border-[#2C4049]'
                          }`}
                        >
                          {row.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{row.title}</div>
                          {row.subtitle && (
                            <div className="text-[11px] text-[#93A1AA] truncate mt-0.5">{row.subtitle}</div>
                          )}
                        </div>
                      </div>
                      {row.badge && (
                        <span className="text-[10px] font-bold text-[#F0B173] bg-[#0C161D] border border-[#304750] px-2 py-0.5 rounded-lg shrink-0">
                          {row.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#2D424C] bg-[#0D1820] flex items-center justify-between text-[10px] text-[#93A1AA]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#16232B] border border-[#304750] font-mono text-[#D0DBE2]">↑↓</kbd>
              <span>للتنقل</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#16232B] border border-[#304750] font-mono text-[#D0DBE2]">Enter</kbd>
              <span>للفتح</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#16232B] border border-[#304750] font-mono text-[#D0DBE2]">Esc</kbd>
              <span>للإغلاق</span>
            </span>
          </div>
          <span className="tabular-nums font-bold text-[#C5CDD2]">{rows.length} نتيجة</span>
        </div>
      </div>
    </div>
  );
};
