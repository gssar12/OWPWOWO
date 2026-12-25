import { Order, TailorShop } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { calculateOrderFinancials } from './orderFinancials';
import { getCurrencySymbol } from './currency';
import { generateQrDataUrl } from './trackingUtils';

/* ============================================================================
 * High-DPI Invoice PNG Generator (#15)
 * Pure Canvas 2D renderer — 0 external dependencies, crisp RTL Arabic layout,
 * ready for direct WhatsApp sharing via Web Share API or instant PNG download.
 * ============================================================================ */

export interface ReceiptPngLineItem {
  title: string;
  specs?: string;
  qtyLabel: string;
  lineTotal: number;
}

export interface ReceiptPngOptions {
  order: Order;
  shop: TailorShop;
  lineItems: ReceiptPngLineItem[];
  trackingUrl?: string;
  zatcaQrUrl?: string;
  theme?: 'atelier' | 'parchment' | 'monochrome';
  termsText?: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function formatMoney(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  return v.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export async function generateOrderReceiptPng(
  options: ReceiptPngOptions
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const { order, shop, lineItems, trackingUrl, zatcaQrUrl, theme = 'atelier', termsText } = options;
  const currency = getCurrencySymbol();
  const fin = calculateOrderFinancials(order);
  const statusLabel = ORDER_STATUS_CONFIG[order.status]?.label || order.status;

  const palette =
    theme === 'parchment'
      ? {
          bg: '#FBF9F5',
          headerBg: '#3E2723',
          accent: '#B87542',
          accentSoft: '#F5ECE0',
          border: '#DDD3C3',
          text: '#1C1410',
          muted: '#6B584B',
        }
      : theme === 'monochrome'
      ? {
          bg: '#FFFFFF',
          headerBg: '#111827',
          accent: '#374151',
          accentSoft: '#F3F4F6',
          border: '#D1D5DB',
          text: '#111827',
          muted: '#4B5563',
        }
      : {
          bg: '#FFFFFF',
          headerBg: '#0F1B23',
          accent: '#C97B3A',
          accentSoft: '#F6F1E7',
          border: '#D7DFE5',
          text: '#111820',
          muted: '#52606A',
        };

  const qrSrc = zatcaQrUrl || (trackingUrl ? await generateQrDataUrl(trackingUrl, 240) : '');
  const qrImg = await loadImage(qrSrc);

  const visibleLines = lineItems.slice(0, 8);
  const width = 1080;
  const pad = 56;
  const contentW = width - pad * 2;
  const rowsHeight = visibleLines.length * 88;
  const height = Math.max(1220, 760 + rowsHeight + (qrImg ? 230 : 80));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const fontStack = '"Cairo", "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif';

  // Background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Top decorative border
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, width, 10);

  // Header Banner
  const headerH = 215;
  ctx.fillStyle = palette.headerBg;
  ctx.fillRect(0, 10, width, headerH);

  // Header right side (Shop info - RTL)
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 40px ${fontStack}`;
  ctx.fillText(shop?.name || 'مشغل غُرزة للخياطة', width - pad, 86);

  ctx.fillStyle = '#E5C39E';
  ctx.font = `700 22px ${fontStack}`;
  const shopSub = [shop?.city, shop?.phone].filter(Boolean).join('  ·  ');
  if (shopSub) {
    ctx.fillText(shopSub, width - pad, 130);
  }
  if (shop?.taxNumber) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `600 18px ${fontStack}`;
    ctx.fillText(`الرقم الضريبي: ${shop.taxNumber}`, width - pad, 166);
  }

  // Header left side (Invoice Number badge)
  drawRoundedRect(ctx, pad, 54, 290, 118, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(229,148,77,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F0B173';
  ctx.font = `700 20px ${fontStack}`;
  ctx.fillText(shop?.taxNumber ? 'فاتورة ضريبية مبسطة' : 'سند وفاتورة تفصيل', pad + 145, 92);

  ctx.save();
  ctx.direction = 'ltr';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 32px monospace`;
  ctx.fillText(`#${order.orderNumber || order.id}`, pad + 145, 142);
  ctx.restore();

  // Client & Dates info cards
  let y = 258;
  drawRoundedRect(ctx, pad, y, contentW, 138, 22);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.muted;
  ctx.font = `700 19px ${fontStack}`;
  ctx.fillText('بيانات العميل', width - pad - 28, y + 38);

  ctx.fillStyle = palette.text;
  ctx.font = `900 28px ${fontStack}`;
  ctx.fillText(order.clientName || 'عميل نقدي', width - pad - 28, y + 78);

  if (order.clientPhone) {
    ctx.fillStyle = palette.muted;
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText(`الجوال: ${order.clientPhone}`, width - pad - 28, y + 114);
  }

  // Left half of info card: dates & status
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.muted;
  ctx.font = `700 19px ${fontStack}`;
  ctx.fillText(`تاريخ الاستلام: ${order.receivedDate || '—'}`, pad + 28, y + 42);
  ctx.fillStyle = palette.text;
  ctx.font = `800 21px ${fontStack}`;
  ctx.fillText(`موعد التسليم: ${order.deliveryDate || '—'}`, pad + 28, y + 80);

  ctx.fillStyle = palette.accent;
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillText(`الحالة: ${statusLabel}`, pad + 28, y + 116);

  // Items Table Header
  y += 172;
  drawRoundedRect(ctx, pad, y, contentW, 56, 14);
  ctx.fillStyle = palette.headerBg;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 21px ${fontStack}`;
  ctx.textAlign = 'right';
  ctx.fillText('البند والتفاصيل', width - pad - 24, y + 36);
  ctx.textAlign = 'center';
  ctx.fillText('الكمية', pad + 260, y + 36);
  ctx.textAlign = 'left';
  ctx.fillText('الإجمالي', pad + 24, y + 36);

  y += 64;

  // Table rows
  visibleLines.forEach((item, idx) => {
    const rowH = 84;
    if (idx % 2 === 1) {
      drawRoundedRect(ctx, pad, y, contentW, rowH, 12);
      ctx.fillStyle = palette.accentSoft;
      ctx.fill();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = palette.text;
    ctx.font = `800 22px ${fontStack}`;
    ctx.fillText(item.title, width - pad - 24, y + 34);

    if (item.specs) {
      ctx.fillStyle = palette.muted;
      ctx.font = `600 17px ${fontStack}`;
      const specLine = wrapText(ctx, item.specs, contentW - 340, 1)[0] || '';
      ctx.fillText(specLine, width - pad - 24, y + 64);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.text;
    ctx.font = `700 20px ${fontStack}`;
    ctx.fillText(item.qtyLabel, pad + 260, y + 48);

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.text;
    ctx.font = `900 22px ${fontStack}`;
    ctx.fillText(`${formatMoney(item.lineTotal)} ${currency}`, pad + 24, y + 48);

    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad + 12, y + rowH);
    ctx.lineTo(width - pad - 12, y + rowH);
    ctx.stroke();

    y += rowH;
  });

  // Financial Summary Box
  y += 28;
  const summaryH = 196;
  drawRoundedRect(ctx, pad, y, contentW, summaryH, 22);
  ctx.fillStyle = palette.accentSoft;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  const drawSummaryRow = (label: string, value: string, rowY: number, bold = false, valueColor = palette.text) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = bold ? palette.text : palette.muted;
    ctx.font = `${bold ? 900 : 700} ${bold ? 26 : 22}px ${fontStack}`;
    ctx.fillText(label, width - pad - 30, rowY);

    ctx.textAlign = 'left';
    ctx.fillStyle = valueColor;
    ctx.font = `900 ${bold ? 30 : 24}px ${fontStack}`;
    ctx.fillText(value, pad + 30, rowY);
  };

  drawSummaryRow('الإجمالي الكلي', `${formatMoney(fin.totalPrice)} ${currency}`, y + 48, true);
  drawSummaryRow('المدفوع / العربون', `${formatMoney(fin.totalPaid)} ${currency}`, y + 104, false, '#15803D');
  drawSummaryRow(
    fin.remainingPrice > 0 ? 'المتبقي عند الاستلام' : 'حالة السداد',
    fin.remainingPrice > 0 ? `${formatMoney(fin.remainingPrice)} ${currency}` : 'مسدّد بالكامل ✓',
    y + 160,
    true,
    fin.remainingPrice > 0 ? '#B91C1C' : '#15803D'
  );

  y += summaryH + 34;

  // QR Code & Terms Footer
  if (qrImg) {
    const qrBoxSize = 176;
    drawRoundedRect(ctx, pad, y, qrBoxSize, qrBoxSize, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.drawImage(qrImg, pad + 12, y + 12, qrBoxSize - 24, qrBoxSize - 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = palette.text;
    ctx.font = `800 22px ${fontStack}`;
    ctx.fillText(
      zatcaQrUrl ? 'رمز التحقق الضريبي / متابعة الطلب' : 'امسح الرمز لمتابعة حالة طلبك لحظياً',
      width - pad,
      y + 42
    );

    const termsLines = (termsText || 'شكراً لاختياركم مشغلنا — يرجى إبراز هذه الفاتورة عند الاستلام.')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 3);

    ctx.fillStyle = palette.muted;
    ctx.font = `600 18px ${fontStack}`;
    termsLines.forEach((line, i) => {
      const wrapped = wrapText(ctx, line, contentW - qrBoxSize - 40, 1)[0] || '';
      ctx.fillText(wrapped, width - pad, y + 84 + i * 32);
    });
  }

  // Bottom signature bar
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.muted;
  ctx.font = `700 17px ${fontStack}`;
  ctx.fillText(
    `تم الإصدار عبر نظام غُرزة لإدارة المشاغل · ${new Date().toLocaleDateString('ar-SA')}`,
    width / 2,
    height - 28
  );

  const dataUrl = canvas.toDataURL('image/png', 0.96);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 0.96)
  );
  return { dataUrl, blob };
}
