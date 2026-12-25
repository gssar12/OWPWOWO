import {
  Order,
  ShirtButtonType,
  ShirtCollarStyle,
  ShirtCuffClosureType,
  ShirtCuffStyle,
  ShirtCufflinkStyle,
  ShirtDesignDetails,
  ShirtFabricType,
  ShirtMeasurements,
  ShirtPlacketStyle,
  ShirtPocketStyle,
} from '../types';

export const SHIRT_COLLAR_STYLES: Array<{
  id: ShirtCollarStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'classic_point', label: 'ياقة كلاسيكية مدببة', shortName: 'كلاسيكية مدببة', tag: 'قياسي متوازن', description: 'ياقة رسمية متوازنة تناسب العمل والمناسبات' },
  { id: 'spread_italian', label: 'ياقة إيطالية عريضة', shortName: 'إيطالية عريضة', tag: 'انفراج واسع', description: 'فتحة واسعة أنيقة مع ربطة العنق أو بدونها' },
  { id: 'button_down', label: 'ياقة بأزرار تثبيت', shortName: 'بأزرار تثبيت', tag: 'ثبات عملي', description: 'أطراف مثبّتة بأزرار صغيرة لإطلالة مرتبة' },
  { id: 'mandarin_stand', label: 'ياقة واقفة (صيني)', shortName: 'ياقة صيني', tag: 'عصري بدون قلبة', description: 'طوق عمودي عصري بدون قلبة' },
  { id: 'french_wing', label: 'ياقة رسمية فرنسية', shortName: 'رسمية فرنسية', tag: 'مناسبات خاصة', description: 'ياقة مرتفعة بأطراف مثلثة فاخرة للمناسبات' },
];

export const SHIRT_PLACKET_STYLES: Array<{
  id: ShirtPlacketStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'standard_placket', label: 'مرد أمامي كلاسيكي', shortName: 'مرد كلاسيكي', tag: 'شريط بدرزة مزدوجة', description: 'شريط أمامي بارز بدرزة جانبية مزدوجة وأزرار ظاهرة لمظهر تقليدي متقن' },
  { id: 'french_front', label: 'مرد فرنسي أملس (بدون شريط)', shortName: 'مرد فرنسي أملس', tag: 'انسياب ناعم', description: 'واجهة أمامية نظيفة بأزرار ظاهرة مباشرة بدون شريط أو درزة جانبية' },
  { id: 'covered_fly', label: 'مرد مخفي للأزرار (توكسيدو)', shortName: 'مرد مخفي فاخر', tag: 'رسمي أنيق', description: 'طية قماشية إضافية تخفي الأزرار بالكامل لمظهر رسمي موحّد' },
];

export const SHIRT_CUFF_STYLES: Array<{
  id: ShirtCuffStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'rounded_single', label: 'أسورة دائرية بحافة ناعمة', shortName: 'أسورة دائرية', tag: 'مريح عملي', description: 'طرف مريح بحافة دائرية متوازنة' },
  { id: 'angled_mitered', label: 'أسورة مشطوفة (مائلة)', shortName: 'أسورة مشطوفة', tag: 'زوايا هندسية', description: 'زوايا مقطوعة بشكل هندسي أنيق' },
  { id: 'french_double', label: 'أسورة فرنسية مزدوجة', shortName: 'أسورة فرنسية', tag: 'مطوية للكبك', description: 'طبقة مطوية فاخرة تناسب الكبك أو الإغلاق المزدوج' },
  { id: 'convertible_double', label: 'أسورة طويلة عريضة', shortName: 'أسورة عريضة', tag: 'ثبات طولي', description: 'ثبات إضافي عند المعصم بتفصيل طولي متقن' },
];

