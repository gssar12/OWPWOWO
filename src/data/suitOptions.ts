import {
  Order,
  OrderStatus,
  PantsDesignDetails,
  PantsMeasurements,
  SuitFabricType,
  SuitJacketButtonStyle,
  SuitJacketCollarStyle,
  SuitJacketDesignDetails,
  SuitJacketFrontOpeningStyle,
  SuitJacketMeasurements,
  SuitJacketPocketStyle,
  SuitJacketSleeveStyle,
  SuitOrderDetails,
  SuitVestButtonStyle,
  SuitVestCollarStyle,
  SuitVestDesignDetails,
  SuitVestMeasurements,
  SuitVestPocketStyle,
} from '../types';
import {
  DEFAULT_PANTS_DESIGN,
  DEFAULT_PANTS_MEASUREMENTS,
  normalizePantsDesign,
} from './pantsOptions';

export const SUIT_JACKET_MEASUREMENT_FIELDS: Array<{
  key: keyof Pick<SuitJacketMeasurements, 'chest' | 'shoulder' | 'waist' | 'sleeveLength' | 'length'>;
  label: string;
  shortLabel: string;
  placeholderCm: string;
  placeholderInch: string;
}> = [
  { key: 'chest', label: 'الصدر', shortLabel: 'الصدر', placeholderCm: '104', placeholderInch: '41' },
  { key: 'shoulder', label: 'الكتف', shortLabel: 'الكتف', placeholderCm: '46', placeholderInch: '18' },
  { key: 'waist', label: 'الخصر', shortLabel: 'الخصر', placeholderCm: '90', placeholderInch: '35.5' },
  { key: 'sleeveLength', label: 'الكم', shortLabel: 'الكم', placeholderCm: '64', placeholderInch: '25.2' },
  { key: 'length', label: 'الطول', shortLabel: 'الطول', placeholderCm: '75', placeholderInch: '29.5' },
];

export const SUIT_VEST_MEASUREMENT_FIELDS: Array<{
  key: keyof Pick<SuitVestMeasurements, 'chest' | 'shoulder' | 'waist' | 'length'>;
  label: string;
  shortLabel: string;
  placeholderCm: string;
  placeholderInch: string;
}> = [
  { key: 'chest', label: 'الصدر', shortLabel: 'الصدر', placeholderCm: '102', placeholderInch: '40' },
  { key: 'shoulder', label: 'الكتف', shortLabel: 'الكتف', placeholderCm: '41', placeholderInch: '16.1' },
  { key: 'waist', label: 'الخصر', shortLabel: 'الخصر', placeholderCm: '88', placeholderInch: '34.6' },
  { key: 'length', label: 'الطول', shortLabel: 'الطول', placeholderCm: '61', placeholderInch: '24' },
];

export const SUIT_JACKET_COLLAR_STYLES: Array<{
  id: SuitJacketCollarStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'notch_lapel', label: 'ياقة نوتش كلاسيكية', shortName: 'نوتش كلاسيك', tag: 'الاختيار القياسي', description: 'الاختيار الرسمي اليومي المتوازن لبدلات العمل والمناسبات' },
  { id: 'peak_lapel', label: 'ياقة بيك مدببة', shortName: 'بيك مدببة', tag: 'حضور رسمي', description: 'أطراف حادة مرتفعة تمنح الصدر حضوراً ووقفة رسمية بارزة' },
  { id: 'shawl_lapel', label: 'ياقة شال دائرية', shortName: 'شال دائرية', tag: 'مناسبات وسهرة', description: 'ياقة متصلة ناعمة مثالية لبدلات السهرة والمناسبات المسائية' },
];

