import {
  Order,
  PantsClosureStyle,
  PantsCreaseStyle,
  PantsCutStyle,
  PantsDesignDetails,
  PantsFabricType,
  PantsHemStyle,
  PantsMeasurements,
  PantsPleatStyle,
  PantsPocketStyle,
  PantsRiseStyle,
  PantsWaistClosureStyle,
  PantsWaistStyle,
} from '../types';

export type CanonicalPantsCutId =
  | 'slim_fit'
  | 'regular_fit'
  | 'straight_fit'
  | 'tapered_fit'
  | 'wide_fit';

export interface PantsCutOption {
  id: CanonicalPantsCutId;
  label: string;
  shortName: string;
  englishName: string;
  tag: string;
  description: string;
  fitProfile: {
    waist: string;
    rise: string;
    thigh: string;
    knee: string;
    taper: string;
    hem: string;
    breakOnShoe: string;
  };
}

export const PANTS_CUT_STYLES: PantsCutOption[] = [
  {
    id: 'slim_fit',
    label: 'Slim Fit · ضيق نسبيًا',
    shortName: 'ضيق نسبيًا',
    englishName: 'Slim Fit',
    tag: 'محدد ورشيق',
    description: 'قصة ضيقة نسبيًا تُبرز تناسق الساق باعتدال مع انسياب قماش التفصيل دون شد زائد',
    fitProfile: {
      waist: 'محدد رشيق',
      rise: 'وسط عصري',
      thigh: 'محدد متوازن',
      knee: 'مضبوط متناسق',
      taper: 'تضييق واضح',
      hem: 'ضيق مفصّل (17.5 - 18.5 سم)',
      breakOnShoe: 'بدون تكدس على الحذاء (No Break)',
    },
  },
  {
    id: 'regular_fit',
    label: 'Regular Fit · متوسط',
    shortName: 'متوسط',
    englishName: 'Regular Fit',
    tag: 'توازن كلاسيكي مريح',
    description: 'قصة متوسطة متوازنة عند الحوض والفخذ مع نزول مريح يناسب الاستخدام الرسمي واليومي',
    fitProfile: {
      waist: 'طبيعي متوازن',
      rise: 'متوسط قياسي',
      thigh: 'مساحة مريحة متوازنة',
      knee: 'معتدل مريح',
      taper: 'تضييق خفيف متزن',
      hem: 'كلاسيكي معتدل (20.5 - 21.5 سم)',
      breakOnShoe: 'كسرة خفيفة متوازنة (Half Break)',
    },
  },
  {
    id: 'straight_fit',
    label: 'Straight Fit · مستقيم',
    shortName: 'مستقيم',
    englishName: 'Straight Fit',
    tag: 'عرض ثابت من الركبة للأسفل',
    description: 'قصة مستقيمة تنزل بخط عمودي بعرض متقارب من الفخذ والركبة حتى أسفل البنطلون',
    fitProfile: {
      waist: 'متوازن ثابت',
      rise: 'وسط قياسي',
      thigh: 'معتدل مستقيم',
      knee: 'بعرض الساق العلوي',
      taper: 'شبه معدوم (خط عمودي)',
      hem: 'مستقيم معتدل (21 - 22 سم)',
      breakOnShoe: 'استقرار متوازن فوق الحذاء',
    },
  },
  {
    id: 'tapered_fit',
    label: 'Tapered Fit · واسع من الأعلى ويضيق للأسفل',
    shortName: 'متدرج التضييق',
    englishName: 'Tapered Fit',
    tag: 'رحب بالأعلى ويضيق للكاحل',
    description: 'مساحة مريحة في منطقة الحوض والفخذ مع تضييق تدريجي واضح باتجاه الكاحل لمظهر مفصّل عصري',
    fitProfile: {
      waist: 'مريح متماسك',
      rise: 'وسط متوازن',
      thigh: 'واسع نسبيًا ومريح',
      knee: 'بدء التضييق التدريجي',
      taper: 'تضييق تدريجي نحو الكاحل',
      hem: 'محدد عند الكاحل (17.5 - 18.5 سم)',
      breakOnShoe: 'وقفة نظيفة فوق الحذاء',
    },
  },
  {
    id: 'wide_fit',
    label: 'Wide Fit · واسع',
    shortName: 'واسع',
    englishName: 'Wide Fit',
    tag: 'رحابة وحرية حركة كاملة',
    description: 'قصة واسعة تمنح رحابة أكبر عند الحوض والفخذ والساق مع انسياب فاخر ومريح للقماش',
    fitProfile: {
      waist: 'مريح رحب',
      rise: 'طبيعي رحب',
      thigh: 'واسع ومريح جدًا',
      knee: 'واسع حر الحركة',
      taper: 'نزول واسع مريح',
      hem: 'عريض مفتوح (22.5 - 24.5 سم)',
      breakOnShoe: 'كسرة كاملة ناعمة (Full Break)',
    },
  },
];

