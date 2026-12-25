import { Order, Client, TailorShop } from '../types';
import { getCurrencySymbol } from './currency';
import { calculateOrderFinancials } from './orderFinancials';
import { getShopProfile } from './authStorage';
import { amountToArabicWords } from './arabicNumberWords';
import { isYalakOrder, YALAK_MEASUREMENT_FIELDS } from '../data/yalakModels';
import { isShirtOrder, SHIRT_MEASUREMENT_FIELDS } from '../data/shirtOptions';
import { isPantsOrder, PANTS_MEASUREMENT_FIELDS } from '../data/pantsOptions';
import {
  isSuitOrder,
  SUIT_JACKET_MEASUREMENT_FIELDS,
  SUIT_VEST_MEASUREMENT_FIELDS,
} from '../data/suitOptions';
import { buildOrderTrackingUrl, isValidTrackingToken } from './trackingUtils';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

export type WhatsAppTone = 'luxury' | 'direct' | 'friendly';

export type WhatsAppTemplateKey =
  | 'confirmation'      // تأكيد الطلب والعربون
  | 'tracking_barcode'  // رابط تتبع الباركود وشكل التفصيل
  | 'in_progress'       // بدء مراحل التفصيل والقص
  | 'fitting'           // موعد البروفة والتجربة
  | 'ready'             // اكتمال الطلب والجاهزية للاستلام
  | 'invoice_summary'   // ملخص الفاتورة الرسمية وكشف الحساب
  | 'payment_voucher'   // سند قبض مالي رسمي معتمد
  | 'balance'           // تذكير بالرصيد المتبقي وطرق السداد
  | 'measurements'      // بطاقة المقاسات الرقمية المعتمدة
  | 'delay_notice'      // إشعار تأخير مسبق واعتذار راقي
  | 'feedback'          // قياس رضا العميل وطلب التقييم
  | 'eid_offer'         // تهنئة المواسم والأعياد وحجز مبكر
  | 'custom';           // قالب مخصص حر

export interface CustomSavedTemplate {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  workshopId?: string;
}

export interface TemplateContext {
  order?: Order | null;
  client?: Client | null;
  shop?: TailorShop | null;
  tone?: WhatsAppTone;
  customVariables?: Record<string, string>;
  voucherNumber?: string;
  voucherAmount?: number;
  paymentMethodLabel?: string;
  voucherDate?: string;
}

const STORAGE_KEY_CUSTOM_TEMPLATES = 'khayyat_whatsapp_custom_templates_v1';

export function getSavedCustomTemplates(workshopId?: string): CustomSavedTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_TEMPLATES);
    if (!raw) return [];
    const parsed: CustomSavedTemplate[] = JSON.parse(raw);
    if (workshopId) {
      return parsed.filter(t => !t.workshopId || t.workshopId === workshopId);
    }
    return parsed;
  } catch {
    return [];
  }
}

export function saveCustomTemplate(template: Omit<CustomSavedTemplate, 'id' | 'createdAt'>): CustomSavedTemplate {
  try {
    const existing = getSavedCustomTemplates();
    const newTemplate: CustomSavedTemplate = {
      ...template,
      id: `tmpl_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString()
    };
    const updated = [newTemplate, ...existing];
    const serialized = JSON.stringify(updated);
    localStorage.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, serialized);
    scheduleMirrorKey(STORAGE_KEY_CUSTOM_TEMPLATES, serialized);
    return newTemplate;
  } catch (e) {
    console.error('Error saving custom template', e);
    return {
      ...template,
      id: `tmpl_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
  }
}

export function deleteCustomTemplate(templateId: string): void {
  try {
    const existing = getSavedCustomTemplates();
    const filtered = existing.filter(t => t.id !== templateId);
    const serialized = JSON.stringify(filtered);
    localStorage.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, serialized);
    scheduleMirrorKey(STORAGE_KEY_CUSTOM_TEMPLATES, serialized);
  } catch (e) {
    console.error('Error deleting custom template', e);
  }
}

export function detectWorkshopGenderContext(_ctx: TemplateContext): {
  salutation: string;
  garmentSingular: string;
  garmentPlural: string;
  workshopTitle: string;
} {
  return {
    salutation: 'الأستاذ الفاضل',
    garmentSingular: 'الثوب',
    garmentPlural: 'أثوابكم',
    workshopTitle: 'دار الخياطة الرجالية الفاخرة'
  };
}