export const SHIRT_CUFF_CLOSURES: Array<{
  id: ShirtCuffClosureType;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'button', label: 'إغلاق بزر', shortName: 'إغلاق بزر', tag: 'عملي يومي', description: 'إغلاق كلاسيكي عملي بأزرار القميص المختارة' },
  { id: 'cufflink', label: 'إغلاق بكبك', shortName: 'إغلاق بكبك', tag: 'فتحة كبك رسمية', description: 'فتحة مخصصة لتركيب الكبك المعدني الرسمي' },
];

export const SHIRT_CUFFLINK_STYLES: Array<{
  id: ShirtCufflinkStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'round', label: 'كبك دائري', shortName: 'دائري', tag: 'كلاسيك ناعم', description: 'تصميم دائري كلاسيكي ناعم على الأسورة' },
  { id: 'square', label: 'كبك مربع', shortName: 'مربع', tag: 'هندسي رسمي', description: 'حواف متساوية بحضور هندسي رسمي' },
  { id: 'rectangle', label: 'كبك مستطيل', shortName: 'مستطيل', tag: 'شريط طولي', description: 'شريط معدني طولي أنيق للمناسبات' },
];

export const SHIRT_POCKET_STYLES: Array<{
  id: ShirtPocketStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'left_chest', label: 'جيب صدر يسار قياسي', shortName: 'جيب صدر يسار', tag: 'كلاسيكي مفرد', description: 'جيب كلاسيكي مفرد على جهة القلب' },
  { id: 'none', label: 'بدون جيب (سادة)', shortName: 'بدون جيب', tag: 'واجهة صافية', description: 'صدر نظيف بالكامل لإطلالة رسمية' },
  { id: 'mitered_chest', label: 'جيب صدر مشطوف الزوايا', shortName: 'مشطوف الزوايا', tag: 'تفصيل عصري', description: 'جيب يسار بحواف سفلية مائلة وحلقة دقيقة' },
  { id: 'dual_flap', label: 'جيبان بغطاء وأزرار', shortName: 'جيبان بغطاء', tag: 'عملي متناظر', description: 'جيبان متناظران على الصدر بغطاء وزر' },
];

export const SHIRT_BUTTON_TYPES: Array<{
  id: ShirtButtonType;
  label: string;
  shortName: string;
  tag: string;
  description: string;
  hex: string;
  rimHex: string;
}> = [
  { id: 'pearl_white', label: 'أزرار لؤلؤية بيضاء', shortName: 'لؤلؤي أبيض', tag: 'كلاسيك لامع', description: 'أزرار صدفية لؤلؤية تمنح القميص لمعاناً كلاسيكياً', hex: '#FAF8F2', rimHex: '#CBD5E1' },
  { id: 'charcoal_dark', label: 'أزرار فحمية داكنة', shortName: 'فحمي داكن', tag: 'عصري متباين', description: 'أزرار داكنة أنيقة تبرز فوق الألوان الفاتحة والداكنة', hex: '#27272A', rimHex: '#52525B' },
  { id: 'horn_wood', label: 'أزرار خشبية / عظمية', shortName: 'خشبي طبيعي', tag: 'دافئ راقٍ', description: 'ملمس طبيعي دافئ يتناغم مع الكتان والأكسفورد', hex: '#7C4D2B', rimHex: '#A1623B' },
  { id: 'navy_matte', label: 'أزرار كحلية مطفية', shortName: 'كحلي مطفي', tag: 'هادئ متناسق', description: 'تشطيب كحلي مطفي للقمصان السماوية والعملية', hex: '#1E3A5F', rimHex: '#3B5E8C' },
  { id: 'metal_silver', label: 'أزرار فضية معدنية', shortName: 'فضي معدني', tag: 'لمسة حادة', description: 'أزرار معدنية صلبة لإطلالة حادة وعصرية', hex: '#CBD5E1', rimHex: '#64748B' },
];