export const SUIT_JACKET_BUTTON_STYLES: Array<{
  id: SuitJacketButtonStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'single_2btn', label: 'صف واحد بزرين', shortName: 'صف واحد · بزرين', tag: 'الأكثر طلباً', description: 'التصميم الكلاسيكي الأكثر طلباً وتوازناً' },
  { id: 'single_1btn', label: 'صف واحد بزر واحد', shortName: 'صف واحد · زر', tag: 'خط حديث', description: 'خط أمامي أنيق ومناسب للبدلات الرسمية الحديثة' },
  { id: 'single_3btn', label: 'صف واحد بـ 3 أزرار', shortName: 'صف واحد · 3 أزرار', tag: 'تقليدي رصين', description: 'إغلاق أعلى يمنح طابعاً تقليدياً رصيناً' },
  { id: 'double_breasted', label: 'صفّين مزدوج', shortName: 'صفّين مزدوج', tag: 'فخامة رسمية', description: 'واجهة متداخلة بستة أزرار لمظهر فخم ومهيب' },
];

export const SUIT_JACKET_POCKET_STYLES: Array<{
  id: SuitJacketPocketStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'flap_welt', label: 'جيوب بغطاء + جيب صدر', shortName: 'بغطاء + صدر', tag: 'كلاسيك عملي', description: 'جيب صدر مائل وجيوب سفلية بأغطية قابلة للإدخال' },
  { id: 'besom_jetted', label: 'جيوب شق نظيفة (بدون غطاء)', shortName: 'شق نظيفة', tag: 'سهرة رسمي', description: 'فتحات جيب مستقيمة أنيقة لبدلات المناسبات الراقية' },
  { id: 'patch_casual', label: 'جيوب باتش خارجية', shortName: 'باتش خارجية', tag: 'بليزر عصري', description: 'جيوب بارزة بإطلالة عصرية مريحة للجاكيت' },
];

export const SUIT_JACKET_FRONT_OPENING_STYLES: Array<{
  id: SuitJacketFrontOpeningStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'rounded_cutaway', label: 'فتحة أمامية دائرية (Cutaway)', shortName: 'دائرية (Cutaway)', tag: 'انسياب كلاسيك', description: 'انحناءة كلاسيكية ناعمة أسفل الأزرار لحركة مريحة' },
  { id: 'straight_classic', label: 'فتحة أمامية مستقيمة', shortName: 'مستقيمة قائمة', tag: 'حافة منتظمة', description: 'زاوية سفلية قائمة لبدلات الصدر المزدوج والرسمية' },
  { id: 'wide_open_casual', label: 'فتحة صدر مفتوحة بانسياب واسع', shortName: 'انفراج واسع', tag: 'تبرز الصديري', description: 'انفراج أمامي أوسع يبرز القميص والصديري بوضوح' },
];

export const SUIT_JACKET_SLEEVE_STYLES: Array<{
  id: SuitJacketSleeveStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'buttons_4_kissing', label: 'كم بأربعة أزرار متلاصقة', shortName: '4 أزرار متلاصقة', tag: 'إيطالي رسمي', description: 'التشطيب الإيطالي الرسمي بأربعة أزرار متقاربة على الأسورة' },
  { id: 'buttons_3_classic', label: 'كم بثلاثة أزرار كلاسيكية', shortName: '3 أزرار كلاسيك', tag: 'مكتبي متوازن', description: 'ثلاثة أزرار متباعدة بانتظام لبدلات العمل واللبس اليومي' },
  { id: 'surgeon_cuffs', label: 'كم بفتحة أزرار حقيقية (Surgeon)', shortName: 'فتحة حقيقية', tag: 'عراوي قابلة للفتح', description: 'أربعة أزرار بعراوي حقيقية قابلة للفتح على طرف الكم' },
  { id: 'plain_minimal', label: 'كم سادة بدون أزرار', shortName: 'كم سادة نظيف', tag: 'بسيط حديث', description: 'نهاية كم نظيفة وبسيطة للجاكيت الحديث' },
];

