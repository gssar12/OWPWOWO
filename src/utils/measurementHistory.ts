import { Client, ClientMeasurements, MeasurementUnit, Order } from '../types';

export type ThobeMeasurementKey =
  | 'thobeFrontLength'
  | 'thobeBackLength'
  | 'shoulder'
  | 'sleeveLength'
  | 'chest'
  | 'waist'
  | 'neck'
  | 'wrist'
  | 'thobeBottomWidth';

export interface MeasurementFieldMeta {
  key: ThobeMeasurementKey;
  label: string;
  shortLabel: string;
}

export const THOBE_MEASUREMENT_FIELDS: MeasurementFieldMeta[] = [
  { key: 'thobeFrontLength', label: 'طول الثوب (الأمام)', shortLabel: 'الطول' },
  { key: 'thobeBackLength', label: 'طول الثوب (الخلف)', shortLabel: 'الخلف' },
  { key: 'shoulder', label: 'الكتف', shortLabel: 'الكتف' },
  { key: 'sleeveLength', label: 'طول الكم', shortLabel: 'الكم' },
  { key: 'chest', label: 'محيط الصدر', shortLabel: 'الصدر' },
  { key: 'waist', label: 'الوسط / الخصر', shortLabel: 'الخصر' },
  { key: 'neck', label: 'دوران الرقبة', shortLabel: 'الرقبة' },
  { key: 'wrist', label: 'المعصم / الكبك', shortLabel: 'الكبك' },
  { key: 'thobeBottomWidth', label: 'وسع الجلوة', shortLabel: 'الجلوة' },
];

export interface MeasurementDelta {
  key: ThobeMeasurementKey;
  label: string;
  shortLabel: string;
  prevValue: number;
  currentValue: number;
  delta: number;
  formattedDelta: string;
  unit: MeasurementUnit;
}

export interface ClientMeasurementSnapshot {
  orderId: string;
  orderNumber: string;
  date: string;
  garmentType: string;
  status: Order['status'];
  unit: MeasurementUnit;
  measurements: ClientMeasurements;
  deltasFromPrevious: MeasurementDelta[];
  deltaMap: Partial<Record<ThobeMeasurementKey, MeasurementDelta>>;
  previousOrderNumber?: string;
  unitChangedFromPrevious: boolean;
}

