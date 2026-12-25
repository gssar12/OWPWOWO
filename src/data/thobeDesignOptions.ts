// Thobe Design Options Constants & Definitions
// Preserved for order creation, customization, and future preview integration
import { scheduleMirrorKey } from '../utils/unifiedStorageAdapter';

export interface ThobeOptionItem {
  id: string;
  name: string;
  shortName?: string;
  description: string;
  tag?: string;
  tier?: 'essential' | 'extended';
  ageScope?: 'adult' | 'kids' | 'all';
  color?: string;
  border?: string;
  flare?: string;
  armWidth?: string;
  [key: string]: any;
}

export const THOBE_CUT_STYLES: ThobeOptionItem[] = [
  {
    id: 'saudi_classic',
    name: 'سعودي كلاسيك أصيل',
    shortName: 'سعودي كلاسيك',
    description: 'قصة مستقيمة مريحة وواسعة مع وسع قياسي من الأسفل ووقار خليجي متوازن',
    tag: 'الأكثر طلباً',
    tier: 'essential',
    ageScope: 'adult',
    flare: '32-34 بوصة'
  },
  {
    id: 'kuwaiti_loose',
    name: 'كويتي انسيابي فضفاض',
    shortName: 'كويتي انسيابي',
    description: 'قصة ناعمة منسدلة بأكتاف مريحة وأكمام واسعة تعطي حرية كاملة وخفة في الحركة',
    tag: 'مريح وعصري',
    tier: 'essential',
    ageScope: 'adult',
    flare: '36-38 بوصة'
  },
  {
    id: 'qatari_royal',
    name: 'قطري ملكي (واقف)',
    shortName: 'قطري ملكي',
    description: 'قصة مهيبة بأقمشة مشدودة وياقة مرتفعة وزوايا محددة للمناسبات الرسمية',
    tag: 'رسمي فاخر',
    tier: 'essential',
    ageScope: 'adult',
    flare: '34-36 بوصة'
  },
  {
    id: 'emirati_clean',
    name: 'إماراتي (عربي بدون ياقة)',
    shortName: 'إماراتي',
    description: 'قصة عربية ناعمة بدون ياقة مرتفعة مع طربوشة (فروخة) مهدلة على الصدر',
    tag: 'تراثي عربي',
    tier: 'essential',
    ageScope: 'adult',
    flare: '32-34 بوصة'
  },
  {
    id: 'slim_fit',
    name: 'مودرن مخصر (Slim Fit)',
    shortName: 'مودرن مخصر',
    description: 'قصة شبابية عصرية محبوكة على مقاس الجسم بأناقة رشيقة وخطوط مشدودة',
    tag: 'شبابي مودرن',
    tier: 'extended',
    ageScope: 'adult',
    flare: '28-30 بوصة'
  },
  {
    id: 'moroccan_heritage',
    name: 'مغربي سفيفة وعقد',
    shortName: 'مغربي',
    description: 'تفصيل بلمسة شمال أفريقية مع خياطة السفيفة والعقد اليدوية على خط الصدر',
    tag: 'تراثي',
    tier: 'extended',
    ageScope: 'adult',
    flare: '30-32 بوصة'
  },
  {
    id: 'kids_classic',
    name: 'تفصيل أطفال كلاسيك مريح',
    shortName: 'أطفال كلاسيك',
    description: 'تفصيل مخصص للأطفال بحرية حركة عالية وكتف ناعم متناسق مع مقاسات الصغار للمدرسة والمناسبات',
    tag: 'أطفال ولادي',
    tier: 'essential',
    ageScope: 'kids',
    flare: '24-26 بوصة'
  },
  {
    id: 'kids_emirati',
    name: 'تفصيل أطفال إماراتي بالفروخة',
    shortName: 'أطفال إماراتي',
    description: 'ثوب أطفال ناعم بدون ياقة مرتفعة مع فروخة كركوشة تراثية أنيقة',
    tag: 'تراثي للأطفال',
    tier: 'essential',
    ageScope: 'kids',
    flare: '24-26 بوصة'
  },
  {
    id: 'kids_kuwaiti',
    name: 'تفصيل أطفال سبورت انسيابي',
    shortName: 'أطفال سبورت',
    description: 'قصة ولادية خفيفة واسعة بدون قيود مريحة للعب والنشاط اليومي',
    tag: 'أطفال مريح',
    tier: 'extended',
    ageScope: 'kids',
    flare: '26-28 بوصة'
  },
  {
    id: 'kids_festive',
    name: 'تفصيل أطفال أعياد ومناسبات',
    shortName: 'أطفال أعياد',
    description: 'تفصيل فاخر للأعياد والمحافل بتطريز أنيق وياقة مقواة متوازنة مع قامة الطفل',
    tag: 'أعياد وفخامة',
    tier: 'extended',
    ageScope: 'kids',
    flare: '25-27 بوصة'
  }
];