export function extractSmartVariables(ctx: TemplateContext): Record<string, string> {
  const { order, client, shop } = ctx;
  const effectiveShop = shop || getShopProfile();
  const currency = getCurrencySymbol();

  const clientName = order?.clientName || client?.name || 'العميل الكريم';
  const clientPhone = order?.clientPhone || client?.phone || '';
  const orderNumber = order?.orderNumber || '---';

  const garmentName = order?.garmentType || 'تفصيل ثوب رسمي فاخر';
  const fabricName = order?.fabricDetails || (order?.inventoryFabricName ? `${order.inventoryFabricName}` : 'حسب الاختيار المعتمد');

  const fin = order ? calculateOrderFinancials(order) : { totalPrice: 0, totalPaid: 0, remainingPrice: 0, isFullyPaid: true };
  const deliveryDate = order?.deliveryDate || 'حسب الموعد المعتمد';
  const receivedDate = order?.receivedDate || new Date().toISOString().slice(0, 10);
  const fittingDate = order?.fittingDate || 'حسب الموعد المنسق';

  const shopName = effectiveShop?.name || 'دار الخياطة الراقية';
  const shopPhone = effectiveShop?.phone || effectiveShop?.whatsapp || '';
  const shopCity = effectiveShop?.city || '';
  const shopAddress = effectiveShop?.address ? `${effectiveShop.address}${shopCity ? ` - ${shopCity}` : ''}` : shopCity || 'المقر الرئيسي للمشغل';
  const trackingUrl = order?.trackingToken && isValidTrackingToken(order.trackingToken)
    ? buildOrderTrackingUrl(order.trackingToken)
    : '';

  return {
    '{اسم_العميل}': clientName,
    '{رقم_الهاتف}': clientPhone,
    '{رقم_الطلب}': orderNumber,
    '{نوع_الملبوس}': garmentName,
    '{نوع_القماش}': fabricName,
    '{المبلغ_الإجمالي}': `${fin.totalPrice.toLocaleString('en-US')} ${currency}`,
    '{المبلغ_المدفوع}': `${fin.totalPaid.toLocaleString('en-US')} ${currency}`,
    '{المبلغ_المتبقي}': `${fin.remainingPrice.toLocaleString('en-US')} ${currency}`,
    '{تاريخ_الاستلام_الأولي}': receivedDate,
    '{تاريخ_الاستلام}': deliveryDate,
    '{موعد_البروفة}': fittingDate,
    '{اسم_المشغل}': shopName,
    '{هاتف_المشغل}': shopPhone,
    '{عنوان_المشغل}': shopAddress,
    '{رابط_التتبع}': trackingUrl,
    '{العملة}': currency
  };
}

export function replaceTemplateVariables(text: string, variables: Record<string, string>): string {
  let result = text;
  for (const [key, val] of Object.entries(variables)) {
    result = result.split(key).join(val || '');
  }
  return result;
}