const LEGACY_CUT_MAP: Record<string, CanonicalPantsCutId> = {
  slim_fit: 'slim_fit',
  tailored_slim: 'slim_fit',
  italian_fit: 'slim_fit',
  regular_fit: 'regular_fit',
  classic_fit: 'regular_fit',
  classic_straight: 'regular_fit',
  formal_fit: 'regular_fit',
  pleated_formal: 'regular_fit',
  straight_fit: 'straight_fit',
  tapered_fit: 'tapered_fit',
  wide_fit: 'wide_fit',
  relaxed_fit: 'wide_fit',
  relaxed_comfort: 'wide_fit',
};

const ALL_KNOWN_CUT_IDS = new Set<string>(Object.keys(LEGACY_CUT_MAP));

export function resolveCanonicalPantsCutId(cutStyle?: string | null): CanonicalPantsCutId {
  if (!cutStyle) return 'regular_fit';
  return LEGACY_CUT_MAP[cutStyle] || 'regular_fit';
}

export function getPantsCutOption(cutStyle?: string | null): PantsCutOption {
  const canonicalId = resolveCanonicalPantsCutId(cutStyle);
  return PANTS_CUT_STYLES.find((c) => c.id === canonicalId) || PANTS_CUT_STYLES[1];
}

export interface PantsOptionItem<T extends string = string> {
  id: T;
  label: string;
  shortName: string;
  englishName?: string;
  tag: string;
  description: string;
}

export const PANTS_RISE_STYLES: Array<PantsOptionItem<PantsRiseStyle>> = [
  {
    id: 'low_rise',
    label: 'Low Rise · منخفض',
    shortName: 'منخفض',
    englishName: 'Low Rise',
    tag: 'أسفل الخصر الطبيعي',
    description: 'يستقر أسفل خط الخصر الطبيعي لإطلالة عصرية مريحة',
  },
  {
    id: 'mid_rise',
    label: 'Mid Rise · متوسط',
    shortName: 'متوسط',
    englishName: 'Mid Rise',
    tag: 'التوازن القياسي',
    description: 'ارتفاع خصر متوازن يناسب معظم الأجسام والاستخدام الرسمي واليومي',
  },
  {
    id: 'high_rise',
    label: 'High Rise · مرتفع',
    shortName: 'مرتفع',
    englishName: 'High Rise',
    tag: 'رسمي كلاسيكي',
    description: 'يصل لخط الخصر الطبيعي أو أعلى قليلًا ليمنح طولًا وتناسقًا رسميًا للساق',
  },
];

export const PANTS_PLEAT_STYLES: Array<PantsOptionItem<PantsPleatStyle>> = [
  {
    id: 'no_pleats',
    label: 'بدون ثنيات',
    shortName: 'بدون ثنيات',
    tag: 'واجهة مسطحة',
    description: 'مقدمة بنطلون مسطحة نظيفة بدون ثنيات أمامية (Flat Front)',
  },
  {
    id: 'single_pleat',
    label: 'ثنية واحدة',
    shortName: 'ثنية واحدة',
    tag: 'راحة وأناقة متوازنة',
    description: 'ثنية أمامية واحدة لكل جهة تضيف راحة عند الجلوس ومظهرًا تفصيليًا أنيقًا',
  },
  {
    id: 'double_pleats',
    label: 'ثنيتان',
    shortName: 'ثنيتان',
    tag: 'تفصيل كلاسيكي رحب',
    description: 'ثنيتان أماميتان بكل جهة لاتساع مريح في منطقة الحوض والفخذ بطابع كلاسيكي فاخر',
  },
];

