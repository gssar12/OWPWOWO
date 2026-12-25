import { scheduleMirrorKey } from '../utils/unifiedStorageAdapter';
import {
  Client,
  Order,
  YalakButtonType,
  YalakCollarStyle,
  YalakEdgeTrimStyle,
  YalakFabricType,
  YalakFrontOpeningStyle,
  YalakMeasurements,
  YalakModelOption,
  YalakPocketStyle,
} from '../types';
import { dispatchLocalWorkshopMutation } from '../utils/syncEvents';

const CUSTOM_YALAK_MODELS_STORAGE_KEY = 'khayat_custom_yalak_models_v1';

export const BASE_YALAK_MODELS: YalakModelOption[] = [
  {
    id: 'classic_single',
    name: 'السديري الكلاسيكي (وجه واحد)',
    description: 'الموديل الأساسي للسديري الرجالي بلا أكمام الذي يُلبس فوق الثوب بوجه خارجي واحد.',
    isReversible: false,
    isCustom: false,
  },
  {
    id: 'classic_reversible',
    name: 'السديري ذو الوجهين (قابل للقلب)',
    description: 'سديري رجالي بوجهين مستقلين يسمح بتحديد لون للوجه الأول ولون مختلف للوجه الثاني.',
    isReversible: true,
    isCustom: false,
  },
];

export interface YalakColorPreset {
  id: string;
  name: string;
  hex: string;
}

export const YALAK_COLOR_PRESETS: YalakColorPreset[] = [
  { id: 'charcoal_black', name: 'أسود فحمي', hex: '#18181b' },
  { id: 'royal_navy', name: 'كحلي ملكي', hex: '#1e3a5f' },
  { id: 'dark_brown', name: 'بني داكن', hex: '#4a3525' },
  { id: 'sand_beige', name: 'بيج رملي', hex: '#c8b294' },
  { id: 'camel_tan', name: 'جملي دافئ', hex: '#9c7853' },
  { id: 'steel_grey', name: 'رمادي فولاذي', hex: '#525866' },
  { id: 'olive_deep', name: 'زيتي داكن', hex: '#3d4d3a' },
  { id: 'burgundy', name: 'عنابي كلاسيكي', hex: '#5c1f2b' },
  { id: 'ivory_cream', name: 'سكري / أبيض دافئ', hex: '#ede6d8' },
];

export interface YalakOptionCatalogItem<T extends string = string> {
  id: T;
  name: string;
  shortName: string;
  description: string;
  tag?: string;
}

export const YALAK_FABRIC_TYPES: YalakOptionCatalogItem<YalakFabricType>[] = [
  {
    id: 'wool_joookh',
    name: 'جوخ شتوي كلاسيكي',
    shortName: 'جوخ شتوي',
    description: 'نسيج صوفي متماسك بوقفة ثابتة ودافئة فوق الثوب.',
    tag: 'الأكثر طلباً',
  },
  {
    id: 'cashmere',
    name: 'كشمير ناعم فاخر',
    shortName: 'كشمير',
    description: 'ملمس ناعم رفيع الحياكة بانسيابية هادئة ومظهر رسمي.',
    tag: 'فاخر',
  },
  {
    id: 'suede_velvet',
    name: 'شامواه / مخمل مطفي',
    shortName: 'شامواه',
    description: 'سطح مخملي مطفي ناعم يعكس الإضاءة بدفء وعمق لوني.',
    tag: 'شتوي دافئ',
  },
  {
    id: 'linen_summer',
    name: 'كتان صيفي خفيف',
    shortName: 'كتان خفيف',
    description: 'نسج متقاطع خفيف ومسامي مناسب للأجواء المعتدلة والصيفية.',
    tag: 'خفيف',
  },
  {
    id: 'jacquard_twill',
    name: 'صوف تويل مائل',
    shortName: 'تويل مائل',
    description: 'خطوط نسج مائلة واضحة تمنح القماش تبايناً تراثياً متقناً.',
    tag: 'تراثي',
  },
];