export function generateMeasurementsText(ctx: TemplateContext): string {
  const { order, client } = ctx;
  if (isYalakOrder(order)) {
    const ym = order?.yalakMeasurements || client?.yalakMeasurements;
    if (ym) {
      const u = ym.unit === 'inch' ? 'إنش' : 'سم';
      const lines: string[] = [`📐 *بيان مقاسات اليلق / السديري المعتمدة (${u}):*`];
      YALAK_MEASUREMENT_FIELDS.forEach((f) => {
        const val = ym[f.key];
        if (val !== undefined && val !== null) {
          lines.push(`• ${f.label}: *${val} ${u}*`);
        }
      });
      if (ym.notes) lines.push(`• ملاحظات: ${ym.notes}`);
      return lines.join('\n');
    }
  }

  if (isShirtOrder(order)) {
    const sm = order?.shirtMeasurements || client?.shirtMeasurements;
    if (sm) {
      const u = sm.unit === 'inch' ? 'إنش' : 'سم';
      const lines: string[] = [`📐 *بيان مقاسات القميص الرجالي المعتمدة (${u}):*`];
      SHIRT_MEASUREMENT_FIELDS.forEach((f) => {
        const val = sm[f.key];
        if (val !== undefined && val !== null) {
          lines.push(`• ${f.label}: *${val} ${u}*`);
        }
      });
      if (sm.notes) lines.push(`• ملاحظات: ${sm.notes}`);
      return lines.join('\n');
    }
  }

  if (isSuitOrder(order) && order?.suitDetails) {
    const sd = order.suitDetails;
    const lines: string[] = ['📐 *بيان مقاسات البدلة الرجالية المعتمدة:*'];
    const ju = sd.jacket.measurements.unit === 'inch' ? 'إنش' : 'سم';
    lines.push(`*الجاكيت (${ju}):*`);
    SUIT_JACKET_MEASUREMENT_FIELDS.forEach((f) => {
      const val = sd.jacket.measurements[f.key];
      if (val !== undefined && val !== null) {
        lines.push(`• ${f.label}: *${val} ${ju}*`);
      }
    });
    const pu = sd.pants.measurements.unit === 'inch' ? 'إنش' : 'سم';
    lines.push(`*البنطال (${pu}):*`);
    PANTS_MEASUREMENT_FIELDS.forEach((f) => {
      const val = sd.pants.measurements[f.key];
      if (val !== undefined && val !== null) {
        lines.push(`• ${f.label}: *${val} ${pu}*`);
      }
    });
    if (sd.hasVest && sd.vest) {
      const vu = sd.vest.measurements.unit === 'inch' ? 'إنش' : 'سم';
      lines.push(`*الصديري (${vu}):*`);
      SUIT_VEST_MEASUREMENT_FIELDS.forEach((f) => {
        const val = sd.vest?.measurements[f.key];
        if (val !== undefined && val !== null) {
          lines.push(`• ${f.label}: *${val} ${vu}*`);
        }
      });
    }
    return lines.join('\n');
  }

  if (isPantsOrder(order)) {
    const pm = order?.pantsMeasurements || client?.pantsMeasurements;
    if (pm) {
      const u = pm.unit === 'inch' ? 'إنش' : 'سم';
      const lines: string[] = [`📐 *بيان مقاسات البنطال الرجالي المعتمدة (${u}):*`];
      PANTS_MEASUREMENT_FIELDS.forEach((f) => {
        const val = pm[f.key];
        if (val !== undefined && val !== null) {
          lines.push(`• ${f.label}: *${val} ${u}*`);
        }
      });
      if (pm.notes) lines.push(`• ملاحظات: ${pm.notes}`);
      return lines.join('\n');
    }
  }

  const m = order?.measurements || client?.measurements;
  if (m) {
    const u = m.unit === 'inch' ? 'إنش' : 'سم';
    const lines: string[] = [];
    lines.push(`📐 *بيان المقاسات المعتمدة (${u}):*`);
    if (m.totalLength || m.thobeFrontLength) lines.push(`• الطول الكلي: *${m.totalLength ?? m.thobeFrontLength} ${u}*`);
    if (m.shoulder) lines.push(`• عرض الكتف: *${m.shoulder} ${u}*`);
    if (m.sleeveLength) lines.push(`• طول الكم: *${m.sleeveLength} ${u}*`);
    if (m.chest) lines.push(`• وسع الصدر: *${m.chest} ${u}*`);
    if (m.waist) lines.push(`• وسع الخصر: *${m.waist} ${u}*`);
    if (m.neck) lines.push(`• قياس الرقبة: *${m.neck} ${u}*`);
    if (m.wrist) lines.push(`• قياس المعصم: *${m.wrist} ${u}*`);
    if (m.thobeBottomWidth) lines.push(`• وسع الأسفل: *${m.thobeBottomWidth} ${u}*`);
    if (m.collarType) lines.push(`• تفصيل الياقة: *${m.collarType}*`);
    if (m.cuffType) lines.push(`• تفصيل الكبك: *${m.cuffType}*`);
    if (m.specialNotes) lines.push(`• ملاحظات: ${m.specialNotes}`);
    return lines.join('\n');
  }

  return '📐 *بيان المقاسات:* محفوظة ومعتمدة في ملفكم لدى المشغل.';
}

export function generateInvoiceSummaryBlock(ctx: TemplateContext): string {
  const { order, shop } = ctx;
  const effectiveShop = shop || getShopProfile();
  const currency = getCurrencySymbol();
  const fin = order ? calculateOrderFinancials(order) : { totalPrice: 0, totalPaid: 0, remainingPrice: 0, isFullyPaid: true };

  const orderNum = order?.orderNumber || '---';
  const garment = order?.garmentType || 'تفصيل خاص';
  const fabric = order?.fabricDetails || order?.inventoryFabricName || 'حسب المواصفات المعتمدة';
  const paymentStatus = fin.isFullyPaid
    ? 'مسدد بالكامل'
    : fin.totalPaid > 0
      ? 'مدفوع جزئياً (عربون)'
      : 'بانتظار السداد';

  const lines: string[] = [
    `🧾 *كشف الفاتورة والحساب المالي:*`,
    `• رقم الفاتورة: *#${orderNum}*`,
    ...(effectiveShop?.taxNumber ? [`• الرقم الضريبي: *${effectiveShop.taxNumber}*`] : []),
    `• البيان: *${garment}* (${fabric})`,
    `• إجمالي الفاتورة: *${fin.totalPrice.toLocaleString('en-US')} ${currency}*`,
    `• المبلغ المستلم: *${fin.totalPaid.toLocaleString('en-US')} ${currency}*`,
    `• الرصيد المتبقي: *${fin.remainingPrice.toLocaleString('en-US')} ${currency}*`,
    `• حالة السداد: *${paymentStatus}*`
  ];

  return lines.join('\n');
}