export const COLLAR_STYLES: ThobeOptionItem[] = [
  {
    id: 'collar_turn_down',
    name: 'قلاب سعودي تقليدي',
    shortName: 'سعودي',
    description: 'طية مثلثة كلاسيكية مقواة بزرين أماميين، التصميم الأكثر انتشاراً في المملكة',
    tag: 'كلاسيك سعودي',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'collar_kuwaiti',
    name: 'ياقة كويتية مفتوحة سبعة (V)',
    shortName: 'كويتي V',
    description: 'فتحة سبعة ناعمة ومنخفضة بدون أزرار علوية مريحة جداً في فصل الصيف',
    tag: 'كويتي صيفي',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'collar_mandarin',
    name: 'ياقة صينية دائرية ناعمة',
    shortName: 'صيني',
    description: 'ياقة واقفة خفيفة بدون طيات محكمة بزر واحد تعطيك مظهراً أنيقاً وعملياً',
    tag: 'عملي يومي',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'collar_emirati_round',
    name: 'دائري عربي بدون ياقة (مع فروخة)',
    shortName: 'عربي دائري',
    description: 'فتحة رقبة دائرية ناعمة بدون حواف صلبة تنسدل منها الفروخة الحريرية التراثية',
    tag: 'إماراتي تراثي',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'collar_kids_soft',
    name: 'ياقة أطفال ناعمة مريحة',
    shortName: 'أطفال ناعمة',
    description: 'ياقة بارتفاع منخفض ومبطنة بنسيج قطني ناعم مخصص لراحة عنق الطفل دون احتكاك',
    tag: 'أطفال مريح',
    tier: 'essential',
    ageScope: 'kids'
  },
  {
    id: 'collar_royal',
    name: 'ياقة ملكية مرتفعة مطرزة',
    shortName: 'ملكي',
    description: 'ارتفاع مضاعف 4 سم مع حواف صلبة وتطريز ناعم للمناسبات والأعياد',
    tag: 'ملكي فاخر',
    tier: 'extended',
    ageScope: 'adult'
  },
  {
    id: 'collar_qatari',
    name: 'ياقة قطرية مشطوفة الزوايا',
    shortName: 'قطري',
    description: 'ياقة واقفة بزوايا مثلثة مشطوفة تمنح طابعاً هندسياً فريداً ورسمياً',
    tag: 'رسمي',
    tier: 'extended',
    ageScope: 'adult'
  },
  {
    id: 'collar_double_button',
    name: 'ياقة زرارين كلاسيكية مغلقة',
    shortName: 'زرارين',
    description: 'ياقة مقفلة بزرين عموديين تمنح ثباتاً واستقامة عالية للعنق',
    tag: 'ثابت ورسمي',
    tier: 'extended',
    ageScope: 'adult'
  }
];

export const THOBE_SLEEVE_STYLES: ThobeOptionItem[] = [
  {
    id: 'classic_straight',
    name: 'كم سعودي كلاسيك مستقيم',
    shortName: 'سعودي مستقيم',
    description: 'قصة كم مريحة متناسقة العرض من الكتف حتى الرسغ تنتهي بكفة نظيفة',
    tag: 'كلاسيك',
    tier: 'essential',
    ageScope: 'all',
    armWidth: '8 بوصة'
  },
  {
    id: 'loose_wide',
    name: 'كم كويتي واسع فضفاض',
    shortName: 'كويتي واسع',
    description: 'فتحة يد واسعة بحركة حرة ومريحة جداً تناسب الأجواء الحارة',
    tag: 'صيفي فضفاض',
    tier: 'essential',
    ageScope: 'all',
    armWidth: '9.5 بوصة'
  },
  {
    id: 'slim_tapered',
    name: 'كم ملموم مخصر حديث',
    shortName: 'ملموم مخصر',
    description: 'قصة تضيق تدريجياً نحو المعصم لإبراز الساعة وأناقة اليد',
    tag: 'شبابي مودرن',
    tier: 'extended',
    ageScope: 'adult',
    armWidth: '7 بوصة'
  }
];

