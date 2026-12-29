import React, { useState, useEffect, useMemo, useRef, useDeferredValue, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { computeFloatingMenuPosition, FloatingMenuPosition } from '../utils/floatingMenuPosition';
import { 
  Wallet, 
  BarChart3, 
  Settings, 
  Building2, 
  Moon,
  Sun,
  Monitor,
  Bell,
  Printer,
  Save,
  Check,
  Type,
  Ruler,
  Download,
  ChevronDown,
  Plus,
  Search,
  Trash2,
  Receipt,
  CreditCard,
  Banknote,
  ArrowRightLeft,
  MessageCircle,
  FileSpreadsheet,
  FileCode2,
  Braces,
  Calendar,
  ExternalLink,
  X,
  Edit3,
  HardDriveDownload,
  Users,
  ShieldCheck,
  KeyRound,
  UserCheck,
  UserX,
  Cloud,
  RefreshCw,
  LogOut,
  MoreHorizontal,
  ChevronUp,
  AlertCircle,
  Eye,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Order, OrderPaymentRecord, TailorShop, InventoryFabric, Client, WorkshopType, User } from '../types';
import { getCurrencySymbol, getActiveCurrency, setActiveCurrency, CurrencyCode, CURRENCIES, formatNumber } from '../utils/currency';
import { calculateOrderFinancials } from '../utils/orderFinancials';
import {
  getShopProfile,
  getWorkshopStaffAccounts,
  toggleWorkshopStaffActive,
  updateWorkshopStaffPassword,
  deleteWorkshopStaffAccount,
  fetchWorkshopUsersFromServer,
  createWorkshopUserOnServer,
  getRegisteredAccounts,
  setRegisteredAccounts,
  RegisteredAccount,
} from '../utils/authStorage';
import { isShopFeatureEnabled, getEffectivePlanLimits } from '../utils/featureFlags';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import accountingLedgerHeroImg from '../assets/images/ghurza_ledger_reports_4k_1798299660395.jpg';
import atelierHeroBgImg from '../assets/images/ghurza_petrol_atelier_hero_1798299651870.jpg';

const LazyWorkshopReportsCenter = lazyWithRetry(() =>
  import('./reports/WorkshopReportsCenter').then(m => ({ default: m.WorkshopReportsCenter }))
);
const LazyReportPrintPreviewModal = lazyWithRetry(() =>
  import('./reports/ReportPrintPreviewModal').then(m => ({ default: m.ReportPrintPreviewModal }))
);
import {
  AccountsScaleWatermarkSVG,
  DashboardThemeMiniPreview,
  GhurzahStitchSpinner,
  ShopLogoArchFrame,
  StaffTailorShearsSVG,
} from './ui/GhurzahAestheticArt';
import {
  getDateRangeForPreset,
  filterOrdersByDateRange,
  ReportPeriodPreset,
} from '../utils/reportCalculations';
import {
  exportOrdersDetailedCSV,
  exportPaymentVouchersCSV,
  exportReceivablesDetailedCSV,
  exportExpensesDetailedCSV,
} from '../utils/exportUtils';
import {
  computeFinancialSnapshot,
  exportWorkshopReportExcelXls,
  exportWorkshopReportHtml,
  exportWorkshopReportJson,
  normalizePaymentMethodLabel,
} from '../utils/reportPrintAndExport';
import {
  addWorkshopExpense,
  updateWorkshopExpense,
  deleteWorkshopExpense,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_PAYMENT_METHOD_LABELS,
  ExpenseCategory,
  ExpensePaymentMethod,
  filterExpensesByDateRange,
  getWorkshopExpenses,
  WorkshopExpense,
} from '../utils/workshopExpensesStorage';
import { getWhatsAppDirectUrl } from '../utils/phoneUtils';
import { openSafeExternalUrl } from '../utils/navigationUtils';
import { 
  getWorkshopPreferences, 
  saveWorkshopPreferences, 
  WorkshopPreferences,
  AppTheme
} from '../utils/themeStorage';
import {
  isAudioFeedbackEnabled,
  setAudioFeedbackEnabled,
  subscribeAudioFeedback,
  playAtelierSound,
} from '../utils/atelierAudio';
import { toast } from './ui/ToastNotification';
import { ConfirmDialogModal } from './ui/ConfirmDialogModal';
import {
  auth,
  FirebaseUser,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeToFirebaseAuth,
} from '../lib/firebase';
import {
  CloudSyncInfo,
  getCloudSyncInfo,
  subscribeCloudSyncInfo,
  syncWorkshopToCloud,
} from '../services/cloudSyncService';
import {
  Button,
  EmptyState,
  ModalShell,
  MoneyDisplay,
  OptionTile,
  PageHeader,
  SectionCard,
  SegmentedTabs,
  Select,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';

function parseFlexibleNumber(raw: string): number {
  const normalized = (raw || '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .trim();
  if (!normalized) return NaN;
  return parseFloat(normalized);
}

// -------------------------------------------------------------
// 1. قسم الحسابات والمالية الموحد (Workshop Accounts Section)
// -------------------------------------------------------------
interface ThobeAccountsSectionProps {
  orders: Order[];
  workshopType?: WorkshopType;
  shop?: TailorShop;
  currentUser?: User | null;
  onOpenOrder?: (order: Order) => void;
  onOpenPaymentVoucher?: (order: Order, paymentRecord?: OrderPaymentRecord | null) => void;
  headerModeTabs?: React.ReactNode;
}

const ACCOUNTS_PERIOD_PRESETS: { id: ReportPeriodPreset; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'هذا الأسبوع' },
  { id: 'month', label: 'هذا الشهر' },
  { id: 'quarter', label: 'آخر 3 أشهر' },
  { id: 'year', label: 'هذه السنة' },
  { id: 'custom', label: 'مخصص' },
];

const ThobeAccountsSectionComponent: React.FC<ThobeAccountsSectionProps> = ({
  orders,
  workshopType = 'thobe',
  shop,
  currentUser,
  onOpenOrder,
  onOpenPaymentVoucher,
  headerModeTabs,
}) => {
  const resolvedShop = useMemo(() => shop || getShopProfile(), [shop]);
  const [currencySymbol, setCurrencySymbol] = useState(getCurrencySymbol());

  useEffect(() => {
    const handleCurr = () => setCurrencySymbol(getCurrencySymbol());
    window.addEventListener('currencyChange', handleCurr);
    return () => window.removeEventListener('currencyChange', handleCurr);
  }, []);

  // Period Filter
  const [periodPreset, setPeriodPreset] = useState<ReportPeriodPreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Sub-views & Filters
  const [ledgerTab, setLedgerTab] = useState<'payments' | 'receivables' | 'expenses' | 'salaries'>('payments');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [methodFilter, setMethodFilter] = useState<'all' | 'cash' | 'card' | 'transfer' | 'installments'>('all');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [showAllRows, setShowAllRows] = useState(false);

  // Export Dropdown & Print Preview Studio
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const exportDropdownRef = useRef<HTMLDivElement | null>(null);
  const [exportMenuPos, setExportMenuPos] = useState<FloatingMenuPosition | null>(null);

  const updateExportMenuPosition = useCallback(() => {
    if (!exportMenuRef.current || typeof window === 'undefined') return;
    const rect = exportMenuRef.current.getBoundingClientRect();
    setExportMenuPos(
      computeFloatingMenuPosition({
        anchorRect: rect,
        menuWidth: 256,
        menuHeight: 400,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        margin: 12,
        gap: 8,
        align: 'left',
      })
    );
  }, []);

  useEffect(() => {
    if (!isExportMenuOpen) {
      setExportMenuPos(null);
      return;
    }
    updateExportMenuPosition();
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      const inTrigger = exportMenuRef.current?.contains(target);
      const inMenu = exportDropdownRef.current?.contains(target);
      if (!inTrigger && !inMenu) {
        setIsExportMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExportMenuOpen(false);
    };
    window.addEventListener('resize', updateExportMenuPosition);
    window.addEventListener('scroll', updateExportMenuPosition, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updateExportMenuPosition);
      window.removeEventListener('scroll', updateExportMenuPosition, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExportMenuOpen, updateExportMenuPosition]);

  // Operational Expenses State (Workshop-isolated)
  const [expenses, setExpenses] = useState<WorkshopExpense[]>(() => getWorkshopExpenses(resolvedShop?.id));
  const [isExpenseFormOpen, setIsExpenseFormOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('fabrics_supplies');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expMethod, setExpMethod] = useState<ExpensePaymentMethod>('cash');
  const [expRef, setExpRef] = useState('');
  const [expNote, setExpNote] = useState('');
  const [showExpOptional, setShowExpOptional] = useState(false);
  const [expError, setExpError] = useState('');

  // Staff Payroll / Add Salary Modal State
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false);
  const [editingSalaryId, setEditingSalaryId] = useState<string | null>(null);
  const [salaryEmployeeName, setSalaryEmployeeName] = useState('');
  const [salaryRole, setSalaryRole] = useState('خياط');
  const [salaryMonth, setSalaryMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [salaryBaseAmount, setSalaryBaseAmount] = useState('');
  const [salaryBonus, setSalaryBonus] = useState('');
  const [salaryDeduction, setSalaryDeduction] = useState('');
  const [salaryDate, setSalaryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [salaryMethod, setSalaryMethod] = useState<ExpensePaymentMethod>('cash');
  const [salaryRef, setSalaryRef] = useState('');
  const [salaryNote, setSalaryNote] = useState('');
  const [showSalaryOptional, setShowSalaryOptional] = useState(false);
  const [salaryError, setSalaryError] = useState('');
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [isSavingSalary, setIsSavingSalary] = useState(false);
  const [pendingDeleteExpense, setPendingDeleteExpense] = useState<WorkshopExpense | null>(null);
  const [staffAccounts, setStaffAccounts] = useState<RegisteredAccount[]>(() =>
    resolvedShop?.id ? getWorkshopStaffAccounts(resolvedShop.id) : []
  );

  const canExportData = isShopFeatureEnabled(resolvedShop, 'dataExport');
  const canSendWhatsapp = isShopFeatureEnabled(resolvedShop, 'whatsappAlerts');

  useEffect(() => {
    setExpenses(getWorkshopExpenses(resolvedShop?.id));
    if (resolvedShop?.id) {
      setStaffAccounts(getWorkshopStaffAccounts(resolvedShop.id));
    }
    const syncExpenses = () => setExpenses(getWorkshopExpenses(resolvedShop?.id));
    window.addEventListener('expensesUpdated', syncExpenses);
    return () => window.removeEventListener('expensesUpdated', syncExpenses);
  }, [resolvedShop?.id]);

  const activeDateRange = useMemo(
    () => getDateRangeForPreset(periodPreset, customFrom, customTo),
    [periodPreset, customFrom, customTo]
  );

  const periodLabel = useMemo(() => {
    const presetName = ACCOUNTS_PERIOD_PRESETS.find((p) => p.id === periodPreset)?.label || 'الكل';
    if (periodPreset === 'all') return 'جميع الفترات';
    if (periodPreset === 'custom' && (customFrom || customTo)) {
      return `${customFrom || '...'} إلى ${customTo || '...'}`;
    }
    return `${presetName} (${activeDateRange.from} إلى ${activeDateRange.to})`;
  }, [periodPreset, customFrom, customTo, activeDateRange]);

  const filteredOrders = useMemo(
    () => (periodPreset === 'all' ? orders : filterOrdersByDateRange(orders, activeDateRange)),
    [orders, periodPreset, activeDateRange]
  );

  const filteredExpenses = useMemo(() => {
    if (periodPreset === 'all') return expenses;
    return filterExpensesByDateRange(expenses, activeDateRange.from, activeDateRange.to);
  }, [expenses, periodPreset, activeDateRange]);

  // Unified snapshot (Sales, Collected, Receivables, Payment Methods, Expenses, Net Cash Flow)
  const snapshot = useMemo(
    () => computeFinancialSnapshot(filteredOrders, filteredExpenses),
    [filteredOrders, filteredExpenses]
  );

  // Payment items enriched with original order + paymentRecord for voucher printing
  const enrichedPayments = useMemo(() => {
    const rows: Array<{
      id: string;
      voucherNumber: string;
      order: Order;
      paymentRecord: OrderPaymentRecord | null;
      orderNumber: string;
      clientName: string;
      clientPhone: string;
      amount: number;
      date: string;
      paymentMethod: string;
      recordedBy: string;
      note: string;
    }> = [];

    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      if (Array.isArray(o.payments) && o.payments.length > 0) {
        const sortedPayments = [...o.payments].sort((a, b) =>
          (a.createdAt || a.date || '').localeCompare(b.createdAt || b.date || '')
        );
        sortedPayments.forEach((p, idx) => {
          rows.push({
            id: p.id || `${o.id}-p-${idx}`,
            voucherNumber: p.voucherNumber || `REC-${o.orderNumber}-${String(idx + 1).padStart(2, '0')}`,
            order: o,
            paymentRecord: p,
            orderNumber: o.orderNumber,
            clientName: o.clientName,
            clientPhone: o.clientPhone || '',
            amount: Number(p.amount) || 0,
            date: (p.date || o.receivedDate || '').slice(0, 10),
            paymentMethod: p.paymentMethod || o.paymentMethod || 'cash',
            recordedBy: p.receiverName || p.recordedBy || 'استقبال المشغل',
            note: p.note || (p.isInitialDeposit || idx === 0 ? 'عربون مقدم' : 'دفعة سداد'),
          });
        });
      } else if ((o.deposit || o.paidAmount || 0) > 0) {
        const amt = Number(o.deposit || o.paidAmount || 0);
        rows.push({
          id: `pay-init-${o.id}`,
          voucherNumber: `REC-${o.orderNumber}-01`,
          order: o,
          paymentRecord: null,
          orderNumber: o.orderNumber,
          clientName: o.clientName,
          clientPhone: o.clientPhone || '',
          amount: amt,
          date: (o.receivedDate || '').slice(0, 10),
          paymentMethod: o.paymentMethod || 'cash',
          recordedBy: 'استقبال المشغل',
          note: 'عربون مقدم',
        });
      }
    }

    rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return rows;
  }, [filteredOrders]);

  const visiblePayments = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const list = enrichedPayments.filter((p) => {
      if (methodFilter !== 'all') {
        if (methodFilter === 'installments') {
          if (p.paymentMethod !== 'tamara' && p.paymentMethod !== 'tabby') return false;
        } else if (p.paymentMethod !== methodFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        p.clientName.toLowerCase().includes(q) ||
        p.orderNumber.toLowerCase().includes(q) ||
        p.voucherNumber.toLowerCase().includes(q) ||
        p.clientPhone.includes(q)
      );
    });
    return showAllRows ? list : list.slice(0, 20);
  }, [enrichedPayments, deferredSearchQuery, methodFilter, showAllRows]);

  const visibleReceivables = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const list = snapshot.receivables.filter(({ order }) => {
      if (!q) return true;
      return (
        order.clientName.toLowerCase().includes(q) ||
        order.orderNumber.toLowerCase().includes(q) ||
        (order.clientPhone || '').includes(q)
      );
    });
    return showAllRows ? list : list.slice(0, 20);
  }, [snapshot.receivables, deferredSearchQuery, showAllRows]);

  const visibleExpenses = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const list = filteredExpenses.filter((e) => {
      if (expenseCategoryFilter !== 'all' && e.category !== expenseCategoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        (e.note || '').toLowerCase().includes(q) ||
        (e.referenceNumber || '').toLowerCase().includes(q)
      );
    });
    return showAllRows ? list : list.slice(0, 20);
  }, [filteredExpenses, expenseCategoryFilter, deferredSearchQuery, showAllRows]);

  const salaryExpenses = useMemo(
    () => filteredExpenses.filter((e) => e.category === 'salaries'),
    [filteredExpenses]
  );

  const totalSalariesAmount = useMemo(
    () => Math.round(salaryExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) * 100) / 100,
    [salaryExpenses]
  );

  const visibleSalaries = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const list = salaryExpenses.filter((e) => {
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        (e.note || '').toLowerCase().includes(q) ||
        (e.referenceNumber || '').toLowerCase().includes(q)
      );
    });
    return showAllRows ? list : list.slice(0, 20);
  }, [salaryExpenses, deferredSearchQuery, showAllRows]);

  const exportPayload = useMemo(
    () => ({
      shop: resolvedShop,
      workshopType,
      reportTitle: 'التقرير المالي وكشف الحسابات — الأثواب',
      periodLabel,
      preparedBy: currentUser?.name || 'محاسب المشغل',
      orders: filteredOrders,
      expenses: filteredExpenses,
    }),
    [resolvedShop, workshopType, periodLabel, currentUser?.name, filteredOrders, filteredExpenses]
  );

  const resetExpenseForm = () => {
    setEditingExpenseId(null);
    setExpTitle('');
    setExpCategory('fabrics_supplies');
    setExpAmount('');
    setExpDate(new Date().toISOString().slice(0, 10));
    setExpMethod('cash');
    setExpRef('');
    setExpNote('');
    setShowExpOptional(false);
    setExpError('');
  };

  const resetSalaryForm = () => {
    setEditingSalaryId(null);
    setSalaryEmployeeName('');
    setSalaryRole('خياط');
    setSalaryMonth(new Date().toISOString().slice(0, 7));
    setSalaryBaseAmount('');
    setSalaryBonus('');
    setSalaryDeduction('');
    setSalaryDate(new Date().toISOString().slice(0, 10));
    setSalaryMethod('cash');
    setSalaryRef('');
    setSalaryNote('');
    setShowSalaryOptional(false);
    setSalaryError('');
  };

  const openAddExpenseModal = () => {
    resetExpenseForm();
    setIsExpenseFormOpen(true);
  };

  const openAddSalaryModal = () => {
    resetSalaryForm();
    if (resolvedShop?.id) {
      setStaffAccounts(getWorkshopStaffAccounts(resolvedShop.id));
    }
    setIsSalaryModalOpen(true);
  };

  const formatSalaryMonthLabel = (ym: string) => {
    if (!/^\d{4}-\d{2}$/.test(ym)) return ym.trim();
    const [y, m] = ym.split('-').map(Number);
    const months = [
      'يناير',
      'فبراير',
      'مارس',
      'أبريل',
      'مايو',
      'يونيو',
      'يوليو',
      'أغسطس',
      'سبتمبر',
      'أكتوبر',
      'نوفمبر',
      'ديسمبر',
    ];
    return `${months[(m - 1) % 12] || ym} ${y}`;
  };

  const computedNetSalary = useMemo(() => {
    const baseVal = Math.max(0, parseFlexibleNumber(salaryBaseAmount) || 0);
    const bonusVal = Math.max(0, parseFlexibleNumber(salaryBonus) || 0);
    const deductionVal = Math.max(0, parseFlexibleNumber(salaryDeduction) || 0);
    return Math.round((baseVal + bonusVal - deductionVal) * 100) / 100;
  }, [salaryBaseAmount, salaryBonus, salaryDeduction]);

  const handleEditSalary = (exp: WorkshopExpense) => {
    setEditingSalaryId(exp.id);
    const titleRaw = (exp.title || '').replace(/^راتب:\s*/i, '').trim();
    const monthMatch = titleRaw.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    setSalaryEmployeeName((monthMatch ? monthMatch[1] : titleRaw).trim());
    setSalaryMonth(
      /^\d{4}-\d{2}/.test(exp.date || '')
        ? (exp.date || '').slice(0, 7)
        : new Date().toISOString().slice(0, 7)
    );

    const rawNote = exp.note || '';
    const roleMatch = rawNote.match(/^\[([^\]]+)\]\s*/);
    setSalaryRole(roleMatch ? roleMatch[1] : 'خياط');
    const afterRole = roleMatch ? rawNote.slice(roleMatch[0].length) : rawNote;
    const parts = afterRole.split('·').map((s) => s.trim());
    const breakdownPart = parts[0] || '';
    const baseMatch = breakdownPart.match(/أساسي:\s*([0-9.]+)/);
    const bonusMatch = breakdownPart.match(/بدلات:\s*([0-9.]+)/);
    const dedMatch = breakdownPart.match(/خصم:\s*([0-9.]+)/);

    if (baseMatch) {
      setSalaryBaseAmount(baseMatch[1]);
      setSalaryBonus(bonusMatch ? bonusMatch[1] : '');
      setSalaryDeduction(dedMatch ? dedMatch[1] : '');
      setSalaryNote(parts.slice(1).join(' · '));
    } else {
      setSalaryBaseAmount(String(exp.amount));
      setSalaryBonus('');
      setSalaryDeduction('');
      setSalaryNote(afterRole);
    }

    setSalaryDate(exp.date || new Date().toISOString().slice(0, 10));
    setSalaryMethod(exp.paymentMethod);
    setSalaryRef(exp.referenceNumber || '');
    setSalaryError('');
    setShowSalaryOptional(Boolean(bonusMatch || dedMatch || exp.referenceNumber || afterRole.trim()));
    if (resolvedShop?.id) {
      setStaffAccounts(getWorkshopStaffAccounts(resolvedShop.id));
    }
    setIsSalaryModalOpen(true);
  };

  const handleEditExpense = (exp: WorkshopExpense) => {
    if (exp.category === 'salaries') {
      handleEditSalary(exp);
      return;
    }
    setEditingExpenseId(exp.id);
    setExpTitle(exp.title);
    setExpCategory(exp.category);
    setExpAmount(String(exp.amount));
    setExpDate(exp.date || new Date().toISOString().slice(0, 10));
    setExpMethod(exp.paymentMethod);
    setExpRef(exp.referenceNumber || '');
    setExpNote(exp.note || '');
    setExpError('');
    setShowExpOptional(Boolean(exp.referenceNumber || exp.note));
    setIsExpenseFormOpen(true);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingExpense) return;
    const parsedAmount = parseFlexibleNumber(expAmount);
    if (!expTitle.trim()) {
      setExpError('يرجى كتابة بيان المصروف (مثال: كهرباء أو خيوط).');
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setExpError('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
      return;
    }
    setExpError('');
    setIsSavingExpense(true);
    try {
      const shopId = resolvedShop?.id || 'default-shop';
      if (editingExpenseId) {
        updateWorkshopExpense(shopId, editingExpenseId, {
          title: expTitle.trim().slice(0, 160),
          category: expCategory,
          amount: Math.round(parsedAmount * 100) / 100,
          date: expDate || new Date().toISOString().slice(0, 10),
          paymentMethod: expMethod,
          referenceNumber: expRef.trim().slice(0, 80) || undefined,
          note: expNote.trim().slice(0, 500) || undefined,
        });
        toast.success('تم تحديث قيد المصروف بنجاح');
      } else {
        addWorkshopExpense(shopId, {
          title: expTitle.trim().slice(0, 160),
          category: expCategory,
          amount: Math.round(parsedAmount * 100) / 100,
          date: expDate || new Date().toISOString().slice(0, 10),
          paymentMethod: expMethod,
          referenceNumber: expRef.trim().slice(0, 80) || undefined,
          note: expNote.trim().slice(0, 500) || undefined,
          recordedBy: (currentUser?.name || 'إدارة المشغل').slice(0, 100),
        });
        toast.success('تم تسجيل المصروف بنجاح');
      }
      resetExpenseForm();
      setIsExpenseFormOpen(false);
      setLedgerTab('expenses');
    } finally {
      setIsSavingExpense(false);
    }
  };

  const handleSaveSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingSalary) return;
    const cleanName = salaryEmployeeName.trim();
    if (!cleanName) {
      setSalaryError('يرجى كتابة اسم الخياط أو الموظف أو اختياره من الطاقم.');
      return;
    }
    const baseVal = Math.max(0, parseFlexibleNumber(salaryBaseAmount) || 0);
    if (baseVal <= 0 || Number.isNaN(computedNetSalary) || computedNetSalary <= 0) {
      setSalaryError('يرجى إدخال راتب أساسي صحيح بحيث يكون الصافي أكبر من الصفر.');
      return;
    }
    setSalaryError('');
    setIsSavingSalary(true);
    try {
      const shopId = resolvedShop?.id || 'default-shop';
      const monthLabel = formatSalaryMonthLabel(salaryMonth);
      const title = `راتب: ${cleanName}${monthLabel ? ` (${monthLabel})` : ''}`.slice(0, 160);

      const bonusVal = Math.max(0, parseFlexibleNumber(salaryBonus) || 0);
      const deductionVal = Math.max(0, parseFlexibleNumber(salaryDeduction) || 0);
      const breakdownParts = [`[${salaryRole.trim() || 'خياط'}] أساسي: ${baseVal}`];
      if (bonusVal > 0) breakdownParts.push(`+ بدلات: ${bonusVal}`);
      if (deductionVal > 0) breakdownParts.push(`- خصم: ${deductionVal}`);
      const composedNote = [breakdownParts.join(' '), salaryNote.trim()]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 500);

      if (editingSalaryId) {
        updateWorkshopExpense(shopId, editingSalaryId, {
          title,
          category: 'salaries',
          amount: computedNetSalary,
          date: salaryDate || new Date().toISOString().slice(0, 10),
          paymentMethod: salaryMethod,
          referenceNumber: salaryRef.trim().slice(0, 80) || undefined,
          note: composedNote || undefined,
        });
        toast.success(`تم تحديث راتب ${cleanName} بنجاح`);
      } else {
        addWorkshopExpense(shopId, {
          title,
          category: 'salaries',
          amount: computedNetSalary,
          date: salaryDate || new Date().toISOString().slice(0, 10),
          paymentMethod: salaryMethod,
          referenceNumber: salaryRef.trim().slice(0, 80) || undefined,
          note: composedNote || undefined,
          recordedBy: (currentUser?.name || 'إدارة المشغل').slice(0, 100),
        });
        toast.success(`تم إضافة راتب ${cleanName} (${computedNetSalary.toLocaleString('en-US')} ${currencySymbol}) بنجاح`);
      }

      resetSalaryForm();
      setIsSalaryModalOpen(false);
      setLedgerTab('salaries');
    } finally {
      setIsSavingSalary(false);
    }
  };

  const handleDeleteExpense = (id: string) => {
    deleteWorkshopExpense(resolvedShop?.id || 'default-shop', id);
    if (editingExpenseId === id) {
      resetExpenseForm();
      setIsExpenseFormOpen(false);
    }
    if (editingSalaryId === id) {
      resetSalaryForm();
      setIsSalaryModalOpen(false);
    }
    toast.info('تم حذف القيد من السجل');
  };

  const handleSendDebtWhatsApp = (order: Order, remaining: number) => {
    if (!order.clientPhone?.trim()) {
      toast.error('لا يوجد رقم جوال مسجل لهذا العميل');
      return;
    }
    const shopTitle = resolvedShop?.name || 'مشغل الخياطة';
    const message = `السلام عليكم ${order.clientName}،\nنود تذكيركم من ${shopTitle} بخصوص الطلب رقم #${order.orderNumber}.\nالمبلغ المتبقي المستحق: ${remaining.toLocaleString('en-US')} ${currencySymbol}.\nنسعد بخدمتكم دائماً.`;
    const url = getWhatsAppDirectUrl(order.clientPhone, message);
    if (url) {
      openSafeExternalUrl(url);
      toast.success('جاري فتح واتساب لإرسال تذكير السداد...', order.clientName);
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header + Actions */}
      <PageHeader
        icon={<Wallet className="w-5 h-5" />}
        tone="amber"
        title="الحسابات"
        subtitle="متابعة المبيعات والمحصّل والمتبقي عند العملاء والمصروفات ورواتب الخياطين"
        backdropImage={accountingLedgerHeroImg}
        backdropAlt="دفتر الحسابات والفواتير المالية للأتيليه"
        backdropPositionClass="object-[0%_78%]"
        actions={
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 w-full xl:w-auto xl:justify-end min-w-0 max-w-full">
            <Button
              variant="luxury"
              size="md"
              onClick={openAddExpenseModal}
              leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
              className="min-w-0 max-w-full w-full sm:w-auto min-h-[44px] px-3 sm:px-4 atelier-gold-sheen border border-amber-200/50 shadow-lg shadow-black/25"
            >
              <span className="truncate">تسجيل مصروف</span>
            </Button>

            <Button
              variant="outline"
              size="md"
              onClick={openAddSalaryModal}
              leftIcon={<Users className="w-4 h-4 text-[#F4BC78]" />}
              className="atelier-royal-header-glass-btn min-w-0 max-w-full w-full sm:w-auto min-h-[44px] px-3 sm:px-4"
            >
              <span className="truncate">إضافة راتب</span>
            </Button>

            <Button
              variant="outline"
              size="md"
              onClick={() => setIsPrintPreviewOpen(true)}
              leftIcon={<Eye className="w-4 h-4 text-[#F4BC78]" />}
              className="atelier-royal-header-glass-btn min-w-0 max-w-full w-full sm:w-auto min-h-[44px] px-3 sm:px-4"
            >
              <span className="sm:hidden truncate">تقرير A4</span>
              <span className="hidden sm:inline truncate">معاينة وطباعة A4</span>
            </Button>

            <div className="relative min-w-0 w-full sm:w-auto" ref={exportMenuRef}>
              <Button
                variant="outline"
                size="md"
                onClick={() => setIsExportMenuOpen((v) => !v)}
                leftIcon={<MoreHorizontal className="w-4 h-4 text-[#F4BC78]" />}
                aria-expanded={isExportMenuOpen}
                aria-label="المزيد من الأدوات"
                className="atelier-royal-header-glass-btn min-w-0 max-w-full w-full sm:w-auto min-h-[44px] px-3 sm:px-4"
              >
                <span className="truncate">المزيد</span>
              </Button>

              {isExportMenuOpen &&
                exportMenuPos &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={exportDropdownRef}
                    dir="rtl"
                    role="menu"
                    aria-label="أدوات تصدير الحسابات"
                    style={{
                      position: 'fixed',
                      top: exportMenuPos.top,
                      left: exportMenuPos.left,
                      maxHeight: exportMenuPos.maxHeight,
                    }}
                    className="w-68 max-w-[calc(100vw-24px)] z-[140] overflow-y-auto overscroll-contain bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] shadow-[0_20px_48px_-12px_rgba(20,30,38,0.45)] dark:shadow-[0_20px_48px_-10px_rgba(0,0,0,0.78)] p-1.5 text-xs space-y-1 animate-in fade-in"
                    onClick={() => setIsExportMenuOpen(false)}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setIsPrintPreviewOpen(true)}
                      className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-bold flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
                    >
                      <Eye className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
                      <span>معاينة التقرير الرسمي (A4 / PDF)</span>
                    </button>

                    {canExportData && (
                      <>
                        <div className="my-1 border-t border-[#DECDA6] dark:border-[#345E67]" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            exportWorkshopReportExcelXls(exportPayload);
                            toast.success('تم تحميل تقرير Excel المنسّق (.xls)', 'بجداول عربية وإجماليات جاهزة');
                          }}
                          className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#E6ECEF]/50 dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-bold flex items-center justify-between cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-[#217860] dark:text-[#5CD1B0]" />
                            <span>تقرير Excel منسّق شامل</span>
                          </span>
                          <span className="text-xs font-mono text-[#264B53] dark:text-[#A9B7C0]">.xls</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            exportWorkshopReportHtml(exportPayload);
                            toast.success('تم تحميل التقرير التفاعلي للجوال (HTML)');
                          }}
                          className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-medium flex items-center justify-between cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <FileCode2 className="w-4 h-4 text-[#E08A3C]" />
                            <span>تقرير ويب تفاعلي فاخر</span>
                          </span>
                          <span className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0]">.html</span>
                        </button>

                        <div className="my-1 border-t border-[#DECDA6] dark:border-[#345E67]" />

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            exportPaymentVouchersCSV(filteredOrders, resolvedShop?.name);
                            toast.success('تم تصدير سندات القبض');
                          }}
                          className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-medium flex items-center justify-between cursor-pointer"
                        >
                          <span>تصدير سندات القبض</span>
                          <span className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0]">.csv</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            exportReceivablesDetailedCSV(filteredOrders, resolvedShop?.name);
                            toast.success('تم تصدير كشف المتبقي عند العملاء');
                          }}
                          className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-medium flex items-center justify-between cursor-pointer"
                        >
                          <span>تصدير المتبقي عند العملاء</span>
                          <span className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0]">.csv</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            exportExpensesDetailedCSV(filteredExpenses, resolvedShop?.name);
                            toast.success('تم تصدير دفتر المصروفات');
                          }}
                          className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-medium flex items-center justify-between cursor-pointer"
                        >
                          <span>تصدير المصروفات</span>
                          <span className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0]">.csv</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            exportOrdersDetailedCSV(filteredOrders, resolvedShop?.name);
                            toast.success('تم تصدير كشف الطلبات والمبيعات');
                          }}
                          className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-medium flex items-center justify-between cursor-pointer"
                        >
                          <span>تصدير كشف الطلبات</span>
                          <span className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0]">.csv</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            exportWorkshopReportJson(exportPayload);
                            toast.success('تم تصدير أرشيف البيانات JSON');
                          }}
                          className="w-full text-right px-3 py-2 min-h-[44px] rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] text-[#1E2B33] dark:text-[#F2F4F5] font-medium flex items-center justify-between cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <Braces className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E]" />
                            <span>أرشيف بيانات محاسبي</span>
                          </span>
                          <span className="text-xs font-mono text-[#6F6046] dark:text-[#A9B7C0]">.json</span>
                        </button>
                      </>
                    )}
                  </div>,
                  document.body
                )}
            </div>
          </div>
        }
        bottomSlot={
          <div className="space-y-3 pt-3 border-t border-white/15">
            {headerModeTabs && (
              <div className="pb-3 border-b border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                {headerModeTabs}
                <span className="text-xs text-[#E6DDD0]/90 font-medium hidden sm:inline">
                  ملخص سريع لحسابات المشغل
                </span>
              </div>
            )}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#F5EBD6]">
                <Calendar className="w-4 h-4 text-[#F0A85E] shrink-0" />
                <span className="font-bold">الفترة:</span>
                <span className="text-[#DCE5EC]">{periodLabel}</span>
              </div>

              <SegmentedTabs
                size="sm"
                items={ACCOUNTS_PERIOD_PRESETS.map((p) => ({ id: p.id, label: p.label }))}
                value={periodPreset}
                onChange={(val) => setPeriodPreset(val)}
              />
            </div>

            {periodPreset === 'custom' && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-2 font-bold text-[#F5EBD6]">
                  <span>من:</span>
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="kh-input py-1.5 text-xs"
                  />
                </label>
                <label className="flex items-center gap-2 font-bold text-[#F5EBD6]">
                  <span>إلى:</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="kh-input py-1.5 text-xs"
                  />
                </label>
              </div>
            )}
          </div>
        }
      />

      {/* Single Calm Summary Strip: Sales, Collected, Remaining + Gold Scale Watermark & Ratio Bar */}
      <div className="relative space-y-2.5">
        <div className="relative">
          <StatStrip
            items={[
              {
                label: 'المبيعات',
                value: (
                  <MoneyDisplay
                    amount={snapshot.totalSales}
                    amountClassName="text-xl sm:text-2xl font-black leading-[1.2]"
                    unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                  />
                ),
                tone: 'default',
              },
              {
                label: 'المحصّل',
                value: (
                  <MoneyDisplay
                    amount={snapshot.totalCollected}
                    amountClassName="text-xl sm:text-2xl font-black leading-[1.2]"
                    unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                  />
                ),
                tone: 'emerald',
              },
              {
                label: 'المتبقي',
                value: (
                  <MoneyDisplay
                    amount={snapshot.totalReceivables}
                    amountClassName="text-xl sm:text-2xl font-black leading-[1.2]"
                    unitClassName="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]"
                  />
                ),
                tone: snapshot.totalReceivables > 0 ? 'amber' : 'default',
              },
            ]}
          />
        </div>

        {/* Collected vs Remaining Visual Ratio Bar */}
        {(() => {
          const collectedPct =
            snapshot.totalSales > 0
              ? Math.min(100, Math.round((snapshot.totalCollected / snapshot.totalSales) * 100))
              : 100;
          return (
            <div className="atelier-luxe-frame relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#FFFEFB] to-[#FAF1DF] dark:from-[#244951] dark:to-[#1A353D] border border-[#DECDA6] dark:border-[#345E67] px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-extrabold text-[#6F6046] dark:text-[#C5D2D8] whitespace-nowrap">
                  نسبة التحصيل
                </span>
                <span className="text-xs font-black text-[#1E2B33] dark:text-[#F4BC78] tabular-nums whitespace-nowrap">
                  <bdi dir="ltr">{collectedPct}%</bdi>
                </span>
              </div>
              <div className="flex-1 max-w-2xl h-2.5 rounded-full bg-[#EFE0C2] dark:bg-[#122027] shadow-[inset_0_1px_2px_rgba(20,30,38,0.12)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#1E2B33] via-[#2A555F] to-[#E69342] shadow-[0_0_10px_rgba(224,138,60,0.35)] transition-all duration-300"
                  style={{ width: `${collectedPct}%` }}
                />
              </div>
            </div>
          );
        })()}
      </div>

      {/* Financial Ledger Tabs + Search & Filter */}
      <SectionCard padding="md" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Segmented Tabs */}
          <SegmentedTabs
            size="sm"
            value={ledgerTab}
            onChange={(val) => {
              setLedgerTab(val);
              setShowAllRows(false);
            }}
            items={[
              { id: 'payments', label: 'سندات القبض' },
              { id: 'receivables', label: 'المتبقي عند العملاء' },
              { id: 'expenses', label: 'المصروفات' },
              { id: 'salaries', label: 'رواتب الخياطين' },
            ]}
          />

          {/* Search & Method/Category Filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[180px] sm:w-56">
              <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالعميل أو الرقم أو البيان..."
                className="kh-input w-full min-h-[44px] pr-9 pl-3 text-xs sm:text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>

            {ledgerTab === 'payments' && (
              <Select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value as any)}
                className="kh-input text-xs font-semibold sm:w-auto min-w-[140px]"
              >
                <option value="all">كل طرق الدفع</option>
                <option value="cash">نقداً (كاش)</option>
                <option value="card">بطاقة / مدى</option>
                <option value="transfer">تحويل بنكي</option>
                <option value="installments">أقساط</option>
              </Select>
            )}

            {ledgerTab === 'expenses' && (
              <Select
                value={expenseCategoryFilter}
                onChange={(e) => setExpenseCategoryFilter(e.target.value as any)}
                className="kh-input text-xs font-semibold sm:w-auto min-w-[145px]"
              >
                <option value="all">كل التصنيفات</option>
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </div>
        </div>

        {/* 1. PAYMENTS LEDGER */}
        {ledgerTab === 'payments' && (
          <>
            {visiblePayments.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {visiblePayments.map((p) => (
                    <div
                      key={p.id}
                      className="atelier-luxe-frame atelier-card-interactive rounded-xl border border-[#DDD0B8] dark:border-[#345E67] bg-gradient-to-b from-[#FFFEFB] to-[#F8EEDB] dark:from-[#1B343D] dark:to-[#13252C] p-3.5 flex flex-col justify-between gap-3 hover:border-[#E08A3C]/70 dark:hover:border-[#F0A85E]/55 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-black text-sm text-stone-900 dark:text-stone-100 truncate">
                            {p.clientName}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-stone-500 dark:text-[#A9B7C0] tabular-nums">
                            <span>سند: {p.voucherNumber}</span>
                            <span>·</span>
                            <span className="font-bold text-stone-700 dark:text-stone-300">#{p.orderNumber}</span>
                          </div>
                        </div>
                        <div className="text-left shrink-0 font-black text-sm text-emerald-700 dark:text-emerald-400 tabular-nums">
                          +{formatNumber(p.amount)}{' '}
                          <span className="text-[11px] font-bold">{currencySymbol}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[#E5DAC4]/80 dark:border-[#263B45]">
                        <div className="flex items-center gap-2 text-stone-600 dark:text-[#B3C2CB]">
                          <span className="font-semibold text-stone-700 dark:text-[#F2F4F5]">
                            {normalizePaymentMethodLabel(p.paymentMethod)}
                          </span>
                          <span className="text-[11px] font-mono text-stone-500 dark:text-[#A9B7C0] tabular-nums">
                            {p.date}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {onOpenPaymentVoucher && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onOpenPaymentVoucher(p.order, p.paymentRecord)}
                              leftIcon={<Eye className="w-3.5 h-3.5" />}
                              className="text-amber-800 dark:text-amber-300"
                            >
                              السند
                            </Button>
                          )}
                          {onOpenOrder && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onOpenOrder(p.order)}
                            >
                              الطلب
                            </Button>
                          )}
                        </div>
                      </div>

                      {p.note && (
                        <div className="text-[11px] text-stone-600 dark:text-[#A9B7C0] truncate" title={p.note}>
                          {p.note}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {!showAllRows && enrichedPayments.length > 20 && (
                  <div className="pt-2 text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAllRows(true)}
                    >
                      عرض جميع السندات ({enrichedPayments.length})
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                icon={<Receipt className="w-6 h-6" />}
                title="لا توجد حركات سداد"
                description="لا توجد حركات سداد مطابقة لمعايير التصفية الحالية."
              />
            )}
          </>
        )}

        {/* 2. RECEIVABLES LEDGER */}
        {ledgerTab === 'receivables' && (
          <>
            {visibleReceivables.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {visibleReceivables.map(({ order, totalPrice, totalPaid, remainingPrice }) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-[#DDD0B8] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-3.5 flex flex-col justify-between gap-3 hover:border-amber-500/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-sm text-stone-900 dark:text-stone-100 truncate">
                            {order.clientName}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0] tabular-nums shrink-0">
                            #{order.orderNumber}
                          </span>
                        </div>
                        {order.clientPhone && (
                          <div className="font-mono text-[11px] text-stone-500 dark:text-[#A9B7C0] tabular-nums mt-0.5 text-right" dir="ltr">
                            {order.clientPhone}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-stone-600 dark:text-[#B3C2CB] tabular-nums shrink-0">
                        {order.deliveryDate || '—'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#EFE6D2]/70 dark:bg-[#244951] p-2 text-center tabular-nums">
                      <div>
                        <div className="text-[10px] text-stone-500 dark:text-[#A9B7C0]">الإجمالي</div>
                        <div className="text-xs font-bold text-stone-900 dark:text-white">
                          {formatNumber(totalPrice)} {currencySymbol}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 dark:text-[#A9B7C0]">المدفوع</div>
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          {formatNumber(totalPaid)} {currencySymbol}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-stone-500 dark:text-[#A9B7C0]">المتبقي</div>
                        <div className="text-xs font-black text-amber-700 dark:text-amber-400">
                          {formatNumber(remainingPrice)} {currencySymbol}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#E5DAC4]/80 dark:border-[#263B45]">
                      {canSendWhatsapp && order.clientPhone && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSendDebtWhatsApp(order, remainingPrice)}
                          leftIcon={<MessageCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                          className="text-emerald-800 dark:text-emerald-300"
                        >
                          تذكير
                        </Button>
                      )}
                      {onOpenOrder && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => onOpenOrder(order)}
                        >
                          تحصيل
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Check className="w-6 h-6 text-emerald-600" />}
                title="لا توجد مبالغ متبقية"
                description="ممتاز! جميع الطلبات في هذه الفترة مسددة بالكامل."
              />
            )}
          </>
        )}

        {/* 3. OPERATIONAL EXPENSES LEDGER */}
        {ledgerTab === 'expenses' && (
          <>
            {visibleExpenses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {visibleExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-xl border border-[#DDD0B8] dark:border-[#345E67] bg-[#FBF3E2] dark:bg-[#141E26] p-3.5 flex flex-col justify-between gap-2.5 hover:border-amber-500/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-black text-sm text-stone-900 dark:text-stone-100 truncate">{exp.title}</div>
                        <div className="text-[11px] text-stone-600 dark:text-[#B3C2CB] mt-0.5">
                          {EXPENSE_CATEGORY_LABELS[exp.category]} · {EXPENSE_PAYMENT_METHOD_LABELS[exp.paymentMethod]}
                        </div>
                      </div>
                      <div className="font-black text-sm text-rose-700 dark:text-rose-400 tabular-nums shrink-0">
                        -{formatNumber(exp.amount)}{' '}
                        <span className="text-[11px] font-bold">{currencySymbol}</span>
                      </div>
                    </div>

                    {(exp.note || exp.referenceNumber) && (
                      <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0] truncate" title={exp.note || exp.referenceNumber}>
                        {exp.referenceNumber ? `المرجع: ${exp.referenceNumber}` : ''}
                        {exp.referenceNumber && exp.note ? ' · ' : ''}
                        {exp.note || ''}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5DAC4]/80 dark:border-[#263B45]">
                      <span className="text-[11px] font-mono text-stone-600 dark:text-[#A9B7C0] tabular-nums">
                        {exp.date}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditExpense(exp)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-500 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 cursor-pointer transition-colors"
                          title="تعديل المصروف"
                          aria-label="تعديل المصروف"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteExpense(exp)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer transition-colors"
                          title="حذف المصروف"
                          aria-label="حذف المصروف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Wallet className="w-6 h-6" />}
                title="لا توجد مصروفات مسجلة في هذه الفترة"
                description="سجّل مصروفات المشغل اليومية مثل الإيجار أو الخيوط والصيانة."
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={openAddExpenseModal}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                  >
                    تسجيل أول مصروف
                  </Button>
                }
              />
            )}
          </>
        )}

        {/* 4. SALARIES & PAYROLL LEDGER */}
        {ledgerTab === 'salaries' && (
          <>
            {salaryExpenses.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-600 dark:text-[#B3C2CB]">
                <span className="flex items-center gap-2 font-bold">
                  <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>إجمالي الرواتب في الفترة:</span>
                  <strong className="text-sm font-black tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatNumber(totalSalariesAmount)} {currencySymbol}
                  </strong>
                </span>
              </div>
            )}

            {visibleSalaries.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {visibleSalaries.map((exp) => (
                  <div
                    key={exp.id}
                    className="atelier-luxe-frame atelier-card-interactive rounded-xl border border-[#DDD0B8] dark:border-[#345E67] bg-gradient-to-b from-[#FFFEFB] to-[#F8EEDB] dark:from-[#1B343D] dark:to-[#13252C] p-3.5 flex flex-col justify-between gap-2.5 hover:border-[#E08A3C]/70 dark:hover:border-[#F0A85E]/55 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-black text-sm text-stone-900 dark:text-stone-100 truncate">{exp.title}</div>
                        <div className="text-[11px] text-stone-600 dark:text-[#B3C2CB] mt-0.5">
                          {EXPENSE_PAYMENT_METHOD_LABELS[exp.paymentMethod]}
                        </div>
                      </div>
                      <div className="font-black text-sm text-rose-700 dark:text-rose-400 tabular-nums shrink-0">
                        -{formatNumber(exp.amount)}{' '}
                        <span className="text-[11px] font-bold">{currencySymbol}</span>
                      </div>
                    </div>

                    {(exp.note || exp.referenceNumber) && (
                      <div className="text-[11px] text-stone-500 dark:text-[#A9B7C0] truncate" title={exp.note || exp.referenceNumber}>
                        {exp.referenceNumber ? `المرجع: ${exp.referenceNumber}` : ''}
                        {exp.referenceNumber && exp.note ? ' · ' : ''}
                        {exp.note || ''}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5DAC4]/80 dark:border-[#263B45]">
                      <span className="text-[11px] font-mono text-stone-600 dark:text-[#A9B7C0] tabular-nums">
                        {exp.date}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditSalary(exp)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-500 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 cursor-pointer transition-colors"
                          title="تعديل الراتب"
                          aria-label="تعديل الراتب"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteExpense(exp)}
                          className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer transition-colors"
                          title="حذف الراتب"
                          aria-label="حذف الراتب"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Users className="w-6 h-6" />}
                title="لا توجد رواتب مسجلة في هذه الفترة"
                description="أضف رواتب الخياطين والموظفين لمتابعتها واحتسابها تلقائياً ضمن صافي التدفق النقدي."
                action={
                  <Button
                    variant="success"
                    size="sm"
                    onClick={openAddSalaryModal}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                  >
                    إضافة أول راتب
                  </Button>
                }
              />
            )}
          </>
        )}
      </SectionCard>

      {/* Add / Edit Operational Expense Modal */}
      <ModalShell
        isOpen={isExpenseFormOpen}
        onClose={() => {
          setExpError('');
          setIsExpenseFormOpen(false);
        }}
        title={editingExpenseId ? 'تعديل مصروف' : 'تسجيل مصروف'}
        subtitle="الأساسيات أولاً والتفاصيل الإضافية اختيارية"
        icon={<Receipt className="w-5 h-5" />}
        headerTone="amber"
        size="lg"
        portal
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="md"
              disabled={isSavingExpense}
              onClick={() => {
                resetExpenseForm();
                setIsExpenseFormOpen(false);
              }}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-expense-modal-form"
              variant="primary"
              size="md"
              loading={isSavingExpense}
              disabled={isSavingExpense}
              leftIcon={<Check className="w-4 h-4" />}
            >
              {editingExpenseId ? 'حفظ التعديلات' : 'حفظ المصروف'}
            </Button>
          </div>
        }
      >
        <form id="kh-expense-modal-form" onSubmit={handleSaveExpense} noValidate className="space-y-4">
          {expError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{expError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">
                بيان المصروف <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                autoFocus
                maxLength={160}
                value={expTitle}
                onChange={(e) => {
                  setExpTitle(e.target.value);
                  if (expError) setExpError('');
                }}
                placeholder="مثال: فاتورة كهرباء / شراء خيوط وكلف"
                className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">
                المبلغ ({currencySymbol}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={expAmount}
                onChange={(e) => {
                  setExpAmount(e.target.value);
                  if (expError) setExpError('');
                }}
                placeholder="0.00"
                className="kh-input w-full min-h-[44px] text-base tabular-nums font-black focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">التصنيف</label>
              <Select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                className="kh-input w-full min-h-[44px] text-sm"
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">طريقة الدفع</label>
              <Select
                value={expMethod}
                onChange={(e) => setExpMethod(e.target.value as ExpensePaymentMethod)}
                className="kh-input w-full min-h-[44px] text-sm"
              >
                {Object.entries(EXPENSE_PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowExpOptional((v) => !v)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[42px] rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-stone-700 dark:text-[#F2F4F5] hover:bg-[#ECE2CE]/60 dark:hover:bg-[#233742]/60 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
          >
            <span>تفاصيل إضافية (اختياري)</span>
            {showExpOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showExpOptional && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs pt-1">
              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">تاريخ الصرف</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">رقم فاتورة / مرجع</label>
                <input
                  type="text"
                  maxLength={80}
                  value={expRef}
                  onChange={(e) => setExpRef(e.target.value)}
                  placeholder="مثال: INV-104"
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">ملاحظات</label>
                <input
                  type="text"
                  maxLength={500}
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder="تفاصيل إضافية عن المصروف..."
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>
            </div>
          )}
        </form>
      </ModalShell>

      {/* Add / Edit Staff Salary Modal */}
      <ModalShell
        isOpen={isSalaryModalOpen}
        onClose={() => {
          setSalaryError('');
          setIsSalaryModalOpen(false);
        }}
        title={editingSalaryId ? 'تعديل راتب' : 'إضافة راتب خياط / موظف'}
        subtitle="الأساسيات أولاً مع إمكانية إضافة البدلات أو الخصم عند الحاجة"
        icon={<Users className="w-5 h-5" />}
        headerTone="emerald"
        size="lg"
        portal
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="text-xs font-bold text-stone-700 dark:text-stone-200">
              صافي الراتب:{' '}
              <span className="text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                {computedNetSalary > 0 ? formatNumber(computedNetSalary) : '0'} {currencySymbol}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="ghost"
                size="md"
                disabled={isSavingSalary}
                onClick={() => {
                  resetSalaryForm();
                  setIsSalaryModalOpen(false);
                }}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                form="kh-salary-modal-form"
                variant="success"
                size="md"
                loading={isSavingSalary}
                disabled={isSavingSalary}
                leftIcon={<Check className="w-4 h-4" />}
              >
                {editingSalaryId ? 'حفظ التعديلات' : 'حفظ الراتب'}
              </Button>
            </div>
          </div>
        }
      >
        <form id="kh-salary-modal-form" onSubmit={handleSaveSalary} noValidate className="space-y-4">
          {salaryError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{salaryError}</span>
            </div>
          )}

          {staffAccounts.length > 0 && (
            <div className="p-3 rounded-xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DDD0B8] dark:border-[#345E67] space-y-2">
              <div className="text-[11px] font-bold text-stone-600 dark:text-[#A9B7C0]">
                اختيار سريع من طاقم المشغل:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {staffAccounts.map((staff) => {
                  const roleLabel =
                    staff.role === 'tailor'
                      ? 'خياط'
                      : staff.role === 'receptionist'
                      ? 'استقبال'
                      : 'إدارة';
                  const isSelected = salaryEmployeeName.trim() === staff.name.trim();
                  return (
                    <button
                      key={staff.id}
                      type="button"
                      onClick={() => {
                        setSalaryEmployeeName(staff.name);
                        setSalaryRole(roleLabel);
                        if (salaryError) setSalaryError('');
                      }}
                      className={`px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-bold border transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-[#FFFCF5] dark:bg-[#244951] text-stone-700 dark:text-stone-200 border-[#D1BC8E] dark:border-[#345E67] hover:border-emerald-400'
                      }`}
                    >
                      {staff.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">
                اسم الموظف / الخياط <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                autoFocus
                maxLength={100}
                value={salaryEmployeeName}
                onChange={(e) => {
                  setSalaryEmployeeName(e.target.value);
                  if (salaryError) setSalaryError('');
                }}
                placeholder="اكتب الاسم أو اختر من الطاقم"
                className="kh-input w-full min-h-[44px] text-sm focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">
                الراتب الأساسي ({currencySymbol}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={salaryBaseAmount}
                onChange={(e) => {
                  setSalaryBaseAmount(e.target.value);
                  if (salaryError) setSalaryError('');
                }}
                placeholder="0.00"
                className="kh-input w-full min-h-[44px] text-base tabular-nums font-black focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">راتب شهر</label>
              <input
                type="month"
                value={salaryMonth}
                onChange={(e) => setSalaryMonth(e.target.value)}
                className="kh-input w-full min-h-[44px] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-200 block">طريقة الصرف</label>
              <Select
                value={salaryMethod}
                onChange={(e) => setSalaryMethod(e.target.value as ExpensePaymentMethod)}
                className="kh-input w-full min-h-[44px] text-sm"
              >
                {Object.entries(EXPENSE_PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSalaryOptional((v) => !v)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[42px] rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-stone-700 dark:text-[#F2F4F5] hover:bg-[#ECE2CE]/60 dark:hover:bg-[#233742]/60 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
          >
            <span>بدلات، خصم، وتفاصيل إضافية (اختياري)</span>
            {showSalaryOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showSalaryOptional && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs pt-1">
              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">المسمى / الوظيفة</label>
                <Select
                  value={salaryRole}
                  onChange={(e) => setSalaryRole(e.target.value)}
                  className="kh-input w-full min-h-[44px] text-sm"
                >
                  <option value="خياط">خياط</option>
                  <option value="قصاص">قصاص</option>
                  <option value="استقبال">موظف استقبال</option>
                  <option value="مشرف">مشرف / مدير</option>
                  <option value="عامل">عامل / خدمات</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">بدلات / حوافز ({currencySymbol})</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={salaryBonus}
                  onChange={(e) => setSalaryBonus(e.target.value)}
                  placeholder="0.00"
                  className="kh-input w-full min-h-[44px] text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">خصم / سلفة ({currencySymbol})</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={salaryDeduction}
                  onChange={(e) => setSalaryDeduction(e.target.value)}
                  placeholder="0.00"
                  className="kh-input w-full min-h-[44px] text-sm tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">تاريخ الصرف</label>
                <input
                  type="date"
                  value={salaryDate}
                  onChange={(e) => setSalaryDate(e.target.value)}
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">رقم الحوالة / الإيصال</label>
                <input
                  type="text"
                  maxLength={80}
                  value={salaryRef}
                  onChange={(e) => setSalaryRef(e.target.value)}
                  placeholder="اختياري"
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 space-y-1.5">
                <label className="font-bold text-stone-700 dark:text-stone-200 block">ملاحظات</label>
                <input
                  type="text"
                  maxLength={300}
                  value={salaryNote}
                  onChange={(e) => setSalaryNote(e.target.value)}
                  placeholder="ملاحظات إضافية عن الراتب أو السلفة..."
                  className="kh-input w-full min-h-[44px] text-sm"
                />
              </div>
            </div>
          )}
        </form>
      </ModalShell>

      <ConfirmDialogModal
        isOpen={Boolean(pendingDeleteExpense)}
        title={pendingDeleteExpense?.category === 'salaries' ? 'حذف قيد الراتب' : 'حذف قيد المصروف'}
        description={
          pendingDeleteExpense
            ? `سيُحذف قيد «${pendingDeleteExpense.title}» بمبلغ ${pendingDeleteExpense.amount.toLocaleString('en-US')} ${currencySymbol} نهائياً وسيُحدّث صافي الحسابات.`
            : ''
        }
        confirmLabel="حذف القيد"
        cancelLabel="تراجع"
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteExpense) {
            handleDeleteExpense(pendingDeleteExpense.id);
          }
          setPendingDeleteExpense(null);
        }}
        onCancel={() => setPendingDeleteExpense(null)}
      />

      {/* A4 Print Preview & Multi-Format Export Studio Modal */}
      {isPrintPreviewOpen && (
        <React.Suspense fallback={null}>
          <LazyReportPrintPreviewModal
            isOpen={isPrintPreviewOpen}
            onClose={() => setIsPrintPreviewOpen(false)}
            payload={exportPayload}
            defaultSections={{
              summaryAndMethods: true,
              ordersList: true,
              paymentsLedger: true,
              receivablesList: true,
              expensesLedger: filteredExpenses.length > 0,
              inventorySummary: false,
            }}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export const ThobeAccountsSection = React.memo(ThobeAccountsSectionComponent);

// -------------------------------------------------------------
// 2. قسم التقارير والإحصائيات الموحد (Workshop Reports Section)
// -------------------------------------------------------------
interface ThobeReportsSectionProps {
  orders: Order[];
  fabrics?: InventoryFabric[];
  clients?: Client[];
  shop?: TailorShop;
  workshopType?: WorkshopType;
  currentUser?: User | null;
  onOpenOrder?: (order: Order) => void;
  onOpenClient?: (client: Client) => void;
  onOpenPaymentVoucher?: (order: Order, paymentRecord?: OrderPaymentRecord | null) => void;
  onNavigateTab?: (tab: string) => void;
}

const ThobeReportsSectionComponent: React.FC<ThobeReportsSectionProps> = ({ 
  orders, 
  fabrics = [],
  clients = [],
  shop,
  workshopType = 'thobe',
  currentUser,
  onOpenOrder,
  onOpenClient,
  onOpenPaymentVoucher,
  onNavigateTab
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'reports' | 'accounts'>('reports');

  const modeSwitcherTabs = (
    <div id="guide-reports-subtabs" className="inline-flex max-w-full">
      <SegmentedTabs
        value={activeSubTab}
        onChange={setActiveSubTab}
        items={[
          {
            id: 'reports',
            label: 'تقارير الأداء والتفصيل',
            icon: <BarChart3 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
          },
          {
            id: 'accounts',
            label: 'الحسابات والمالية',
            icon: <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
          },
        ]}
      />
    </div>
  );

  return (
    <div className="space-y-6">
      {activeSubTab === 'reports' ? (
        <React.Suspense fallback={
          <div className="w-full min-h-[260px] bg-[#FFFCF5] dark:bg-[#244951] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] p-8 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-center">
              <GhurzahStitchSpinner size="md" />
              <span className="text-xs font-bold text-[#7A6B50] dark:text-[#A9B7C0]">جاري تجهيز مركز التقارير...</span>
            </div>
          </div>
        }>
          <LazyWorkshopReportsCenter
            workshopType={workshopType}
            orders={orders}
            fabrics={fabrics}
            clients={clients}
            shop={shop}
            onOpenOrder={onOpenOrder}
            onOpenClient={onOpenClient}
            onNavigateTab={onNavigateTab}
            headerModeTabs={modeSwitcherTabs}
          />
        </React.Suspense>
      ) : (
        <ThobeAccountsSection 
          orders={orders}
          workshopType={workshopType}
          shop={shop}
          currentUser={currentUser}
          onOpenOrder={onOpenOrder}
          onOpenPaymentVoucher={onOpenPaymentVoucher}
          headerModeTabs={modeSwitcherTabs}
        />
      )}
    </div>
  );
};

export const ThobeReportsSection = React.memo(ThobeReportsSectionComponent);

// -------------------------------------------------------------
// 3. قسم الإعدادات الموحد (Workshop Settings Section)
// -------------------------------------------------------------
interface ThobeSettingsSectionProps {
  shop: TailorShop;
  workshopType?: WorkshopType;
  currentUser?: User | null;
  onOpenShopProfile: () => void;
  onOpenBackup?: () => void;
}

const ThobeSettingsSectionComponent: React.FC<ThobeSettingsSectionProps> = ({
  shop,
  workshopType = 'thobe',
  currentUser,
  onOpenShopProfile,
  onOpenBackup,
}) => {
  // Simple Preferences State
  const [prefs, setPrefs] = useState<WorkshopPreferences>(getWorkshopPreferences());
  const [currency, setCurrency] = useState<CurrencyCode>(getActiveCurrency());
  const [termsText, setTermsText] = useState(prefs.receiptTerms);
  const [termsSaved, setTermsSaved] = useState(false);
  const termsSavedTimerRef = useRef<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(() => isAudioFeedbackEnabled());

  useEffect(() => {
    return subscribeAudioFeedback(setSoundEnabled);
  }, []);

  // Staff Management State (Owner only)
  const isOwner = currentUser?.role === 'owner';
  const staffManagementEnabled = isShopFeatureEnabled(shop, 'staffManagement');
  const canExportData = isShopFeatureEnabled(shop, 'dataExport');
  const planLimits = useMemo(() => getEffectivePlanLimits(shop), [shop]);
  const [staffAccounts, setStaffAccounts] = useState<RegisteredAccount[]>(() =>
    shop?.id ? getWorkshopStaffAccounts(shop.id) : []
  );
  const [resettingPasswordId, setResettingPasswordId] = useState<string | null>(null);
  const [newPasswordDraft, setNewPasswordDraft] = useState('');
  const [deletingStaffId, setDeletingStaffId] = useState<string | null>(null);
  const [staffSyncStatus, setStaffSyncStatus] = useState<'idle' | 'loading' | 'synced' | 'unavailable'>('idle');
  const [showAddStaffForm, setShowAddStaffForm] = useState(false);
  const [isCreatingStaff, setIsCreatingStaff] = useState(false);
  const [staffCreateError, setStaffCreateError] = useState<string | null>(null);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffUsername, setNewStaffUsername] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'tailor' | 'receptionist'>('tailor');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [cloudSyncInfo, setCloudSyncInfo] = useState<CloudSyncInfo>(() => getCloudSyncInfo());
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [googleSyncError, setGoogleSyncError] = useState<string | null>(null);
  const [showTermsEditor, setShowTermsEditor] = useState(false);
  const [showGoogleSetupHelp, setShowGoogleSetupHelp] = useState(false);

  useEffect(() => {
    const unsubAuth = subscribeToFirebaseAuth(setFirebaseUser);
    const unsubSync = subscribeCloudSyncInfo(setCloudSyncInfo);
    return () => {
      unsubAuth();
      unsubSync();
    };
  }, []);

  useEffect(() => {
    if (!shop?.id) return;
    setStaffAccounts(getWorkshopStaffAccounts(shop.id));
    if (isOwner) {
      let cancelled = false;
      setStaffSyncStatus('loading');
      fetchWorkshopUsersFromServer(shop.id)
        .then((srvUsers) => {
          if (cancelled) return;
          if (!srvUsers) {
            setStaffSyncStatus('unavailable');
            return;
          }
          const otherShopUsers = getRegisteredAccounts().filter((a) => a.shopId !== shop.id);
          setRegisteredAccounts([...srvUsers, ...otherShopUsers]);
          setStaffAccounts(srvUsers.filter((a) => a.shopId === shop.id && a.role !== 'owner'));
          setStaffSyncStatus('synced');
        })
        .catch(() => {
          if (!cancelled) setStaffSyncStatus('unavailable');
        });
      return () => {
        cancelled = true;
      };
    }
  }, [shop?.id, isOwner]);

  useEffect(() => {
    const handlePrefs = () => setPrefs(getWorkshopPreferences());
    const handleCurr = () => setCurrency(getActiveCurrency());
    window.addEventListener('workshopPrefsChange', handlePrefs);
    window.addEventListener('currencyChange', handleCurr);
    return () => {
      window.removeEventListener('workshopPrefsChange', handlePrefs);
      window.removeEventListener('currencyChange', handleCurr);
      if (termsSavedTimerRef.current !== null) {
        window.clearTimeout(termsSavedTimerRef.current);
        termsSavedTimerRef.current = null;
      }
    };
  }, []);

  const handleThemeChange = (newTheme: AppTheme) => {
    const updated = saveWorkshopPreferences({ theme: newTheme });
    setPrefs(updated);
    toast.success(
      newTheme === 'dark' 
        ? 'تم تفعيل الوضع الداكن' 
        : newTheme === 'light' 
        ? 'تم تفعيل الوضع الفاتح' 
        : 'تم ضبط المظهر تلقائياً حسب جهازك'
    );
  };

  const handleLargeFontToggle = () => {
    const nextVal = !prefs.largeFont;
    const updated = saveWorkshopPreferences({ largeFont: nextVal });
    setPrefs(updated);
    toast.success(nextVal ? 'تم تكبير خطوط النظام لسهولة القراءة' : 'تم استعادة حجم الخط الافتراضي');
  };

  const handleToggleSound = () => {
    const nextVal = !soundEnabled;
    setAudioFeedbackEnabled(nextVal);
    setSoundEnabled(nextVal);
    if (nextVal) {
      playAtelierSound('cash');
    }
    toast.success(nextVal ? 'تم تفعيل المؤثرات الصوتية' : 'تم إيقاف المؤثرات الصوتية');
  };

  const handleUnitChange = (newUnit: 'inch' | 'cm') => {
    const updated = saveWorkshopPreferences({ measurementUnit: newUnit });
    setPrefs(updated);
    toast.success(newUnit === 'inch' ? 'تم اعتماد القياس بالإنش (البوصة)' : 'تم اعتماد القياس بالسنتيمتر');
  };

  const handleCurrencyChange = (newCurr: CurrencyCode) => {
    setActiveCurrency(newCurr);
    setCurrency(newCurr);
    toast.success(`تم تغيير العملة المعتمدة إلى (${newCurr})`);
  };

  const handleToggleLogo = () => {
    const updated = saveWorkshopPreferences({ printLogo: !prefs.printLogo });
    setPrefs(updated);
    toast.success(updated.printLogo ? 'سيتم طباعة الشعار على السندات' : 'تم تعطيل طباعة الشعار على السندات');
  };

  const handleAlertDaysChange = (days: number) => {
    const updated = saveWorkshopPreferences({ alertDaysBeforeDelivery: days });
    setPrefs(updated);
    toast.success(`تم ضبط التنبيه قبل ${days === 0 ? 'نفس اليوم' : days === 1 ? 'يوم واحد' : `${days} أيام`}`);
  };

  const handleSaveTerms = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = saveWorkshopPreferences({ receiptTerms: termsText.trim() });
    setPrefs(updated);
    setTermsSaved(true);
    toast.success('تم حفظ شروط السندات بنجاح');
    if (termsSavedTimerRef.current !== null) {
      window.clearTimeout(termsSavedTimerRef.current);
    }
    termsSavedTimerRef.current = window.setTimeout(() => {
      termsSavedTimerRef.current = null;
      setTermsSaved(false);
    }, 2500);
  };

  const handleToggleStaffStatus = (accountId: string) => {
    try {
      const updated = toggleWorkshopStaffActive(shop.id, accountId);
      setStaffAccounts(updated);
      toast.success('تم تحديث حالة حساب الموظف');
    } catch (err: any) {
      toast.error(err?.message || 'تعذر تحديث حالة الحساب');
    }
  };

  const handleSaveNewStaffPassword = (accountId: string) => {
    try {
      const updated = updateWorkshopStaffPassword(shop.id, accountId, newPasswordDraft);
      setStaffAccounts(updated);
      setResettingPasswordId(null);
      setNewPasswordDraft('');
      toast.success('تم تحديث كلمة مرور الموظف بنجاح');
    } catch (err: any) {
      toast.error(err?.message || 'تعذر تحديث كلمة المرور');
    }
  };

  const handleDeleteStaff = (accountId: string) => {
    try {
      const updated = deleteWorkshopStaffAccount(shop.id, accountId);
      setStaffAccounts(updated);
      setDeletingStaffId(null);
      toast.info('تم حذف حساب الموظف من المشغل');
    } catch (err: any) {
      toast.error(err?.message || 'تعذر حذف الحساب');
    }
  };

  const handleCreateStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffCreateError(null);
    if (staffSyncStatus !== 'synced') {
      setStaffCreateError('تعذر التحقق من جلسة الخادم حالياً؛ أنشئ الحساب من لوحة الإدارة العليا أو أعد تسجيل الدخول كمالك مشغل أثناء الاتصال بالإنترنت.');
      return;
    }
    const cleanName = newStaffName.trim();
    const cleanUser = newStaffUsername.trim().toLowerCase();
    const cleanPass = newStaffPassword.trim();
    if (!cleanName || !cleanUser || !/^[a-zA-Z0-9_.-]{3,40}$/.test(cleanUser)) {
      setStaffCreateError('أدخل اسماً صحيحاً واسم مستخدم إنجليزي (3 أحرف على الأقل بدون مسافات).');
      return;
    }
    if (cleanPass.length < 6) {
      setStaffCreateError('كلمة المرور يجب أن تكون 6 خانات على الأقل وفق سياسة الأمان.');
      return;
    }
    setIsCreatingStaff(true);
    try {
      const res = await createWorkshopUserOnServer({
        name: cleanName,
        username: cleanUser,
        password: cleanPass,
        phone: newStaffPhone.trim(),
        role: newStaffRole,
        shopId: shop.id,
        shopName: shop.name || 'مشغل غرزة',
      });
      if (!res.success || !res.user) {
        setStaffCreateError(res.error || 'تعذر إنشاء حساب الموظف على الخادم.');
        return;
      }
      const nextAll = [res.user, ...getRegisteredAccounts().filter((a) => a.id !== res.user!.id)];
      setRegisteredAccounts(nextAll);
      setStaffAccounts(nextAll.filter((a) => a.shopId === shop.id && a.role !== 'owner'));
      setNewStaffName('');
      setNewStaffUsername('');
      setNewStaffPhone('');
      setNewStaffPassword('');
      setShowAddStaffForm(false);
      toast.success(`تم إنشاء حساب الموظف (${res.user.name}) بنجاح`);
    } catch (err: any) {
      setStaffCreateError(err?.message || 'حدث خطأ أثناء الاتصال بالخادم.');
    } finally {
      setIsCreatingStaff(false);
    }
  };

  const handleConnectGoogleSync = async () => {
    setGoogleSyncError(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const msg = 'ربط حساب جوجل والمزامنة السحابية يتطلب اتصالاً بالإنترنت — بياناتك محفوظة محلياً بأمان.';
      setGoogleSyncError(msg);
      toast.info(msg);
      return;
    }
    setIsConnectingGoogle(true);
    try {
      const res = await signInWithGooglePopup();
      if (!res.success || !res.user) {
        const errMsg = res.error || 'تعذر ربط حساب جوجل للمزامنة السحابية.';
        setGoogleSyncError(errMsg);
        toast.error(errMsg);
        return;
      }
      setFirebaseUser(res.user);
      setGoogleSyncError(null);
      toast.success(`تم ربط حساب جوجل (${res.user.email || ''}) بنجاح. جاري المزامنة...`);
      await syncWorkshopToCloud(shop.id, { forcePull: true }).catch(() => {});
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleManualCloudSync = async () => {
    setGoogleSyncError(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const msg = 'المزامنة السحابية تتطلب اتصالاً بالإنترنت — جميع تغييراتك محفوظة محلياً وستُزامن فور عودة الاتصال.';
      setGoogleSyncError(msg);
      toast.info(msg);
      return;
    }
    if (!firebaseUser || !firebaseUser.emailVerified) {
      await handleConnectGoogleSync();
      return;
    }
    setIsConnectingGoogle(true);
    try {
      const ok = await syncWorkshopToCloud(shop.id, { forcePull: true });
      if (ok) {
        toast.success('تمت مزامنة بيانات المشغل مع السحابة بنجاح');
      } else {
        const msg = 'تعذر إتمام المزامنة السحابية حالياً. تحقق من قواعد Firestore واتصال الشبكة.';
        setGoogleSyncError(msg);
        toast.error(msg);
      }
    } catch {
      const msg = 'تعذر الاتصال بالسحابة حالياً، التغييرات محفوظة محلياً.';
      setGoogleSyncError(msg);
      toast.error(msg);
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogleSync = async () => {
    await signOutFirebase();
    setGoogleSyncError(null);
    toast.info('تم فصل حساب جوجل عن المزامنة السحابية');
  };

  return (
    <div className="space-y-5 pb-12 select-text max-w-full overflow-x-clip">
      <PageHeader
        icon={<Settings className="w-5 h-5 sm:w-6 sm:h-6" />}
        tone="amber"
        title="الطاقم والإعدادات"
        subtitle="إعدادات واضحة لبيانات المشغل والمظهر والطباعة والتنبيهات والطاقم والمزامنة"
        backdropImage={atelierHeroBgImg}
        backdropAlt="واجهة مشغل الخياطة وإعدادات الطاقم"
      />

      {/* 1. بيانات المشغل */}
      <SectionCard padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Building2 className="w-4.5 h-4.5 text-amber-700 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-[#1E2B33] dark:text-white text-sm sm:text-base">
                بيانات المشغل
              </h3>
              <p className="text-xs text-[#52585D] dark:text-[#A6B6C0] mt-0.5">
                الاسم والمدينة ورقم التواصل الذي يظهر في الفواتير والسندات
              </p>
            </div>
          </div>
          <Button
            id="guide-settings-profile-btn"
            variant="primary"
            size="sm"
            onClick={onOpenShopProfile}
            leftIcon={<Edit3 className="w-3.5 h-3.5" />}
            className="min-h-[42px] w-full sm:w-auto"
          >
            تعديل البيانات
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Golden Storefront Arch framing Shop Logo & Name */}
          <ShopLogoArchFrame
            shopName={shop.name || 'مشغل الخياطة'}
            city={shop.city}
            className="lg:col-span-4"
          />

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs content-center">
            <div className="p-3.5 bg-[#ECE2CE]/75 dark:bg-[#141E26] rounded-xl border border-[#D1BC8E] dark:border-[#345E67]">
              <span className="text-[#52585D] dark:text-[#A9B7C0] block text-[11px]">اسم المشغل</span>
              <span className="font-black text-[#1E2B33] dark:text-white mt-0.5 block break-words">
                {shop.name || 'غير محدد'}
              </span>
            </div>
            <div className="p-3.5 bg-[#ECE2CE]/75 dark:bg-[#141E26] rounded-xl border border-[#D1BC8E] dark:border-[#345E67]">
              <span className="text-[#52585D] dark:text-[#A9B7C0] block text-[11px]">المدينة</span>
              <span className="font-black text-[#1E2B33] dark:text-white mt-0.5 block break-words">
                {shop.city || 'غير محددة'}
              </span>
            </div>
            <div className="p-3.5 bg-[#ECE2CE]/75 dark:bg-[#141E26] rounded-xl border border-[#D1BC8E] dark:border-[#345E67]">
              <span className="text-[#52585D] dark:text-[#A9B7C0] block text-[11px]">الهاتف</span>
              <span className="font-black text-[#1E2B33] dark:text-white mt-0.5 block tabular-nums" dir="ltr">
                {shop.phone || 'غير محدد'}
              </span>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 2. المظهر */}
      <div id="guide-settings-preferences" className="space-y-5">
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Moon className="w-4.5 h-4.5 text-amber-700 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-[#1E2B33] dark:text-white text-sm sm:text-base">
                المظهر
              </h3>
              <p className="text-xs text-[#52585D] dark:text-[#A6B6C0] mt-0.5">
                اختر الوضع المريح للعين وحجم الخط المناسب للعمل اليومي
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
            <OptionTile
              selected={prefs.theme === 'light'}
              tone="amber"
              onClick={() => handleThemeChange('light')}
              className="p-3 sm:p-3.5 rounded-2xl flex flex-col gap-3 text-right"
            >
              <DashboardThemeMiniPreview mode="light" />
              <div className="flex items-center gap-2.5 w-full">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${prefs.theme === 'light' ? 'bg-amber-600 text-white' : 'bg-[#ECE2CE] dark:bg-[#141E26] text-[#7A6B50] dark:text-stone-300 border border-[#D1BC8E] dark:border-[#345E67]'}`}>
                  <Sun className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="block font-black text-xs sm:text-sm text-[#1E2B33] dark:text-white">الوضع الفاتح</span>
                  <span className="block text-[11px] text-[#52585D] dark:text-[#A6B6C0]">ألوان دافئة ومريحة نهاراً</span>
                </div>
              </div>
            </OptionTile>

            <OptionTile
              selected={prefs.theme === 'dark'}
              tone="amber"
              onClick={() => handleThemeChange('dark')}
              className="p-3 sm:p-3.5 rounded-2xl flex flex-col gap-3 text-right"
            >
              <DashboardThemeMiniPreview mode="dark" />
              <div className="flex items-center gap-2.5 w-full">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${prefs.theme === 'dark' ? 'bg-[#141E26] text-amber-400 border border-[#E08A3C]/55' : 'bg-[#ECE2CE] dark:bg-[#141E26] text-[#7A6B50] dark:text-stone-300 border border-[#D1BC8E] dark:border-[#345E67]'}`}>
                  <Moon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="block font-black text-xs sm:text-sm text-[#1E2B33] dark:text-white">الوضع الداكن</span>
                  <span className="block text-[11px] text-[#52585D] dark:text-[#A6B6C0]">إضاءة هادئة ومريحة ليلاً</span>
                </div>
              </div>
            </OptionTile>

            <OptionTile
              selected={prefs.theme === 'system'}
              tone="amber"
              onClick={() => handleThemeChange('system')}
              className="p-3 sm:p-3.5 rounded-2xl flex flex-col gap-3 text-right"
            >
              <DashboardThemeMiniPreview mode="system" />
              <div className="flex items-center gap-2.5 w-full">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${prefs.theme === 'system' ? 'bg-[#1E2B33] dark:bg-[#A65C1B] text-white' : 'bg-[#ECE2CE] dark:bg-[#141E26] text-[#7A6B50] dark:text-stone-300 border border-[#D1BC8E] dark:border-[#345E67]'}`}>
                  <Monitor className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <span className="block font-black text-xs sm:text-sm text-[#1E2B33] dark:text-white">تلقائي</span>
                  <span className="block text-[11px] text-[#52585D] dark:text-[#A6B6C0]">يتبع مظهر جهازك تلقائياً</span>
                </div>
              </div>
            </OptionTile>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 bg-[#ECE2CE]/70 dark:bg-[#141E26] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67]">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${prefs.largeFont ? 'bg-amber-600 text-white' : 'bg-[#FFFCF5] dark:bg-[#244951] text-[#7A6B50] dark:text-[#F2F4F5] border border-[#D1BC8E] dark:border-[#345E67]'}`}>
                <Type className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block font-bold text-xs sm:text-sm text-[#1E2B33] dark:text-white">خط أكبر للقراءة</span>
                <span className="block text-[11px] text-[#52585D] dark:text-[#A6B6C0]">يسهّل قراءة الأرقام والمقاسات من مسافة أبعد</span>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.largeFont}
              onClick={handleLargeFontToggle}
              aria-label="تفعيل الخط الأكبر للقراءة"
              className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#E08A3C] rounded-xl"
            >
              <span className={`w-12 h-6 rounded-full transition-colors motion-reduce:transition-none relative block ${prefs.largeFont ? 'bg-amber-600' : 'bg-[#B2A07F] dark:bg-[#345E67]'}`}>
                <span className={`w-4 h-4 rounded-full bg-white shadow-xs absolute top-1 transition-transform motion-reduce:transition-none ${prefs.largeFont ? 'left-7' : 'left-1'}`} />
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 bg-[#ECE2CE]/70 dark:bg-[#141E26] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67]">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${soundEnabled ? 'bg-[#1E2B33] text-[#F0A85E]' : 'bg-[#FFFCF5] dark:bg-[#244951] text-[#7A6B50] dark:text-[#F2F4F5] border border-[#D1BC8E] dark:border-[#345E67]'}`}>
                {soundEnabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5" />}
              </div>
              <div className="min-w-0 flex-1">
                <span className="block font-bold text-xs sm:text-sm text-[#1E2B33] dark:text-white">المؤثرات الصوتية</span>
                <span className="block text-[11px] text-[#52585D] dark:text-[#A6B6C0]">تفاعل صوتي هادئ عند إتمام الإجراءات والتنقل</span>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              onClick={handleToggleSound}
              aria-label="تفعيل المؤثرات الصوتية"
              className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#E08A3C] rounded-xl"
            >
              <span className={`w-12 h-6 rounded-full transition-colors motion-reduce:transition-none relative block ${soundEnabled ? 'bg-amber-600' : 'bg-[#B2A07F] dark:bg-[#345E67]'}`}>
                <span className={`w-4 h-4 rounded-full bg-white shadow-xs absolute top-1 transition-transform motion-reduce:transition-none ${soundEnabled ? 'left-7' : 'left-1'}`} />
              </span>
            </button>
          </div>
        </SectionCard>

        {/* 3. الطباعة والتنبيهات */}
        <SectionCard padding="lg" className="space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Printer className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-black text-[#1E2B33] dark:text-white text-sm sm:text-base">
                الطباعة والتنبيهات
              </h3>
              <p className="text-xs text-[#52585D] dark:text-[#A6B6C0] mt-0.5">
                العملة ووحدة القياس وشكل السند وتوقيت تنبيهات التسليم
              </p>
            </div>
          </div>

          {/* العملة */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#464D52] dark:text-[#F2F4F5]">
              العملة المعتمدة
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {Object.values(CURRENCIES).map((c) => (
                <OptionTile
                  key={c.code}
                  selected={currency === c.code}
                  tone="navy"
                  onClick={() => handleCurrencyChange(c.code)}
                  className="px-3.5 py-2.5 min-h-[42px] text-xs font-black"
                >
                  {c.name} ({c.symbol})
                </OptionTile>
              ))}
            </div>
          </div>

          {/* وحدة القياس */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#464D52] dark:text-[#F2F4F5]">
              <Ruler className="w-3.5 h-3.5 text-[#E08A3C] dark:text-[#E08A3C]" />
              <span>وحدة القياس الافتراضية</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <OptionTile
                selected={prefs.measurementUnit === 'inch'}
                tone="amber"
                onClick={() => handleUnitChange('inch')}
                className="p-3.5 min-h-[52px] rounded-2xl flex items-center justify-between gap-2"
              >
                <span className="font-black text-xs sm:text-sm text-[#1E2B33] dark:text-white">إنش (بوصة)</span>
                {prefs.measurementUnit === 'inch' && (
                  <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
              </OptionTile>
              <OptionTile
                selected={prefs.measurementUnit === 'cm'}
                tone="amber"
                onClick={() => handleUnitChange('cm')}
                className="p-3.5 min-h-[52px] rounded-2xl flex items-center justify-between gap-2"
              >
                <span className="font-black text-xs sm:text-sm text-[#1E2B33] dark:text-white">سنتيمتر (cm)</span>
                {prefs.measurementUnit === 'cm' && (
                  <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
              </OptionTile>
            </div>
          </div>

          {/* تنبيهات مواعيد التسليم */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#464D52] dark:text-[#F2F4F5]">
              <Bell className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>التنبيه قبل موعد التسليم</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { days: 0, label: 'نفس يوم التسليم' },
                { days: 1, label: 'قبل يوم واحد' },
                { days: 2, label: 'قبل يومين' },
              ].map((opt) => (
                <OptionTile
                  key={opt.days}
                  selected={prefs.alertDaysBeforeDelivery === opt.days}
                  tone="amber"
                  onClick={() => handleAlertDaysChange(opt.days)}
                  className="p-3 min-h-[44px] text-center text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  {prefs.alertDaysBeforeDelivery === opt.days && (
                    <Check className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                  )}
                  <span>{opt.label}</span>
                </OptionTile>
              ))}
            </div>
          </div>

          {/* طباعة الشعار */}
          <div className="flex items-center justify-between gap-3 p-3.5 bg-[#ECE2CE]/70 dark:bg-[#141E26] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67]">
            <div className="min-w-0 flex-1">
              <span className="block font-bold text-xs sm:text-sm text-[#1E2B33] dark:text-white">
                طباعة شعار واسم المشغل
              </span>
              <span className="block text-[11px] text-[#52585D] dark:text-[#A6B6C0]">
                إظهار الترويسة أعلى السند والفاتورة
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.printLogo}
              onClick={handleToggleLogo}
              aria-label="طباعة شعار واسم المشغل"
              className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#E08A3C] rounded-xl"
            >
              <span className={`w-12 h-6 rounded-full transition-colors motion-reduce:transition-none relative block ${prefs.printLogo ? 'bg-amber-600' : 'bg-[#B2A07F] dark:bg-[#345E67]'}`}>
                <span className={`w-4 h-4 rounded-full bg-white shadow-xs absolute top-1 transition-transform motion-reduce:transition-none ${prefs.printLogo ? 'left-7' : 'left-1'}`} />
              </span>
            </button>
          </div>

          {/* شروط السند المطبوعة — اختياري ومطوي */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowTermsEditor((v) => !v)}
              aria-expanded={showTermsEditor}
              className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[42px] rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#464D52] dark:text-[#F2F4F5] hover:bg-[#ECE2CE]/60 dark:hover:bg-[#233742]/60 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
            >
              <span>شروط الاستلام المطبوعة على السند (اختياري)</span>
              {showTermsEditor ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showTermsEditor && (
              <form onSubmit={handleSaveTerms} className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-[#464D52] dark:text-[#F2F4F5]">
                    النص المطبوع أسفل سند الاستلام
                  </label>
                  {termsSaved && (
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      <span>تم الحفظ</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    value={termsText}
                    onChange={(e) => setTermsText(e.target.value)}
                    placeholder="مثال: الاستلام خلال 30 يوماً من تاريخ الإشعار بالجاهزية"
                    className="kh-input flex-1 min-w-0 min-h-[44px] text-xs font-medium"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    leftIcon={<Save className="w-4 h-4" />}
                    className="w-full sm:w-auto shrink-0 min-h-[44px]"
                  >
                    حفظ الشروط
                  </Button>
                </div>
              </form>
            )}
          </div>
        </SectionCard>
      </div>

      {/* 4. الطاقم (Owner Only) */}
      {isOwner && (
        <div id="guide-settings-staff-card">
          <SectionCard padding="lg" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Users className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-black text-[#1E2B33] dark:text-white text-sm sm:text-base">
                    الطاقم
                  </h3>
                  <p className="text-xs text-[#52585D] dark:text-[#A6B6C0] mt-0.5">
                    حسابات الخياطين والاستقبال المسجلة في مشغلك
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <StatusBadge tone="amber" size="xs" className="tabular-nums">
                  {staffAccounts.length} / {planLimits.maxStaff} موظفين
                </StatusBadge>
                {staffManagementEnabled && staffSyncStatus === 'synced' && staffAccounts.length < planLimits.maxStaff && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setStaffCreateError(null);
                      setShowAddStaffForm((prev) => !prev);
                    }}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    className="min-h-[40px]"
                  >
                    {showAddStaffForm ? 'إخفاء النموذج' : 'إضافة موظف'}
                  </Button>
                )}
              </div>
            </div>

            {currentUser && (
              <div className="p-3 rounded-2xl bg-[#ECE2CE]/70 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs text-[#1E2B33] dark:text-stone-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  المالك الحالي: <strong>{currentUser.name}</strong>{' '}
                  <span className="text-[#52585D] dark:text-[#A9B7C0]">(خارج عدّاد الموظفين)</span>
                </span>
                <StatusBadge
                  tone={
                    staffSyncStatus === 'synced'
                      ? 'emerald'
                      : staffSyncStatus === 'loading'
                      ? 'sky'
                      : 'amber'
                  }
                  size="xs"
                >
                  {staffSyncStatus === 'synced'
                    ? 'متصل وموثّق'
                    : staffSyncStatus === 'loading'
                    ? 'جاري التحقق...'
                    : 'جلسة محلية'}
                </StatusBadge>
              </div>
            )}

            {!staffManagementEnabled ? (
              <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>إدارة حسابات الطاقم غير مفعّلة في باقتك الحالية.</span>
              </div>
            ) : (
              <>
                {staffSyncStatus === 'unavailable' && (
                  <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30 text-xs text-amber-950 dark:text-amber-200 leading-relaxed flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      تُعرض هنا البيانات المتاحة محلياً فقط. لإضافة موظف جديد أو تحديث القائمة من الخادم، يلزم تسجيل الدخول بحساب المالك أثناء الاتصال بالإنترنت.
                    </span>
                  </div>
                )}

                {showAddStaffForm && staffSyncStatus === 'synced' && (
                  <form
                    onSubmit={handleCreateStaffSubmit}
                    className="p-4 rounded-2xl bg-[#F9F3E6] dark:bg-[#16232B] border border-[#D1BC8E] dark:border-[#345E67] space-y-3 text-xs"
                  >
                    <div className="font-black text-[#1E2B33] dark:text-white text-sm">إضافة موظف جديد</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">اسم الموظف *</label>
                        <input
                          type="text"
                          required
                          value={newStaffName}
                          onChange={(e) => setNewStaffName(e.target.value)}
                          className="kh-input w-full min-h-[42px] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">اسم المستخدم (إنجليزي) *</label>
                        <input
                          type="text"
                          dir="ltr"
                          required
                          value={newStaffUsername}
                          onChange={(e) => setNewStaffUsername(e.target.value)}
                          placeholder="tailor_1"
                          className="kh-input w-full min-h-[42px] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">رقم الجوال</label>
                        <input
                          type="tel"
                          dir="ltr"
                          value={newStaffPhone}
                          onChange={(e) => setNewStaffPhone(e.target.value)}
                          className="kh-input w-full min-h-[42px] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">الدور</label>
                        <select
                          value={newStaffRole}
                          onChange={(e) => setNewStaffRole(e.target.value as 'tailor' | 'receptionist')}
                          className="kh-input w-full min-h-[42px] text-xs"
                        >
                          <option value="tailor">خياط / قصاص</option>
                          <option value="receptionist">استقبال / كاشير</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">كلمة المرور *</label>
                        <input
                          type="password"
                          dir="ltr"
                          required
                          minLength={6}
                          value={newStaffPassword}
                          onChange={(e) => setNewStaffPassword(e.target.value)}
                          placeholder="6 خانات على الأقل"
                          className="kh-input w-full min-h-[42px] text-xs font-mono"
                        />
                      </div>
                    </div>
                    {staffCreateError && (
                      <div role="alert" className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/35 text-rose-900 dark:text-rose-200 font-bold">
                        {staffCreateError}
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowAddStaffForm(false)} className="min-h-[40px]">
                        إلغاء
                      </Button>
                      <Button type="submit" variant="primary" size="sm" loading={isCreatingStaff} className="min-h-[40px]">
                        حفظ الموظف
                      </Button>
                    </div>
                  </form>
                )}

                {staffAccounts.length === 0 ? (
                  <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF3E2]/80 dark:bg-[#141E26]/75 border border-dashed border-[#E08A3C]/55 dark:border-[#345E67] space-y-4">
                    <div className="flex flex-col items-center text-center gap-2.5">
                      <div className="w-20 h-20 rounded-t-[40px] rounded-b-2xl bg-white dark:bg-[#13252C] border border-[#E08A3C]/35 shadow-sm flex items-center justify-center">
                        <StaffTailorShearsSVG className="w-[68px] h-[68px]" />
                      </div>
                      <p className="text-xs sm:text-sm font-black text-[#1E2B33] dark:text-white">
                        لا يوجد موظفون إضافيون مسجّلون في هذا المشغل حالياً
                      </p>
                      <p className="text-[11px] text-[#52585D] dark:text-[#B0C4CD] max-w-md leading-relaxed">
                        أضف حسابات للخياطين أو موظفي الاستقبال لمتابعة تنفيذ الطلبات بصلاحيات مستقلة وآمنة.
                      </p>
                    </div>

                    {/* معاينة شفافة لمظهر بطاقة الموظف بعد الإضافة */}
                    <div
                      aria-hidden="true"
                      className="max-w-lg mx-auto p-3.5 rounded-2xl bg-white/75 dark:bg-[#13232A]/75 border border-dashed border-[#D1BC8E] dark:border-[#2E4650] opacity-60 pointer-events-none select-none flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-[#1E2B33] dark:text-white">مثال: أحمد السعيد</span>
                          <StatusBadge tone="amber" size="xs">خياط / قصاص</StatusBadge>
                          <StatusBadge tone="emerald" size="xs">نشط</StatusBadge>
                        </div>
                        <div className="text-[11px] text-[#6E6557] dark:text-[#A6BAC4] font-mono" dir="ltr">
                          @ahmed_tailor · 05x xxx xxxx
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-[#FBF3E2] dark:bg-[#1B2F37] text-[#8A611C] dark:text-[#F0A85E] border border-[#DECDA6] dark:border-[#345E67] shrink-0">
                        معاينة توضيحية
                      </span>
                    </div>
                  </div>
                ) : (
                  <div id="guide-settings-staff-list" className="space-y-2.5">
                    {staffAccounts.map((acc) => {
                      const isActiveAcc = acc.isActive !== false;
                      return (
                        <div
                          key={acc.id}
                          className="p-3.5 rounded-2xl bg-[#ECE2CE]/70 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] space-y-2.5 text-xs"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-black text-[#1E2B33] dark:text-white">{acc.name}</span>
                                <StatusBadge tone={acc.role === 'receptionist' ? 'sky' : 'amber'} size="xs">
                                  {acc.role === 'receptionist' ? 'استقبال' : 'خياط'}
                                </StatusBadge>
                                <StatusBadge tone={isActiveAcc ? 'emerald' : 'rose'} size="xs">
                                  {isActiveAcc ? 'نشط' : 'معطّل'}
                                </StatusBadge>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#52585D] dark:text-[#A9B7C0]">
                                <span className="font-mono" dir="ltr">@{acc.username}</span>
                                {acc.phone && <span className="font-mono tabular-nums" dir="ltr">{acc.phone}</span>}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-start sm:justify-end shrink-0">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleToggleStaffStatus(acc.id)}
                                className="min-h-[44px] sm:min-h-[38px] flex-1 xs:flex-none"
                                leftIcon={
                                  isActiveAcc ? (
                                    <UserX className="w-3.5 h-3.5 text-amber-600" />
                                  ) : (
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                  )
                                }
                              >
                                {isActiveAcc ? 'تعطيل' : 'تفعيل'}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setDeletingStaffId(null);
                                  setResettingPasswordId(resettingPasswordId === acc.id ? null : acc.id);
                                  setNewPasswordDraft('');
                                }}
                                className="min-h-[44px] sm:min-h-[38px] flex-1 xs:flex-none"
                                leftIcon={<KeyRound className="w-3.5 h-3.5 text-[#52585D]" />}
                              >
                                كلمة المرور
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setResettingPasswordId(null);
                                  setDeletingStaffId(deletingStaffId === acc.id ? null : acc.id);
                                }}
                                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                                title="حذف الموظف"
                                aria-label={`حذف ${acc.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>

                          {resettingPasswordId === acc.id && (
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#D1BC8E]/60 dark:border-[#334448]">
                              <input
                                type="password"
                                dir="ltr"
                                minLength={4}
                                value={newPasswordDraft}
                                onChange={(e) => setNewPasswordDraft(e.target.value)}
                                placeholder="كلمة المرور الجديدة (4 خانات+)"
                                className="kh-input flex-1 min-w-[160px] min-h-[42px] text-xs font-mono"
                              />
                              <Button type="button" variant="primary" size="sm" onClick={() => handleSaveNewStaffPassword(acc.id)} className="min-h-[42px]">
                                حفظ
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setResettingPasswordId(null);
                                  setNewPasswordDraft('');
                                }}
                                className="min-h-[42px]"
                              >
                                إلغاء
                              </Button>
                            </div>
                          )}

                          {deletingStaffId === acc.id && (
                            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/35">
                              <span className="text-rose-900 dark:text-rose-200 font-bold">
                                هل تريد حذف حساب ({acc.name}) نهائياً؟
                              </span>
                              <div className="flex items-center gap-1.5">
                                <Button type="button" variant="danger" size="sm" onClick={() => handleDeleteStaff(acc.id)} className="min-h-[40px]">
                                  تأكيد الحذف
                                </Button>
                                <Button type="button" variant="outline" size="sm" onClick={() => setDeletingStaffId(null)} className="min-h-[40px]">
                                  تراجع
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </SectionCard>
        </div>
      )}

      {/* 5. المزامنة والنسخ الاحتياطي */}
      <div id="guide-settings-sync-card">
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#264B53]/12 dark:bg-[#141E26] border border-[#264B53]/25 dark:border-[#345E67] text-[#264B53] dark:text-[#A9B7C0] flex items-center justify-center shrink-0">
                <Cloud className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="font-black text-[#1E2B33] dark:text-[#F2F4F5] text-sm sm:text-base">
                  المزامنة
                </h3>
                <p className="text-xs text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5">
                  حالة الحفظ السحابي والنسخة الاحتياطية على جهازك
                </p>
              </div>
            </div>
            {firebaseUser?.emailVerified ? (
              <StatusBadge tone="emerald" size="xs" className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.55)] shrink-0"
                />
                <span>متصل: {firebaseUser.email}</span>
              </StatusBadge>
            ) : firebaseUser ? (
              <StatusBadge tone="amber" size="xs">
                بانتظار توثيق البريد
              </StatusBadge>
            ) : (
              <StatusBadge tone="neutral" size="xs">
                حفظ محلي فقط
              </StatusBadge>
            )}
          </div>

          <div className="p-3.5 bg-[#FBF3E2] dark:bg-[#141E26] rounded-2xl border border-[#DECDA6] dark:border-[#345E67] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1 min-w-0">
              <div className="font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                {firebaseUser?.emailVerified
                  ? cloudSyncInfo.state === 'syncing'
                    ? 'جاري مزامنة بيانات المشغل...'
                    : cloudSyncInfo.lastSyncedAt
                    ? `آخر مزامنة: ${cloudSyncInfo.lastSyncedAt}`
                    : 'الحساب متصل — اضغط «مزامنة الآن» للتحديث'
                  : firebaseUser
                  ? 'البريد غير موثّق بعد؛ أعد الربط بحساب جوجل موثّق لتفعيل المزامنة.'
                  : 'البيانات محفوظة على هذا الجهاز الآن. اربط حساب جوجل عند الرغبة في المزامنة السحابية.'}
              </div>
              {firebaseUser?.emailVerified && (
                <p className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums">
                  المتزامن: {cloudSyncInfo.syncedOrdersCount} طلب · {cloudSyncInfo.syncedClientsCount} عميل · {cloudSyncInfo.syncedFabricsCount} صنف قماش
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!firebaseUser?.emailVerified ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={isConnectingGoogle}
                  onClick={handleConnectGoogleSync}
                  leftIcon={<Cloud className="w-3.5 h-3.5" />}
                  className="min-h-[42px]"
                >
                  ربط حساب جوجل
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={isConnectingGoogle || cloudSyncInfo.state === 'syncing'}
                    onClick={handleManualCloudSync}
                    leftIcon={
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0] ${
                          isConnectingGoogle || cloudSyncInfo.state === 'syncing' ? 'animate-spin' : ''
                        }`}
                      />
                    }
                    className="min-h-[42px]"
                  >
                    مزامنة الآن
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleDisconnectGoogleSync}
                    leftIcon={<LogOut className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
                    className="min-h-[42px] text-rose-600 dark:text-rose-400"
                  >
                    فصل الحساب
                  </Button>
                </>
              )}
            </div>
          </div>

          {googleSyncError && (
            <div role="alert" className="p-3 rounded-xl bg-[#F7E7E1] dark:bg-[#B94A58]/15 border border-[#DFB1A6] dark:border-[#B94A58]/40 text-xs text-[#9B2F25] dark:text-[#E87E8B] font-bold leading-relaxed">
              {googleSyncError}
            </div>
          )}

          {/* النسخ الاحتياطي المحلي داخل نفس مجموعة المزامنة */}
          {onOpenBackup && (
            <div className="p-3.5 bg-[#FBF3E2]/75 dark:bg-[#141E26]/85 rounded-2xl border border-[#DECDA6] dark:border-[#345E67] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="font-black text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-1.5">
                  <HardDriveDownload className="w-4 h-4 text-[#A65C1B] dark:text-[#F0A85E] shrink-0" />
                  <span>نسخة احتياطية على جهازك</span>
                </div>
                <p className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0]">
                  {canExportData
                    ? 'احفظ نسخة من بيانات مشغلك أو استعدها من ملف سابق عند الحاجة.'
                    : 'التصدير مقيّد حالياً، ويمكنك الاستعادة من ملف نسخة احتياطية سابقة فقط.'}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenBackup}
                leftIcon={<HardDriveDownload className="w-3.5 h-3.5 text-[#A65C1B] dark:text-[#F0A85E]" />}
                className="shrink-0 min-h-[42px]"
              >
                {canExportData ? 'تصدير / استعادة' : 'استعادة نسخة'}
              </Button>
            </div>
          )}

          {/* خطوات الربط الخارجي — اختيارية ومطوية */}
          {!firebaseUser?.emailVerified && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowGoogleSetupHelp((v) => !v)}
                aria-expanded={showGoogleSetupHelp}
                className="w-full flex items-center justify-between px-3.5 py-2.5 min-h-[42px] rounded-xl border border-dashed border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-[#DFD5BE] hover:bg-[#F0E2C6]/60 dark:hover:bg-[#264B53]/60 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
              >
                <span>متطلبات ربط جوجل (عند تعذّر الاتصال)</span>
                {showGoogleSetupHelp ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>

              {showGoogleSetupHelp && (
                <div className="p-3 rounded-xl bg-[#F5DCBB]/30 dark:bg-[#141E26] border border-[#E08A3C]/35 dark:border-[#345E67] text-[11px] text-[#A65C1B] dark:text-[#F0A85E] space-y-1 leading-relaxed">
                  <div>1. السماح بالنوافذ المنبثقة (Pop-ups) في المتصفح.</div>
                  <div>2. تفعيل تسجيل الدخول بجوجل (Google Sign-In) في إعدادات الربط.</div>
                  <div>
                    3. التأكد من إضافة النطاق{' '}
                    <code dir="ltr" className="px-1 py-0.5 rounded bg-[#FFFCF5] dark:bg-[#244951] font-mono">
                      {typeof window !== 'undefined' ? window.location.hostname : 'domain'}
                    </code>{' '}
                    ضمن النطاقات المصرّح بها.
                  </div>
                </div>
              )}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};

export const ThobeSettingsSection = React.memo(ThobeSettingsSectionComponent);

