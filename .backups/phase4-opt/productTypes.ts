import { Order, OrderProductType, ShopProductTypes, TailorShop } from '../types';
import { isYalakOrder } from '../data/yalakModels';
import { isShirtOrder } from '../data/shirtOptions';
import { isPantsOrder } from '../data/pantsOptions';
import { isSuitOrder } from '../data/suitOptions';

export const PRODUCT_TYPE_KEYS: readonly OrderProductType[] = [
  'thobe',
  'yalak',
  'shirt',
  'pants',
  'suit',
] as const;

export const DEFAULT_SHOP_PRODUCT_TYPES: ShopProductTypes = {
  thobe: true,
  yalak: true,
  shirt: true,
  pants: true,
  suit: true,
};

export interface ProductTypeCatalogItem {
  key: OrderProductType;
  label: string;
  shortLabel: string;
  description: string;
  tone: 'amber' | 'sky' | 'emerald' | 'indigo' | 'navy';
  compositeNote?: string;
}

export const PRODUCT_TYPE_CATALOG: readonly ProductTypeCatalogItem[] = [
  {
    key: 'thobe',
    label: 'الثوب',
    shortLabel: 'ثوب',
    description: 'الثوب السعودي والخليجي الكلاسيكي والشبابي والأطفال',
    tone: 'amber',
  },
  {
    key: 'yalak',
    label: 'اليلق',
    shortLabel: 'يلق',
    description: 'اليلق والسديري التراثي أو الوجهين والمبطن',
    tone: 'sky',
  },
  {
    key: 'shirt',
    label: 'القميص',
    shortLabel: 'قميص',
    description: 'القميص الرجالي بتفاصيل الياقة والأسورة والكبك والردة',
    tone: 'emerald',
  },
  {
    key: 'pants',
    label: 'البنطال',
    shortLabel: 'بنطال',
    description: 'البنطال الرجالي المستقل بالقصة والخصر والإغلاق وفتحة الرجل',
    tone: 'indigo',
  },
  {
    key: 'suit',
    label: 'البدلة',
    shortLabel: 'بدلة',
    description: 'البدلة الرسمية المتكاملة (جاكيت وبنطال وصديري اختياري)',
    tone: 'navy',
    compositeNote: 'البدلة تشمل الجاكيت والبنطال والصديري الاختياري داخل الطلب دون تفعيل البنطال كمنتج مستقل تلقائياً.',
  },
] as const;

export function getEffectiveProductTypes(
  shop?: Pick<TailorShop, 'availableProductTypes'> | null
): ShopProductTypes {
  const custom = shop?.availableProductTypes;
  return {
    thobe: custom?.thobe !== false,
    yalak: custom?.yalak !== false,
    shirt: custom?.shirt !== false,
    pants: custom?.pants !== false,
    suit: custom?.suit !== false,
  };
}

export function sanitizeProductTypesInput(
  raw: unknown,
  fallback: ShopProductTypes = DEFAULT_SHOP_PRODUCT_TYPES
): ShopProductTypes {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const obj = raw as Record<string, unknown>;
  return {
    thobe: typeof obj.thobe === 'boolean' ? obj.thobe : fallback.thobe,
    yalak: typeof obj.yalak === 'boolean' ? obj.yalak : fallback.yalak,
    shirt: typeof obj.shirt === 'boolean' ? obj.shirt : fallback.shirt,
    pants: typeof obj.pants === 'boolean' ? obj.pants : fallback.pants,
    suit: typeof obj.suit === 'boolean' ? obj.suit : fallback.suit,
  };
}

export function hasAtLeastOneProductType(types: Partial<ShopProductTypes> | null | undefined): boolean {
  if (!types) return false;
  const normalized = sanitizeProductTypesInput(types);
  return PRODUCT_TYPE_KEYS.some((key) => normalized[key] === true);
}