export const YALAK_COLLAR_STYLES: YalakOptionCatalogItem<YalakCollarStyle>[] = [
  {
    id: 'v_neck_classic',
    name: 'فتحة V كلاسيكية',
    shortName: 'فتحة V',
    description: 'القصة التقليدية للسديري بدون ياقة مرتفعة لتظهر ياقة الثوب بوضوح.',
    tag: 'قياسي',
  },
  {
    id: 'mandarin_stand',
    name: 'ياقة صينية قائمة',
    shortName: 'ياقة قائمة',
    description: 'شريط ياقة أنيق منخفض يحيط بفتحة الرقبة ويتكامل مع فتحة الصدر.',
    tag: 'رسمي',
  },
  {
    id: 'round_open',
    name: 'فتحة صدر دائرية',
    shortName: 'دائرية مفتوحة',
    description: 'انحناءة دائرية متدرجة عند الرقبة تمنح راحة إضافية حول ياقة الثوب.',
    tag: 'مريح',
  },
];

export const YALAK_FRONT_OPENING_STYLES: YalakOptionCatalogItem<YalakFrontOpeningStyle>[] = [
  {
    id: 'standard_buttons',
    name: 'فتحة أمامية بأزرار ظاهرة',
    shortName: 'أزرار ظاهرة',
    description: 'الواجهة الكلاسيكية للسديري بتداخل خفيف وأزرار ظاهرة مرتبة.',
    tag: 'قياسي',
  },
  {
    id: 'hidden_placket',
    name: 'فتحة بمرد مخفي للأزرار',
    shortName: 'مرد مخفي',
    description: 'شريط قماشي نظيف يغطي الأزرار لمظهر رسمي موحّد.',
    tag: 'أنيق',
  },
  {
    id: 'straight_cutaway',
    name: 'فتحة بزاوية سفلية مستقيمة',
    shortName: 'حافة مستقيمة',
    description: 'التقاء أمامي بخط أفقي مستقيم أسفل الصدر بدون ثلمة عميقة.',
    tag: 'رسمي',
  },
  {
    id: 'open_drape',
    name: 'فتحة أمامية مفتوحة (بدون إغلاق)',
    shortName: 'مفتوحة منسدلة',
    description: 'يلق مفتوح من الأمام بانسياب طبيعي يُبرز مقدمة الثوب.',
    tag: 'عصري',
  },
];

export const YALAK_BUTTON_TYPES: YalakOptionCatalogItem<YalakButtonType>[] = [
  {
    id: 'fabric_covered',
    name: 'أزرار مغلفة بالقماش',
    shortName: 'مغلف بالقماش',
    description: 'أزرار ملبسة من نفس قماش ولون اليلق لمظهر تقليدي متجانس.',
    tag: 'تقليدي',
  },
  {
    id: 'wood_horn',
    name: 'أزرار خشب / قرن طبيعي',
    shortName: 'خشب طبيعي',
    description: 'نغمة خشبية كلاسيكية دافئة تتناغم مع الجوخ والكشمير والبيج.',
    tag: 'كلاسيك',
  },
  {
    id: 'gold_metal',
    name: 'أزرار معدنية ذهبية',
    shortName: 'معدني ذهبي',
    description: 'أزرار معدنية بلمعة ذهبية هادئة مخصصة للمناسبات والضيافة.',
    tag: 'مناسبات',
  },
  {
    id: 'silver_metal',
    name: 'أزرار معدنية فضية',
    shortName: 'معدني فضي',
    description: 'تشطيب معدني فضي أنيق يناسب الألوان الكحلية والرمادية والسوداء.',
    tag: 'حديث',
  },
  {
    id: 'pearl',
    name: 'أزرار صدف طبيعي',
    shortName: 'صدف طبيعي',
    description: 'أزرار صدفية لامعة متوازنة وخفيفة الوزن.',
    tag: 'خفيف',
  },
];

export const YALAK_EDGE_TRIM_STYLES: YalakOptionCatalogItem<YalakEdgeTrimStyle>[] = [
  {
    id: 'self_piping',
    name: 'قيطان بلون القماش',
    shortName: 'قيطان متطابق',
    description: 'برواز خياطة محبوك يحدد حافة الفتحة والجيوب وحردة الإبط.',
    tag: 'متوازن',
  },
  {
    id: 'plain_clean',
    name: 'حافة نظيفة (خياطة داخلية)',
    shortName: 'حافة سادة',
    description: 'إنهاء مسطح ناعم بخياطة مخفية نظيفة بدون قيطان بارز.',
    tag: 'سادة',
  },
  {
    id: 'gold_braid',
    name: 'قيطان ذهبي تراثي',
    shortName: 'قيطان ذهبي',
    description: 'تحديد رفيع بلون ذهبي على طول الفتحة الأمامية وأطراف الجيوب.',
    tag: 'تراثي',
  },
  {
    id: 'contrast_piping',
    name: 'قيطان بلون متباين',
    shortName: 'قيطان متباين',
    description: 'برواز بلون متباين (أو لون الوجه الثاني في الموديل القابل للقلب).',
    tag: 'مميز',
  },
];

