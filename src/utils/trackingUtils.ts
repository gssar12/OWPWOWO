import QRCode from 'qrcode';
import {
  NecktieSaleDetails,
  Order,
  OrderStatus,
  OrderStatusHistoryEntry,
  PantsDesignDetails,
  PublicOrderTrackingData,
  ShirtDesignDetails,
  SuitOrderDetails,
  TailorShop,
  ThobeDesignOptions,
  YalakDesignDetails,
} from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { isYalakOrder, isShirtOrder, isPantsOrder, isSuitOrder } from './orderPredicates';
import { normalizeShirtDesign } from '../data/shirtOptions';
import { normalizePantsDesign } from '../data/pantsOptions';
import { normalizeSuitOrderDetails } from '../data/suitOptions';
import { isNecktieOrder } from './necktieHelpers';

export const TRACKING_TOKEN_REGEX = /^trk_[A-Za-z0-9_-]{16,64}$/;

export function isValidTrackingToken(token?: string | null): token is `trk_${string}` {
  return typeof token === 'string' && TRACKING_TOKEN_REGEX.test(token.trim());
}

export function generateTrackingToken(): string {
  const bytes = new Uint8Array(18);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64Url = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `trk_${base64Url}`;
}

export function ensureOrderTrackingToken(order: Partial<Order>): string {
  if (isValidTrackingToken(order.trackingToken)) {
    return order.trackingToken.trim();
  }
  return generateTrackingToken();
}