export const PANTS_POCKET_STYLES: Array<PantsOptionItem<PantsPocketStyle>> = [
  {
    id: 'slant_side',
    label: 'جيوب أمامية مائلة',
    shortName: 'أمامية مائلة',
    tag: 'كلاسيكي سهل',
    description: 'جيوب أمامية مائلة لسهولة الوصول وتناسق رسمي نظيف',
  },
  {
    id: 'straight_besom',
    label: 'جيوب أمامية مستقيمة',
    shortName: 'أمامية مستقيمة',
    tag: 'خط عمودي أنيق',
    description: 'جيوب أمامية بفتحة مستقيمة محاذية للخياطة الجانبية',
  },
  {
    id: 'back_plain',
    label: 'جيوب خلفية عادية',
    shortName: 'خلفية عادية',
    tag: 'شق خلفي نظيف',
    description: 'جيوب خلفية بشق مسطح نظيف بدون أزرار بارزة',
  },
  {
    id: 'back_buttoned',
    label: 'جيوب خلفية بأزرار',
    shortName: 'خلفية بأزرار',
    tag: 'إغلاق بزر',
    description: 'جيوب خلفية مجهزة بعروة وزر لإغلاق آمن ومظهر متقن',
  },
  {
    id: 'side_cargo',
    label: 'جيوب جانبية',
    shortName: 'جيوب جانبية',
    tag: 'عملية على الفخذ',
    description: 'جيوب جانبية خارجية بغطاء على جانبي الفخذ لطابع عملي متكامل',
  },
];

const LEGACY_POCKET_EXTRA: Array<PantsOptionItem<PantsPocketStyle>> = [
  { id: 'flap_coin', label: 'جيوب مائلة + جيب ساعة', shortName: 'مائلة + ساعة', tag: 'تفصيل تراثي', description: 'جيوب جانبية مع جيب ساعة صغير تحت الخصر' },
  { id: 'minimal_hidden', label: 'جيوب مخفية سادة', shortName: 'مخفية سادة', tag: 'واجهة صافية', description: 'واجهة نظيفة بدون خطوط جيوب بارزة' },
];

export const PANTS_HEM_STYLES: Array<PantsOptionItem<PantsHemStyle>> = [
  {
    id: 'plain_hem',
    label: 'نهاية عادية',
    shortName: 'نهاية عادية',
    tag: 'حافة مستقيمة',
    description: 'حافة سفلية مستقيمة بدون ثنية تناسب الاستخدام الرسمي واليومي',
  },
  {
    id: 'turn_up_cuff',
    label: 'نهاية مثنية (Cuffed)',
    shortName: 'مثنية (Cuffed)',
    englishName: 'Cuffed',
    tag: 'طوية خارجية',
    description: 'ثنية خارجية مرتبة عند أسفل الساق تضيف ثقلًا وانسيابًا كلاسيكيًا',
  },
  {
    id: 'cropped_hem',
    label: 'نهاية قصيرة (Cropped)',
    shortName: 'قصيرة (Cropped)',
    englishName: 'Cropped',
    tag: 'طول فوق الكاحل',
    description: 'طول أقصر قليلًا يبرز الكاحل لإطلالة عصرية نظيفة بدون تكدس',
  },
  {
    id: 'elastic_hem',
    label: 'نهاية مطاطية',
    shortName: 'نهاية مطاطية',
    tag: 'أسورة مطاطية',
    description: 'نهاية مزمومة بمطاط مريح عند الكاحل لثبات عملي وحركة حرة',
  },
];

const LEGACY_HEM_EXTRA: Array<PantsOptionItem<PantsHemStyle>> = [
  { id: 'slit_hem', label: 'فتحة بشق جانبي', shortName: 'بشق جانبي', tag: 'انسياب عند الكاحل', description: 'شق جانبي صغير عند الكاحل لحركة مريحة فوق الحذاء' },
  { id: 'blind_hem', label: 'كف مخفي رسمي', shortName: 'كف مخفي', tag: 'خياطة غير ظاهرة', description: 'تشطيب رسمي فائق النظافة بدون خياطة ظاهرة من الخارج' },
];

export const PANTS_CREASE_STYLES: Array<PantsOptionItem<PantsCreaseStyle>> = [
  {
    id: 'no_crease',
    label: 'بدون خط كي',
    shortName: 'بدون خط كي',
    tag: 'سطح ناعم عملي',
    description: 'ساق ناعمة بدون خط كي وسطى لمظهر كاجوال مريح',
  },
  {
    id: 'front_crease',
    label: 'خط كي أمامي',
    shortName: 'خط كي أمامي',
    tag: 'مكوي رسمي حاد',
    description: 'خط كي طولي في منتصف الساق الأمامية لإطلالة رسمية مصقولة',
  },
];

