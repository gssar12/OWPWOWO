import { Order, ShopFeatures, SubscriptionPlan, TailorShop } from '../types';
import { SUBSCRIPTION_PLANS } from './authStorage';

export function resolvePlanForShop(shop?: TailorShop | null): SubscriptionPlan {
  if (!shop) return SUBSCRIPTION_PLANS[0];
  const byId = SUBSCRIPTION_PLANS.find((p) => p.id === shop.planId);
  if (byId) return byId;
  if (shop.planId === 'pro' || shop.planId === 'quarterly') {
    return SUBSCRIPTION_PLANS.find((p) => p.id === 'monthly') || SUBSCRIPTION_PLANS[1];
  }
  if (shop.planId === 'enterprise') {
    return SUBSCRIPTION_PLANS.find((p) => p.id === 'yearly') || SUBSCRIPTION_PLANS[2];
  }
  return shop.isTrial ? SUBSCRIPTION_PLANS[0] : SUBSCRIPTION_PLANS[1];
}

export function getEffectiveShopFeatures(shop?: TailorShop | null): Required<ShopFeatures> {
  const custom = shop?.featuresEnabled;
  return {
    fabricCalculator: custom?.fabricCalculator !== false,
    tailorGuide: custom?.tailorGuide !== false,
    thobeCustomizer: custom?.thobeCustomizer !== false,
    whatsappAlerts: custom?.whatsappAlerts !== false,
    dataExport: custom?.dataExport !== false,
    staffManagement: custom?.staffManagement !== false,
  };
}

export function isShopFeatureEnabled(
  shop: TailorShop | null | undefined,
  feature: keyof ShopFeatures
): boolean {
  return getEffectiveShopFeatures(shop)[feature];
}

export function getEffectivePlanLimits(shop?: TailorShop | null): {
  maxOrdersPerMonth: number | 'unlimited';
  maxStaff: number;
  planName: string;
} {
  const plan = resolvePlanForShop(shop);
  return {
    maxOrdersPerMonth: shop?.maxOrdersMonthly ?? plan.maxOrdersPerMonth,
    maxStaff: shop?.maxStaffAllowed ?? plan.maxStaff,
    planName: plan.name,
  };
}

export function isShopSubscriptionExpired(shop?: TailorShop | null): boolean {
  if (!shop?.subscriptionEndDate) return false;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(shop.subscriptionEndDate.trim());
  let end: Date;
  if (isoMatch) {
    end = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  } else {
    end = new Date(shop.subscriptionEndDate);
  }
  if (Number.isNaN(end.getTime())) return false;
  end.setHours(23, 59, 59, 999);
  return Date.now() > end.getTime();
}

export function countCurrentMonthOrders(orders: Order[], workshopId: string): number {
  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return orders.filter((o) => {
    if ((o.workshopId || 'shop-main') !== workshopId) return false;
    if (o.status === 'cancelled') return false;
    const rawDate = (o.receivedDate || o.createdAt || '').slice(0, 7);
    return rawDate === currentMonthPrefix;
  }).length;
}

export function checkMonthlyOrderQuota(
  orders: Order[],
  shop?: TailorShop | null,
  additionalOrdersCount = 1
): { allowed: boolean; currentCount: number; limit: number | 'unlimited'; message?: string; expired?: boolean } {
  if (shop?.isActive === false) {
    return {
      allowed: false,
      currentCount: 0,
      limit: 0,
      expired: true,
      message: 'تم تعليق هذا المشغل من إدارة المنصة ولا يمكن إنشاء طلبات جديدة حالياً.',
    };
  }
  if (isShopSubscriptionExpired(shop)) {
    return {
      allowed: false,
      currentCount: 0,
      limit: 0,
      expired: true,
      message: `انتهت صلاحية اشتراك المشغل بتاريخ (${shop?.subscriptionEndDate}). يرجى التواصل مع إدارة المنصة لتجديد الباقة والاستمرار في إنشاء الطلبات.`,
    };
  }
  const { maxOrdersPerMonth, planName } = getEffectivePlanLimits(shop);
  if (maxOrdersPerMonth === 'unlimited') {
    return { allowed: true, currentCount: 0, limit: 'unlimited' };
  }
  const currentCount = countCurrentMonthOrders(orders, shop?.id || 'shop-main');
  if (currentCount + additionalOrdersCount > maxOrdersPerMonth) {
    return {
      allowed: false,
      currentCount,
      limit: maxOrdersPerMonth,
      message: `تم بلوغ الحد الشهري للطلبات في باقة (${planName}): ${currentCount} / ${maxOrdersPerMonth} طلب هذا الشهر. يمكنك الترقية للباقة الشهرية أو السنوية لإضافة طلبات غير محدودة.`,
    };
  }
  return { allowed: true, currentCount, limit: maxOrdersPerMonth };
}