export const CUFF_STYLES: ThobeOptionItem[] = [
  {
    id: 'plain',
    name: 'كف عادي (سادة بدون كبك)',
    shortName: 'عادي (سادة)',
    description: 'نهاية كم مطوية ومخيطة بدرزة ناعمة مزدوجة بدون فتحة كبك للمظهر اليومي المريح',
    tag: 'يومي عملي',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'french_square',
    name: 'كبك فرنسي مربع رسمي',
    shortName: 'فرنسي مربع',
    description: 'أطراف مستقيمة مقواة بحشوة ألمانية فاخرة مجهزة لتركيب أزرار الكبك الفضية أو الذهبية',
    tag: 'رسمي فاخر',
    tier: 'essential',
    ageScope: 'adult'
  },
  {
    id: 'french_round',
    name: 'كبك فرنسي دائري مشطوف',
    shortName: 'فرنسي دائري',
    description: 'زوايا دائرية مقوسة ناعمة تمنع احتكاك الكبك مع الساعة وتعطي مظهراً كوتور راقٍ',
    tag: 'أنيق ومميز',
    tier: 'essential',
    ageScope: 'adult'
  },
  {
    id: 'elastic',
    name: 'مطاط مرن للأطفال (أكمام عملية)',
    shortName: 'مطاط أطفال',
    description: 'نهاية كم بمطاط قطني ناعم مريح جداً للأطفال لسهولة رفع الكم والوضوء واللعب دون إزعاج',
    tag: 'مريح للأطفال',
    tier: 'essential',
    ageScope: 'kids'
  },
  {
    id: 'pointed_cut',
    name: 'كبك مثلث مدبب مروّس',
    shortName: 'مثلث مدبب',
    description: 'حافة مثلثة مروّسة مميزة جداً تعكس الحرفية العالية في الخياطة والتفصيل',
    tag: 'تفصيل خاص',
    tier: 'extended',
    ageScope: 'adult'
  }
];

export const PLACKET_STYLES: ThobeOptionItem[] = [
  {
    id: 'hidden_zip',
    name: 'سحاب مخفي فاخر',
    shortName: 'سحاب مخفي',
    description: 'سحاب خفي فائق الجودة مخبأ تحت طية قماشية ناعمة، مريح وسريع في اللبس والخلع',
    tag: 'الأكثر راحة',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'exposed_buttons',
    name: 'أزرار ظاهرة كلاسيكية',
    shortName: 'أزرار ظاهرة',
    description: 'صف متناسق من 5 إلى 6 أزرار صدفية أو عظمية ظاهرة بحياكة يدوية متقنة',
    tag: 'كلاسيك أنيق',
    tier: 'essential',
    ageScope: 'adult'
  },
  {
    id: 'plain_minimal',
    name: 'صدر بدون جبزور بدرزة وسطية',
    shortName: 'درزة وسطية',
    description: 'تصميم عربي انسيابي بدرزة وسطية طولية بدون جبزور عريض لإطلالة تقليدية خفيفة',
    tag: 'تقليدي خفيف',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'kids_safe_zip',
    name: 'سحاب مخفي آمن للأطفال',
    shortName: 'سحاب أطفال',
    description: 'سحاب عريض بمقبض ناعم بطانة مانعة للاحتكاك آمنة وسريعة الاستخدام للأولاد',
    tag: 'أطفال آمن',
    tier: 'essential',
    ageScope: 'kids'
  },
  {
    id: 'fly_front',
    name: 'طية مخفية كاملة (Fly Front)',
    shortName: 'طية مخفية',
    description: 'شريط صدر مخفي بالكامل يخفي الأزرار تحته لمظهر فائق النقاء والبساطة',
    tag: 'مينيمال نقي',
    tier: 'extended',
    ageScope: 'adult'
  }
];

