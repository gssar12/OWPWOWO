import { dispatchLocalWorkshopMutation, recordCloudDeletion } from './syncEvents';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

export type ExpenseCategory =
  | 'salaries'
  | 'rent_utilities'
  | 'fabrics_supplies'
  | 'maintenance'
  | 'marketing'
  | 'other';

export type ExpensePaymentMethod = 'cash' | 'card' | 'transfer';

export interface WorkshopExpense {
  id: string;
  workshopId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: ExpensePaymentMethod;
  referenceNumber?: string;
  note?: string;
  recordedBy: string;
  createdAt: string;
  updatedAt?: string;
}

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  salaries: 'رواتب وعمالة الخياطين',
  rent_utilities: 'إيجار وكهرباء ومرافق',
  fabrics_supplies: 'مشتريات أقمشة ومستلزمات',
  maintenance: 'صيانة مكائن ومعدات',
  marketing: 'تسويق وتغليف وتوصيل',
  other: 'مصروفات تشغيلية أخرى',
};

export const EXPENSE_PAYMENT_METHOD_LABELS: Record<ExpensePaymentMethod, string> = {
  cash: 'نقداً (كاش)',
  card: 'بطاقة / شبكة مدى',
  transfer: 'تحويل بنكي',
};

const STORAGE_PREFIX = 'ghorzah_workshop_expenses_v1_';

function getStorageKey(workshopId?: string): string {
  const safeId = (workshopId || 'default-shop').trim() || 'default-shop';
  return `${STORAGE_PREFIX}${safeId}`;
}

export function getWorkshopExpenses(workshopId?: string): WorkshopExpense[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getStorageKey(workshopId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is WorkshopExpense => Boolean(item && item.id && typeof item.amount === 'number'))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export function saveWorkshopExpenses(workshopId: string, list: WorkshopExpense[]): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getStorageKey(workshopId);
    const serialized = JSON.stringify(list);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    window.dispatchEvent(new CustomEvent('expensesUpdated', { detail: { workshopId } }));
    dispatchLocalWorkshopMutation('expenses');
  } catch {
    // ignore storage quota failure safely
  }
}

export function addWorkshopExpense(
  workshopId: string,
  payload: Omit<WorkshopExpense, 'id' | 'workshopId' | 'createdAt' | 'updatedAt'>
): WorkshopExpense {
  const safeShopId = (workshopId || 'default-shop').trim() || 'default-shop';
  const current = getWorkshopExpenses(safeShopId);
  const nowIso = new Date().toISOString();
  const newExpense: WorkshopExpense = {
    ...payload,
    id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    workshopId: safeShopId,
    amount: Math.max(0, Number(payload.amount) || 0),
    date: (payload.date || nowIso.slice(0, 10)).slice(0, 10),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  saveWorkshopExpenses(safeShopId, [newExpense, ...current]);
  return newExpense;
}

export function updateWorkshopExpense(
  workshopId: string,
  expenseId: string,
  updates: Partial<Omit<WorkshopExpense, 'id' | 'workshopId' | 'createdAt'>>
): WorkshopExpense[] {
  const safeShopId = (workshopId || 'default-shop').trim() || 'default-shop';
  const nowIso = new Date().toISOString();
  const updated = getWorkshopExpenses(safeShopId).map((exp) => {
    if (exp.id !== expenseId) return exp;
    return {
      ...exp,
      ...updates,
      amount: updates.amount !== undefined ? Math.max(0, Number(updates.amount) || 0) : exp.amount,
      date: updates.date ? updates.date.slice(0, 10) : exp.date,
      updatedAt: nowIso,
    };
  });
  saveWorkshopExpenses(safeShopId, updated);
  return updated;
}

export function deleteWorkshopExpense(workshopId: string, expenseId: string): WorkshopExpense[] {
  const safeShopId = (workshopId || 'default-shop').trim() || 'default-shop';
  const updated = getWorkshopExpenses(safeShopId).filter((e) => e.id !== expenseId);
  saveWorkshopExpenses(safeShopId, updated);
  recordCloudDeletion(safeShopId, 'expenses', expenseId);
  return updated;
}

export function filterExpensesByDateRange(
  expenses: WorkshopExpense[],
  from: string,
  to: string
): WorkshopExpense[] {
  return expenses.filter((e) => {
    const d = (e.date || e.createdAt || '').slice(0, 10);
    if (!d) return true;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  });
}

export function computeExpensesSummary(expenses: WorkshopExpense[]): {
  totalExpenses: number;
  count: number;
  byCategory: Array<{ category: ExpenseCategory; label: string; amount: number; count: number; percentage: number }>;
} {
  const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const buckets = new Map<ExpenseCategory, { amount: number; count: number }>();

  for (const e of expenses) {
    const prev = buckets.get(e.category) || { amount: 0, count: 0 };
    buckets.set(e.category, {
      amount: prev.amount + (Number(e.amount) || 0),
      count: prev.count + 1,
    });
  }

  const byCategory = Array.from(buckets.entries())
    .map(([category, stats]) => ({
      category,
      label: EXPENSE_CATEGORY_LABELS[category] || category,
      amount: Math.round(stats.amount * 100) / 100,
      count: stats.count,
      percentage: totalExpenses > 0 ? Math.round((stats.amount / totalExpenses) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    count: expenses.length,
    byCategory,
  };
}