export const SUIT_VEST_COLLAR_STYLES: Array<{
  id: SuitVestCollarStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'v_neck_classic', label: 'فتحة V كلاسيكية بدون ياقة', shortName: 'فتحة V كلاسيكية', tag: 'قياسي تحت الجاكيت', description: 'تبرز ربطة العنق والقميص بشكل متناسق تحت الجاكيت' },
  { id: 'lapel_vest', label: 'صديري بياقة نوتش', shortName: 'صديري بياقة نوتش', tag: 'فخامة بارزة', description: 'ياقة صغيرة تضيف فخامة واضحة عند ارتداء الصديري منفرداً' },
  { id: 'u_neck', label: 'فتحة U رسمية منخفضة', shortName: 'فتحة U منخفضة', tag: 'سهرة كلاسيك', description: 'انحناءة أنيقة مخصصة لأطقم السهرة والمناسبات الخاصة' },
];

export const SUIT_VEST_BUTTON_STYLES: Array<{
  id: SuitVestButtonStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'single_5btn', label: 'صف واحد بـ 5 أزرار', shortName: 'صف واحد · 5 أزرار', tag: 'التوزيع القياسي', description: 'توزيع متوازن يغطي الواجهة الأمامية بأناقة' },
  { id: 'single_4btn', label: 'صف واحد بـ 4 أزرار', shortName: 'صف واحد · 4 أزرار', tag: 'فتحة أوسع', description: 'فتحة صدر أوسع وإطلالة أخف' },
  { id: 'double_6btn', label: 'صفّين مزدوج بـ 6 أزرار', shortName: 'صفّين · 6 أزرار', tag: 'كلاسيكي متداخل', description: 'صديري كلاسيكي متداخل الأزرار' },
];

export const SUIT_VEST_POCKET_STYLES: Array<{
  id: SuitVestPocketStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'two_welt', label: 'جيبين سفليين مستقيمين', shortName: 'جيبين سفليين', tag: 'نظيف متوازن', description: 'تصميم نظيف ومتوازن لأسفل الصديري' },
  { id: 'four_welt', label: 'أربعة جيوب (صدر + أسفل)', shortName: 'أربعة جيوب', tag: 'صدر + سفلي', description: 'جيبان علويان مع جيبين سفليين متناظرين' },
  { id: 'welt_watch', label: 'جيبين + جيب ساعة', shortName: 'جيبين + ساعة', tag: 'تفصيل كلاسيكي', description: 'جيب ساعة جانبي كلاسيكي مع فتحتين سفليتين' },
];

export const SUIT_FABRIC_TYPES: Array<{
  id: SuitFabricType;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'wool_suiting', label: 'صوف بدلات رسمي', shortName: 'صوف رسمي', tag: 'ثبات وانسياب', description: 'قماش صوفي متماسك يحافظ على رسمة الكتف والانسياب' },
  { id: 'cashmere_wool', label: 'كشمير وصوف فاخر', shortName: 'كشمير وصوف', tag: 'ملمس ناعم', description: 'ملمس ناعم ودفء متوازن للمناسبات الرسمية' },
  { id: 'tropical_wool', label: 'تروبيكال صيفي خفيف', shortName: 'تروبيكال صيفي', tag: 'خفيف ومسامي', description: 'مسامية عالية وخفة مثالية لأجواء الخليج الصيفية' },
  { id: 'tweed_textured', label: 'تويد بنقشة نسيجية', shortName: 'تويد نسيجي', tag: 'ملمس بارز', description: 'نسيج غني بالملمس لإطلالة كلاسيكية مميزة' },
  { id: 'linen_blend', label: 'كتان مخلوط عصري', shortName: 'كتان مخلوط', tag: 'بارد قليل التجعد', description: 'توازن عملي بين البرودة وقلة التجعد' },
];