export const PANTS_CLOSURE_STYLES: Array<PantsOptionItem<PantsClosureStyle>> = [
  {
    id: 'zip_button',
    label: 'سحاب',
    shortName: 'سحاب',
    tag: 'سريع وعملي',
    description: 'إغلاق بسحاب أمامي متين مع تثبيت علوي أنيق',
  },
  {
    id: 'button_fly',
    label: 'أزرار',
    shortName: 'أزرار',
    tag: 'تفصيل كلاسيكي',
    description: 'إغلاق كلاسيكي بصف أزرار أمامية متينة تحت الباتة',
  },
];

const LEGACY_CLOSURE_EXTRA: Array<PantsOptionItem<PantsClosureStyle>> = [
  { id: 'hook_bar_hidden', label: 'سحاب مع خطاف مخفي', shortName: 'سحاب وخطاف مخفي', tag: 'تشطيب رسمي', description: 'إغلاق رسمي أنيق بخطاف معدني وزر داخلي مخفي' },
  { id: 'drawstring_zip', label: 'رباط داخلي مع سحاب', shortName: 'رباط وسحاب', tag: 'مريح مرن', description: 'رباط شد عملي مع سحاب أمامي للخصر المريح' },
];

export const PANTS_WAIST_STYLES: Array<{
  id: PantsWaistStyle;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'belt_loops', label: 'كمر بحلقات حزام', shortName: 'حلقات حزام', tag: '5 حلقات قياسية', description: 'كمر كلاسيكي بـ 5 حلقات متينة لتمرير الحزام' },
  { id: 'extended_tab', label: 'كمر رسمي نظيف', shortName: 'كمر رسمي نظيف', tag: 'لسان ممتد', description: 'مظهر رسمي سلس بلسان ممتد' },
  { id: 'side_adjusters', label: 'ضبط جانبي بمشابك معدنية', shortName: 'مشابك جانبية', tag: 'ضبط جانبي', description: 'أحزمة ضبط جانبية على الورك لمقاس مخصص' },
  { id: 'elastic_waist', label: 'خصر مطاطي مريح', shortName: 'خصر مطاطي', tag: 'مرونة يومية', description: 'مرونة عالية في الكمر لراحة الحركة واللبس اليومي' },
];

export const PANTS_WAIST_CLOSURE_STYLES: Array<{
  id: PantsWaistClosureStyle;
  label: string;
  description: string;
}> = [
  { id: 'belt_loops_zip', label: 'سحاب وزر قياسي', description: 'كمر تقليدي مع إغلاق أمامي بسحاب' },
  { id: 'extended_tab', label: 'كمر رسمي بلسان وزر مخفي', description: 'إغلاق رسمي أنيق بلسان ممتد' },
  { id: 'side_adjusters', label: 'مشابك ضبط جانبية', description: 'أحزمة ضبط جانبية على الورك' },
  { id: 'elastic_drawstring', label: 'خصر مريح برباط وسحاب', description: 'مرونة إضافية في الخصر مع سحاب أمامي' },
];

export interface PantsBeltOption {
  id: string;
  label: string;
  shortName: string;
  tag: string;
  colorHex: string;
  buckleType: 'silver' | 'gold' | 'brass' | 'gunmetal';
  description: string;
}

export const PANTS_BELT_STYLES: PantsBeltOption[] = [
  {
    id: 'none',
    label: 'بدون حزام',
    shortName: 'بدون حزام',
    tag: 'مظهر صافٍ بدون حزام',
    colorHex: '',
    buckleType: 'silver',
    description: 'بدون إضافات أحزمة على كمر البنطال',
  },
  {
    id: 'leather_black',
    label: 'حزام جلد أسود فاخر',
    shortName: 'جلد أسود',
    tag: 'جلد طبيعي مصقول',
    colorHex: '#14161B',
    buckleType: 'silver',
    description: 'حزام جلد طبيعي أسود أنيق مع إبزيم معدني فضي فاخر',
  },
  {
    id: 'leather_brown',
    label: 'حزام جلد بني كلاسيكي',
    shortName: 'جلد بني',
    tag: 'بني كونياك دافئ',
    colorHex: '#422B1E',
    buckleType: 'brass',
    description: 'حزام جلد بني عريق مع إبزيم نحاسي كلاسيكي',
  },
  {
    id: 'suede_tan',
    label: 'حزام شامواه تان',
    shortName: 'شامواه تان',
    tag: 'ملمس شامواه فاخر',
    colorHex: '#8C6743',
    buckleType: 'brass',
    description: 'حزام شامواه ناعم بلون التان الراقي يضفي طابعاً إيطالياً',
  },
  {
    id: 'woven_navy',
    label: 'حزام قماشي مضفر كحلي',
    shortName: 'مضفر كحلي',
    tag: 'نسيج مرن متين',
    colorHex: '#1B2C42',
    buckleType: 'gunmetal',
    description: 'حزام قماشي مضفر مرن بلون كحلي يناسب الإطلالات الكاجوال والرسمية',
  },
];

