import { Order } from '../types';

export function isNecktieOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  if (order.type === 'necktie' || order.category === 'necktie') return true;
  if (order.necktieDetails && typeof order.necktieDetails === 'object') return true;
  const rawDesign = order.thobeDesign as unknown as { __productKind?: string } | undefined;
  return rawDesign?.__productKind === 'necktie';
}