export const SUIT_COLOR_PRESETS: Array<{
  name: string;
  hex: string;
}> = [
  { name: 'كحلي رسمي', hex: '#1B2D48' },
  { name: 'أسود فحمي', hex: '#181B20' },
  { name: 'رمادي فحمي', hex: '#383E46' },
  { name: 'رمادي متوسط', hex: '#68707A' },
  { name: 'بترولي داكن', hex: '#1F4554' },
  { name: 'بني إسبريسو', hex: '#432F24' },
  { name: 'بيج رملي', hex: '#C7B69C' },
  { name: 'زيتوني كلاسيكي', hex: '#3B4839' },
  { name: 'عنابي داكن', hex: '#5A252E' },
  { name: 'أوف وايت رسمي', hex: '#ECE7DD' },
];

export const DEFAULT_SUIT_JACKET_MEASUREMENTS: SuitJacketMeasurements = {
  unit: 'cm',
  chest: undefined,
  shoulder: undefined,
  waist: undefined,
  sleeveLength: undefined,
  length: undefined,
  notes: '',
};

export const DEFAULT_SUIT_VEST_MEASUREMENTS: SuitVestMeasurements = {
  unit: 'cm',
  chest: undefined,
  shoulder: undefined,
  waist: undefined,
  length: undefined,
  notes: '',
};

export const DEFAULT_SUIT_JACKET_DESIGN: SuitJacketDesignDetails = {
  collarStyle: 'notch_lapel',
  collarName: SUIT_JACKET_COLLAR_STYLES[0].label,
  frontOpeningStyle: 'rounded_cutaway',
  frontOpeningName: SUIT_JACKET_FRONT_OPENING_STYLES[0].label,
  sleeveStyle: 'buttons_4_kissing',
  sleeveName: SUIT_JACKET_SLEEVE_STYLES[0].label,
  buttonStyle: 'single_2btn',
  buttonName: SUIT_JACKET_BUTTON_STYLES[0].label,
  pocketStyle: 'flap_welt',
  pocketName: SUIT_JACKET_POCKET_STYLES[0].label,
  fabricType: 'wool_suiting',
  fabricTypeName: SUIT_FABRIC_TYPES[0].label,
  fabricColor: '#1B2D48',
  fabricColorName: 'كحلي رسمي',
  additionalNotes: '',
};

export const DEFAULT_SUIT_VEST_DESIGN: SuitVestDesignDetails = {
  collarStyle: 'v_neck_classic',
  collarName: SUIT_VEST_COLLAR_STYLES[0].label,
  buttonStyle: 'single_5btn',
  buttonName: SUIT_VEST_BUTTON_STYLES[0].label,
  pocketStyle: 'two_welt',
  pocketName: SUIT_VEST_POCKET_STYLES[0].label,
  fabricType: 'wool_suiting',
  fabricTypeName: SUIT_FABRIC_TYPES[0].label,
  fabricColor: '#1B2D48',
  fabricColorName: 'كحلي رسمي',
  additionalNotes: '',
};

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'received',
  'cutting',
  'sewing',
  'fitting',
  'ready',
  'delivered',
  'cancelled',
]);

function normalizePieceStatus(status?: OrderStatus | string | null, fallback: OrderStatus = 'received'): OrderStatus {
  if (status && VALID_ORDER_STATUSES.has(status as OrderStatus)) {
    return status as OrderStatus;
  }
  return fallback;
}