export function countEnabledProductTypes(
  shopOrTypes?: Pick<TailorShop, 'availableProductTypes'> | Partial<ShopProductTypes> | null
): number {
  const resolved =
    shopOrTypes && 'availableProductTypes' in shopOrTypes
      ? getEffectiveProductTypes(shopOrTypes)
      : sanitizeProductTypesInput(shopOrTypes);
  return PRODUCT_TYPE_KEYS.filter((key) => resolved[key]).length;
}

export function isProductTypeEnabled(
  shop: Pick<TailorShop, 'availableProductTypes'> | null | undefined,
  type: OrderProductType
): boolean {
  return getEffectiveProductTypes(shop)[type] !== false;
}

export function getEnabledProductTypes(
  shop?: Pick<TailorShop, 'availableProductTypes'> | null
): OrderProductType[] {
  const effective = getEffectiveProductTypes(shop);
  return PRODUCT_TYPE_KEYS.filter((key) => effective[key] !== false);
}

export function getProductTypeLabel(type: OrderProductType): string {
  return PRODUCT_TYPE_CATALOG.find((item) => item.key === type)?.label || 'الثوب';
}

export function formatEnabledProductTypesSummary(
  shop?: Pick<TailorShop, 'availableProductTypes'> | Partial<ShopProductTypes> | null
): string {
  const resolved =
    shop && 'availableProductTypes' in shop
      ? getEffectiveProductTypes(shop)
      : sanitizeProductTypesInput(shop);
  const enabled = PRODUCT_TYPE_KEYS.filter((k) => resolved[k] !== false);
  if (enabled.length === PRODUCT_TYPE_KEYS.length) return `جميع الأنواع (${PRODUCT_TYPE_KEYS.length}/${PRODUCT_TYPE_KEYS.length})`;
  if (enabled.length === 0) return 'لا يوجد نوع مفعّل';
  if (enabled.length <= 2) {
    return enabled.map((k) => getProductTypeLabel(k)).join(' + ');
  }
  return `${enabled.length} من ${PRODUCT_TYPE_KEYS.length} أنواع`;
}

export function resolveOrderProductType(order: Partial<Order>): OrderProductType {
  if (isYalakOrder(order)) return 'yalak';
  if (isShirtOrder(order)) return 'shirt';
  if (isSuitOrder(order)) return 'suit';
  if (isPantsOrder(order)) return 'pants';
  return 'thobe';
}

export function hasCombinableProductTypes(
  shop?: Pick<TailorShop, 'availableProductTypes'> | null
): boolean {
  const effective = getEffectiveProductTypes(shop);
  const combinableCount = (['thobe', 'yalak', 'shirt', 'pants'] as const).filter(
    (k) => effective[k]
  ).length;
  return combinableCount >= 2;
}

export function assertProductTypeEnabledForNewOrder(
  shop: Pick<TailorShop, 'availableProductTypes'> | null | undefined,
  type: OrderProductType,
  existingOrder?: Partial<Order> | null
): void {
  if (existingOrder && existingOrder.id) {
    return;
  }
  if (!isProductTypeEnabled(shop, type)) {
    const label = getProductTypeLabel(type);
    throw new Error(
      `غير مصرح بإنشاء طلب جديد من نوع "${label}" لأن هذا النوع غير مفعّل لهذا المشغل من الإدارة العليا.`
    );
  }
}

export function getAuthoritativeShopForWorkshopId(workshopId: string): TailorShop | null {
  if (typeof localStorage === 'undefined' || !workshopId) return null;
  try {
    const adminRaw = localStorage.getItem('tailor_admin_shops_list');
    if (adminRaw) {
      const parsed = JSON.parse(adminRaw);
      if (Array.isArray(parsed)) {
        const match = parsed.find((s: TailorShop) => s && s.id === workshopId);
        if (match) return match as TailorShop;
      }
    }
  } catch {
    // ignore storage parse failure
  }
  try {
    const profileRaw = localStorage.getItem('tailor_app_shop_profile');
    if (profileRaw) {
      const parsed = JSON.parse(profileRaw) as TailorShop;
      if (parsed && parsed.id === workshopId) {
        return parsed;
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return null;
}
