import { AppTab, TailorShop } from '../types';
import { isShopFeatureEnabled } from './featureFlags';

export type GuideWorkflowId =
  | 'create_thobe_order'
  | 'add_client'
  | 'record_measurements'
  | 'customize_thobe_fabric'
  | 'other_garments'
  | 'manage_inventory'
  | 'record_payment_pos'
  | 'track_orders'
  | 'issue_invoices'
  | 'read_reports'
  | 'manage_staff_rbac'
  | 'shop_settings';

export type WorkshopUserRole = 'owner' | 'receptionist' | 'tailor' | 'accountant';

export interface GuideStepDefinition {
  id: string;
  title: string;
  description: string;
  tip?: string;
  requiredTab?: AppTab;
  targetSelectors: string[];
  preferredPlacement?: 'top' | 'bottom' | 'left' | 'right' | 'auto';
  advanceOn?: 'manual' | 'click' | 'input';
  missingTargetHint?: string;
}

export interface GuideWorkflowDefinition {
  id: GuideWorkflowId;
  title: string;
  shortDescription: string;
  category: 'orders' | 'clients' | 'inventory' | 'finance' | 'settings';
  estimatedLabel: string;
  requiredRoles?: WorkshopUserRole[];
  requiredFeature?: 'thobeCustomizer' | 'whatsappAlerts' | 'tailorGuide';
  entryTab?: AppTab;
  steps: GuideStepDefinition[];
}

export interface PersistedGuideSession {
  workflowId: GuideWorkflowId;
  stepIndex: number;
  isPaused: boolean;
  updatedAt: number;
}