export function normalizeSuitJacketDesign(
  input?: Partial<SuitJacketDesignDetails> | null
): SuitJacketDesignDetails {
  const collarObj =
    SUIT_JACKET_COLLAR_STYLES.find((c) => c.id === input?.collarStyle) || SUIT_JACKET_COLLAR_STYLES[0];
  const frontOpeningObj =
    SUIT_JACKET_FRONT_OPENING_STYLES.find((f) => f.id === input?.frontOpeningStyle) ||
    SUIT_JACKET_FRONT_OPENING_STYLES[0];
  const sleeveObj =
    SUIT_JACKET_SLEEVE_STYLES.find((s) => s.id === input?.sleeveStyle) ||
    SUIT_JACKET_SLEEVE_STYLES[0];
  const buttonObj =
    SUIT_JACKET_BUTTON_STYLES.find((b) => b.id === input?.buttonStyle) || SUIT_JACKET_BUTTON_STYLES[0];
  const pocketObj =
    SUIT_JACKET_POCKET_STYLES.find((p) => p.id === input?.pocketStyle) || SUIT_JACKET_POCKET_STYLES[0];
  const fabricObj =
    SUIT_FABRIC_TYPES.find((f) => f.id === input?.fabricType) || SUIT_FABRIC_TYPES[0];

  const fabricColor =
    typeof input?.fabricColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(input.fabricColor.trim())
      ? input.fabricColor.trim()
      : DEFAULT_SUIT_JACKET_DESIGN.fabricColor;

  const matchedPreset = SUIT_COLOR_PRESETS.find(
    (c) => c.hex.toLowerCase() === fabricColor.toLowerCase()
  );

  return {
    collarStyle: collarObj.id,
    collarName: input?.collarName || collarObj.label,
    frontOpeningStyle: frontOpeningObj.id,
    frontOpeningName: input?.frontOpeningName || frontOpeningObj.label,
    sleeveStyle: sleeveObj.id,
    sleeveName: input?.sleeveName || sleeveObj.label,
    buttonStyle: buttonObj.id,
    buttonName: input?.buttonName || buttonObj.label,
    pocketStyle: pocketObj.id,
    pocketName: input?.pocketName || pocketObj.label,
    fabricType: fabricObj.id,
    fabricTypeName: input?.fabricTypeName || fabricObj.label,
    fabricColor,
    fabricColorName: input?.fabricColorName || matchedPreset?.name || 'لون مخصص',
    additionalNotes: input?.additionalNotes || '',
  };
}

export function normalizeSuitVestDesign(
  input?: Partial<SuitVestDesignDetails> | null
): SuitVestDesignDetails {
  const collarObj =
    SUIT_VEST_COLLAR_STYLES.find((c) => c.id === input?.collarStyle) || SUIT_VEST_COLLAR_STYLES[0];
  const buttonObj =
    SUIT_VEST_BUTTON_STYLES.find((b) => b.id === input?.buttonStyle) || SUIT_VEST_BUTTON_STYLES[0];
  const pocketObj =
    SUIT_VEST_POCKET_STYLES.find((p) => p.id === input?.pocketStyle) || SUIT_VEST_POCKET_STYLES[0];
  const fabricObj =
    SUIT_FABRIC_TYPES.find((f) => f.id === input?.fabricType) || SUIT_FABRIC_TYPES[0];

  const fabricColor =
    typeof input?.fabricColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(input.fabricColor.trim())
      ? input.fabricColor.trim()
      : DEFAULT_SUIT_VEST_DESIGN.fabricColor;

  const matchedPreset = SUIT_COLOR_PRESETS.find(
    (c) => c.hex.toLowerCase() === fabricColor.toLowerCase()
  );

  return {
    collarStyle: collarObj.id,
    collarName: input?.collarName || collarObj.label,
    buttonStyle: buttonObj.id,
    buttonName: input?.buttonName || buttonObj.label,
    pocketStyle: pocketObj.id,
    pocketName: input?.pocketName || pocketObj.label,
    fabricType: fabricObj.id,
    fabricTypeName: input?.fabricTypeName || fabricObj.label,
    fabricColor,
    fabricColorName: input?.fabricColorName || matchedPreset?.name || 'لون مخصص',
    additionalNotes: input?.additionalNotes || '',
  };
}