export function generateLocationAndContactBlock(ctx: TemplateContext): string {
  const vars = extractSmartVariables(ctx);
  const lines: string[] = [
    `📍 *العنوان والتواصل:* ${vars['{عنوان_المشغل}']}${vars['{هاتف_المشغل}'] ? ` | هاتف: ${vars['{هاتف_المشغل}']}` : ''}`
  ];
  return lines.join('\n');
}

export function generatePaymentVoucherText(ctx: TemplateContext): string {
  const { order, shop } = ctx;
  const effectiveShop = shop || getShopProfile();
  const currency = getCurrencySymbol();
  const gender = detectWorkshopGenderContext(ctx);
  const vars = extractSmartVariables(ctx);
  const fin = order ? calculateOrderFinancials(order) : { totalPrice: 0, totalPaid: 0, remainingPrice: 0, isFullyPaid: true };

  const sortedPayments = order?.payments && order.payments.length > 0
    ? [...order.payments].sort((a, b) =>
        (a.createdAt || a.date || '').localeCompare(b.createdAt || b.date || '')
      )
    : [];
  const latestPayment = sortedPayments.length > 0
    ? sortedPayments[sortedPayments.length - 1]
    : null;

  const voucherAmount = ctx.voucherAmount !== undefined
    ? ctx.voucherAmount
    : latestPayment?.amount ?? order?.deposit ?? order?.paidAmount ?? fin.totalPaid ?? fin.totalPrice;

  const rawMethod = latestPayment?.paymentMethod || order?.paymentMethod || 'cash';
  const methodLabel = ctx.paymentMethodLabel || (
    rawMethod === 'card' ? 'بطاقة بنكية / شبكة مدى' :
    rawMethod === 'transfer' ? 'تحويل بنكي' :
    rawMethod === 'tamara' ? 'تمارا' :
    rawMethod === 'tabby' ? 'تابي' : 'نقداً (كاش)'
  );

  const voucherNumber = ctx.voucherNumber || latestPayment?.voucherNumber || `REC-${order?.orderNumber || '01'}-${String(order?.payments?.length || 1).padStart(2, '0')}`;
  const voucherDate = ctx.voucherDate || latestPayment?.date || new Date().toISOString().slice(0, 10);
  const arabicWords = amountToArabicWords(voucherAmount, 'ريال', 'هللة');

  const lines = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${vars['{اسم_العميل}']}* حفظكم الله،`,
    `يهديكم *${vars['{اسم_المشغل}']}* أطيب التحايا، ونرفق لكم سند القبض الإلكتروني المعتمد:`,
    `───────────────`,
    `📜 *سند قبض مالي رسمي*`,
    `• رقم السند: *${voucherNumber}* | التاريخ: *${voucherDate}*`,
    `• استلمنا من: *${vars['{اسم_العميل}']}*`,
    `• المبلغ المستلم: *${voucherAmount.toLocaleString('en-US')} ${currency}* (${arabicWords})`,
    `• طريقة السداد: *${methodLabel}*`,
    `• مقابل: طلب تفصيل رقم *#${vars['{رقم_الطلب}']}* (${vars['{نوع_الملبوس}']})`,
    `───────────────`,
    `📊 *ملخص حساب الطلب:*`,
    `• إجمالي الطلب: *${fin.totalPrice.toLocaleString('en-US')} ${currency}*`,
    `• إجمالي المدفوع: *${fin.totalPaid.toLocaleString('en-US')} ${currency}*`,
    `• الرصيد المتبقي: *${fin.remainingPrice.toLocaleString('en-US')} ${currency}*`,
    ...(effectiveShop?.taxNumber ? [`• الرقم الضريبي: ${effectiveShop.taxNumber}`] : []),
    `───────────────`,
    `شاكرين ثقتكم الغالية، ونسعد بخدمتكم دائماً.`,
    `*${vars['{اسم_المشغل}']}*`
  ];

  return lines.join('\n');
}