export const POCKET_STYLES: ThobeOptionItem[] = [
  {
    id: 'external_pointed',
    name: 'جيب صدر مدبب سداسي',
    shortName: 'سداسي مدبب',
    description: 'الجيب السعودي التقليدي الأكثر شهرة، بقاعدة مثلثة وزوايا سداسية مضبوطة',
    tag: 'السعودي الأصيل',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'external_square',
    name: 'جيب صدر مستطيل مربع',
    shortName: 'مستطيل مربع',
    description: 'زوايا مربعة متناسقة ومظهر مستقيم يوحي بالنظام والدقة',
    tag: 'مستقيم وعصري',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'hidden',
    name: 'جيب مخفي داخلي',
    shortName: 'مخفي داخلي',
    description: 'صدر نظيف تماماً بدون درزات خارجية ونقل الجيب إلى الداخل لمظهر مينيمال',
    tag: 'مينيمال فائق',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'pen_pocket',
    name: 'جيب مدمج مع فتحة قلم',
    shortName: 'فتحة قلم',
    description: 'درزة إضافية مخصصة لتثبيت قلم الحبر بجانب الجيب مع إبراز المشبك المعدني',
    tag: 'رجال أعمال',
    tier: 'extended',
    ageScope: 'adult'
  }
];

export const FABRIC_TEXTURES: ThobeOptionItem[] = [
  {
    id: 'semi_crisp',
    name: 'نصف واقف (متوازن)',
    shortName: 'نصف واقف',
    description: 'الخيار الأكثر طلباً، يجمع بين الوقفة الخفيفة والراحة الطبيعية في الجلوس',
    tag: 'الأكثر تفضيلاً',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'crisp',
    name: 'واقف مشدود (يابس)',
    shortName: 'واقف مشدود',
    description: 'قماش سلك أو قطن معالج لا يتجعد ويحافظ على هيبة الثوب ووقفته طوال اليوم',
    tag: 'هيبة وثبات',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'soft_draped',
    name: 'منسدل ناعم (طايح)',
    shortName: 'منسدل ناعم',
    description: 'قماش ناعم وخفيف جداً بحركة انسيابية ممتازة لفصل الصيف الحار',
    tag: 'انسيابي بارد',
    tier: 'essential',
    ageScope: 'all'
  },
  {
    id: 'cotton_blend',
    name: 'قطن فاخر طبيعي',
    shortName: 'قطن طبيعي',
    description: 'نسيج قطني يسمح بمرور الهواء بمسامات طبيعية راقية وملمس ناعم جداً',
    tag: 'طبيعي ومريح',
    tier: 'extended',
    ageScope: 'all'
  }
];

export const BUTTON_MATERIALS = [
  { 
    id: 'pearl' as const, 
    name: 'صدف لؤلؤي طبيعي', 
    shortName: 'صدف طبيعي',
    description: 'أزرار صدف طبيعي بلمعة لؤلؤية قزحية أنيقة',
    color: '#FFFDF5',
    border: '#E2D9C8'
  },
  { 
    id: 'bone' as const, 
    name: 'عظم كلاسيكي فاخر', 
    shortName: 'عظم إيطالي',
    description: 'أزرار عظم إيطالي متين بدرجة لون كريمي هادئ',
    color: '#EFE6D5',
    border: '#B3A692'
  },
  { 
    id: 'gold' as const, 
    name: 'معدن ذهبي ملكي', 
    shortName: 'معدن ذهبي',
    description: 'أزرار وكبك معدني بطلاء ذهبي براق للمناسبات والأعراس',
    color: '#E5A93C',
    border: '#9A6B15'
  },
  { 
    id: 'silver' as const, 
    name: 'فضي إسترليني مصقول', 
    shortName: 'فضي مصقول',
    description: 'معدن فضي كروم ناصع يمنح مظهراً عصرياً فائق الأناقة',
    color: '#CBD5E1',
    border: '#64748B'
  }
];

export interface ThobeColorItem {
  id: string;
  name: string;
  shortName: string;
  border?: string;
  category: 'white' | 'beige' | 'gray' | 'blue' | 'green' | 'burgundy';
  categoryName?: string;
  isPopular?: boolean;
}

export interface ThobeColorCategoryGroup {
  id: 'all' | 'white' | 'beige' | 'gray' | 'blue' | 'green' | 'burgundy';
  name: string;
  badge?: string;
}

export const THOBE_COLOR_CATEGORIES: ThobeColorCategoryGroup[] = [
  { id: 'all', name: 'الكل' },
  { id: 'white', name: 'الأبيض والسكري' },
  { id: 'beige', name: 'البيج والبني' },
  { id: 'gray', name: 'الرمادي والأسود' },
  { id: 'blue', name: 'الأزرق والكحلي' },
  { id: 'green', name: 'الأخضر والزيتي' },
  { id: 'burgundy', name: 'العنابي والماروني' }
];

