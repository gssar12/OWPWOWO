import type { Client, InventoryFabric, Order } from '../types';

const NECKTIE_CATEGORY_PREFIX = 'necktie:';

/**
 * Pure, zero-dependency order classification & client-matching predicates.
 * Extracted from heavy product catalog modules (yalakModels, shirtOptions, pantsOptions, suitOptions, necktieOptions)
 * so entry bundles and shared utilities do not eagerly preload full garment option catalogs on login.
 */
export function isYalakOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  if (order.type === 'yalak' || order.category === 'yalak') return true;
  if (order.yalakDetails || order.yalakMeasurements) return true;
  if (typeof order.garmentType === 'string' && order.garmentType.includes('يلق')) return true;
  return false;
}

export function isShirtOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  return order.type === 'shirt' || order.category === 'shirt' || Boolean(order.shirtDetails);
}

export function isPantsOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  if (order.type === 'suit' || order.category === 'suit' || Boolean(order.suitDetails)) {
    return false;
  }
  return order.type === 'pants' || order.category === 'pants' || Boolean(order.pantsDetails);
}

export function isSuitOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  return order.type === 'suit' || order.category === 'suit' || Boolean(order.suitDetails);
}

export function isNecktieFabric(fabric?: Partial<InventoryFabric> | null): boolean {
  if (!fabric) return false;
  const cat = (fabric.category || '').trim().toLowerCase();
  return cat === 'necktie' || cat.startsWith(NECKTIE_CATEGORY_PREFIX);
}

export function normalizePhoneDigits(phone?: string): string {
  if (!phone) return '';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const westernized = String(phone).replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
  return westernized.replace(/\D/g, '');
}

/**
 * Matches an existing client in the same workshop by explicit clientId or normalized phone
 * (last 9 digits for Saudi/Gulf mobile compatibility) so client records are never duplicated.
 */
export function findMatchingClient(
  clients: Client[],
  workshopId: string,
  clientId?: string,
  phone?: string
): Client | undefined {
  const scoped = clients.filter((c) => (c.workshopId || 'shop-main') === workshopId);

  if (clientId) {
    const byId = scoped.find((c) => c.id === clientId);
    if (byId) return byId;
  }

  const digits = normalizePhoneDigits(phone);
  if (digits.length >= 7) {
    const suffix = digits.length >= 9 ? digits.slice(-9) : digits;
    const byPhone = scoped.find((c) => {
      const cDigits = normalizePhoneDigits(c.phone);
      if (!cDigits) return false;
      const cSuffix = cDigits.length >= 9 ? cDigits.slice(-9) : cDigits;
      return cDigits === digits || cSuffix === suffix;
    });
    if (byPhone) return byPhone;
  }

  return undefined;
}