export function buildSmartTemplates(ctx: TemplateContext): Record<WhatsAppTemplateKey, string> {
  const vars = extractSmartVariables(ctx);
  const gender = detectWorkshopGenderContext(ctx);
  const fin = ctx.order ? calculateOrderFinancials(ctx.order) : { remainingPrice: 0, totalPrice: 0, totalPaid: 0, isFullyPaid: true };
  const measureBlock = generateMeasurementsText(ctx);
  const effectiveShop = ctx.shop || getShopProfile();

  const clientName = vars['{اسم_العميل}'];
  const shopName = vars['{اسم_المشغل}'];
  const orderNum = vars['{رقم_الطلب}'];
  const garmentType = vars['{نوع_الملبوس}'];
  const fabric = vars['{نوع_القماش}'];
  const total = vars['{المبلغ_الإجمالي}'];
  const paid = vars['{المبلغ_المدفوع}'];
  const remaining = vars['{المبلغ_المتبقي}'];
  const delivery = vars['{تاريخ_الاستلام}'];
  const receivedDate = vars['{تاريخ_الاستلام_الأولي}'];
  const shopPhone = vars['{هاتف_المشغل}'];
  const shopAddress = vars['{عنوان_المشغل}'];
  const trackingUrl = vars['{رابط_التتبع}'];

  const designSpecsLine = (() => {
    if (isYalakOrder(ctx.order) && ctx.order?.yalakDetails) {
      const yd = ctx.order.yalakDetails;
      const colorPart = yd.isReversible && yd.faceTwoColorName
        ? `الوجه 1: ${yd.faceOneColorName} / الوجه 2: ${yd.faceTwoColorName}`
        : `اللون: ${yd.faceOneColorName}`;
      return `\n• موديل اليلق: *${yd.modelName}* (${colorPart})`;
    }
    if (isShirtOrder(ctx.order) && ctx.order?.shirtDetails) {
      const sd = ctx.order.shirtDetails;
      const parts = [sd.collarName, sd.cuffName, sd.fabricColorName].filter(Boolean);
      if (parts.length > 0) return `\n• تفاصيل القميص: *${parts.join(' - ')}*`;
    }
    if (isSuitOrder(ctx.order) && ctx.order?.suitDetails) {
      const sd = ctx.order.suitDetails;
      const parts = [
        `الجاكيت: ${sd.jacket.design.collarName}`,
        `البنطال: ${sd.pants.design.cutName}`,
        sd.hasVest && sd.vest ? `الصديري: ${sd.vest.design.collarName}` : null,
      ].filter(Boolean);
      if (parts.length > 0) return `\n• مكونات البدلة: *${parts.join(' | ')}*`;
    }
    if (isPantsOrder(ctx.order) && ctx.order?.pantsDetails) {
      const pd = ctx.order.pantsDetails;
      const parts = [pd.cutName, pd.waistClosureName, pd.fabricColorName].filter(Boolean);
      if (parts.length > 0) return `\n• تفاصيل البنطال: *${parts.join(' - ')}*`;
    }
    if (ctx.order?.thobeDesign) {
      const parts = [ctx.order.thobeDesign.collarName, ctx.order.thobeDesign.cuffName].filter(Boolean);
      if (parts.length > 0) return `\n• تفاصيل التصميم: *${parts.join(' - ')}*`;
    }
    return '';
  })();

  const templates: Record<WhatsAppTemplateKey, string> = {
    confirmation: '',
    tracking_barcode: '',
    in_progress: '',
    fitting: '',
    ready: '',
    invoice_summary: '',
    payment_voucher: '',
    balance: '',
    measurements: '',
    delay_notice: '',
    feedback: '',
    eid_offer: '',
    custom: ''
  };

  // 1. تأكيد الطلب والعربون (Confirmation)
  templates.confirmation = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `تشرّفنا بزيارتكم لـ *${shopName}*، ويسرّنا إشعاركم باعتماد طلبكم رسمياً:`,
    `───────────────`,
    `📋 *تفاصيل الطلب المعتمد (#${orderNum})*`,
    `• البيان: *${garmentType}*`,
    `• القماش: *${fabric}*${designSpecsLine}`,
    `• موعد التسليم: *${delivery}*`,
    `───────────────`,
    `💰 *البيان المالي:*`,
    `• إجمالي الحساب: *${total}*`,
    `• المبلغ المستلم: *${paid}*`,
    `• المتبقي عند الاستلام: *${remaining}*`,
    ...(trackingUrl
      ? [
          `───────────────`,
          `📱 *لمتابعة حالة الطلب ومشاهدة شكل التفصيل مباشرة:*`,
          trackingUrl
        ]
      : []),
    `───────────────`,
    `نسعد بخدمتكم دائماً في *${shopName}*.`
  ].join('\n');

  // 1B. بطاقة تتبع الباركود المباشر (Tracking & Visual Design)
  templates.tracking_barcode = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `يرفق لكم *${shopName}* رابط الباركود الذكي لطلبكم رقم (*#${orderNum}*):`,
    `───────────────`,
    `📌 *تفاصيل الطلب (${garmentType})*`,
    `• القماش: *${fabric}*${designSpecsLine}`,
    `• موعد التسليم المقرر: *${delivery}*`,
    `───────────────`,
    `📱 *افتح الرابط التالي أو امسح بطاقة الباركود المرفقة للاطلاع على:*`,
    `• المرحلة الحالية للتفصيل وتحديثاتها لحظة بلحظة`,
    `• معاينة شكل وتفاصيل التصميم المعتمد`,
    trackingUrl || `(يرجى مراجعة المشغل لتفعيل رابط الطلب #${orderNum})`,
    `───────────────`,
    `نسعد بخدمتكم دائماً، *${shopName}*`
  ].join('\n');

  // 2. بدء مراحل الخياطة والقص (In Progress)
  templates.in_progress = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `يسرّ *${shopName}* إحاطتكم بأن طلبكم رقم (*#${orderNum}*) دخل رسمياً مرحلة التنفيذ:`,
    `───────────────`,
    `🪡 *تحديث حالة الطلب*`,
    `• رقم الطلب: *#${orderNum}*`,
    `• القطعة: *${garmentType}* (${fabric})`,
    `• المرحلة الحالية: *اعتماد المقاسات والبدء بالقص والتفصيل*`,
    `• موعد التسليم المقرر: *${delivery}*`,
    ...(trackingUrl ? [`• رابط متابعة المرحلة وشكل التفصيل:\n${trackingUrl}`] : []),
    `───────────────`,
    `سنوافيكم بإشعار رسمي فور جاهزية الطلب للاستلام.`,
    `*${shopName}*`
  ].join('\n');

  // 3. موعد البروفة والتجربة (Fitting)
  templates.fitting = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `يسرّ *${shopName}* إبلاغكم بانتهاء التجميع الأولي لطلبكم رقم (*#${orderNum}*)، ونتشرف بدعوتكم لموعد البروفة:`,
    `───────────────`,
    `📐 *دعوة لموعد البروفة والقياس*`,
    `• رقم الطلب: *#${orderNum}* (${garmentType})`,
    `• الغرض: *التأكد من دقة المقاسات قبل التشطيب النهائي*`,
    `• المقر: *${shopAddress}*`,
    ...(trackingUrl ? [`• رابط متابعة الطلب:\n${trackingUrl}`] : []),
    `───────────────`,
    `نسعد بتشريفكم خلال أوقات العمل الرسمية.`,
    `*${shopName}*`
  ].join('\n');

  // 4. اكتمال الطلب والجاهزية للاستلام (Ready)
  const remainingLine = fin.remainingPrice > 0
    ? `• الرصيد المتبقي عند الاستلام: *${remaining}*`
    : `• حالة الحساب: *مسدد بالكامل*`;

  templates.ready = [
    `✨ *طلبكم جاهز للاستلام!*`,
    `السلام عليكم ${gender.salutation} *${clientName}*،`,
    `يسرنا إشعاركم بأن طلبكم لدى *${shopName}* أصبح جاهزاً تماماً للاستلام:`,
    `───────────────`,
    `📦 *تفاصيل الطلب:*`,
    `• رقم الطلب: *#${orderNum}*`,
    `• الصنف: *${garmentType}* (${fabric})`,
    remainingLine,
    `• مقر الاستلام: *${shopAddress}*`,
    ...(trackingUrl ? [`• رابط متابعة الطلب والشكل:\n${trackingUrl}`] : []),
    `───────────────`,
    `ننتظر زيارتكم بكل سرور، ونسأل الله أن يجعله ملبوس العافية! 🌿`,
    `*${shopName}*`
  ].join('\n');

  // 5. ملخص الفاتورة الرسمية وكشف الحساب (Invoice Summary)
  const paymentStatusLabel = fin.isFullyPaid
    ? 'مسدد بالكامل'
    : fin.totalPaid > 0
      ? 'مسدد جزئياً (عربون)'
      : 'غير مسدد';

  templates.invoice_summary = [
    `🧾 *ملخص الفاتورة الرسمية*`,
    `السلام عليكم ${gender.salutation} *${clientName}*،`,
    `شكراً لثقتكم بـ *${shopName}*. إليكم ملخص حساب طلبكم:`,
    `───────────────`,
    `• رقم الطلب: *#${orderNum}*`,
    `• النوع: *${garmentType}* (${fabric})`,
    `• تاريخ الطلب: *${receivedDate}*`,
    `───────────────`,
    `💰 *الحساب المالي:*`,
    `• إجمالي الفاتورة: *${total}*`,
    `• المدفوع (العربون): *${paid}*`,
    `• المتبقي: *${remaining}*`,
    `• الحالة: *${paymentStatusLabel}*`,
    `───────────────`,
    `📍 ${shopAddress}${shopPhone ? ` | 📞 ${shopPhone}` : ''}`,
    `*${shopName}*`
  ].join('\n');

  // 6. سند قبض مالي رسمي (Payment Voucher)
  templates.payment_voucher = generatePaymentVoucherText(ctx);

  // 7. تذكير بالرصيد المتبقي (Balance Reminder)
  templates.balance = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `تحية طيبة من إدارة *${shopName}*، نود إحاطتكم ببيان الرصيد المتبقي لطلبكم رقم (*#${orderNum}*):`,
    `───────────────`,
    `💳 *بيان الرصيد المستحق*`,
    `• رقم الطلب: *#${orderNum}* (${garmentType})`,
    `• إجمالي الفاتورة: *${total}*`,
    `• المدفوع مسبقاً: *${paid}*`,
    `• المبلغ المتبقي للسداد: *${remaining}*`,
    `───────────────`,
    `يتوفر السداد نقداً أو عبر الشبكة والتحويل البنكي عند تشريفكم للمشغل.`,
    `*${shopName}*`
  ].join('\n');

  // 8. بطاقة المقاسات الرقمية المعتمدة (Measurements)
  templates.measurements = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `يسرّ *${shopName}* تزويدكم بنسخة رسمية من بطاقة مقاساتكم المعتمدة في سجلاتنا:`,
    `───────────────`,
    measureBlock,
    `───────────────`,
    `نتشرف دائماً بخدمتكم في *${shopName}*.`
  ].join('\n');

  // 9. إشعار تأخير مسبق واعتذار راقي (Delay Notice)
  templates.delay_notice = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `تهديكم إدارة *${shopName}* أطيب التحايا، ونود إحاطتكم بأن طلبكم رقم (*#${orderNum}*) يخضع لمراجعة جودة إضافية في التشطيب النهائي.`,
    `───────────────`,
    `📅 *تحديث موعد التسليم*`,
    `• رقم الطلب: *#${orderNum}* (${garmentType})`,
    `• موعد التسليم المعتمد الجديد: *${delivery}*`,
    `───────────────`,
    `نقدر عالياً تفهمكم وثقتكم الغالية.`,
    `*${shopName}*`
  ].join('\n');

  // 10. قياس رضا العميل وطلب التقييم (Customer Feedback)
  templates.feedback = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `تتشرف إدارة *${shopName}* بالاطمئنان على مدى رضاكم بعد استلام طلبكم رقم (*#${orderNum}*).`,
    `ملاحظاتكم وانطباعكم الكريم يمثلان الركيزة الأساسية لتميزنا وتطوير خدماتنا.`,
    `نسعد دائماً بتشريفكم لنا في *${shopName}*.`
  ].join('\n');

  // 11. تهنئة المواسم والأعياد وحجز مبكر (Eid & Seasonal)
  templates.eid_offer = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `يتقدم إليكم *${shopName}* بأسمى التهاني والتبريكات بمناسبة الموسم المبارك، ونود إشعاركم ببدء استقبال حجوزات التفصيل المبكرة لضمان إنجاز ${gender.garmentPlural} في المواعيد المحددة.`,
    `نسعد بتشريفكم، وكل عام وأنتم بخير.`,
    `*${shopName}*`
  ].join('\n');

  // 12. رسالة رسمية مخصصة
  templates.custom = [
    `السلام عليكم ورحمة الله وبركاته`,
    `${gender.salutation} / *${clientName}* حفظكم الله،`,
    `تحية طيبة من *${shopName}* بخصوص طلبكم رقم (*#${orderNum}*):`,
    ``,
    `وتفضلوا بقبول فائق الاحترام والتقدير،`,
    `*${shopName}*`
  ].join('\n');

  return templates;
}