export const YALAK_POCKET_STYLES: YalakOptionCatalogItem<YalakPocketStyle>[] = [
  {
    id: 'welt_slit',
    name: 'جيوب شق سفلية بشفة',
    shortName: 'جيوب شق',
    description: 'جيبان سفليان مائلان أو أفقيان بشفة نظيفة — القصة الكلاسيكية للسديري.',
    tag: 'كلاسيكي',
  },
  {
    id: 'patch_pointed',
    name: 'جيوب خارجية سفلية',
    shortName: 'جيوب خارجية',
    description: 'جيبان سفليان خارجيان بخياطة ظاهرة دقيقة.',
    tag: 'عملي',
  },
  {
    id: 'chest_and_lower',
    name: 'جيب صدر + جيوب سفلية',
    shortName: 'صدر + سفلي',
    description: 'جيب صدري علوي لحفظ القلم أو النظارة مع جيبين سفليين بشفة.',
    tag: 'متعدد',
  },
  {
    id: 'hidden',
    name: 'بدون جيوب ظاهرة',
    shortName: 'بدون جيوب',
    description: 'واجهة أمامية ملساء تبرز نقاء القماش والأزرار فقط.',
    tag: 'بسيط',
  },
];

export interface YalakStylePreset {
  id: string;
  label: string;
  subtitle: string;
  swatchPrimary: string;
  swatchSecondary?: string;
  patch: {
    modelId?: string;
    modelName?: string;
    isReversible?: boolean;
    fabricType: YalakFabricType;
    fabricTypeName: string;
    faceOneColor: string;
    faceOneColorName: string;
    faceTwoColor?: string;
    faceTwoColorName?: string;
    collarStyle: YalakCollarStyle;
    collarName: string;
    frontOpeningStyle: YalakFrontOpeningStyle;
    frontOpeningName: string;
    buttonType: YalakButtonType;
    buttonTypeName: string;
    buttonCount: number;
    edgeTrimStyle: YalakEdgeTrimStyle;
    edgeTrimName: string;
    pocketStyle: YalakPocketStyle;
    pocketName: string;
  };
}

