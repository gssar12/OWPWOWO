import type {
  GraduationCapStyle,
  GraduationCollarStyle,
  GraduationDesignOptions,
  GraduationKitComponents,
  GraduationRobeCut,
  GraduationSashStyle,
  GraduationSashTrimStyle,
  GraduationSleeveStyle,
  GraduationTasselStyle,
} from '../types';

export interface GraduationOptionItem<T extends string> {
  id: T;
  label: string;
  shortLabel: string;
  description: string;
}

export interface GraduationQuickPreset {
  id: string;
  label: string;
  subtitle: string;
  design: Required<GraduationDesignOptions>;
  threadColor?: string;
}

export const DEFAULT_GRADUATION_DESIGN: Required<GraduationDesignOptions> = {
  capStyle: 'square_classic',
  tasselStyle: 'beaded_gold',
  sashStyle: 'classic_v',
  sashTrimStyle: 'gold_border',
  robeCut: 'academic_pleated',
  sleeveStyle: 'bell_wide',
  collarStyle: 'hidden_zipper',
  robeColor: '#1B1F24',
  sashColor: '#154A52',
};

export const GRADUATION_CAP_STYLE_OPTIONS: GraduationOptionItem<GraduationCapStyle>[] = [
  {
    id: 'square_classic',
    label: 'مربعة كلاسيكية',
    shortLabel: 'مربعة كلاسيك',
    description: 'قبعة تخرج أكاديمية مسطحة بحواف محددة',
  },
  {
    id: 'square_curved',
    label: 'مربعة بحافة مائلة',
    shortLabel: 'حافة مائلة',
    description: 'تصميم انسيابي عصري بحواف مائلة ناعمة',
  },
  {
    id: 'royal_trimmed',
    label: 'مربعة بإطار مطرّز',
    shortLabel: 'إطار مطرّز',
    description: 'تحديد قصب مطرّز فاخر حول القبعة والقاعدة',
  },
  {
    id: 'velvet_tam',
    label: 'مخملية مثمّنة (دكتوراه)',
    shortLabel: 'مخملية مثمّنة',
    description: 'قبعة مخملية بطيّات ناعمة للماجستير والدكتوراه',
  },
];

export const GRADUATION_TASSEL_STYLE_OPTIONS: GraduationOptionItem<GraduationTasselStyle>[] = [
  {
    id: 'beaded_gold',
    label: 'مع تعليقة سنة التخرج',
    shortLabel: 'مع تعليقة سنة',
    description: 'طربوشة حريرية مع ميدالية معدنية لسنة الدفعة',
  },
  {
    id: 'classic_right',
    label: 'طربوشة يمين',
    shortLabel: 'يمين كلاسيك',
    description: 'تدلي كلاسيكي على الجهة اليمنى',
  },
  {
    id: 'classic_left',
    label: 'طربوشة يسار',
    shortLabel: 'يسار',
    description: 'تدلي أنيق على الجهة اليسرى بعد التخرج',
  },
  {
    id: 'double_cord',
    label: 'مزدوجة بخيط مجدول',
    shortLabel: 'خيط مجدول',
    description: 'طربوشة فاخرة بجديلة مزدوجة وشراشيب كثيفة',
  },
];

export const GRADUATION_SASH_STYLE_OPTIONS: GraduationOptionItem<GraduationSashStyle>[] = [
  {
    id: 'classic_v',
    label: 'وشاح سهمي (V)',
    shortLabel: 'سهمي V',
    description: 'القصّة الكلاسيكية بطرف سهمي متناسق من الجانبين',
  },
  {
    id: 'angled_modern',
    label: 'وشاح مائل عصري',
    shortLabel: 'مائل عصري',
    description: 'طرف مقصوص بزاوية مائلة حديثة',
  },
  {
    id: 'straight_fringe',
    label: 'وشاح مستقيم بهدب',
    shortLabel: 'مستقيم بهدب',
    description: 'نهاية مستقيمة مزينة بشراشيب حريرية ذهبية',
  },
  {
    id: 'cape_shawl',
    label: 'شال كتف ملكي (كيب)',
    shortLabel: 'شال كتف كيب',
    description: 'شال عريض ينسدل بفخامة فوق الكتفين والصدر',
  },
  {
    id: 'layered_double',
    label: 'وشاح طبقتين فاخر',
    shortLabel: 'طبقتين فاخر',
    description: 'تصميم مزدوج بطبقة سفلية بارزة لتباين أنيق',
  },
];