export function getAutoTemplateForOrder(order?: Order | null): WhatsAppTemplateKey {
  if (!order) return 'measurements';
  switch (order.status) {
    case 'ready':
      return 'ready';
    case 'fitting':
      return 'fitting';
    case 'cutting':
    case 'sewing':
      return 'in_progress';
    case 'delivered':
      return 'invoice_summary';
    case 'received':
    default:
      return 'confirmation';
  }
}

export function getQuickWhatsAppMessageForOrder(
  order: Order,
  shop?: TailorShop | null,
  preferredTemplate?: WhatsAppTemplateKey
): { templateKey: WhatsAppTemplateKey; label: string; message: string } {
  const templateKey = preferredTemplate || getAutoTemplateForOrder(order);
  const templates = buildSmartTemplates({ order, shop, tone: 'luxury' });

  const labels: Record<WhatsAppTemplateKey, string> = {
    confirmation: 'تأكيد الطلب والعربون',
    tracking_barcode: 'رابط وباركود تتبع الطلب',
    in_progress: 'إشعار بدء التفصيل',
    fitting: 'دعوة لموعد البروفة',
    ready: 'إشعار جاهزية الطلب للاستلام',
    invoice_summary: 'ملخص الفاتورة الرسمية',
    payment_voucher: 'سند قبض مالي معتمد',
    balance: 'تذكير بالرصيد المتبقي',
    measurements: 'بطاقة المقاسات المعتمدة',
    delay_notice: 'إشعار تحديث موعد التسليم',
    feedback: 'رسالة العناية بالعميل',
    eid_offer: 'تهنئة الموسم والحجز المبكر',
    custom: 'رسالة رسمية'
  };

  return {
    templateKey,
    label: labels[templateKey] || 'رسالة رسمية',
    message: templates[templateKey] || templates.confirmation
  };
}

