import { Order, TailorShop } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { generateCode128Bars, generateQrDataUrl } from './trackingUtils';

/* ============================================================================
 * Thermal Label Printer Exporter (#20)
 * Supports standard thermal sticker roll sizes:
 *   - 50×30mm (compact garment / fabric tag)
 *   - 58×40mm (medium workshop sticker)
 *   - 80×50mm (wide atelier label with core measurements & QR)
 * Exports 300-DPI crisp monochrome PNG OR prints via isolated @page iframe.
 * ============================================================================ */

export type ThermalLabelSizeId = '50x30' | '58x40' | '80x50';

export interface ThermalLabelPreset {
  id: ThermalLabelSizeId;
  label: string;
  widthMm: number;
  heightMm: number;
  description: string;
}

export const THERMAL_LABEL_PRESETS: ReadonlyArray<ThermalLabelPreset> = [
  {
    id: '50x30',
    label: '50×30mm',
    widthMm: 50,
    heightMm: 30,
    description: 'ملصق قطعة قياسي (Xprinter / Niimbot / Zebra)',
  },
  {
    id: '58x40',
    label: '58×40mm',
    widthMm: 58,
    heightMm: 40,
    description: 'ملصق متوسط مع باركود + QR + موعد التسليم',
  },
  {
    id: '80x50',
    label: '80×50mm',
    widthMm: 80,
    heightMm: 50,
    description: 'ملصق ورشة عريض يشمل تفاصيل القماش والقياسات الأساسية',
  },
];

const LABEL_PREF_KEY = 'ghorzah_thermal_label_size_v1';

export function getSavedThermalLabelSize(): ThermalLabelSizeId {
  try {
    const raw = localStorage.getItem(LABEL_PREF_KEY);
    if (raw === '50x30' || raw === '58x40' || raw === '80x50') return raw;
  } catch {
    // ignore storage errors
  }
  return '50x30';
}