export const THOBE_COLORS: ThobeColorItem[] = [
  // 1. Whites & Creams
  { id: '#FFFFFF', name: 'أبيض ناصع كلاسيك', shortName: 'أبيض ناصع', border: 'border-slate-300', category: 'white', categoryName: 'الأبيض والسكري', isPopular: true },
  { id: '#FAF9F6', name: 'أبيض لؤلؤي هادئ', shortName: 'أبيض لؤلؤي', border: 'border-amber-100', category: 'white', categoryName: 'الأبيض والسكري', isPopular: true },
  { id: '#F8F6EE', name: 'سكري ملكي فاخر', shortName: 'سكري ملكي', border: 'border-amber-200', category: 'white', categoryName: 'الأبيض والسكري', isPopular: true },
  { id: '#F3EBDD', name: 'كريمي عاجي ناعم', shortName: 'كريمي عاجي', border: 'border-stone-300', category: 'white', categoryName: 'الأبيض والسكري' },
  { id: '#EBF1F5', name: 'ثلجي مزرق صيفي', shortName: 'ثلجي بارد', border: 'border-sky-200', category: 'white', categoryName: 'الأبيض والسكري' },
  { id: '#FBF7EA', name: 'زبدة خليجي دافئ', shortName: 'زبدة هادئ', border: 'border-amber-200', category: 'white', categoryName: 'الأبيض والسكري' },
  { id: '#F4F0E8', name: 'أوف وايت فرنسي', shortName: 'أوف وايت', border: 'border-stone-300', category: 'white', categoryName: 'الأبيض والسكري' },
  { id: '#ECE5D8', name: 'عاجي دافئ وقور', shortName: 'عاجي دافئ', border: 'border-amber-200', category: 'white', categoryName: 'الأبيض والسكري' },

  // 2. Beige, Brown & Desert
  { id: '#EDE6DA', name: 'بيج رملي أصيل', shortName: 'بيج رملي', border: 'border-amber-300', category: 'beige', categoryName: 'البيج والبني', isPopular: true },
  { id: '#E8DFC8', name: 'بيج صحراوي فاتح', shortName: 'بيج صحراوي', border: 'border-amber-400', category: 'beige', categoryName: 'البيج والبني' },
  { id: '#DFCDB7', name: 'بيج قصبي كلاسيك', shortName: 'بيج قصبي', border: 'border-amber-500', category: 'beige', categoryName: 'البيج والبني' },
  { id: '#C5BBAE', name: 'ترابي شتوي متوازن', shortName: 'ترابي شتوي', border: 'border-stone-400', category: 'beige', categoryName: 'البيج والبني' },
  { id: '#B88B4A', name: 'خردلي هادئ أصيل', shortName: 'خردلي أصيل', border: 'border-amber-600', category: 'beige', categoryName: 'البيج والبني' },
  { id: '#9E7B54', name: 'بني جملي (Camel)', shortName: 'بني جملي', border: 'border-amber-800', category: 'beige', categoryName: 'البيج والبني' },
  { id: '#7C5233', name: 'كراميل دافئ محروق', shortName: 'كراميل محروق', border: 'border-amber-900', category: 'beige', categoryName: 'البيج والبني' },
  { id: '#4A3728', name: 'بني شوكولاتة داكن', shortName: 'شوكولاتة داكن', border: 'border-amber-950', category: 'beige', categoryName: 'البيج والبني' },
  { id: '#362923', name: 'موكا عميق فاخر', shortName: 'موكا عميق', border: 'border-stone-900', category: 'beige', categoryName: 'البيج والبني' },

  // 3. Grays & Black
  { id: '#E3E5E8', name: 'رمادي صيفي فاتح', shortName: 'رمادي صيفي', border: 'border-slate-300', category: 'gray', categoryName: 'الرمادي والأسود' },
  { id: '#C8CDD0', name: 'رمادي بلاتيني سيلفر', shortName: 'بلاتيني سيلفر', border: 'border-slate-400', category: 'gray', categoryName: 'الرمادي والأسود', isPopular: true },
  { id: '#A8B0B8', name: 'رصاصي حجري متوازن', shortName: 'رصاصي حجري', border: 'border-slate-400', category: 'gray', categoryName: 'الرمادي والأسود' },
  { id: '#8E959E', name: 'رمادي دخاني متوسط', shortName: 'رمادي دخاني', border: 'border-slate-500', category: 'gray', categoryName: 'الرمادي والأسود' },
  { id: '#4B5563', name: 'رمادي فحمي شتوي', shortName: 'رمادي فحمي', border: 'border-slate-600', category: 'gray', categoryName: 'الرمادي والأسود' },
  { id: '#272B33', name: 'أنثراسايت داكن', shortName: 'أنثراسايت', border: 'border-slate-800', category: 'gray', categoryName: 'الرمادي والأسود' },
  { id: '#111215', name: 'أسود ملكي فاحم', shortName: 'أسود ملكي', border: 'border-black', category: 'gray', categoryName: 'الرمادي والأسود', isPopular: true },

  // 4. Blues & Navy
  { id: '#DCE8F2', name: 'سماوي باستيل بارد', shortName: 'سماوي باستيل', border: 'border-sky-300', category: 'blue', categoryName: 'الأزرق والكحلي' },
  { id: '#7090A8', name: 'أزرق فولاذي ناعم', shortName: 'فولاذي ناعم', border: 'border-sky-400', category: 'blue', categoryName: 'الأزرق والكحلي' },
  { id: '#476B82', name: 'بترولي هادئ مميز', shortName: 'بترولي هادئ', border: 'border-sky-800', category: 'blue', categoryName: 'الأزرق والكحلي' },
  { id: '#1E3A5F', name: 'كحلي ديواني رسمي', shortName: 'كحلي ديواني', border: 'border-blue-900', category: 'blue', categoryName: 'الأزرق والكحلي', isPopular: true },
  { id: '#1E293B', name: 'كحلي ليلي كلاسيك', shortName: 'كحلي ليلي', border: 'border-blue-900', category: 'blue', categoryName: 'الأزرق والكحلي' },
  { id: '#0F172A', name: 'كحلي ملكي داكن جداً', shortName: 'كحلي ملكي', border: 'border-blue-950', category: 'blue', categoryName: 'الأزرق والكحلي' },
  { id: '#172554', name: 'نيلي بحري عميق', shortName: 'نيلي بحري', border: 'border-blue-900', category: 'blue', categoryName: 'الأزرق والكحلي' },

  // 5. Greens & Olive
  { id: '#8A9A86', name: 'زيتي صحراوي هادئ', shortName: 'زيتي صحراوي', border: 'border-stone-400', category: 'green', categoryName: 'الأخضر والزيتي' },
  { id: '#4A5D43', name: 'زيتي عشبي وقور', shortName: 'زيتي عشبي', border: 'border-emerald-800', category: 'green', categoryName: 'الأخضر والزيتي' },
  { id: '#2D3B2D', name: 'زيتي ملكي داكن', shortName: 'زيتي ملكي', border: 'border-emerald-950', category: 'green', categoryName: 'الأخضر والزيتي' },
  { id: '#1B382B', name: 'أخضر زمردي فاخر', shortName: 'زمردي فاخر', border: 'border-emerald-900', category: 'green', categoryName: 'الأخضر والزيتي' },

  // 6. Burgundy & Festive
  { id: '#4A121A', name: 'عنابي شتوي ملكي', shortName: 'عنابي ملكي', border: 'border-rose-950', category: 'burgundy', categoryName: 'العنابي والماروني', isPopular: true },
  { id: '#581C28', name: 'ماروني كلاسيك وقور', shortName: 'ماروني كلاسيك', border: 'border-rose-900', category: 'burgundy', categoryName: 'العنابي والماروني' },
  { id: '#6E260E', name: 'كستنائي داكن فاخر', shortName: 'كستنائي داكن', border: 'border-amber-950', category: 'burgundy', categoryName: 'العنابي والماروني' },
  { id: '#3B141C', name: 'خمري دافئ عميق', shortName: 'خمري دافئ', border: 'border-rose-950', category: 'burgundy', categoryName: 'العنابي والماروني' }
];