export function getQuickWhatsAppMessageForClient(
  client: Client,
  shop?: TailorShop | null
): { templateKey: WhatsAppTemplateKey; label: string; message: string } {
  const templates = buildSmartTemplates({ client, shop, tone: 'luxury' });
  return {
    templateKey: 'measurements',
    label: 'بطاقة المقاسات الرسمية المعتمدة',
    message: templates.measurements
  };
}

// ─────────────────────────────────────────────────────────────
// OFFLINE QUEUE / OUTBOX SYSTEM FOR WHATSAPP
// ─────────────────────────────────────────────────────────────

export interface PendingWhatsAppMessage {
  id: string;
  orderId?: string;
  orderNumber?: string;
  clientName: string;
  clientPhone: string;
  message: string;
  templateLabel?: string;
  createdAt: string;
  workshopId?: string;
}

const STORAGE_KEY_PENDING_WHATSAPP = 'khayyat_pending_whatsapp_queue_v1';

export function getPendingWhatsAppMessages(workshopId?: string): PendingWhatsAppMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PENDING_WHATSAPP);
    if (!raw) return [];
    const parsed: PendingWhatsAppMessage[] = JSON.parse(raw);
    if (workshopId) {
      return parsed.filter(m => !m.workshopId || m.workshopId === workshopId);
    }
    return parsed;
  } catch {
    return [];
  }
}