export const GUIDE_WORKFLOWS: Record<GuideWorkflowId, GuideWorkflowDefinition> = {
  create_thobe_order: {
    id: 'create_thobe_order',
    title: 'إنشاء طلب ثوب جديد',
    shortDescription: 'شرح عملي من اختيار العميل والمقاسات والقماش حتى اعتماد الطلب',
    category: 'orders',
    estimatedLabel: '8 خطوات سريعة',
    entryTab: 'dashboard',
    steps: [
      {
        id: 'open_new_order',
        title: 'ابدأ بفتح نافذة طلب جديد',
        description: 'اضغط على زر «طلب تفصيل جديد» لفتح قائمة أنواع القطع والتفصيل.',
        tip: 'يمكنك أيضاً الضغط على اختصار Ctrl + K في أي وقت للبحث الموحّد في الطلبات والعملاء والأقمشة.',
        requiredTab: 'dashboard',
        targetSelectors: [
          '#btn-dashboard-new-order',
          '#btn-navbar-quick-new-order',
          '#btn-new-order-main',
          '#btn-sidebar-menu-trigger',
        ],
        preferredPlacement: 'bottom',
        advanceOn: 'click',
      },
      {
        id: 'choose_thobe_type',
        title: 'اختر تفصيل ثوب رجالي',
        description: 'اضغط على بطاقة «تفصيل ثوب رجالي» لفتح شاشة إدخال الطلب.',
        tip: 'من هنا يمكنك اختيار أي قطعة أخرى مستقبلاً مثل اليلق أو البدلة.',
        targetSelectors: ['#btn-choose-order-thobe'],
        preferredPlacement: 'bottom',
        advanceOn: 'click',
        missingTargetHint: 'افتح نافذة «طلب جديد» أولاً لتظهر بطاقة تفصيل الثوب.',
      },
      {
        id: 'choose_entry_mode',
        title: 'اختر طريقة الإدخال المناسبة',
        description: '«الوضع السريع» يجمع كل البيانات في شاشة واحدة، بينما «المعالج المفصّل» يأخذك في 7 خطوات مع معاينة التصميم 2D.',
        tip: 'ننصح بالوضع السريع في الطلبات اليومية المعتادة لسرعة الإنجاز.',
        targetSelectors: ['#btn-thobe-mode-express', '#btn-thobe-mode-wizard'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'fill_client_info',
        title: 'حدد العميل أو أضف عميلاً جديداً',
        description: 'ابحث عن عميل مسجل بالاسم أو الجوال لتنسحب مقاساته تلقائياً، أو انتقل لتبويب «جديد +» وأدخل الاسم والجوال.',
        tip: 'عند اختيار عميل لديه طلبات سابقة سيظهر زر «استنساخ آخر طلب» لتوفير الوقت.',
        targetSelectors: ['#guide-thobe-client-section', '#guide-thobe-wizard-client-step'],
        preferredPlacement: 'bottom',
        advanceOn: 'input',
      },
      {
        id: 'choose_fabric_and_price',
        title: 'اختر القماش واللون والسعر',
        description: 'حدد مصدر القماش (من المخزون أو من العميل)، اختر الصنف واللون وعدد الأمتار، ثم اكتب سعر التفصيل.',
        tip: 'اضغط «إضافة ثوب آخر بنفس المقاسات» إذا طلب العميل عدة أثواب في نفس الفاتورة.',
        targetSelectors: ['#guide-thobe-fabric-section', '#guide-thobe-wizard-fabric-step'],
        preferredPlacement: 'top',
        advanceOn: 'input',
      },
      {
        id: 'enter_measurements',
        title: 'راجع أو أدخل المقاسات بدقة',
        description: 'تحقق من وحدة القياس (إنش أو سم) وراجع الطول والكتف والكم والصدر والرقبة والكبك.',
        tip: 'يمكنك التبديل بين الإنش والسم وسيتم تحويل الأرقام تلقائياً.',
        targetSelectors: ['#guide-thobe-measurements-section', '#guide-thobe-wizard-measurements-step'],
        preferredPlacement: 'top',
        advanceOn: 'input',
      },
      {
        id: 'set_deposit_and_delivery',
        title: 'أدخل العربون وموعد التسليم',
        description: 'حدد قيمة العربون المدفوعة (أو اختر نسبة جاهزة من الخيارات المتاحة) وحدد طريقة الدفع وتاريخ التسليم المتفق عليه.',
        tip: 'المتبقي على العميل يُحسب تلقائياً ويظهر في سند القبض.',
        targetSelectors: ['#guide-thobe-payment-section', '#guide-thobe-wizard-payment-step'],
        preferredPlacement: 'left',
        advanceOn: 'input',
      },
      {
        id: 'save_thobe_order',
        title: 'احفظ وأكّد الطلب',
        description: 'اضغط «حفظ وتأكيد الطلب» لاعتماد الطلب وإدراجه فوراً في جدول الإنتاج وخصم الأمتار من المخزون.',
        tip: 'يظهر التنبيه أعلى الشاشة مباشرةً إذا نسيْت تعبئة حقل مطلوب كالاسم أو السعر.',
        targetSelectors: ['#btn-express-save-thobe', '#btn-save-thobe-order'],
        preferredPlacement: 'top',
        advanceOn: 'click',
      },
    ],
  },

  add_client: {
    id: 'add_client',
    title: 'إضافة عميل جديد',
    shortDescription: 'تسجيل بيانات عميل جديد وحفظه للطلبات المستقبلية',
    category: 'clients',
    estimatedLabel: '4 خطوات',
    entryTab: 'clients',
    steps: [
      {
        id: 'click_add_client',
        title: 'افتح نموذج إضافة عميل',
        description: 'اضغط على زر «إضافة عميل جديد» لفتح بطاقة تسجيل العميل.',
        requiredTab: 'clients',
        targetSelectors: ['#btn-add-client'],
        preferredPlacement: 'bottom',
        advanceOn: 'click',
      },
      {
        id: 'client_basic_fields',
        title: 'أدخل الاسم ورقم الجوال',
        description: 'اكتب اسم العميل الثلاثي ورقم الجوال بصيغة صحيحة ليصل له إشعار الجاهزية عبر واتساب لاحقاً.',
        targetSelectors: ['#guide-client-form-fields'],
        preferredPlacement: 'bottom',
        advanceOn: 'input',
      },
      {
        id: 'client_measurements_optional',
        title: 'سجّل المقاسات المبدئية (اختياري)',
        description: 'يمكنك حفظ مقاسات العميل الآن لتُعبأ تلقائياً في كل طلب قادم، أو حفظ البيانات الأساسية فقط.',
        targetSelectors: ['#guide-client-measurements-section'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
      },
      {
        id: 'save_new_client',
        title: 'احفظ ملف العميل',
        description: 'اضغط «حفظ بيانات العميل» لإضافته فوراً إلى قاعدة بيانات المشغل.',
        targetSelectors: ['#guide-client-save-btn'],
        preferredPlacement: 'top',
        advanceOn: 'click',
      },
    ],
  },

  record_measurements: {
    id: 'record_measurements',
    title: 'تسجيل وتحديث المقاسات',
    shortDescription: 'طريقة إدخال وحفظ القياسات بالإنش أو السنتيمتر بدقة',
    category: 'clients',
    estimatedLabel: '3 خطوات',
    entryTab: 'clients',
    steps: [
      {
        id: 'open_client_for_measurements',
        title: 'افتح بطاقة العميل أو أنشئ عميلاً',
        description: 'اضغط على «إضافة عميل» لتسجيل مقاسات عميل جديد، أو اختر عميلاً حالياً من القائمة لتعديل مقاساته.',
        requiredTab: 'clients',
        targetSelectors: ['#btn-add-client'],
        preferredPlacement: 'bottom',
        advanceOn: 'click',
      },
      {
        id: 'fill_measurements_block',
        title: 'أدخل القياسات واختر الوحدة (سم / إنش)',
        description: 'بدّل بين الإنش والسنتيمتر من الأعلى ثم أدخل الطول، الكتف، طول الكم، الصدر، الرقبة، والكبك.',
        tip: 'يمكنك فتح قسم مقاسات اليلق أو القميص أو البنطال لنفس العميل من الأسفل.',
        targetSelectors: ['#guide-client-measurements-section', '#guide-thobe-measurements-section'],
        preferredPlacement: 'top',
        advanceOn: 'input',
      },
      {
        id: 'confirm_save_measurements',
        title: 'احفظ المقاسات في سجل العميل',
        description: 'اضغط زر الحفظ ليتم ربط هذه المقاسات تلقائياً بجميع طلبات العميل القادمة.',
        targetSelectors: ['#guide-client-save-btn', '#btn-express-save-thobe'],
        preferredPlacement: 'top',
        advanceOn: 'click',
      },
    ],
  },

  customize_thobe_fabric: {
    id: 'customize_thobe_fabric',
    title: 'تخصيص نوع الثوب واللون والقماش',
    shortDescription: 'استخدام استوديو التصميم 2D لاختيار الياقة والكبك والقماش',
    category: 'orders',
    estimatedLabel: '3 خطوات',
    requiredFeature: 'thobeCustomizer',
    entryTab: 'customizer',
    steps: [
      {
        id: 'customizer_categories',
        title: 'تصفح أقسام التصميم التفصيلية',
        description: 'تنقل بين القصّة والياقة، الأكمام والصدر، التطريز والأزرار، ونوع ولون القماش.',
        requiredTab: 'customizer',
        targetSelectors: ['#guide-customizer-tabs'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'customizer_live_preview',
        title: 'عاين الشكل النهائي على المجسم 2D',
        description: 'كل خيار تغيّره ينعكس مباشرة على المعاينة لتتأكد مع العميل من الياقة والجبزور واللون قبل القص.',
        targetSelectors: ['#guide-customizer-preview'],
        preferredPlacement: 'left',
        advanceOn: 'manual',
      },
      {
        id: 'customizer_convert_order',
        title: 'حوّل التصميم إلى طلب مباشر',
        description: 'بعد اعتماد التصميم، اضغط «اعتماد وإنشاء طلب» لنقل كل الخيارات تلقائياً إلى شاشة الطلب الجديد.',
        targetSelectors: ['#guide-customizer-save-order', '#btn-navbar-quick-new-order'],
        preferredPlacement: 'top',
        advanceOn: 'click',
      },
    ],
  },

  other_garments: {
    id: 'other_garments',
    title: 'إضافة المنتجات والقطع الأخرى',
    shortDescription: 'تفصيل اليلق والسديري والقميص والبنطال والبدلة أو طلب مشترك',
    category: 'orders',
    estimatedLabel: '3 خطوات',
    entryTab: 'dashboard',
    steps: [
      {
        id: 'open_garment_selector',
        title: 'افتح قائمة اختيار نوع القطعة',
        description: 'اضغط «طلب تفصيل جديد» لعرض جميع أنواع المنتجات المفعّلة في مشغلك.',
        requiredTab: 'dashboard',
        targetSelectors: ['#btn-dashboard-new-order', '#btn-navbar-quick-new-order'],
        preferredPlacement: 'bottom',
        advanceOn: 'click',
      },
      {
        id: 'explore_garments_grid',
        title: 'اختر القطعة المناسبة للعميل',
        description: 'تظهر هنا بطاقات: اليلق (سديري)، القميص، البنطال، البدلة الرجالية 3 قطع، أو الطلب المشترك (ثوب + يلق).',
        targetSelectors: ['#guide-secondary-garments-grid'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
        missingTargetHint: 'افتح نافذة «طلب جديد» لمشاهدة شبكة القطع الإضافية.',
      },
      {
        id: 'launch_secondary_wizard',
        title: 'اضغط على المنتج المطلوب لبدء المعالج',
        description: 'اختر البطاقة المطلوبة وسيفتح معالج قياسات وتصميم خاص بتلك القطعة مباشرة.',
        targetSelectors: [
          '#btn-choose-order-yalak',
          '#btn-choose-order-suit',
          '#btn-choose-order-shirt',
          '#btn-choose-order-pants',
          '#btn-choose-order-combined',
        ],
        preferredPlacement: 'top',
        advanceOn: 'click',
      },
    ],
  },

  manage_inventory: {
    id: 'manage_inventory',
    title: 'إدارة المخزون والأقمشة',
    shortDescription: 'متابعة الكميات وقيمة المخزون وتنبيهات النقص وتسجيل الحركات بسهولة',
    category: 'inventory',
    estimatedLabel: 'دليل سريع',
    entryTab: 'inventory',
    steps: [
      {
        id: 'click_add_fabric',
        title: 'أضف قماشاً جديداً',
        description: 'اضغط «إضافة قماش» لتسجيل الاسم واللون والكمية المتوفرة. باقي التفاصيل اختيارية.',
        requiredTab: 'inventory',
        targetSelectors: ['#btn-add-inventory-fabric'],
        preferredPlacement: 'bottom',
        advanceOn: 'click',
      },
      {
        id: 'record_fabric_movement',
        title: 'سجّل حركة توريد أو صرف',
        description: 'استخدم «تسجيل حركة» عند وصول قماش جديد أو صرف كمية خارج الطلبات.',
        targetSelectors: ['#guide-inventory-movement-btn', '#btn-add-inventory-fabric'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'review_inventory_cards',
        title: 'راقب الرصيد والأرفف',
        description: 'تنقّل بين البطاقات والأرفف واستخدم البحث أو فلتر الحالة (متوفر / منخفض / نفد) لمعرفة ما يحتاج إعادة طلب فوراً.',
        targetSelectors: ['#guide-inventory-list-area'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
      },
    ],
  },

  record_payment_pos: {
    id: 'record_payment_pos',
    title: 'تسجيل الدفعات والعربون (نقطة البيع)',
    shortDescription: 'تحصيل الدفعات المتبقية وإصدار سند القبض الحراري فوراً',
    category: 'finance',
    estimatedLabel: '4 خطوات',
    requiredRoles: ['owner', 'receptionist'],
    entryTab: 'dashboard',
    steps: [
      {
        id: 'open_quick_pos',
        title: 'افتح نقطة البيع السريعة (POS)',
        description: 'اضغط على زر «نقطة البيع» للتحصيل الفوري من أي طلب عليه رصيد متبقٍ.',
        requiredTab: 'dashboard',
        targetSelectors: ['#btn-dashboard-quick-pos', '#btn-sidebar-menu-trigger'],
        preferredPlacement: 'bottom',
        advanceOn: 'click',
      },
      {
        id: 'select_order_in_pos',
        title: 'اختر الطلب المطلوب سداده',
        description: 'ابحث باسم العميل أو رقم الطلب أو رقم الجوال واختر الطلب لعرض المبلغ المتبقي.',
        targetSelectors: ['#guide-pos-order-select'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
        missingTargetHint: 'افتح نافذة «نقطة البيع» من الشاشة الرئيسية أولاً.',
      },
      {
        id: 'enter_payment_amount',
        title: 'حدد المبلغ وطريقة الدفع',
        description: 'أدخل المبلغ المستلم (أو اضغط تعبئة كامل المتبقي) واختر الطريقة: بطاقة مدى، كاش، أو تحويل بنكي.',
        targetSelectors: ['#guide-pos-amount-section'],
        preferredPlacement: 'top',
        advanceOn: 'input',
      },
      {
        id: 'confirm_pos_receipt',
        title: 'أكّد السداد وأصدر السند',
        description: 'اضغط «تأكيد السداد وإصدار السند» لحفظ الدفعة وتجهيز السند للطباعة أو الإرسال عبر واتساب.',
        targetSelectors: ['#btn-pos-confirm-payment'],
        preferredPlacement: 'top',
        advanceOn: 'click',
      },
    ],
  },

  track_orders: {
    id: 'track_orders',
    title: 'متابعة الطلبات ومراحل الإنتاج',
    shortDescription: 'تصفية الطلبات المتأخرة والجاهزة وتحديث مرحلة التفصيل',
    category: 'orders',
    estimatedLabel: '3 خطوات',
    entryTab: 'orders',
    steps: [
      {
        id: 'orders_kpi_strip',
        title: 'فلترة سريعة حسب الأولوية والحالة',
        description: 'اضغط على أي مؤشر بالأعلى (نشطة، تسليم اليوم والمتأخر، جاهز للاستلام، مستحقة الدفع) لتصفية القائمة بضغطة واحدة.',
        requiredTab: 'orders',
        targetSelectors: ['#guide-orders-kpi-strip'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'orders_search_and_filter',
        title: 'ابحث برقم الفاتورة أو اسم العميل',
        description: 'اكتب رقم الطلب أو اسم العميل أو جواله في شريط البحث للوصول الفوري لأي طلب.',
        targetSelectors: ['#guide-orders-search-bar', '#btn-new-order-main'],
        preferredPlacement: 'bottom',
        advanceOn: 'input',
      },
      {
        id: 'orders_cards_stage_actions',
        title: 'افتح أي طلب أو حرك مرحلته',
        description: 'من بطاقة الطلب يمكنك ترقية المرحلة (استلام ← قص ← خياطة ← بروفة ← جاهز ← تم التسليم) أو فتح التفاصيل الكاملة.',
        targetSelectors: ['#guide-orders-list-area'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
      },
    ],
  },

  issue_invoices: {
    id: 'issue_invoices',
    title: 'إصدار الفواتير وسندات القبض والباركود',
    shortDescription: 'طباعة فاتورة الطلب أو كرت الورشة وعرض رمز التتبع للعميل',
    category: 'finance',
    estimatedLabel: '3 خطوات',
    entryTab: 'orders',
    steps: [
      {
        id: 'scan_or_find_order',
        title: 'اعثر على الطلب أو امسح الباركود',
        description: 'استخدم زر «فحص باركود» لقراءة رمز الطلب بالكاميرا، أو افتح أي طلب من القائمة بالأسفل.',
        requiredTab: 'orders',
        targetSelectors: ['#btn-orders-scan-barcode', '#guide-orders-list-area'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'open_receipt_preview',
        title: 'إصدار الفاتورة وسند القبض',
        description: 'داخل تفاصيل الطلب ستجد أزرار طباعة الفاتورة / السند الحراري 80mm وكرت الورشة للخياط.',
        targetSelectors: ['#guide-detail-receipt-btn', '#guide-orders-list-area'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'share_tracking_barcode',
        title: 'مشاركة باركود التتبع عبر واتساب',
        description: 'اضغط أيقونة الباركود لعرض رمز QR للعميل أو نسخ رابط التتبع وإرساله عبر واتساب عند الجاهزية.',
        targetSelectors: ['#guide-detail-barcode-btn', '#guide-orders-list-area'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
    ],
  },

  read_reports: {
    id: 'read_reports',
    title: 'قراءة التقارير والأداء المالي',
    shortDescription: 'تحليل المبيعات والمحصّل والمصروفات وتصدير البيانات للمالك',
    category: 'finance',
    estimatedLabel: '3 خطوات',
    requiredRoles: ['owner'],
    entryTab: 'reports',
    steps: [
      {
        id: 'reports_mode_tabs',
        title: 'التبديل بين تقارير الأداء والحسابات',
        description: 'من هنا تتنقل بين تحليلات المبيعات والإنتاج والأقمشة وبين دفتر الحسابات والمصروفات.',
        requiredTab: 'reports',
        targetSelectors: ['#guide-reports-subtabs'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'reports_period_controls',
        title: 'اختر الفترة الزمنية أو صدّر التقرير',
        description: 'حدد اليوم أو الأسبوع أو الشهر أو نطاقاً مخصصاً، وصدّر التقارير بصيغة Excel أو PDF للطباعة.',
        targetSelectors: ['#guide-reports-period-bar', '#guide-reports-subtabs'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'reports_kpi_summary',
        title: 'اقرأ مؤشرات الإيراد والتحصيل والربحية',
        description: 'تظهر هنا خلاصة المبيعات والمبالغ المحصلة والمتبقية وأكثر الأقمشة والموديلات طلباً.',
        targetSelectors: ['#guide-reports-kpi-grid', '#guide-reports-subtabs'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
      },
    ],
  },

  manage_staff_rbac: {
    id: 'manage_staff_rbac',
    title: 'إدارة الموظفين والصلاحيات',
    shortDescription: 'تفعيل أو تعطيل حسابات الخياطين وموظفي الاستقبال وتغيير كلمات المرور',
    category: 'settings',
    estimatedLabel: '2 خطوتان',
    requiredRoles: ['owner'],
    entryTab: 'settings',
    steps: [
      {
        id: 'staff_section_overview',
        title: 'قسم إدارة طاقم العمل والصلاحيات',
        description: 'يعرض هذا القسم عدد حسابات الموظفين المفعّلة في مشغلك مع عزل تلقائي للبيانات المالية عن حسابات الخياطين.',
        requiredTab: 'settings',
        targetSelectors: ['#guide-settings-staff-card'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
      },
      {
        id: 'staff_actions_list',
        title: 'تفعيل أو تعطيل وتعيين كلمة المرور',
        description: 'لكل موظف يمكنك تفعيل/تعطيل الحساب فوراً أو إعادة تعيين كلمة مروره من نفس البطاقة.',
        targetSelectors: ['#guide-settings-staff-list', '#guide-settings-staff-card'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
      },
    ],
  },

  shop_settings: {
    id: 'shop_settings',
    title: 'إعدادات المشغل والنسخ الاحتياطي',
    shortDescription: 'ضبط العملة ووحدة القياس والواتساب والمزامنة السحابية وبيانات المشغل',
    category: 'settings',
    estimatedLabel: '3 خطوات',
    requiredRoles: ['owner'],
    entryTab: 'settings',
    steps: [
      {
        id: 'settings_preferences_card',
        title: 'التفضيلات التشغيلية للمشغل',
        description: 'اضبط هنا وحدة القياس الافتراضية (سم أو إنش)، والعملة، والوضع النهاري أو الليلي، وموعد تنبيهات التسليم المسبقة.',
        requiredTab: 'settings',
        targetSelectors: ['#guide-settings-preferences'],
        preferredPlacement: 'bottom',
        advanceOn: 'manual',
      },
      {
        id: 'settings_cloud_sync_card',
        title: 'المزامنة السحابية وحفظ النسخ',
        description: 'تابع حالة المزامنة السحابية واحفظ نسخة احتياطية من بيانات المشغل عند الحاجة.',
        targetSelectors: ['#guide-settings-sync-card'],
        preferredPlacement: 'top',
        advanceOn: 'manual',
      },
      {
        id: 'settings_shop_profile_btn',
        title: 'تعديل اسم المشغل والشعار والهاتف',
        description: 'اضغط «تعديل البيانات» لتحديث اسم المشغل وعنوانه ورقم الهاتف التي تظهر في الفواتير وروابط التتبع.',
        targetSelectors: ['#guide-settings-profile-btn'],
        preferredPlacement: 'top',
        advanceOn: 'click',
      },
    ],
  },
};

export const ALL_GUIDE_WORKFLOW_IDS = Object.keys(GUIDE_WORKFLOWS) as GuideWorkflowId[];

export function checkGuidePermission(
  workflowId: GuideWorkflowId,
  userRole: WorkshopUserRole | undefined,
  shop?: TailorShop | null
): { allowed: boolean; reason?: string } {
  const workflow = GUIDE_WORKFLOWS[workflowId];
  if (!workflow) {
    return { allowed: false, reason: 'الدليل المطلوب غير متوفر حالياً.' };
  }

  const effectiveRole: WorkshopUserRole = userRole || 'owner';

  if (workflow.requiredRoles && !workflow.requiredRoles.includes(effectiveRole)) {
    const roleHint =
      workflow.requiredRoles.length === 1 && workflow.requiredRoles[0] === 'owner'
        ? 'مالك المشغل فقط'
        : 'مالك المشغل أو موظف الاستقبال';
    return {
      allowed: false,
      reason: `عذراً، إرشاد «${workflow.title}» متاح لصلاحية (${roleHint}) فقط ولا تملك صلاحية الوصول إليه في حسابك الحالي.`,
    };
  }

  if (workflow.requiredFeature && shop && !isShopFeatureEnabled(shop, workflow.requiredFeature)) {
    return {
      allowed: false,
      reason: `ميزة «${workflow.title}» غير مفعّلة في باقة المشغل الحالية.`,
    };
  }

  return { allowed: true };
}

export function getAvailableGuidesForRole(
  userRole: WorkshopUserRole | undefined,
  shop?: TailorShop | null
): GuideWorkflowDefinition[] {
  return ALL_GUIDE_WORKFLOW_IDS.map((id) => GUIDE_WORKFLOWS[id]).filter(
    (wf) => checkGuidePermission(wf.id, userRole, shop).allowed
  );
}

const GUIDE_STORAGE_PREFIX = 'ghorzah_active_guide_v1_';

export function savePersistedGuideSession(
  shopId: string | undefined,
  session: PersistedGuideSession | null
): void {
  if (typeof window === 'undefined') return;
  const key = `${GUIDE_STORAGE_PREFIX}${shopId || 'default'}`;
  try {
    if (!session) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPersistedGuideSession(
  shopId: string | undefined
): PersistedGuideSession | null {
  if (typeof window === 'undefined') return null;
  const key = `${GUIDE_STORAGE_PREFIX}${shopId || 'default'}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedGuideSession;
    if (!parsed || !parsed.workflowId || !GUIDE_WORKFLOWS[parsed.workflowId]) {
      return null;
    }
    // Expire paused tour after 24 hours
    if (Date.now() - (parsed.updatedAt || 0) > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