export const PREVIEW_COLORS = THOBE_COLORS;
export const THOBE_POPULAR_COLORS = THOBE_COLORS.filter(c => c.isPopular);

/**
 * Curated 1-click ready-made Thobe models combining Cut + Collar + Cuff + Placket + Pocket.
 * Eliminates picking 6+ separate tabs for standard daily orders.
 */
export interface ThobeQuickPreset {
  id: string;
  name: string;
  subtitle: string;
  ageCategory: 'adult' | 'kids';
  isCustom?: boolean;
  design: {
    ageCategory: 'adult' | 'kids';
    cutStyle: string;
    collarStyle: string;
    sleeveStyle: 'classic_straight' | 'loose_wide' | 'slim_tapered';
    cuffStyle: string;
    placketStyle: string;
    pocketStyle: string;
    fabricTexture?: string;
    thobeColor?: string;
  };
}

export const THOBE_QUICK_PRESETS: ThobeQuickPreset[] = [
  {
    id: 'preset_saudi_daily',
    name: 'سعودي يومي',
    subtitle: 'قلاب · سحاب مخفي · كف سادة',
    ageCategory: 'adult',
    design: {
      ageCategory: 'adult',
      cutStyle: 'saudi_classic',
      collarStyle: 'collar_turn_down',
      sleeveStyle: 'classic_straight',
      cuffStyle: 'plain',
      placketStyle: 'hidden_zip',
      pocketStyle: 'external_pointed',
      fabricTexture: 'semi_crisp'
    }
  },
  {
    id: 'preset_saudi_formal',
    name: 'سعودي رسمي (كبك)',
    subtitle: 'قلاب · كبك فرنسي · طية مخفية',
    ageCategory: 'adult',
    design: {
      ageCategory: 'adult',
      cutStyle: 'saudi_classic',
      collarStyle: 'collar_turn_down',
      sleeveStyle: 'classic_straight',
      cuffStyle: 'french_square',
      placketStyle: 'fly_front',
      pocketStyle: 'external_pointed',
      fabricTexture: 'crisp'
    }
  },
  {
    id: 'preset_kuwaiti',
    name: 'كويتي صيفي',
    subtitle: 'ياقة V · كم واسع · كف سادة',
    ageCategory: 'adult',
    design: {
      ageCategory: 'adult',
      cutStyle: 'kuwaiti_loose',
      collarStyle: 'collar_kuwaiti',
      sleeveStyle: 'loose_wide',
      cuffStyle: 'plain',
      placketStyle: 'hidden_zip',
      pocketStyle: 'external_square',
      fabricTexture: 'soft_draped'
    }
  },
  {
    id: 'preset_qatari',
    name: 'قطري رسمي',
    subtitle: 'مشطوفة · كبك فرنسي · طية مخفية',
    ageCategory: 'adult',
    design: {
      ageCategory: 'adult',
      cutStyle: 'qatari_royal',
      collarStyle: 'collar_qatari',
      sleeveStyle: 'classic_straight',
      cuffStyle: 'french_square',
      placketStyle: 'fly_front',
      pocketStyle: 'external_pointed',
      fabricTexture: 'crisp'
    }
  },
  {
    id: 'preset_emirati',
    name: 'إماراتي (بفروخة)',
    subtitle: 'دائري عربي · درزة وسطية · مخفي',
    ageCategory: 'adult',
    design: {
      ageCategory: 'adult',
      cutStyle: 'emirati_clean',
      collarStyle: 'collar_emirati_round',
      sleeveStyle: 'classic_straight',
      cuffStyle: 'plain',
      placketStyle: 'plain_minimal',
      pocketStyle: 'hidden',
      fabricTexture: 'soft_draped'
    }
  },
  {
    id: 'preset_kids',
    name: 'أطفال مريح',
    subtitle: 'ياقة ناعمة · مطاط · سحاب آمن',
    ageCategory: 'kids',
    design: {
      ageCategory: 'kids',
      cutStyle: 'kids_classic',
      collarStyle: 'collar_kids_soft',
      sleeveStyle: 'classic_straight',
      cuffStyle: 'elastic',
      placketStyle: 'kids_safe_zip',
      pocketStyle: 'external_pointed',
      fabricTexture: 'semi_crisp'
    }
  }
];