export function savePendingWhatsAppMessage(
  msg: Omit<PendingWhatsAppMessage, 'id' | 'createdAt'>
): PendingWhatsAppMessage {
  try {
    const current = getPendingWhatsAppMessages();
    const newMsg: PendingWhatsAppMessage = {
      ...msg,
      id: 'pending_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      createdAt: new Date().toISOString()
    };
    const updated = [newMsg, ...current];
    localStorage.setItem(STORAGE_KEY_PENDING_WHATSAPP, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pendingWhatsAppChange', { detail: { count: updated.length } }));
    }
    return newMsg;
  } catch {
    return {
      ...msg,
      id: 'pending_' + Date.now(),
      createdAt: new Date().toISOString()
    };
  }
}

export function updatePendingWhatsAppMessage(
  id: string,
  updates: Partial<Pick<PendingWhatsAppMessage, 'message' | 'clientPhone' | 'clientName'>>
): void {
  try {
    const current = getPendingWhatsAppMessages();
    const updated = current.map(m => m.id === id ? { ...m, ...updates } : m);
    localStorage.setItem(STORAGE_KEY_PENDING_WHATSAPP, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pendingWhatsAppChange', { detail: { count: updated.length } }));
    }
  } catch {
    // silent catch
  }
}

export function removePendingWhatsAppMessage(id: string): void {
  try {
    const current = getPendingWhatsAppMessages();
    const updated = current.filter(m => m.id !== id);
    localStorage.setItem(STORAGE_KEY_PENDING_WHATSAPP, JSON.stringify(updated));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pendingWhatsAppChange', { detail: { count: updated.length } }));
    }
  } catch {
    // silent catch
  }
}

export function clearPendingWhatsAppMessages(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_PENDING_WHATSAPP);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pendingWhatsAppChange', { detail: { count: 0 } }));
    }
  } catch {
    // silent catch
  }
}