export const PANTS_FABRIC_TYPES: Array<{
  id: PantsFabricType;
  label: string;
  shortName: string;
  tag: string;
  description: string;
}> = [
  { id: 'wool_suiting', label: 'صوف رسمي فاخر', shortName: 'صوف رسمي', tag: 'وقفة ثابتة', description: 'قماش بدلات ومناسبات بوقفة ثابتة ومظهر راقٍ' },
  { id: 'cotton_twill', label: 'قطن تويل (تشينو)', shortName: 'قطن تشينو', tag: 'متين للعمل', description: 'نسيج قطني متين مناسب للعمل واللبس اليومي' },
  { id: 'gabardine_stretch', label: 'جابردين مرن عملي', shortName: 'جابردين مرن', tag: 'مقاوم للتجعد', description: 'انسياب مريح ومقاوم للتجعد طوال اليوم' },
  { id: 'linen_summer', label: 'كتان صيفي بارد', shortName: 'كتان صيفي', tag: 'تهوية عالية', description: 'تهوية عالية وملمس طبيعي للأجواء الحارة' },
  { id: 'tropical_light', label: 'تروبيكال خفيف', shortName: 'تروبيكال خفيف', tag: 'رسمي بارد', description: 'خامة خفيفة ناعمة تجمع بين الرسمية والبرودة' },
];

export const PANTS_COLOR_PRESETS: Array<{
  name: string;
  hex: string;
}> = [
  { name: 'أسود فحمي', hex: '#1B1E23' },
  { name: 'كحلي رسمي', hex: '#1B2D48' },
  { name: 'رمادي داكن', hex: '#4B525C' },
  { name: 'رمادي فاتح', hex: '#A8B0BA' },
  { name: 'بيج كاكي', hex: '#CBB89D' },
  { name: 'بني شوكولا', hex: '#4E3829' },
  { name: 'أبيض عاجي', hex: '#EFECE6' },
  { name: 'زيتوني داكن', hex: '#3F4B3B' },
  { name: 'أزرق بترولي', hex: '#234959' },
  { name: 'تان / جملي', hex: '#9D7953' },
];

export const PANTS_MEASUREMENT_FIELDS: Array<{
  key: keyof Pick<PantsMeasurements, 'waist' | 'hips' | 'thigh' | 'knee' | 'length' | 'hemWidth'>;
  label: string;
  shortLabel: string;
  placeholderCm: string;
  placeholderInch: string;
}> = [
  { key: 'waist', label: 'عرض الخصر (الأعلى)', shortLabel: 'الأعلى', placeholderCm: '86', placeholderInch: '34' },
  { key: 'hips', label: 'الأرداف', shortLabel: 'الأرداف', placeholderCm: '104', placeholderInch: '41' },
  { key: 'thigh', label: 'عرض الفخذ', shortLabel: 'الفخذ', placeholderCm: '60', placeholderInch: '23.5' },
  { key: 'knee', label: 'عرض الركبة', shortLabel: 'الركبة', placeholderCm: '44', placeholderInch: '17.3' },
  { key: 'length', label: 'طول البنطال', shortLabel: 'الطول', placeholderCm: '104', placeholderInch: '41' },
  { key: 'hemWidth', label: 'عرض أسفل البنطال', shortLabel: 'أسفل البنطال', placeholderCm: '20', placeholderInch: '7.9' },
];

export const DEFAULT_PANTS_MEASUREMENTS: PantsMeasurements = {
  unit: 'cm',
  waist: undefined,
  hips: undefined,
  thigh: undefined,
  knee: undefined,
  length: undefined,
  hemWidth: undefined,
  notes: '',
};