export const SHIRT_FABRIC_TYPES: Array<{
  id: ShirtFabricType;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'egyptian_cotton', label: 'قطن مصري فاخر', shortName: 'قطن مصري', tag: 'نعومة وتهوية', description: 'ناعم ومريح وتهوية عالية طوال اليوم' },
  { id: 'oxford_weave', label: 'أوكسفورد منسوج', shortName: 'أوكسفورد', tag: 'نسيج متين', description: 'نسيج متين بملمس بارز مناسب لليومي والرسمي' },
  { id: 'poplin_crisp', label: 'بوبلين رسمي ناعم', shortName: 'بوبلين رسمي', tag: 'أملس مشدود', description: 'سطح أملس ومشدود للمظهر المكتبي' },
  { id: 'linen_breeze', label: 'كتان صيفي بارد', shortName: 'كتان صيفي', tag: 'بارد مسامي', description: 'خفيف ومسامي لأجواء الصيف الحارة' },
  { id: 'twill_herringbone', label: 'تويل محبوك (مائل)', shortName: 'تويل محبوك', tag: 'حياكة مائلة', description: 'خطوط حياكة مائلة تعطي لمعاناً راقياً' },
];

export const SHIRT_COLOR_PRESETS: Array<{
  name: string;
  hex: string;
}> = [
  { name: 'أبيض ناصع', hex: '#FFFFFF' },
  { name: 'سماوي فاتح', hex: '#CFE4F7' },
  { name: 'كحلي ليلي', hex: '#1B2E4B' },
  { name: 'أسود كلاسيك', hex: '#1C1F24' },
  { name: 'رمادي فضي', hex: '#C7CDD4' },
  { name: 'بيج رملي', hex: '#E3D5C1' },
  { name: 'أخضر زيتوني', hex: '#4B5B47' },
  { name: 'عنابي داكن', hex: '#5D232E' },
  { name: 'أزرق مقلم هادئ', hex: '#7FA3C7' },
  { name: 'سومون / وردي هادئ', hex: '#EED6D3' },
];

export const SHIRT_MEASUREMENT_FIELDS: Array<{
  key: keyof Pick<ShirtMeasurements, 'neck' | 'shoulder' | 'chest' | 'waist' | 'sleeveLength' | 'length'>;
  label: string;
  shortLabel: string;
  placeholderCm: string;
  placeholderInch: string;
}> = [
  { key: 'neck', label: 'الرقبة', shortLabel: 'الرقبة', placeholderCm: '41', placeholderInch: '16' },
  { key: 'shoulder', label: 'الكتف', shortLabel: 'الكتف', placeholderCm: '46', placeholderInch: '18' },
  { key: 'chest', label: 'الصدر', shortLabel: 'الصدر', placeholderCm: '108', placeholderInch: '42.5' },
  { key: 'waist', label: 'الخصر', shortLabel: 'الخصر', placeholderCm: '96', placeholderInch: '38' },
  { key: 'sleeveLength', label: 'طول الكم', shortLabel: 'الكم', placeholderCm: '63', placeholderInch: '24.8' },
  { key: 'length', label: 'الطول', shortLabel: 'الطول', placeholderCm: '76', placeholderInch: '30' },
];

export const DEFAULT_SHIRT_MEASUREMENTS: ShirtMeasurements = {
  unit: 'cm',
  neck: undefined,
  shoulder: undefined,
  chest: undefined,
  waist: undefined,
  sleeveLength: undefined,
  length: undefined,
  notes: '',
};

export const DEFAULT_SHIRT_DESIGN: ShirtDesignDetails = {
  collarStyle: 'classic_point',
  collarName: SHIRT_COLLAR_STYLES[0].label,
  cuffStyle: 'rounded_single',
  cuffName: SHIRT_CUFF_STYLES[0].label,
  cuffClosure: 'button',
  cuffClosureName: SHIRT_CUFF_CLOSURES[0].label,
  cufflinkStyle: 'round',
  cufflinkName: SHIRT_CUFFLINK_STYLES[0].label,
  cufflinkNote: '',
  placketStyle: 'standard_placket',
  placketName: SHIRT_PLACKET_STYLES[0].label,
  pocketStyle: 'left_chest',
  pocketName: SHIRT_POCKET_STYLES[0].label,
  buttonType: 'pearl_white',
  buttonTypeName: SHIRT_BUTTON_TYPES[0].label,
  fabricType: 'egyptian_cotton',
  fabricTypeName: SHIRT_FABRIC_TYPES[0].label,
  fabricColor: '#FFFFFF',
  fabricColorName: 'أبيض ناصع',
  additionalNotes: '',
};