export const GRADUATION_SASH_TRIM_OPTIONS: GraduationOptionItem<GraduationSashTrimStyle>[] = [
  {
    id: 'gold_border',
    label: 'إطار قصب متصل',
    shortLabel: 'إطار قصب',
    description: 'شريط ساتان أو قصب معدني يحيط بكامل الوشاح',
  },
  {
    id: 'double_stitch',
    label: 'خطّين تطريز فاخر',
    shortLabel: 'خطّين تطريز',
    description: 'إطار مزدوج مع زخرفة ركنية دقيقة',
  },
  {
    id: 'sadu_heritage',
    label: 'نقشة سدو تراثية',
    shortLabel: 'نقشة سدو',
    description: 'شريط هندسي تراثي أصيل على أطراف الشال',
  },
  {
    id: 'minimal_clean',
    label: 'ناعم بدون إطار',
    shortLabel: 'ناعم سادة',
    description: 'حافة نظيفة بلمعة الساتان والتركيز على التطريز',
  },
];

export const GRADUATION_ROBE_CUT_OPTIONS: GraduationOptionItem<GraduationRobeCut>[] = [
  {
    id: 'academic_pleated',
    label: 'أكاديمي بكسرات صدر',
    shortLabel: 'كسرات صدر',
    description: 'قصة تقليدية بكتف مطرّز وكسرات عمودية مرتبة',
  },
  {
    id: 'bisht_abaya',
    label: 'عباية تخرج انسيابية',
    shortLabel: 'عباية كلوش',
    description: 'انسيابية حديثة واسعة بقصة عباية تخرج راقية',
  },
  {
    id: 'open_front',
    label: 'مفتوح ببطانة متباينة',
    shortLabel: 'مفتوح أمامي',
    description: 'روب مفتوح من الأمام بحواف ساتان متباينة',
  },
  {
    id: 'doctoral_bars',
    label: 'فاخر بشرائط مخملية',
    shortLabel: 'شرائط مخمل',
    description: 'لوح مخملي عريض أمامي بتصميم الدكتوراه',
  },
];

export const GRADUATION_SLEEVE_STYLE_OPTIONS: GraduationOptionItem<GraduationSleeveStyle>[] = [
  {
    id: 'bell_wide',
    label: 'كم جرس واسع',
    shortLabel: 'جرس واسع',
    description: 'أكمام أكاديمية واسعة ومريحة في الحركة',
  },
  {
    id: 'straight_cuff',
    label: 'كم مستقيم بأسورة',
    shortLabel: 'مستقيم بأسورة',
    description: 'أكمام مفصّلة بأسورة محددة وتطريز خفيف',
  },
  {
    id: 'slit_cape',
    label: 'كم مشقوق ملكي',
    shortLabel: 'مشقوق ملكي',
    description: 'كم عباية مشقوق بانسدال فاخر فوق المعصم',
  },
  {
    id: 'doctoral_velvet',
    label: 'بشرائط أكاديمية (3 خطوط)',
    shortLabel: '3 شرائط كم',
    description: 'ثلاث شرائط مخملية أو مطرزة على الساعد',
  },
];

export const GRADUATION_COLLAR_STYLE_OPTIONS: GraduationOptionItem<GraduationCollarStyle>[] = [
  {
    id: 'hidden_zipper',
    label: 'سحاب مخفي (V ناعم)',
    shortLabel: 'سحاب مخفي',
    description: 'إغلاق عملي بسحاب مخفي وفتحة رقبة V أنيقة',
  },
  {
    id: 'mandarin_stand',
    label: 'ياقة واقفة (صينية)',
    shortLabel: 'ياقة واقفة',
    description: 'ياقة قائمة مرتبة بتحديد خيط أنيق',
  },
  {
    id: 'shawl_lapel',
    label: 'ياقة شال ساتان',
    shortLabel: 'ياقة شال',
    description: 'ياقة شال مقلوبة بلمعة ساتان فخمة',
  },
  {
    id: 'buttons_placket',
    label: 'أزرار طقطق / أزرار',
    shortLabel: 'أزرار أمامية',
    description: 'مرد أمامي بأزرار متناسقة سهلة الإغلاق',
  },
];