export function createDefaultSuitOrderDetails(opts?: {
  hasVest?: boolean;
  jacketMeasurements?: Partial<SuitJacketMeasurements>;
  pantsMeasurements?: Partial<PantsMeasurements>;
  vestMeasurements?: Partial<SuitVestMeasurements>;
  defaultStatus?: OrderStatus;
}): SuitOrderDetails {
  const status = normalizePieceStatus(opts?.defaultStatus, 'received');
  const hasVest = Boolean(opts?.hasVest);
  return {
    hasVest,
    pricingMode: 'components',
    packagePrice: undefined,
    jacket: {
      measurements: { ...DEFAULT_SUIT_JACKET_MEASUREMENTS, ...opts?.jacketMeasurements },
      design: { ...DEFAULT_SUIT_JACKET_DESIGN },
      price: 650,
      status,
      fabricSource: 'inventory',
      fabricMeters: 2.0,
      fabricDetails: `${DEFAULT_SUIT_JACKET_DESIGN.fabricTypeName} - ${DEFAULT_SUIT_JACKET_DESIGN.fabricColorName}`,
    },
    pants: {
      measurements: { ...DEFAULT_PANTS_MEASUREMENTS, ...opts?.pantsMeasurements },
      design: {
        ...DEFAULT_PANTS_DESIGN,
        fabricColor: DEFAULT_SUIT_JACKET_DESIGN.fabricColor,
        fabricColorName: DEFAULT_SUIT_JACKET_DESIGN.fabricColorName,
      },
      price: 250,
      status,
      fabricSource: 'inventory',
      fabricMeters: 1.35,
      fabricDetails: `${DEFAULT_PANTS_DESIGN.fabricTypeName} - ${DEFAULT_SUIT_JACKET_DESIGN.fabricColorName}`,
    },
    vest: {
      measurements: { ...DEFAULT_SUIT_VEST_MEASUREMENTS, ...opts?.vestMeasurements },
      design: { ...DEFAULT_SUIT_VEST_DESIGN },
      price: 200,
      status,
      fabricSource: 'inventory',
      fabricMeters: 0.85,
      fabricDetails: `${DEFAULT_SUIT_VEST_DESIGN.fabricTypeName} - ${DEFAULT_SUIT_VEST_DESIGN.fabricColorName}`,
    },
  };
}