const REGULAR_FIT_OPTION = PANTS_CUT_STYLES.find((c) => c.id === 'regular_fit') || PANTS_CUT_STYLES[1];

export const DEFAULT_PANTS_DESIGN: PantsDesignDetails = {
  cutStyle: 'regular_fit',
  cutName: REGULAR_FIT_OPTION.label,
  riseStyle: 'mid_rise',
  riseName: PANTS_RISE_STYLES[1].label,
  pleatStyle: 'no_pleats',
  pleatName: PANTS_PLEAT_STYLES[0].label,
  pocketStyle: 'slant_side',
  pocketName: PANTS_POCKET_STYLES[0].label,
  waistClosureStyle: 'extended_tab',
  waistClosureName: `${PANTS_RISE_STYLES[1].label} · ${PANTS_CLOSURE_STYLES[0].label}`,
  closureStyle: 'zip_button',
  closureName: PANTS_CLOSURE_STYLES[0].label,
  beltStyle: 'none',
  beltName: PANTS_BELT_STYLES[0].label,
  hemStyle: 'plain_hem',
  hemName: PANTS_HEM_STYLES[0].label,
  creaseStyle: 'front_crease',
  creaseName: PANTS_CREASE_STYLES[1].label,
  fabricType: 'wool_suiting',
  fabricTypeName: PANTS_FABRIC_TYPES[0].label,
  fabricColor: '#1B2D48',
  fabricColorName: 'كحلي رسمي',
  additionalNotes: '',
};

export function deriveLegacyPantsWaistClosure(
  waistStyle: PantsWaistStyle | string,
  closureStyle: PantsClosureStyle | string
): PantsWaistClosureStyle {
  if (waistStyle === 'side_adjusters') return 'side_adjusters';
  if (waistStyle === 'extended_tab') return 'extended_tab';
  if (waistStyle === 'elastic_waist' || closureStyle === 'drawstring_zip') return 'elastic_drawstring';
  return 'belt_loops_zip';
}

function inferWaistFromLegacy(legacy?: string): PantsWaistStyle | undefined {
  if (legacy === 'side_adjusters') return 'side_adjusters';
  if (legacy === 'elastic_drawstring') return 'elastic_waist';
  if (legacy === 'belt_loops_zip') return 'belt_loops';
  return undefined;
}

function inferClosureFromLegacy(legacy?: string): PantsClosureStyle {
  if (legacy === 'extended_tab' || legacy === 'side_adjusters') return 'hook_bar_hidden';
  if (legacy === 'elastic_drawstring') return 'drawstring_zip';
  return 'zip_button';
}