export function extractTrackingTokenFromScan(rawScan: string): {
  trackingToken?: string;
  orderNumber?: string;
} {
  const trimmed = (rawScan || '').trim();
  if (!trimmed) return {};

  if (isValidTrackingToken(trimmed)) {
    return { trackingToken: trimmed };
  }

  try {
    if (/^https?:\/\//i.test(trimmed) || trimmed.includes('track=')) {
      const parsed = new URL(
        trimmed.startsWith('http') ? trimmed : `https://local.track/${trimmed.replace(/^\/+/, '')}`
      );
      const paramToken = parsed.searchParams.get('track')?.trim();
      if (isValidTrackingToken(paramToken)) {
        return { trackingToken: paramToken };
      }
      const hashMatch = parsed.hash.match(/track\/(trk_[A-Za-z0-9_-]{16,64})/);
      if (hashMatch && isValidTrackingToken(hashMatch[1])) {
        return { trackingToken: hashMatch[1] };
      }
    }
  } catch {
    // ignore URL parse error and fall back to regex search
  }

  const embeddedMatch = trimmed.match(/trk_[A-Za-z0-9_-]{16,64}/);
  if (embeddedMatch && isValidTrackingToken(embeddedMatch[0])) {
    return { trackingToken: embeddedMatch[0] };
  }

  return { orderNumber: trimmed.replace(/^#/, '').trim() };
}

export function buildOrderTrackingUrl(token: string): string {
  const safeToken = encodeURIComponent(token.trim());
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?track=${safeToken}`;
  }
  return `/?track=${safeToken}`;
}

export function buildInitialStatusHistory(
  order: Partial<Order>,
  changedBy?: string
): OrderStatusHistoryEntry[] {
  const status: OrderStatus = order.status || 'received';
  const baseTimestamp =
    order.createdAt ||
    (order.receivedDate ? `${order.receivedDate}T10:00:00.000Z` : new Date().toISOString());

  if (Array.isArray(order.statusHistory) && order.statusHistory.length > 0) {
    return order.statusHistory.slice(-30);
  }

  return [
    {
      id: `st-${order.id || 'ord'}-init`,
      status,
      timestamp: baseTimestamp,
      changedBy: changedBy || 'استقبال المشغل',
    },
  ];
}

export function appendStatusHistory(
  existing: OrderStatusHistoryEntry[] | undefined,
  nextStatus: OrderStatus,
  changedBy?: string,
  notes?: string
): OrderStatusHistoryEntry[] {
  const base = Array.isArray(existing) ? [...existing] : [];
  const last = base[base.length - 1];
  if (last && last.status === nextStatus) {
    return base.slice(-30);
  }
  base.push({
    id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    status: nextStatus,
    timestamp: new Date().toISOString(),
    changedBy: changedBy || 'فريق المشغل',
    ...(notes ? { notes: notes.slice(0, 120) } : {}),
  });
  return base.slice(-30);
}

function sanitizeThobeDesignForPublic(design?: ThobeDesignOptions): ThobeDesignOptions | undefined {
  if (!design || typeof design !== 'object') return undefined;
  return {
    ageCategory: design.ageCategory === 'kids' ? 'kids' : 'adult',
    cutStyle: typeof design.cutStyle === 'string' ? design.cutStyle.slice(0, 60) : undefined,
    cutName: typeof design.cutName === 'string' ? design.cutName.slice(0, 80) : undefined,
    collarStyle: typeof design.collarStyle === 'string' ? design.collarStyle.slice(0, 60) : undefined,
    collarName: typeof design.collarName === 'string' ? design.collarName.slice(0, 80) : undefined,
    collarButtons: design.collarButtons,
    collarHeight: typeof design.collarHeight === 'string' ? design.collarHeight.slice(0, 30) : undefined,
    sleeveStyle: typeof design.sleeveStyle === 'string' ? design.sleeveStyle.slice(0, 60) : undefined,
    sleeveName: typeof design.sleeveName === 'string' ? design.sleeveName.slice(0, 80) : undefined,
    cuffStyle: typeof design.cuffStyle === 'string' ? design.cuffStyle.slice(0, 60) : undefined,
    cuffName: typeof design.cuffName === 'string' ? design.cuffName.slice(0, 80) : undefined,
    cuffWidth: typeof design.cuffWidth === 'string' ? design.cuffWidth.slice(0, 30) : undefined,
    pocketStyle: typeof design.pocketStyle === 'string' ? design.pocketStyle.slice(0, 60) : undefined,
    pocketName: typeof design.pocketName === 'string' ? design.pocketName.slice(0, 80) : undefined,
    hasPocket: typeof design.hasPocket === 'boolean' ? design.hasPocket : undefined,
    placketStyle: typeof design.placketStyle === 'string' ? design.placketStyle.slice(0, 60) : undefined,
    placketName: typeof design.placketName === 'string' ? design.placketName.slice(0, 80) : undefined,
    fabricTexture: typeof design.fabricTexture === 'string' ? design.fabricTexture.slice(0, 60) : undefined,
    fabricTextureName: typeof design.fabricTextureName === 'string' ? design.fabricTextureName.slice(0, 80) : undefined,
    fabricFinish: typeof design.fabricFinish === 'string' ? design.fabricFinish.slice(0, 60) : undefined,
    fabricFinishName: typeof design.fabricFinishName === 'string' ? design.fabricFinishName.slice(0, 80) : undefined,
    fabricPattern: typeof design.fabricPattern === 'string' ? design.fabricPattern.slice(0, 60) : undefined,
    fabricPatternName: typeof design.fabricPatternName === 'string' ? design.fabricPatternName.slice(0, 80) : undefined,
    thobeColor: typeof design.thobeColor === 'string' ? design.thobeColor.slice(0, 30) : undefined,
    thobeColorName: typeof design.thobeColorName === 'string' ? design.thobeColorName.slice(0, 60) : undefined,
    buttonType: typeof design.buttonType === 'string' ? design.buttonType.slice(0, 40) : undefined,
    buttonTypeName: typeof design.buttonTypeName === 'string' ? design.buttonTypeName.slice(0, 60) : undefined,
    buttonCount: typeof design.buttonCount === 'number' ? design.buttonCount : undefined,
    embroideryInitial: typeof design.embroideryInitial === 'string' ? design.embroideryInitial.slice(0, 12) : undefined,
    hasEmbroidery: typeof design.hasEmbroidery === 'boolean' ? design.hasEmbroidery : undefined,
    embroideryPlacement: design.embroideryPlacement,
    embroideryThreadColor: typeof design.embroideryThreadColor === 'string' ? design.embroideryThreadColor.slice(0, 30) : undefined,
    chestCutWidth: typeof design.chestCutWidth === 'string' ? design.chestCutWidth.slice(0, 30) : undefined,
    backPleatStyle: design.backPleatStyle,
    lighting: design.lighting,
    lightingName: typeof design.lightingName === 'string' ? design.lightingName.slice(0, 40) : undefined,
  };
}

function sanitizeYalakDetailsForPublic(details?: YalakDesignDetails): YalakDesignDetails | undefined {
  if (!details || typeof details !== 'object') return undefined;
  return {
    modelId: String(details.modelId || 'classic_single').slice(0, 60),
    modelName: String(details.modelName || 'يلق كلاسيكي').slice(0, 80),
    isReversible: Boolean(details.isReversible),
    faceOneColor: String(details.faceOneColor || '#18181b').slice(0, 30),
    faceOneColorName: String(details.faceOneColorName || 'أسود').slice(0, 60),
    faceTwoColor: details.faceTwoColor ? String(details.faceTwoColor).slice(0, 30) : undefined,
    faceTwoColorName: details.faceTwoColorName ? String(details.faceTwoColorName).slice(0, 60) : undefined,
    fabricType: details.fabricType ? String(details.fabricType).slice(0, 60) : undefined,
    fabricTypeName: details.fabricTypeName ? String(details.fabricTypeName).slice(0, 80) : undefined,
    collarStyle: details.collarStyle ? String(details.collarStyle).slice(0, 60) : undefined,
    collarName: details.collarName ? String(details.collarName).slice(0, 80) : undefined,
    frontOpeningStyle: details.frontOpeningStyle ? (String(details.frontOpeningStyle).slice(0, 60) as YalakDesignDetails['frontOpeningStyle']) : undefined,
    frontOpeningName: details.frontOpeningName ? String(details.frontOpeningName).slice(0, 80) : undefined,
    buttonType: details.buttonType ? String(details.buttonType).slice(0, 60) : undefined,
    buttonTypeName: details.buttonTypeName ? String(details.buttonTypeName).slice(0, 80) : undefined,
    buttonCount: typeof details.buttonCount === 'number' ? details.buttonCount : 5,
    edgeTrimStyle: details.edgeTrimStyle ? String(details.edgeTrimStyle).slice(0, 60) : undefined,
    edgeTrimName: details.edgeTrimName ? String(details.edgeTrimName).slice(0, 80) : undefined,
    edgeTrimColor: details.edgeTrimColor ? String(details.edgeTrimColor).slice(0, 30) : undefined,
    pocketStyle: details.pocketStyle ? String(details.pocketStyle).slice(0, 60) : undefined,
    pocketName: details.pocketName ? String(details.pocketName).slice(0, 80) : undefined,
    additionalNotes: details.additionalNotes ? String(details.additionalNotes).slice(0, 120) : undefined,
    lighting: details.lighting,
  };
}

function sanitizeShirtDetailsForPublic(details?: ShirtDesignDetails): ShirtDesignDetails | undefined {
  if (!details || typeof details !== 'object') return undefined;
  const normalized = normalizeShirtDesign(details);
  return {
    collarStyle: String(normalized.collarStyle).slice(0, 60),
    collarName: String(normalized.collarName).slice(0, 80),
    cuffStyle: String(normalized.cuffStyle).slice(0, 60),
    cuffName: String(normalized.cuffName).slice(0, 80),
    cuffClosure: normalized.cuffClosure,
    cuffClosureName: normalized.cuffClosureName ? String(normalized.cuffClosureName).slice(0, 80) : undefined,
    cufflinkStyle: normalized.cufflinkStyle,
    cufflinkName: normalized.cufflinkName ? String(normalized.cufflinkName).slice(0, 80) : undefined,
    cufflinkNote: normalized.cufflinkNote ? String(normalized.cufflinkNote).slice(0, 120) : undefined,
    placketStyle: normalized.placketStyle,
    placketName: normalized.placketName ? String(normalized.placketName).slice(0, 80) : undefined,
    pocketStyle: String(normalized.pocketStyle).slice(0, 60),
    pocketName: String(normalized.pocketName).slice(0, 80),
    buttonType: String(normalized.buttonType).slice(0, 60),
    buttonTypeName: String(normalized.buttonTypeName).slice(0, 80),
    fabricType: String(normalized.fabricType).slice(0, 60),
    fabricTypeName: String(normalized.fabricTypeName).slice(0, 80),
    fabricColor: String(normalized.fabricColor).slice(0, 30),
    fabricColorName: String(normalized.fabricColorName).slice(0, 60),
    additionalNotes: details.additionalNotes ? String(details.additionalNotes).slice(0, 120) : undefined,
  };
}

function sanitizePantsDetailsForPublic(details?: PantsDesignDetails): PantsDesignDetails | undefined {
  if (!details || typeof details !== 'object') return undefined;
  const normalized = normalizePantsDesign(details);
  return {
    cutStyle: String(normalized.cutStyle).slice(0, 60),
    cutName: String(normalized.cutName).slice(0, 80),
    riseStyle: normalized.riseStyle ? String(normalized.riseStyle).slice(0, 60) : undefined,
    riseName: normalized.riseName ? String(normalized.riseName).slice(0, 80) : undefined,
    pleatStyle: normalized.pleatStyle ? String(normalized.pleatStyle).slice(0, 60) : undefined,
    pleatName: normalized.pleatName ? String(normalized.pleatName).slice(0, 80) : undefined,
    pocketStyle: String(normalized.pocketStyle).slice(0, 60),
    pocketName: String(normalized.pocketName).slice(0, 80),
    waistClosureStyle: String(normalized.waistClosureStyle).slice(0, 60),
    waistClosureName: String(normalized.waistClosureName).slice(0, 80),
    waistStyle: normalized.waistStyle,
    waistName: normalized.waistName ? String(normalized.waistName).slice(0, 80) : undefined,
    closureStyle: normalized.closureStyle,
    closureName: normalized.closureName ? String(normalized.closureName).slice(0, 80) : undefined,
    hemStyle: normalized.hemStyle,
    hemName: normalized.hemName ? String(normalized.hemName).slice(0, 80) : undefined,
    creaseStyle: normalized.creaseStyle ? String(normalized.creaseStyle).slice(0, 60) : undefined,
    creaseName: normalized.creaseName ? String(normalized.creaseName).slice(0, 80) : undefined,
    fabricType: String(normalized.fabricType).slice(0, 60),
    fabricTypeName: String(normalized.fabricTypeName).slice(0, 80),
    fabricColor: String(normalized.fabricColor).slice(0, 30),
    fabricColorName: String(normalized.fabricColorName).slice(0, 60),
    additionalNotes: details.additionalNotes ? String(details.additionalNotes).slice(0, 120) : undefined,
  };
}

function sanitizeSuitDetailsForPublic(details?: SuitOrderDetails, fallbackStatus: OrderStatus = 'received'): SuitOrderDetails | undefined {
  if (!details || typeof details !== 'object') return undefined;
  const normalized = normalizeSuitOrderDetails(details, fallbackStatus);
  return {
    hasVest: Boolean(normalized.hasVest),
    pricingMode: normalized.pricingMode,
    packagePrice: normalized.packagePrice,
    jacket: {
      measurements: { unit: normalized.jacket.measurements.unit || 'cm' },
      design: {
        ...normalized.jacket.design,
        additionalNotes: normalized.jacket.design.additionalNotes
          ? String(normalized.jacket.design.additionalNotes).slice(0, 120)
          : '',
      },
      price: Number(normalized.jacket.price) || 0,
      status: normalized.jacket.status,
      fabricSource: normalized.jacket.fabricSource,
      fabricDetails: normalized.jacket.fabricDetails ? String(normalized.jacket.fabricDetails).slice(0, 120) : undefined,
      fabricMeters: normalized.jacket.fabricMeters,
    },
    pants: {
      measurements: { unit: normalized.pants.measurements.unit || 'cm' },
      design: {
        ...normalized.pants.design,
        additionalNotes: normalized.pants.design.additionalNotes
          ? String(normalized.pants.design.additionalNotes).slice(0, 120)
          : '',
      },
      price: Number(normalized.pants.price) || 0,
      status: normalized.pants.status,
      fabricSource: normalized.pants.fabricSource,
      fabricDetails: normalized.pants.fabricDetails ? String(normalized.pants.fabricDetails).slice(0, 120) : undefined,
      fabricMeters: normalized.pants.fabricMeters,
    },
    vest: normalized.hasVest && normalized.vest
      ? {
          measurements: { unit: normalized.vest.measurements.unit || 'cm' },
          design: {
            ...normalized.vest.design,
            additionalNotes: normalized.vest.design.additionalNotes
              ? String(normalized.vest.design.additionalNotes).slice(0, 120)
              : '',
          },
          price: Number(normalized.vest.price) || 0,
          status: normalized.vest.status,
          fabricSource: normalized.vest.fabricSource,
          fabricDetails: normalized.vest.fabricDetails ? String(normalized.vest.fabricDetails).slice(0, 120) : undefined,
          fabricMeters: normalized.vest.fabricMeters,
        }
      : undefined,
  };
}

function sanitizeNecktieDetailsForPublic(details?: NecktieSaleDetails): NecktieSaleDetails | undefined {
  if (!details || typeof details !== 'object') return undefined;
  return {
    productId: String(details.productId || 'tie').slice(0, 80),
    productName: String(details.productName || 'كرفتة').slice(0, 100),
    tieType: details.tieType || 'classic',
    tieTypeLabel: String(details.tieTypeLabel || 'الكرفتة الكلاسيكية').slice(0, 80),
    colorName: String(details.colorName || 'كحلي ملكي').slice(0, 60),
    colorHex: String(details.colorHex || '#18345E').slice(0, 20),
    pattern: String(details.pattern || 'solid').slice(0, 40),
    patternName: String(details.patternName || 'سادة').slice(0, 60),
    material: String(details.material || 'حرير طبيعي').slice(0, 60),
    imageUrl: details.imageUrl && !details.imageUrl.startsWith('data:') ? String(details.imageUrl).slice(0, 140) : undefined,
    quantity: Math.max(1, Math.round(Number(details.quantity) || 1)),
    unitPrice: Math.max(0, Number(details.unitPrice) || 0),
    discount: Math.max(0, Number(details.discount) || 0),
    subtotal: Math.max(0, Number(details.subtotal) || 0),
    netTotal: Math.max(0, Number(details.netTotal) || 0),
  };
}

export function buildPublicOrderTrackingPayload(
  order: Order,
  shop?: TailorShop | null
): PublicOrderTrackingData {
  const token = ensureOrderTrackingToken(order);
  const yalak = isYalakOrder(order);
  const shirt = !yalak && isShirtOrder(order);
  const suit = !yalak && !shirt && isSuitOrder(order);
  const pants = !yalak && !shirt && !suit && isPantsOrder(order);
  const necktie = !yalak && !shirt && !suit && !pants && isNecktieOrder(order);
  const history = buildInitialStatusHistory(order);

  return {
    trackingToken: token,
    workshopId: String(order.workshopId || shop?.id || 'shop-main').slice(0, 128),
    orderId: String(order.id).slice(0, 128),
    orderNumber: String(order.orderNumber || order.id).slice(0, 50),
    type: yalak ? 'yalak' : shirt ? 'shirt' : suit ? 'suit' : pants ? 'pants' : necktie ? 'necktie' : 'thobe',
    garmentType: String(
      order.garmentType ||
        (yalak
          ? 'يلق (سديري)'
          : shirt
            ? 'قميص رجالي'
            : suit
              ? 'بدلة رجالية'
              : pants
                ? 'بنطال رجالي'
                : necktie
                  ? order.necktieDetails?.tieTypeLabel || 'كرفتة'
                  : 'ثوب رجالي')
    ).slice(0, 80),
    fabricDetails: String(order.fabricDetails || order.inventoryFabricName || 'قماش مختار').slice(0, 200),
    fabricColor: order.fabricColor
      ? String(order.fabricColor).slice(0, 60)
      : shirt
        ? order.shirtDetails?.fabricColorName
        : suit
          ? order.suitDetails?.jacket?.design?.fabricColorName
          : pants
            ? order.pantsDetails?.fabricColorName
            : necktie
              ? order.necktieDetails?.colorName
              : undefined,
    status: order.status || 'received',
    isUrgent: Boolean(order.isUrgent),
    receivedDate: String(order.receivedDate || new Date().toISOString().slice(0, 10)).slice(0, 32),
    fittingDate: order.fittingDate ? String(order.fittingDate).slice(0, 32) : undefined,
    deliveryDate: String(order.deliveryDate || '').slice(0, 32),
    statusHistory: history,
    thobeDesign: yalak || shirt || suit || pants || necktie ? undefined : sanitizeThobeDesignForPublic(order.thobeDesign),
    yalakDetails: yalak ? sanitizeYalakDetailsForPublic(order.yalakDetails) : undefined,
    shirtDetails: shirt ? sanitizeShirtDetailsForPublic(order.shirtDetails) : undefined,
    pantsDetails: pants ? sanitizePantsDetailsForPublic(order.pantsDetails) : undefined,
    suitDetails: suit ? sanitizeSuitDetailsForPublic(order.suitDetails, order.status) : undefined,
    necktieDetails: necktie ? sanitizeNecktieDetailsForPublic(order.necktieDetails) : undefined,
    shopName: String(shop?.name || 'دار الخياطة الراقية').slice(0, 100),
    shopCity: shop?.city ? String(shop.city).slice(0, 60) : undefined,
    shopTagline: shop?.tagline ? String(shop.tagline).slice(0, 160) : undefined,
    shopPhone: shop?.phone ? String(shop.phone).slice(0, 30) : undefined,
    shopWhatsapp: shop?.whatsapp ? String(shop.whatsapp).slice(0, 30) : undefined,
    updatedAt: order.updatedAt || new Date().toISOString(),
  };
}

export async function generateQrDataUrl(text: string, size = 240): Promise<string> {
  return QRCode.toDataURL(text, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F1E36',
      light: '#FFFFFF',
    },
  });
}

// Pure deterministic Code-128 Subset B bar pattern generator (ASCII 32..126)
const CODE128_PATTERNS = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112',
];

export function generateCode128Bars(rawText: string): {
  bars: Array<{ x: number; w: number }>;
  totalWidth: number;
  normalizedText: string;
} {
  const cleaned = (rawText || '0000')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, 32) || 'ORD-000';

  const codes: number[] = [104]; // Start B
  let checksum = 104;

  for (let i = 0; i < cleaned.length; i++) {
    const val = cleaned.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 10; // quiet zone

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] || CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const width = Number(pattern[i]);
      if (i % 2 === 0) {
        bars.push({ x: cursor, w: width });
      }
      cursor += width;
    }
  }

  return {
    bars,
    totalWidth: cursor + 10,
    normalizedText: cleaned,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function generateOrderBarcodeCardPng(
  order: Order,
  shop: TailorShop,
  previewSvgElement?: SVGSVGElement | null
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const token = ensureOrderTrackingToken(order);
  const trackingUrl = buildOrderTrackingUrl(token);
  const qrDataUrl = await generateQrDataUrl(trackingUrl, 340);
  const statusLabel = ORDER_STATUS_CONFIG[order.status]?.label || order.status;
  const yalak = isYalakOrder(order);
  const shirt = !yalak && isShirtOrder(order);
  const suit = !yalak && !shirt && isSuitOrder(order);
  const pants = !yalak && !shirt && !suit && isPantsOrder(order);
  const necktie = !yalak && !shirt && !suit && !pants && isNecktieOrder(order);

  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1220;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: qrDataUrl, blob: null };
  }

  // Background
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer Card Container
  drawRoundedRect(ctx, 28, 28, 904, 1164, 34);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E7E5E4';
  ctx.stroke();

  // Top Royal Navy Header
  ctx.save();
  drawRoundedRect(ctx, 28, 28, 904, 210, 34);
  ctx.clip();
  ctx.fillStyle = '#0F1E36';
  ctx.fillRect(28, 28, 904, 210);
  ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
  ctx.beginPath();
  ctx.arc(820, 90, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Header Accent Divider
  ctx.fillStyle = '#D97706';
  ctx.fillRect(28, 234, 904, 5);

  // Header Typography (RTL centered)
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  ctx.fillStyle = '#FCD34D';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('بطاقة التتبع الذكي ومعاينة التفصيل', 480, 78);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 38px system-ui, -apple-system, sans-serif';
  ctx.fillText(shop.name || 'دار الخياطة الراقية', 480, 134);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `طلب رقم #${order.orderNumber}  ·  ${
      yalak
        ? order.yalakDetails?.modelName || 'يلق (سديري)'
        : shirt
          ? `قميص رجالي · ${order.shirtDetails?.collarName || 'تفصيل مخصص'}`
          : suit
            ? `بدلة رجالية · ${order.suitDetails?.hasVest ? '3 قطع' : 'قطعتان'}`
            : pants
              ? `بنطال رجالي · ${order.pantsDetails?.cutName || 'تفصيل مخصص'}`
              : necktie
                ? `كرفتة · ${order.necktieDetails?.tieTypeLabel || 'ربطة عنق'}`
                : order.thobeModelName || 'ثوب رجالي'
    }`,
    480,
    182
  );

  // Stage Badge Strip
  drawRoundedRect(ctx, 64, 268, 832, 86, 20);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  ctx.fillStyle = '#92400E';
  ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(`المرحلة الحالية: ${statusLabel}   ·   موعد التسليم: ${order.deliveryDate || 'غير محدد'}`, 480, 320);

  // Center Split: Left QR Box + Right Garment Illustration Box
  // Left Box (QR Code)
  drawRoundedRect(ctx, 64, 384, 396, 480, 26);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E7E5E4';
  ctx.stroke();

  const qrImg = await loadImage(qrDataUrl);
  drawRoundedRect(ctx, 97, 416, 330, 330, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();
  ctx.drawImage(qrImg, 112, 431, 300, 300);

  ctx.fillStyle = '#0F1E36';
  ctx.font = '900 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('امسح الكود بكاميرا الجوال', 262, 792);
  ctx.fillStyle = '#57534E';
  ctx.font = '600 17px system-ui, -apple-system, sans-serif';
  ctx.fillText('لمتابعة المرحلة وشكل التفصيل', 262, 826);

  // Right Box (Garment Visual Preview + Specs)
  drawRoundedRect(ctx, 484, 384, 412, 480, 26);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E7E5E4';
  ctx.stroke();

  let drewPreview = false;
  if (previewSvgElement) {
    try {
      const cloned = previewSvgElement.cloneNode(true) as SVGSVGElement;
      if (!cloned.getAttribute('xmlns')) {
        cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      }
      const vb = cloned.getAttribute('viewBox') || '0 0 260 390';
      const [, , vbW, vbH] = vb.split(/\s+/).map(Number);
      const targetW = 340;
      const targetH = 340;
      const ratio = vbW && vbH ? vbW / vbH : 0.66;
      const drawH = targetH;
      const drawW = Math.min(targetW, drawH * ratio);
      const svgXml = new XMLSerializer().serializeToString(cloned);
      const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgXml)}`;
      const previewImg = await loadImage(svgUrl);
      const drawX = 690 - drawW / 2;
      ctx.drawImage(previewImg, drawX, 405, drawW, drawH);
      drewPreview = true;
    } catch {
      drewPreview = false;
    }
  }

  if (!drewPreview) {
    // Crisp fallback garment emblem + swatch
    const swatchColor = yalak
      ? order.yalakDetails?.faceOneColor || '#18181b'
      : shirt
        ? order.shirtDetails?.fabricColor || '#FFFFFF'
        : suit
          ? order.suitDetails?.jacket?.design?.fabricColor || '#1B2D48'
          : pants
            ? order.pantsDetails?.fabricColor || '#1B2D48'
            : necktie
              ? order.necktieDetails?.colorHex || '#18345E'
              : order.thobeDesign?.thobeColor || '#F8FAFC';
    ctx.beginPath();
    ctx.arc(690, 560, 74, 0, Math.PI * 2);
    ctx.fillStyle = swatchColor;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#D97706';
    ctx.stroke();
    ctx.fillStyle = '#0F1E36';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      yalak
        ? 'تصميم اليلق المعتمد'
        : shirt
          ? 'تصميم القميص المعتمد'
          : suit
            ? 'تصميم البدلة المعتمد'
            : pants
              ? 'تصميم البنطال المعتمد'
              : necktie
                ? 'تصميم الكرفتة المعتمد'
                : 'تصميم الثوب المعتمد',
      690,
      680
    );
  }

  ctx.fillStyle = '#0F1E36';
  ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
  const specLine = yalak
    ? `${order.yalakDetails?.faceOneColorName || ''} · ${order.yalakDetails?.collarName || 'سديري مخصص'}`
    : shirt
      ? `${order.shirtDetails?.collarName || 'ياقة قميص'} · ${order.shirtDetails?.cuffName || 'أسورة'}`
      : suit
        ? `${order.suitDetails?.jacket?.design?.collarName || 'جاكيت'} · ${order.suitDetails?.pants?.design?.cutName || 'بنطال'}`
        : pants
          ? `${order.pantsDetails?.cutName || 'قصة بنطلون'} · ${order.pantsDetails?.riseName || order.pantsDetails?.closureName || order.pantsDetails?.waistClosureName || 'تفصيل مخصص'}`
          : necktie
            ? `${order.necktieDetails?.tieTypeLabel || 'كرفتة'} · ${order.necktieDetails?.patternName || 'سادة'}`
            : `${order.thobeDesign?.collarName || 'ياقة مخصصة'} · ${order.thobeDesign?.cuffName || 'كبك'}`;
  ctx.fillText(specLine.slice(0, 38), 690, 788);

  ctx.fillStyle = '#57534E';
  ctx.font = '600 17px system-ui, -apple-system, sans-serif';
  ctx.fillText((order.fabricDetails || 'قماش فاخر').slice(0, 38), 690, 824);

  // Bottom 1D Code-128 Barcode Strip + Order Number
  drawRoundedRect(ctx, 64, 892, 832, 180, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#E7E5E4';
  ctx.stroke();

  const barcode = generateCode128Bars(order.orderNumber || order.id);
  const targetBarWidth = 620;
  const barScale = targetBarWidth / barcode.totalWidth;
  const startBarX = 480 - targetBarWidth / 2;
  ctx.fillStyle = '#0F1E36';
  for (const bar of barcode.bars) {
    ctx.fillRect(startBarX + bar.x * barScale, 922, Math.max(1, bar.w * barScale), 82);
  }

  ctx.direction = 'ltr';
  ctx.fillStyle = '#44403C';
  ctx.font = 'bold 21px monospace';
  ctx.fillText(barcode.normalizedText, 480, 1044);

  // Footer
  ctx.direction = 'rtl';
  ctx.fillStyle = '#78716C';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  const contactText = [shop.city, shop.phone ? `هاتف: ${shop.phone}` : ''].filter(Boolean).join('  ·  ');
  ctx.fillText(contactText || 'شكراً لثقتكم واختياركم مشغلنا', 480, 1138);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  return { dataUrl, blob };
}