export function getMeasurementValue(
  measurements: ClientMeasurements | undefined | null,
  key: ThobeMeasurementKey
): number | undefined {
  if (!measurements) return undefined;
  let raw: unknown = measurements[key];
  if (raw === undefined || raw === null || raw === '') {
    if (key === 'thobeFrontLength') raw = measurements.totalLength;
    else if (key === 'thobeBottomWidth') raw = measurements.flareWidth;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  return undefined;
}

export function hasAnyRecordedMeasurements(measurements?: ClientMeasurements | null): boolean {
  if (!measurements) return false;
  return THOBE_MEASUREMENT_FIELDS.some(f => getMeasurementValue(measurements, f.key) !== undefined);
}

export function formatSignedDelta(delta: number): string {
  const rounded = parseFloat(delta.toFixed(2));
  if (rounded > 0) return `+${rounded}`;
  return `${rounded}`;
}

export function computeMeasurementDeltas(
  current: ClientMeasurements | undefined | null,
  previous: ClientMeasurements | undefined | null
): {
  deltas: MeasurementDelta[];
  deltaMap: Partial<Record<ThobeMeasurementKey, MeasurementDelta>>;
  unitMismatch: boolean;
} {
  if (!current || !previous) {
    return { deltas: [], deltaMap: {}, unitMismatch: false };
  }

  const currUnit: MeasurementUnit = current.unit || 'inch';
  const prevUnit: MeasurementUnit = previous.unit || 'inch';
  if (currUnit !== prevUnit) {
    return { deltas: [], deltaMap: {}, unitMismatch: true };
  }

  const deltas: MeasurementDelta[] = [];
  const deltaMap: Partial<Record<ThobeMeasurementKey, MeasurementDelta>> = {};

  for (const field of THOBE_MEASUREMENT_FIELDS) {
    const currVal = getMeasurementValue(current, field.key);
    const prevVal = getMeasurementValue(previous, field.key);
    if (currVal !== undefined && prevVal !== undefined) {
      const diff = parseFloat((currVal - prevVal).toFixed(2));
      if (diff !== 0) {
        const entry: MeasurementDelta = {
          key: field.key,
          label: field.label,
          shortLabel: field.shortLabel,
          prevValue: prevVal,
          currentValue: currVal,
          delta: diff,
          formattedDelta: formatSignedDelta(diff),
          unit: currUnit,
        };
        deltas.push(entry);
        deltaMap[field.key] = entry;
      }
    }
  }

  return { deltas, deltaMap, unitMismatch: false };
}

function getOrderSortKey(order: Order): string {
  return `${order.receivedDate || ''}|${order.createdAt || ''}|${order.id}`;
}

export function getClientOrdersSorted(orders: Order[], clientId: string): Order[] {
  return orders
    .filter(o => o.clientId === clientId || o.customerId === clientId)
    .sort((a, b) => getOrderSortKey(b).localeCompare(getOrderSortKey(a)));
}

export function getLatestRepeatableOrder(orders: Order[], client: Client): Order | null {
  const clientOrders = getClientOrdersSorted(orders, client.id);
  if (clientOrders.length === 0) return null;
  return clientOrders.find(o => o.status !== 'cancelled') || clientOrders[0];
}

/**
 * Returns chronological measurement snapshots for a client (newest first),
 * each annotated with signed deltas relative to the immediately preceding order.
 */
export function getClientMeasurementHistory(
  orders: Order[],
  client: Client
): ClientMeasurementSnapshot[] {
  const withMeasurements = orders
    .filter(
      o =>
        (o.clientId === client.id || o.customerId === client.id) &&
        hasAnyRecordedMeasurements(o.measurements)
    )
    .sort((a, b) => getOrderSortKey(a).localeCompare(getOrderSortKey(b))); // oldest -> newest

  const snapshots: ClientMeasurementSnapshot[] = [];

  for (let i = 0; i < withMeasurements.length; i++) {
    const order = withMeasurements[i];
    const prevOrder = i > 0 ? withMeasurements[i - 1] : null;
    const m = order.measurements!;
    const comparison = prevOrder
      ? computeMeasurementDeltas(m, prevOrder.measurements)
      : { deltas: [], deltaMap: {}, unitMismatch: false };

    snapshots.push({
      orderId: order.id,
      orderNumber: order.orderNumber,
      date: order.receivedDate || order.createdAt?.slice(0, 10) || '—',
      garmentType: order.garmentType,
      status: order.status,
      unit: m.unit || 'inch',
      measurements: m,
      deltasFromPrevious: comparison.deltas,
      deltaMap: comparison.deltaMap,
      previousOrderNumber: prevOrder?.orderNumber,
      unitChangedFromPrevious: comparison.unitMismatch,
    });
  }

  return snapshots.reverse(); // newest first
}

/**
 * Finds the previous order (by date) for the same client that has recorded measurements,
 * and computes signed deltas for the current order compared against that previous order.
 */
export function getOrderPreviousMeasurementComparison(
  allOrders: Order[],
  currentOrder: Order
): {
  previousOrder: Order | null;
  deltas: MeasurementDelta[];
  deltaMap: Partial<Record<ThobeMeasurementKey, MeasurementDelta>>;
  unitMismatch: boolean;
} {
  if (!currentOrder.measurements || !allOrders || allOrders.length === 0) {
    return { previousOrder: null, deltas: [], deltaMap: {}, unitMismatch: false };
  }

  const cid = currentOrder.clientId || currentOrder.customerId;
  if (!cid) {
    return { previousOrder: null, deltas: [], deltaMap: {}, unitMismatch: false };
  }

  const sorted = allOrders
    .filter(
      o =>
        (o.clientId === cid || o.customerId === cid) &&
        hasAnyRecordedMeasurements(o.measurements)
    )
    .sort((a, b) => getOrderSortKey(a).localeCompare(getOrderSortKey(b))); // oldest -> newest

  const idx = sorted.findIndex(o => o.id === currentOrder.id);
  const previousOrder =
    idx > 0
      ? sorted[idx - 1]
      : idx === -1
        ? sorted.filter(o => getOrderSortKey(o) < getOrderSortKey(currentOrder)).pop() || null
        : null;

  if (!previousOrder) {
    return { previousOrder: null, deltas: [], deltaMap: {}, unitMismatch: false };
  }

  const comparison = computeMeasurementDeltas(currentOrder.measurements, previousOrder.measurements);
  return {
    previousOrder,
    deltas: comparison.deltas,
    deltaMap: comparison.deltaMap,
    unitMismatch: comparison.unitMismatch,
  };
}