export function normalizePantsDesign(
  input?: Partial<PantsDesignDetails> | null
): PantsDesignDetails {
  const rawCutId = typeof input?.cutStyle === 'string' ? input.cutStyle.trim() : '';
  const hasKnownCut = Boolean(rawCutId && ALL_KNOWN_CUT_IDS.has(rawCutId));
  const cutObj = getPantsCutOption(hasKnownCut ? rawCutId : DEFAULT_PANTS_DESIGN.cutStyle);
  const resolvedCutStyle: PantsCutStyle = hasKnownCut
    ? (rawCutId as PantsCutStyle)
    : (cutObj.id as PantsCutStyle);

  const riseObj =
    PANTS_RISE_STYLES.find((r) => r.id === input?.riseStyle) || PANTS_RISE_STYLES[1];

  const inferredLegacyPleat: PantsPleatStyle =
    rawCutId === 'formal_fit' || rawCutId === 'pleated_formal'
      ? 'double_pleats'
      : rawCutId === 'relaxed_fit' || rawCutId === 'relaxed_comfort'
      ? 'single_pleat'
      : 'no_pleats';
  const pleatObj =
    PANTS_PLEAT_STYLES.find((p) => p.id === input?.pleatStyle) ||
    PANTS_PLEAT_STYLES.find((p) => p.id === inferredLegacyPleat) ||
    PANTS_PLEAT_STYLES[0];

  const allPockets = [...PANTS_POCKET_STYLES, ...LEGACY_POCKET_EXTRA];
  const pocketObj =
    allPockets.find((p) => p.id === input?.pocketStyle) || PANTS_POCKET_STYLES[0];

  const allHems = [...PANTS_HEM_STYLES, ...LEGACY_HEM_EXTRA];
  const hemObj =
    allHems.find((h) => h.id === input?.hemStyle) || PANTS_HEM_STYLES[0];

  const creaseObj =
    PANTS_CREASE_STYLES.find((c) => c.id === input?.creaseStyle) || PANTS_CREASE_STYLES[1];

  const allClosures = [...PANTS_CLOSURE_STYLES, ...LEGACY_CLOSURE_EXTRA];
  const resolvedClosureId =
    allClosures.find((c) => c.id === input?.closureStyle)?.id ||
    inferClosureFromLegacy(input?.waistClosureStyle);
  const closureObj =
    allClosures.find((c) => c.id === resolvedClosureId) || PANTS_CLOSURE_STYLES[0];

  const beltObj =
    PANTS_BELT_STYLES.find((b) => b.id === input?.beltStyle) || PANTS_BELT_STYLES[0];

  const legacyWaistObj =
    PANTS_WAIST_CLOSURE_STYLES.find((w) => w.id === input?.waistClosureStyle) ||
    PANTS_WAIST_CLOSURE_STYLES[1];
  const explicitWaistObj = PANTS_WAIST_STYLES.find((w) => w.id === input?.waistStyle);
  const inferredWaistId = explicitWaistObj?.id || inferWaistFromLegacy(input?.waistClosureStyle);
  const waistObj = inferredWaistId
    ? PANTS_WAIST_STYLES.find((w) => w.id === inferredWaistId)
    : undefined;

  const fabricObj =
    PANTS_FABRIC_TYPES.find((f) => f.id === input?.fabricType) || PANTS_FABRIC_TYPES[0];

  const fabricColor =
    typeof input?.fabricColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(input.fabricColor.trim())
      ? input.fabricColor.trim()
      : DEFAULT_PANTS_DESIGN.fabricColor;

  const matchedPreset = PANTS_COLOR_PRESETS.find(
    (c) => c.hex.toLowerCase() === fabricColor.toLowerCase()
  );

  const syncedLegacyStyle = waistObj
    ? deriveLegacyPantsWaistClosure(waistObj.id, closureObj.id)
    : legacyWaistObj.id;

  const composedWaistClosureName =
    input?.riseStyle || input?.closureStyle
      ? `${riseObj.label} · ${closureObj.label}`
      : waistObj
      ? `${waistObj.label} · ${closureObj.label}`
      : input?.waistClosureName || `${riseObj.label} · ${closureObj.label}`;

  return {
    cutStyle: resolvedCutStyle,
    cutName: input?.cutName || cutObj.label,
    riseStyle: riseObj.id,
    riseName: input?.riseName || riseObj.label,
    pleatStyle: pleatObj.id,
    pleatName: input?.pleatName || pleatObj.label,
    pocketStyle: pocketObj.id,
    pocketName: input?.pocketName || pocketObj.label,
    waistClosureStyle: syncedLegacyStyle,
    waistClosureName: composedWaistClosureName,
    ...(waistObj ? { waistStyle: waistObj.id, waistName: input?.waistName || waistObj.label } : {}),
    closureStyle: closureObj.id,
    closureName: input?.closureName || closureObj.label,
    beltStyle: beltObj.id,
    beltName: input?.beltName || beltObj.label,
    hemStyle: hemObj.id,
    hemName: input?.hemName || hemObj.label,
    creaseStyle: creaseObj.id,
    creaseName: input?.creaseName || creaseObj.label,
    fabricType: fabricObj.id,
    fabricTypeName: input?.fabricTypeName || fabricObj.label,
    fabricColor,
    fabricColorName: input?.fabricColorName || matchedPreset?.name || 'لون مخصص',
    additionalNotes: input?.additionalNotes || '',
  };
};

export function isPantsOrder(order?: Partial<Order> | null): boolean {
  if (!order) return false;
  if (order.type === 'suit' || order.category === 'suit' || Boolean(order.suitDetails)) {
    return false;
  }
  return order.type === 'pants' || order.category === 'pants' || Boolean(order.pantsDetails);
}

export function generatePantsOrderNumber(): string {
  const yr = new Date().getFullYear().toString().slice(-2);
  let rand = Math.floor(1000 + Math.random() * 9000);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    rand = 1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
  }
  return `PN-${yr}-${rand}`;
}