export const YALAK_STYLE_PRESETS: YalakStylePreset[] = [
  {
    id: 'royal_black_gold',
    label: 'ملكي أسود',
    subtitle: 'جوخ وقيطان ذهبي',
    swatchPrimary: '#18181b',
    swatchSecondary: '#d4af37',
    patch: {
      modelId: 'classic_single',
      modelName: 'السديري الكلاسيكي (وجه واحد)',
      isReversible: false,
      fabricType: 'wool_joookh',
      fabricTypeName: 'جوخ شتوي كلاسيكي',
      faceOneColor: '#18181b',
      faceOneColorName: 'أسود فحمي',
      collarStyle: 'v_neck_classic',
      collarName: 'فتحة V كلاسيكية',
      frontOpeningStyle: 'standard_buttons',
      frontOpeningName: 'فتحة أمامية بأزرار ظاهرة',
      buttonType: 'gold_metal',
      buttonTypeName: 'أزرار معدنية ذهبية',
      buttonCount: 5,
      edgeTrimStyle: 'gold_braid',
      edgeTrimName: 'قيطان ذهبي تراثي',
      pocketStyle: 'chest_and_lower',
      pocketName: 'جيب صدر + جيوب سفلية',
    },
  },
  {
    id: 'winter_sand_classic',
    label: 'شتوي رملي',
    subtitle: 'كشمير وأزرار خشب',
    swatchPrimary: '#c8b294',
    swatchSecondary: '#6f4a2d',
    patch: {
      modelId: 'classic_single',
      modelName: 'السديري الكلاسيكي (وجه واحد)',
      isReversible: false,
      fabricType: 'cashmere',
      fabricTypeName: 'كشمير ناعم فاخر',
      faceOneColor: '#c8b294',
      faceOneColorName: 'بيج رملي',
      collarStyle: 'mandarin_stand',
      collarName: 'ياقة صينية قائمة',
      frontOpeningStyle: 'standard_buttons',
      frontOpeningName: 'فتحة أمامية بأزرار ظاهرة',
      buttonType: 'wood_horn',
      buttonTypeName: 'أزرار خشب / قرن طبيعي',
      buttonCount: 6,
      edgeTrimStyle: 'self_piping',
      edgeTrimName: 'قيطان بلون القماش',
      pocketStyle: 'welt_slit',
      pocketName: 'جيوب شق سفلية بشفة',
    },
  },
  {
    id: 'royal_navy_formal',
    label: 'كحلي رسمي',
    subtitle: 'مرد مخفي نظيف',
    swatchPrimary: '#1e3a5f',
    swatchSecondary: '#cbd5e1',
    patch: {
      modelId: 'classic_single',
      modelName: 'السديري الكلاسيكي (وجه واحد)',
      isReversible: false,
      fabricType: 'wool_joookh',
      fabricTypeName: 'جوخ شتوي كلاسيكي',
      faceOneColor: '#1e3a5f',
      faceOneColorName: 'كحلي ملكي',
      collarStyle: 'v_neck_classic',
      collarName: 'فتحة V كلاسيكية',
      frontOpeningStyle: 'hidden_placket',
      frontOpeningName: 'فتحة بمرد مخفي للأزرار',
      buttonType: 'silver_metal',
      buttonTypeName: 'أزرار معدنية فضية',
      buttonCount: 5,
      edgeTrimStyle: 'plain_clean',
      edgeTrimName: 'حافة نظيفة (خياطة داخلية)',
      pocketStyle: 'welt_slit',
      pocketName: 'جيوب شق سفلية بشفة',
    },
  },
  {
    id: 'reversible_duo',
    label: 'وجهين فاخر',
    subtitle: 'عنابي وبيج مفتوح',
    swatchPrimary: '#5c1f2b',
    swatchSecondary: '#c8b294',
    patch: {
      modelId: 'classic_reversible',
      modelName: 'السديري ذو الوجهين (قابل للقلب)',
      isReversible: true,
      fabricType: 'suede_velvet',
      fabricTypeName: 'شامواه / مخمل مطفي',
      faceOneColor: '#5c1f2b',
      faceOneColorName: 'عنابي كلاسيكي',
      faceTwoColor: '#c8b294',
      faceTwoColorName: 'بيج رملي',
      collarStyle: 'round_open',
      collarName: 'فتحة صدر دائرية',
      frontOpeningStyle: 'open_drape',
      frontOpeningName: 'فتحة أمامية مفتوحة (بدون إغلاق)',
      buttonType: 'fabric_covered',
      buttonTypeName: 'أزرار مغلفة بالقماش',
      buttonCount: 5,
      edgeTrimStyle: 'contrast_piping',
      edgeTrimName: 'قيطان بلون متباين',
      pocketStyle: 'welt_slit',
      pocketName: 'جيوب شق سفلية بشفة',
    },
  },
];

export const DEFAULT_YALAK_MEASUREMENTS: YalakMeasurements = {
  unit: 'cm',
  length: undefined,
  chest: undefined,
  waist: undefined,
  shoulder: undefined,
  neckOpening: undefined,
  armhole: undefined,
  backWidth: undefined,
  frontClosureLength: undefined,
  notes: '',
};

export const YALAK_MEASUREMENT_FIELDS: Array<{
  key: keyof Pick<
    YalakMeasurements,
    'length' | 'chest' | 'waist' | 'shoulder' | 'neckOpening' | 'armhole' | 'backWidth' | 'frontClosureLength'
  >;
  label: string;
  shortLabel: string;
  placeholderCm: string;
  placeholderInch: string;
}> = [
  { key: 'length', label: 'طول اليلق', shortLabel: 'الطول', placeholderCm: '68', placeholderInch: '27' },
  { key: 'chest', label: 'محيط / عرض الصدر', shortLabel: 'الصدر', placeholderCm: '56', placeholderInch: '22' },
  { key: 'waist', label: 'الخصر', shortLabel: 'الخصر', placeholderCm: '54', placeholderInch: '21.5' },
  { key: 'shoulder', label: 'عرض الكتف', shortLabel: 'الكتف', placeholderCm: '44', placeholderInch: '17.5' },
  { key: 'neckOpening', label: 'فتحة الرقبة', shortLabel: 'الرقبة', placeholderCm: '18', placeholderInch: '7' },
  { key: 'armhole', label: 'حردة الإبط', shortLabel: 'الإبط', placeholderCm: '24', placeholderInch: '9.5' },
  { key: 'backWidth', label: 'عرض الظهر', shortLabel: 'الظهر', placeholderCm: '42', placeholderInch: '16.5' },
  { key: 'frontClosureLength', label: 'طول الفتحة الأمامية', shortLabel: 'الفتحة الأمامية', placeholderCm: '48', placeholderInch: '19' },
];