export function normalizeSuitOrderDetails(
  input?: Partial<SuitOrderDetails> | null,
  fallbackStatus: OrderStatus = 'received'
): SuitOrderDetails {
  const defaults = createDefaultSuitOrderDetails({ defaultStatus: fallbackStatus });
  const hasVest = Boolean(input?.hasVest);
  const pricingMode: 'components' | 'package' =
    input?.pricingMode === 'package' ? 'package' : 'components';
  const rawPackagePrice = Number(input?.packagePrice);
  const packagePrice =
    Number.isFinite(rawPackagePrice) && rawPackagePrice > 0
      ? Math.round(rawPackagePrice * 100) / 100
      : undefined;

  const jacketDesign = normalizeSuitJacketDesign(input?.jacket?.design);
  const pantsDesign = normalizePantsDesign(input?.pants?.design);
  const vestDesign = normalizeSuitVestDesign(input?.vest?.design);

  const jacketPrice = Number(input?.jacket?.price);
  const pantsPrice = Number(input?.pants?.price);
  const vestPrice = Number(input?.vest?.price);

  return {
    hasVest,
    pricingMode,
    packagePrice,
    jacket: {
      measurements: { ...defaults.jacket.measurements, ...(input?.jacket?.measurements || {}) },
      design: jacketDesign,
      price: Number.isFinite(jacketPrice) && jacketPrice >= 0 ? jacketPrice : defaults.jacket.price,
      status: normalizePieceStatus(input?.jacket?.status, fallbackStatus),
      fabricSource: input?.jacket?.fabricSource === 'client_provided' ? 'client_provided' : 'inventory',
      inventoryFabricId: input?.jacket?.inventoryFabricId,
      inventoryFabricName: input?.jacket?.inventoryFabricName,
      fabricMeters:
        typeof input?.jacket?.fabricMeters === 'number' && input.jacket.fabricMeters > 0
          ? input.jacket.fabricMeters
          : defaults.jacket.fabricMeters,
      fabricDetails:
        input?.jacket?.fabricDetails ||
        `${jacketDesign.fabricTypeName} - ${jacketDesign.fabricColorName}`,
      notes: input?.jacket?.notes || '',
    },
    pants: {
      measurements: { ...defaults.pants.measurements, ...(input?.pants?.measurements || {}) },
      design: pantsDesign,
      price: Number.isFinite(pantsPrice) && pantsPrice >= 0 ? pantsPrice : defaults.pants.price,
      status: normalizePieceStatus(input?.pants?.status, fallbackStatus),
      fabricSource: input?.pants?.fabricSource === 'client_provided' ? 'client_provided' : 'inventory',
      inventoryFabricId: input?.pants?.inventoryFabricId,
      inventoryFabricName: input?.pants?.inventoryFabricName,
      fabricMeters:
        typeof input?.pants?.fabricMeters === 'number' && input.pants.fabricMeters > 0
          ? input.pants.fabricMeters
          : defaults.pants.fabricMeters,
      fabricDetails:
        input?.pants?.fabricDetails ||
        `${pantsDesign.fabricTypeName} - ${pantsDesign.fabricColorName}`,
      notes: input?.pants?.notes || '',
    },
    vest: hasVest || input?.vest
      ? {
          measurements: {
            ...(defaults.vest?.measurements || DEFAULT_SUIT_VEST_MEASUREMENTS),
            ...(input?.vest?.measurements || {}),
          },
          design: vestDesign,
          price:
            Number.isFinite(vestPrice) && vestPrice >= 0
              ? vestPrice
              : defaults.vest?.price ?? 200,
          status: normalizePieceStatus(input?.vest?.status, fallbackStatus),
          fabricSource: input?.vest?.fabricSource === 'client_provided' ? 'client_provided' : 'inventory',
          inventoryFabricId: input?.vest?.inventoryFabricId,
          inventoryFabricName: input?.vest?.inventoryFabricName,
          fabricMeters:
            typeof input?.vest?.fabricMeters === 'number' && input.vest.fabricMeters > 0
              ? input.vest.fabricMeters
              : defaults.vest?.fabricMeters ?? 0.85,
          fabricDetails:
            input?.vest?.fabricDetails ||
            `${vestDesign.fabricTypeName} - ${vestDesign.fabricColorName}`,
          notes: input?.vest?.notes || '',
        }
      : defaults.vest,
    accessory:
      input?.accessory &&
      (input.accessory.label?.trim() ||
        input.accessory.color?.trim() ||
        (Number(input.accessory.price) || 0) > 0)
        ? {
            ...(input.accessory.label?.trim() ? { label: input.accessory.label.trim() } : {}),
            ...(input.accessory.color?.trim() ? { color: input.accessory.color.trim() } : {}),
            ...(Number(input.accessory.price) > 0
              ? { price: Math.round(Number(input.accessory.price) * 100) / 100 }
              : {}),
          }
        : undefined,
  };
}

export interface SuitPricingSummary {
  jacketPrice: number;
  pantsPrice: number;
  vestPrice: number;
  accessoryPrice: number;
  componentsSubtotal: number;
  packagePrice: number | null;
  isPackagePricing: boolean;
  effectiveTotal: number;
}