export function saveThermalLabelSize(size: ThermalLabelSizeId): void {
  try {
    localStorage.setItem(LABEL_PREF_KEY, size);
  } catch {
    // ignore storage errors
  }
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getKeyMeasurementsLine(order: Order): string {
  const m = (order.measurements || {}) as Record<string, unknown>;
  const pairs: Array<[string, string]> = [
    ['length', 'ط'],
    ['shoulder', 'ك'],
    ['sleeve', 'كم'],
    ['chest', 'ص'],
    ['neck', 'رق'],
  ];
  const parts: string[] = [];
  for (const [key, abbr] of pairs) {
    const val = m[key];
    if (val !== undefined && val !== null && String(val).trim() !== '' && Number(val) > 0) {
      parts.push(`${abbr}:${val}`);
    }
  }
  return parts.join(' · ');
}

export async function generateThermalLabelPng(
  order: Order,
  shop: TailorShop,
  trackingUrl: string,
  sizeId: ThermalLabelSizeId = '50x30'
): Promise<{ dataUrl: string; blob: Blob | null; preset: ThermalLabelPreset }> {
  const preset =
    THERMAL_LABEL_PRESETS.find((p) => p.id === sizeId) || THERMAL_LABEL_PRESETS[0];

  // 300 DPI conversion: 1 inch = 25.4 mm -> ~11.811 px/mm
  const pxPerMm = 12;
  const width = preset.widthMm * pxPerMm;
  const height = preset.heightMm * pxPerMm;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const fontStack = '"Cairo", "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif';

  // Crisp pure white background & monochrome ink for thermal print head clarity
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const pad = Math.round(width * 0.035);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.strokeRect(pad / 2, pad / 2, width - pad, height - pad);

  const qrSize =
    sizeId === '50x30' ? Math.round(height * 0.42) : Math.round(height * 0.44);
  const qrDataUrl = trackingUrl ? await generateQrDataUrl(trackingUrl, qrSize * 2) : '';
  const qrImg = await loadImg(qrDataUrl);

  // Header strip
  const headerH = Math.round(height * 0.21);
  ctx.fillStyle = '#000000';
  ctx.fillRect(pad / 2, pad / 2, width - pad, headerH);

  ctx.direction = 'rtl';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'right';
  ctx.font = `900 ${Math.round(headerH * 0.48)}px ${fontStack}`;
  ctx.fillText((shop?.name || 'غُرزة').slice(0, 26), width - pad - 10, pad / 2 + headerH * 0.68);

  ctx.save();
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.font = `900 ${Math.round(headerH * 0.52)}px monospace`;
  ctx.fillText(`#${order.orderNumber || order.id}`, pad + 10, pad / 2 + headerH * 0.68);
  ctx.restore();

  // Body area
  const bodyTop = pad / 2 + headerH + 14;
  const rightX = width - pad - 10;
  const maxTextW = Math.max(120, rightX - (pad + qrSize + 24));

  if (qrImg) {
    ctx.drawImage(qrImg, pad + 8, bodyTop, qrSize, qrSize);
  }

  // Client & garment details (RTL right column)
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'right';
  const nameSize = sizeId === '50x30' ? 27 : sizeId === '58x40' ? 32 : 38;
  ctx.font = `900 ${nameSize}px ${fontStack}`;
  ctx.fillText(order.clientName || 'عميل', rightX, bodyTop + nameSize, maxTextW);

  const detailSize = sizeId === '50x30' ? 20 : sizeId === '58x40' ? 24 : 28;
  ctx.font = `700 ${detailSize}px ${fontStack}`;
  const qtyCount = order.necktieDetails?.quantity;
  const garmentLine = `${order.garmentType || 'تفصيل'}${qtyCount && qtyCount > 1 ? ` ×${qtyCount}` : order.fabricMeters ? ` · ${order.fabricMeters}م` : ''}`;
  ctx.fillText(garmentLine, rightX, bodyTop + nameSize + detailSize + 10, maxTextW);

  const metaLine = `التسليم: ${order.deliveryDate || '—'} · ${ORDER_STATUS_CONFIG[order.status]?.label || ''}`;
  ctx.font = `700 ${Math.round(detailSize * 0.9)}px ${fontStack}`;
  ctx.fillText(metaLine, rightX, bodyTop + nameSize + detailSize * 2 + 20, maxTextW);

  if (sizeId === '80x50') {
    const measLine = getKeyMeasurementsLine(order);
    if (measLine) {
      ctx.font = `800 25px ${fontStack}`;
      ctx.fillText(`المقاس: ${measLine}`, rightX, bodyTop + nameSize + detailSize * 3 + 32, maxTextW);
    }
    if (order.fabricType) {
      ctx.font = `700 23px ${fontStack}`;
      ctx.fillText(`القماش: ${String(order.fabricType)}`, rightX, bodyTop + nameSize + detailSize * 4 + 42, maxTextW);
    }
  }

  // Bottom Linear Code128 Barcode
  const barcode = generateCode128Bars(order.orderNumber || order.id || '0000');
  const barH = Math.round(height * 0.19);
  const barBottom = height - pad / 2 - 10;
  const barTop = barBottom - barH;
  const barAreaW = width - pad * 2 - 20;
  const totalModules = barcode.totalWidth || 100;
  const unitW = barAreaW / totalModules;
  const startX = pad + 10;

  ctx.fillStyle = '#000000';
  for (const bar of barcode.bars) {
    ctx.fillRect(
      startX + bar.x * unitW,
      barTop,
      Math.max(1, bar.w * unitW),
      barH
    );
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  return { dataUrl, blob, preset };
}

/**
 * Prints the exact thermal label size via an isolated hidden iframe with strict
 * `@page { size: Wmm Hmm; margin: 0; }` so thermal printers receive exact dimensions.
 */
export async function printThermalLabel(
  order: Order,
  shop: TailorShop,
  trackingUrl: string,
  sizeId: ThermalLabelSizeId = '50x30'
): Promise<void> {
  const { dataUrl, preset } = await generateThermalLabelPng(order, shop, trackingUrl, sizeId);

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>ملصق حراري #${order.orderNumber || order.id}</title>
<style>
  @page { size: ${preset.widthMm}mm ${preset.heightMm}mm; margin: 0; }
  html, body {
    margin: 0;
    padding: 0;
    width: ${preset.widthMm}mm;
    height: ${preset.heightMm}mm;
    overflow: hidden;
    background: #fff;
  }
  img {
    display: block;
    width: ${preset.widthMm}mm;
    height: ${preset.heightMm}mm;
    object-fit: contain;
  }
</style>
</head>
<body>
  <img id="lbl" src="${dataUrl}" alt="Thermal Label" />
</body>
</html>`);
  doc.close();

  const imgEl = doc.getElementById('lbl') as HTMLImageElement | null;
  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  if (imgEl && !imgEl.complete) {
    imgEl.onload = triggerPrint;
    imgEl.onerror = triggerPrint;
  } else {
    setTimeout(triggerPrint, 80);
  }
}