export function normalizeShirtDesign(
  input?: Partial<ShirtDesignDetails> | null
): ShirtDesignDetails {
  const collarObj =
    SHIRT_COLLAR_STYLES.find((c) => c.id === input?.collarStyle) || SHIRT_COLLAR_STYLES[0];
  const cuffObj =
    SHIRT_CUFF_STYLES.find((c) => c.id === input?.cuffStyle) || SHIRT_CUFF_STYLES[0];
  const inferredClosure: ShirtCuffClosureType =
    input?.cuffClosure === 'cufflink' || input?.cuffClosure === 'button'
      ? input.cuffClosure
      : cuffObj.id === 'french_double'
      ? 'cufflink'
      : 'button';
  const cuffClosureObj =
    SHIRT_CUFF_CLOSURES.find((c) => c.id === inferredClosure) || SHIRT_CUFF_CLOSURES[0];
  const cufflinkObj =
    SHIRT_CUFFLINK_STYLES.find((c) => c.id === input?.cufflinkStyle) || SHIRT_CUFFLINK_STYLES[0];
  const placketObj =
    SHIRT_PLACKET_STYLES.find((p) => p.id === input?.placketStyle) || SHIRT_PLACKET_STYLES[0];
  const pocketObj =
    SHIRT_POCKET_STYLES.find((p) => p.id === input?.pocketStyle) || SHIRT_POCKET_STYLES[0];
  const buttonObj =
    SHIRT_BUTTON_TYPES.find((b) => b.id === input?.buttonType) || SHIRT_BUTTON_TYPES[0];
  const fabricObj =
    SHIRT_FABRIC_TYPES.find((f) => f.id === input?.fabricType) || SHIRT_FABRIC_TYPES[0];

  const fabricColor =
    typeof input?.fabricColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(input.fabricColor.trim())
      ? input.fabricColor.trim()
      : DEFAULT_SHIRT_DESIGN.fabricColor;

  const matchedPreset = SHIRT_COLOR_PRESETS.find(
    (c) => c.hex.toLowerCase() === fabricColor.toLowerCase()
  );

  return {
    collarStyle: collarObj.id,
    collarName: input?.collarName || collarObj.label,
    cuffStyle: cuffObj.id,
    cuffName: input?.cuffName || cuffObj.label,
    cuffClosure: cuffClosureObj.id,
    cuffClosureName: input?.cuffClosureName || cuffClosureObj.label,
    cufflinkStyle: cufflinkObj.id,
    cufflinkName: input?.cufflinkName || cufflinkObj.label,
    cufflinkNote: input?.cufflinkNote || '',
    placketStyle: placketObj.id,
    placketName: input?.placketName || placketObj.label,
    pocketStyle: pocketObj.id,
    pocketName: input?.pocketName || pocketObj.label,
    buttonType: buttonObj.id,
    buttonTypeName: input?.buttonTypeName || buttonObj.label,
    fabricType: fabricObj.id,
    fabricTypeName: input?.fabricTypeName || fabricObj.label,
    fabricColor,
    fabricColorName: input?.fabricColorName || matchedPreset?.name || 'لون مخصص',
    additionalNotes: input?.additionalNotes || '',
  };
}

export function isShirtOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  return order.type === 'shirt' || order.category === 'shirt' || Boolean(order.shirtDetails);
}

export function generateShirtOrderNumber(): string {
  const yr = new Date().getFullYear().toString().slice(-2);
  let rand = Math.floor(1000 + Math.random() * 9000);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    rand = 1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
  }
  return `SH-${yr}-${rand}`;
}