export const GRADUATION_QUICK_PRESETS: GraduationQuickPreset[] = [
  {
    id: 'royal_classic',
    label: 'كلاسيك أكاديمي',
    subtitle: 'قبعة مربعة · وشاح سهمي · كسرات صدر',
    design: {
      capStyle: 'square_classic',
      tasselStyle: 'beaded_gold',
      sashStyle: 'classic_v',
      sashTrimStyle: 'gold_border',
      robeCut: 'academic_pleated',
      sleeveStyle: 'bell_wide',
      collarStyle: 'hidden_zipper',
      robeColor: '#1B1F24',
      sashColor: '#154A52',
    },
    threadColor: 'ذهبي',
  },
  {
    id: 'gulf_heritage',
    label: 'شال كيب ونقشة سدو',
    subtitle: 'إطار مطرّز · شال كتف · عباية انسيابية',
    design: {
      capStyle: 'royal_trimmed',
      tasselStyle: 'double_cord',
      sashStyle: 'cape_shawl',
      sashTrimStyle: 'sadu_heritage',
      robeCut: 'bisht_abaya',
      sleeveStyle: 'slit_cape',
      collarStyle: 'mandarin_stand',
      robeColor: '#1B1F24',
      sashColor: '#5E1A2A',
    },
    threadColor: 'ذهبي',
  },
  {
    id: 'doctoral_prestige',
    label: 'ماجستير / دكتوراه',
    subtitle: 'قبعة مخملية · وشاح طبقتين · شرائط مخمل',
    design: {
      capStyle: 'velvet_tam',
      tasselStyle: 'double_cord',
      sashStyle: 'layered_double',
      sashTrimStyle: 'double_stitch',
      robeCut: 'doctoral_bars',
      sleeveStyle: 'doctoral_velvet',
      collarStyle: 'shawl_lapel',
      robeColor: '#172A45',
      sashColor: '#5E1A2A',
    },
    threadColor: 'ذهبي',
  },
  {
    id: 'modern_minimal',
    label: 'عصري ناعم',
    subtitle: 'حافة مائلة · وشاح مائل · روب مفتوح',
    design: {
      capStyle: 'square_curved',
      tasselStyle: 'classic_right',
      sashStyle: 'angled_modern',
      sashTrimStyle: 'minimal_clean',
      robeCut: 'open_front',
      sleeveStyle: 'straight_cuff',
      collarStyle: 'shawl_lapel',
      robeColor: '#123D34',
      sashColor: '#F3EBDC',
    },
    threadColor: 'ذهبي',
  },
];

export function resolveGraduationDesign(
  input?: GraduationDesignOptions | null
): Required<GraduationDesignOptions> {
  return {
    capStyle: input?.capStyle || DEFAULT_GRADUATION_DESIGN.capStyle,
    tasselStyle: input?.tasselStyle || DEFAULT_GRADUATION_DESIGN.tasselStyle,
    sashStyle: input?.sashStyle || DEFAULT_GRADUATION_DESIGN.sashStyle,
    sashTrimStyle: input?.sashTrimStyle || DEFAULT_GRADUATION_DESIGN.sashTrimStyle,
    robeCut: input?.robeCut || DEFAULT_GRADUATION_DESIGN.robeCut,
    sleeveStyle: input?.sleeveStyle || DEFAULT_GRADUATION_DESIGN.sleeveStyle,
    collarStyle: input?.collarStyle || DEFAULT_GRADUATION_DESIGN.collarStyle,
    robeColor: input?.robeColor || DEFAULT_GRADUATION_DESIGN.robeColor,
    sashColor: input?.sashColor || DEFAULT_GRADUATION_DESIGN.sashColor,
  };
}

function findLabel<T extends string>(
  list: GraduationOptionItem<T>[],
  value: T
): string {
  return list.find((item) => item.id === value)?.label || value;
}

export interface GraduationDesignSummaryItem {
  key: string;
  label: string;
  value: string;
}

export function getGraduationDesignSummaryItems(
  design?: GraduationDesignOptions | null,
  components?: GraduationKitComponents | null
): GraduationDesignSummaryItem[] {
  const resolved = resolveGraduationDesign(design);
  const showAll = !components;
  const items: GraduationDesignSummaryItem[] = [];

  if (showAll || components?.cap) {
    items.push({
      key: 'capStyle',
      label: 'شكل القبعة',
      value: findLabel(GRADUATION_CAP_STYLE_OPTIONS, resolved.capStyle),
    });
    items.push({
      key: 'tasselStyle',
      label: 'الطربوشة',
      value: findLabel(GRADUATION_TASSEL_STYLE_OPTIONS, resolved.tasselStyle),
    });
  }

  if (showAll || components?.sash) {
    items.push({
      key: 'sashStyle',
      label: 'شكل الشال / الوشاح',
      value: findLabel(GRADUATION_SASH_STYLE_OPTIONS, resolved.sashStyle),
    });
    items.push({
      key: 'sashTrimStyle',
      label: 'زخرفة الشال',
      value: findLabel(GRADUATION_SASH_TRIM_OPTIONS, resolved.sashTrimStyle),
    });
  }

  if (showAll || components?.robe) {
    items.push({
      key: 'robeCut',
      label: 'قصة الروب',
      value: findLabel(GRADUATION_ROBE_CUT_OPTIONS, resolved.robeCut),
    });
    items.push({
      key: 'sleeveStyle',
      label: 'شكل الأكمام',
      value: findLabel(GRADUATION_SLEEVE_STYLE_OPTIONS, resolved.sleeveStyle),
    });
    items.push({
      key: 'collarStyle',
      label: 'الياقة والإغلاق',
      value: findLabel(GRADUATION_COLLAR_STYLE_OPTIONS, resolved.collarStyle),
    });
  }

  return items;
}