/**
 * Filters a thobe option list cleanly by age category and Essential/Extended tier.
 * Always keeps the currently selected option visible so existing/legacy selections never disappear.
 */
export function filterThobeOptions<T extends ThobeOptionItem>(
  items: T[],
  {
    ageCategory,
    showExtended = false,
    selectedId,
  }: {
    ageCategory: 'adult' | 'kids';
    showExtended?: boolean;
    selectedId?: string;
  }
): { visible: T[]; hiddenCount: number } {
  const ageMatched = items.filter((item) => {
    if (selectedId && item.id === selectedId) return true;
    const scope = item.ageScope || 'all';
    if (scope === 'all') return true;
    return scope === ageCategory;
  });

  if (showExtended) {
    return { visible: ageMatched, hiddenCount: 0 };
  }

  const visible = ageMatched.filter(
    (item) => item.tier !== 'extended' || (selectedId && item.id === selectedId)
  );
  const hiddenCount = Math.max(0, ageMatched.length - visible.length);
  return { visible, hiddenCount };
}

const CUSTOM_THOBE_PRESETS_KEY_PREFIX = 'ghorzah_custom_thobe_presets_v1_';

export function getSavedThobePresets(shopId?: string): ThobeQuickPreset[] {
  const key = `${CUSTOM_THOBE_PRESETS_KEY_PREFIX}${shopId || 'default'}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomThobePreset(
  shopId: string | undefined,
  name: string,
  design: Partial<ThobeQuickPreset['design']>
): ThobeQuickPreset[] {
  const cleanName = name.trim();
  if (!cleanName) return getSavedThobePresets(shopId);
  const key = `${CUSTOM_THOBE_PRESETS_KEY_PREFIX}${shopId || 'default'}`;
  const current = getSavedThobePresets(shopId);
  const ageCat: 'adult' | 'kids' =
    design.ageCategory === 'kids' || design.cutStyle?.startsWith('kids') ? 'kids' : 'adult';
  const nextPreset: ThobeQuickPreset = {
    id: `custom_${Date.now()}`,
    name: cleanName,
    subtitle: 'قالب محفوظ بالمحل',
    ageCategory: ageCat,
    isCustom: true,
    design: {
      ageCategory: ageCat,
      cutStyle: design.cutStyle || (ageCat === 'kids' ? 'kids_classic' : 'saudi_classic'),
      collarStyle: design.collarStyle || 'collar_turn_down',
      sleeveStyle: (design.sleeveStyle as any) || 'classic_straight',
      cuffStyle: design.cuffStyle || 'plain',
      placketStyle: design.placketStyle || 'hidden_zip',
      pocketStyle: design.pocketStyle || 'external_pointed',
      fabricTexture: design.fabricTexture || 'semi_crisp',
      thobeColor: design.thobeColor,
    },
  };
  const updated = [nextPreset, ...current].slice(0, 8);
  try {
    const serialized = JSON.stringify(updated);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    window.dispatchEvent(new CustomEvent('thobePresetsUpdated'));
  } catch {
    // Ignore storage quota issues
  }
  return updated;
}

export function deleteCustomThobePreset(shopId: string | undefined, presetId: string): ThobeQuickPreset[] {
  const key = `${CUSTOM_THOBE_PRESETS_KEY_PREFIX}${shopId || 'default'}`;
  const updated = getSavedThobePresets(shopId).filter((p) => p.id !== presetId);
  try {
    const serialized = JSON.stringify(updated);
    localStorage.setItem(key, serialized);
    scheduleMirrorKey(key, serialized);
    window.dispatchEvent(new CustomEvent('thobePresetsUpdated'));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

/**
 * Finds or synthesizes a user-friendly Arabic color name for any hex code
 */
export function getThobeColorName(hex?: string): string {
  if (!hex) return 'أبيض ناصع كلاسيك';
  const cleanHex = hex.trim().toLowerCase();
  const match = THOBE_COLORS.find(c => c.id.toLowerCase() === cleanHex);
  if (match) return match.name;
  return `لون مخصص (${hex.toUpperCase()})`;
}

export type ThobeLightingMode = 'natural' | 'warm' | 'bright' | 'dim';

export interface ThobeLightingOption {
  id: ThobeLightingMode;
  name: string;
  description: string;
  badge: string;
}

export const THOBE_LIGHTING_MODES: ThobeLightingOption[] = [
  { 
    id: 'natural', 
    name: 'طبيعية', 
    description: 'إضاءة نهارية متوازنة تعكس درجة لون القماش الطبيعية', 
    badge: 'طبيعية' 
  },
  { 
    id: 'warm', 
    name: 'دافئة', 
    description: 'إضاءة ذهبية محيطية دافئة تحاكي أجواء المجالس والمناسبات', 
    badge: 'دافئة' 
  },
  { 
    id: 'bright', 
    name: 'ساطعة', 
    description: 'إضاءة استوديو كاشفة تبرز أدق تفاصيل الحياكة والنسيج', 
    badge: 'ساطعة' 
  },
  { 
    id: 'dim', 
    name: 'خافتة', 
    description: 'إضاءة مسائية ناعمة وهادئة تبرز عمق وتباين وقفة الثوب', 
    badge: 'خافتة' 
  }
];
