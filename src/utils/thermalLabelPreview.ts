import { Order } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import type { ThermalLabelSizeId } from './thermalLabelExport';

export interface ThermalLabelPreviewSpec {
  sizeId: ThermalLabelSizeId;
  widthMm: number;
  heightMm: number;
  previewWidthPx: number;
  previewHeightPx: number;
  orderNumberText: string;
  clientNameText: string;
  garmentTypeText: string;
  fabricSummaryText: string;
  deliveryDateText: string;
  statusLabel: string;
  measurementsLine: string;
  showDeliveryDate: boolean;
  showStatus: boolean;
  showFabricDetails: boolean;
  showMeasurements: boolean;
  showCode128Bars: boolean;
}

export function extractThermalMeasurementsSummary(order: Order): string {
  const m = (order.measurements || {}) as Record<string, unknown>;
  const lengthVal = m.thobeFrontLength ?? m.totalLength ?? m.length;
  const shoulderVal = m.shoulder;
  const sleeveVal = m.sleeveLength ?? m.sleeve;
  const chestVal = m.chest;
  const neckVal = m.neck;

  const entries: Array<[string, unknown]> = [
    ['ط', lengthVal],
    ['ك', shoulderVal],
    ['كم', sleeveVal],
    ['ص', chestVal],
    ['رق', neckVal],
  ];

  const parts: string[] = [];
  for (const [abbr, val] of entries) {
    if (val !== undefined && val !== null && String(val).trim() !== '' && Number(val) > 0) {
      parts.push(`${abbr}:${val}`);
    }
  }
  return parts.join(' · ');
}

/**
 * Pure specification builder for the live in-modal thermal sticker preview
 * matching the 50x30mm, 58x40mm, and 80x50mm roll aspect ratios and field density.
 */
export function buildThermalLabelPreviewSpec(
  order: Order,
  sizeId: ThermalLabelSizeId
): ThermalLabelPreviewSpec {
  const dims: Record<ThermalLabelSizeId, { widthMm: number; heightMm: number }> = {
    '50x30': { widthMm: 50, heightMm: 30 },
    '58x40': { widthMm: 58, heightMm: 40 },
    '80x50': { widthMm: 80, heightMm: 50 },
  };
  const { widthMm, heightMm } = dims[sizeId] || dims['50x30'];
  const previewWidthPx = sizeId === '50x30' ? 204 : sizeId === '58x40' ? 216 : 228;
  const previewHeightPx = Math.round((previewWidthPx * heightMm) / widthMm);

  const statusLabel = ORDER_STATUS_CONFIG[order.status]?.label || order.status;
  const fabricSummaryText = [
    order.fabricDetails || 'قماش حسب الطلب',
    order.fabricMeters ? `${order.fabricMeters} م` : '',
    order.fabricLocation
      ? /^(ال)?رف(\s|$)/.test(order.fabricLocation.trim())
        ? order.fabricLocation.trim()
        : `رف ${order.fabricLocation.trim()}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    sizeId,
    widthMm,
    heightMm,
    previewWidthPx,
    previewHeightPx,
    orderNumberText: `#${order.orderNumber}`,
    clientNameText: order.clientName || 'عميل',
    garmentTypeText: order.garmentType || 'ثوب رجالي',
    fabricSummaryText,
    deliveryDateText: order.deliveryDate ? `تسليم: ${order.deliveryDate}` : '',
    statusLabel,
    measurementsLine: extractThermalMeasurementsSummary(order),
    showDeliveryDate: sizeId !== '50x30',
    showStatus: sizeId !== '50x30',
    showFabricDetails: sizeId === '80x50',
    showMeasurements: sizeId === '80x50',
    showCode128Bars: sizeId !== '50x30',
  };
}