export function computeSuitOrderPricing(details?: SuitOrderDetails | null): SuitPricingSummary {
  if (!details) {
    return {
      jacketPrice: 0,
      pantsPrice: 0,
      vestPrice: 0,
      accessoryPrice: 0,
      componentsSubtotal: 0,
      packagePrice: null,
      isPackagePricing: false,
      effectiveTotal: 0,
    };
  }
  const jacketPrice = Math.max(0, Number(details.jacket?.price) || 0);
  const pantsPrice = Math.max(0, Number(details.pants?.price) || 0);
  const vestPrice = details.hasVest ? Math.max(0, Number(details.vest?.price) || 0) : 0;
  const accessoryPrice = Math.max(0, Number(details.accessory?.price) || 0);
  const componentsSubtotal = Math.round((jacketPrice + pantsPrice + vestPrice) * 100) / 100;

  const rawPkg = Number(details.packagePrice);
  const isPackagePricing = details.pricingMode === 'package' && Number.isFinite(rawPkg) && rawPkg > 0;
  const packagePrice = isPackagePricing ? Math.round(rawPkg * 100) / 100 : null;
  const baseTotal = isPackagePricing && packagePrice !== null ? packagePrice : componentsSubtotal;
  const effectiveTotal = Math.round((baseTotal + accessoryPrice) * 100) / 100;

  return {
    jacketPrice,
    pantsPrice,
    vestPrice,
    accessoryPrice,
    componentsSubtotal,
    packagePrice,
    isPackagePricing,
    effectiveTotal,
  };
}

const STAGE_ORDER: Record<OrderStatus, number> = {
  received: 0,
  cutting: 1,
  sewing: 2,
  fitting: 3,
  ready: 4,
  delivered: 5,
  cancelled: 6,
};

export function deriveSuitOverallStatus(details?: SuitOrderDetails | null): OrderStatus {
  if (!details) return 'received';
  const pieceStatuses: OrderStatus[] = [details.jacket.status, details.pants.status];
  if (details.hasVest && details.vest) {
    pieceStatuses.push(details.vest.status);
  }
  const active = pieceStatuses.filter((s) => s !== 'cancelled');
  if (active.length === 0) return 'cancelled';
  if (active.every((s) => s === 'delivered')) return 'delivered';
  if (active.every((s) => s === 'ready' || s === 'delivered')) return 'ready';

  let minRank = STAGE_ORDER.delivered;
  let earliest: OrderStatus = active[0];
  for (const s of active) {
    const rank = STAGE_ORDER[s] ?? 0;
    if (rank < minRank) {
      minRank = rank;
      earliest = s;
    }
  }
  return earliest;
}

export function getSuitPieceList(details?: SuitOrderDetails | null): Array<{
  key: 'jacket' | 'pants' | 'vest';
  label: string;
  price: number;
  status: OrderStatus;
  fabricDetails?: string;
  fabricMeters?: number;
}> {
  if (!details) return [];
  const items: Array<{
    key: 'jacket' | 'pants' | 'vest';
    label: string;
    price: number;
    status: OrderStatus;
    fabricDetails?: string;
    fabricMeters?: number;
  }> = [
    {
      key: 'jacket',
      label: 'الجاكيت',
      price: Number(details.jacket.price) || 0,
      status: details.jacket.status,
      fabricDetails: details.jacket.fabricDetails,
      fabricMeters: details.jacket.fabricMeters,
    },
    {
      key: 'pants',
      label: 'البنطال',
      price: Number(details.pants.price) || 0,
      status: details.pants.status,
      fabricDetails: details.pants.fabricDetails,
      fabricMeters: details.pants.fabricMeters,
    },
  ];
  if (details.hasVest && details.vest) {
    items.push({
      key: 'vest',
      label: 'الصديري',
      price: Number(details.vest.price) || 0,
      status: details.vest.status,
      fabricDetails: details.vest.fabricDetails,
      fabricMeters: details.vest.fabricMeters,
    });
  }
  return items;
}

export function isSuitOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  return order.type === 'suit' || order.category === 'suit' || Boolean(order.suitDetails);
}

export function generateSuitOrderNumber(): string {
  const yr = new Date().getFullYear().toString().slice(-2);
  let rand = Math.floor(1000 + Math.random() * 9000);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    rand = 1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
  }
  return `SU-${yr}-${rand}`;
}