export function getCustomYalakModels(workshopId?: string): YalakModelOption[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_YALAK_MODELS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized: YalakModelOption[] = parsed.filter(
      (m): m is YalakModelOption => Boolean(m && typeof m.id === 'string' && typeof m.name === 'string')
    );
    if (!workshopId) return normalized;
    return normalized.filter((m) => !m.workshopId || m.workshopId === workshopId);
  } catch {
    return [];
  }
}

export function getAllYalakModels(workshopId?: string): YalakModelOption[] {
  const custom = getCustomYalakModels(workshopId);
  const seen = new Set(BASE_YALAK_MODELS.map((m) => m.id));
  const merged = [...BASE_YALAK_MODELS];
  for (const item of custom) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function saveCustomYalakModel(
  model: Omit<YalakModelOption, 'id' | 'isCustom' | 'createdAt'> & { id?: string },
  workshopId?: string
): YalakModelOption {
  const allStored = getCustomYalakModels();
  const cleanName = model.name.trim();
  const newModel: YalakModelOption = {
    id: model.id?.trim() || `yalak-mod-${Date.now()}`,
    name: cleanName,
    description: model.description.trim() || 'موديل يلق مخصص للمشغل',
    isReversible: Boolean(model.isReversible),
    isCustom: true,
    workshopId: workshopId || 'shop-main',
    createdAt: new Date().toISOString(),
  };

  const filtered = allStored.filter((m) => m.id !== newModel.id);
  const updated = [...filtered, newModel];
  try {
    const serialized = JSON.stringify(updated);
    localStorage.setItem(CUSTOM_YALAK_MODELS_STORAGE_KEY, serialized);
    scheduleMirrorKey(CUSTOM_YALAK_MODELS_STORAGE_KEY, serialized);
    dispatchLocalWorkshopMutation('settings');
  } catch (err) {
    console.error('Failed to save custom yalak model', err);
  }
  return newModel;
}

export function replaceCustomYalakModels(workshopId: string, models: YalakModelOption[]): void {
  const allStored = getCustomYalakModels();
  const otherShops = allStored.filter((m) => m.workshopId && m.workshopId !== workshopId);
  const normalized = models.map((m) => ({
    ...m,
    isCustom: true,
    workshopId: workshopId || m.workshopId || 'shop-main',
  }));
  try {
    const serialized = JSON.stringify([...otherShops, ...normalized]);
    localStorage.setItem(CUSTOM_YALAK_MODELS_STORAGE_KEY, serialized);
    scheduleMirrorKey(CUSTOM_YALAK_MODELS_STORAGE_KEY, serialized);
    dispatchLocalWorkshopMutation('settings');
  } catch (err) {
    console.error('Failed to replace custom yalak models', err);
  }
}

export function deleteCustomYalakModel(modelId: string, workshopId?: string): YalakModelOption[] {
  const allStored = getCustomYalakModels();
  const filtered = allStored.filter((m) => {
    if (m.id !== modelId) return true;
    if (workshopId && m.workshopId && m.workshopId !== workshopId) return true;
    return false;
  });
  try {
    const serialized = JSON.stringify(filtered);
    localStorage.setItem(CUSTOM_YALAK_MODELS_STORAGE_KEY, serialized);
    scheduleMirrorKey(CUSTOM_YALAK_MODELS_STORAGE_KEY, serialized);
    dispatchLocalWorkshopMutation('settings');
  } catch (err) {
    console.error('Failed to delete custom yalak model', err);
  }
  return getAllYalakModels(workshopId);
}

export function isYalakOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  if (order.type === 'yalak' || order.category === 'yalak') return true;
  if (order.yalakDetails || order.yalakMeasurements) return true;
  if (typeof order.garmentType === 'string' && order.garmentType.includes('يلق')) return true;
  return false;
}

export function generateYalakOrderNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `YLK-${new Date().getFullYear().toString().slice(-2)}-${num}`;
}

export function generateCombinedGroupId(): string {
  return `grp-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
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
