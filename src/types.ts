export type MeasurementUnit = 'cm' | 'inch';

export type OrderProductType = 'thobe' | 'yalak' | 'shirt' | 'pants' | 'suit';

export type NecktieType = 'classic' | 'slim' | 'wide' | 'bow_tie' | 'knitted';

export type NecktiePattern = 'solid' | 'striped' | 'dotted' | 'paisley' | 'plaid' | 'knitted_weave';

export interface NecktieSaleDetails {
  productId: string;
  productName: string;
  tieType: NecktieType;
  tieTypeLabel: string;
  colorName: string;
  colorHex: string;
  pattern?: string;
  patternName: string;
  material: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
  netTotal: number;
  imageUrl?: string;
}

export type GarmentCategory = 
  | 'thobe'          // ثوب رجالي / شبابي
  | 'yalak'          // يلق / سديري رجالي مستقل
  | 'shirt'          // قميص رجالي مستقل
  | 'pants'          // بنطال رجالي مستقل
  | 'dress'          // فستان سهرة / يومي
  | 'suit'           // بدلة رسمية
  | 'shirt_pants'    // قميص وبنطال
  | 'necktie'        // كرفتات / ربطات عنق جاهزة
  | 'custom';        // تفصيل مخصص

export interface ClientMeasurements {
  unit: MeasurementUnit;
  category: GarmentCategory;
  totalLength?: number;      // الطول الكامل
  shoulder?: number;         // الكتف
  sleeveLength?: number;     // طول الكم
  chest?: number;            // الصدر / محيط الصدر
  waist?: number;            // الخصر
  hips?: number;             // الأرداف / الورك
  neck?: number;             // الرقبة
  wrist?: number;            // المعصم / كبك
  thobeFrontLength?: number; // طول الثوب من الأمام
  thobeBackLength?: number;  // طول الثوب من الخلف
  thobeBottomWidth?: number; // وسع الجلوة / أسفل الثوب
  collarType?: string;       // نوع الياقة
  cuffType?: string;         // نوع الكبك
  pocketType?: string;       // نوع الجيب
  bustHeight?: number;       // طول الصدر
  armHole?: number;          // فتحة الإبط
  skirtLength?: number;      // طول التنورة
  flareWidth?: number;       // وسع الكلوش / الذيل
  neckDepth?: number;        // عمق الياقة
  backWidth?: number;        // عرض الظهر
  jacketLength?: number;     // طول الجاكيت
  pantsLength?: number;      // طول البنطال
  pantsWaist?: number;       // خصر البنطال
  thighCircumference?: number; // محيط الفخذ
  crotchDepth?: number;      // طول السرج / الحجر
  pantsHemWidth?: number;    // وسع أسفل البنطال
  specialNotes?: string;     // ملاحظات إضافية
  customFields?: CustomMeasurementField[]; // حقول قياس إضافية مخصصة
}

export interface YalakMeasurements {
  unit: MeasurementUnit;
  length?: number;              // طول اليلق
  chest?: number;               // الصدر
  waist?: number;               // الخصر
  shoulder?: number;            // الكتف
  neckOpening?: number;         // فتحة الرقبة
  armhole?: number;             // حردة الإبط
  backWidth?: number;           // عرض الظهر
  frontClosureLength?: number;  // طول الفتحة الأمامية
  notes?: string;               // ملاحظات المقاس الخاصة باليلق
}

export type YalakFabricType =
  | 'wool_joookh'
  | 'cashmere'
  | 'suede_velvet'
  | 'linen_summer'
  | 'jacquard_twill';

export type YalakCollarStyle = 'v_neck_classic' | 'mandarin_stand' | 'round_open';

export type YalakButtonType =
  | 'fabric_covered'
  | 'wood_horn'
  | 'gold_metal'
  | 'silver_metal'
  | 'pearl';

export type YalakEdgeTrimStyle =
  | 'plain_clean'
  | 'self_piping'
  | 'gold_braid'
  | 'contrast_piping';

export type YalakPocketStyle =
  | 'welt_slit'
  | 'patch_pointed'
  | 'chest_and_lower'
  | 'hidden';

export type YalakFrontOpeningStyle =
  | 'standard_buttons'
  | 'open_drape'
  | 'hidden_placket'
  | 'straight_cutaway';

export interface YalakDesignDetails {
  modelId: string;
  modelName: string;
  isReversible: boolean;
  faceOneColor: string;         // لون الوجه الأول (Hex أو اسم اللون)
  faceOneColorName: string;     // اسم لون الوجه الأول
  faceTwoColor?: string;        // لون الوجه الثاني (عند اختيار موديل الوجهين)
  faceTwoColorName?: string;    // اسم لون الوجه الثاني
  fabricType?: YalakFabricType | string;
  fabricTypeName?: string;
  collarStyle?: YalakCollarStyle | string;
  collarName?: string;
  frontOpeningStyle?: YalakFrontOpeningStyle | string;
  frontOpeningName?: string;
  buttonType?: YalakButtonType | string;
  buttonTypeName?: string;
  buttonCount?: number;
  edgeTrimStyle?: YalakEdgeTrimStyle | string;
  edgeTrimName?: string;
  edgeTrimColor?: string;
  pocketStyle?: YalakPocketStyle | string;
  pocketName?: string;
  lighting?: ThobeLightingMode;
  additionalNotes?: string;
}

export interface YalakModelOption {
  id: string;
  name: string;
  description: string;
  isReversible: boolean;
  isCustom?: boolean;
  workshopId?: string;
  createdAt?: string;
}

export interface ShirtMeasurements {
  unit: MeasurementUnit;
  neck?: number;          // الرقبة
  shoulder?: number;      // الكتف
  chest?: number;         // الصدر
  waist?: number;         // الخصر
  sleeveLength?: number;  // طول الكم
  length?: number;        // الطول
  notes?: string;         // ملاحظات مقاس القميص
}

export type ShirtCollarStyle =
  | 'classic_point'
  | 'spread_italian'
  | 'button_down'
  | 'mandarin_stand'
  | 'french_wing';

export type ShirtCuffStyle =
  | 'rounded_single'
  | 'angled_mitered'
  | 'french_double'
  | 'convertible_double';

export type ShirtPlacketStyle =
  | 'standard_placket'
  | 'french_front'
  | 'covered_fly';

export type ShirtPocketStyle =
  | 'left_chest'
  | 'none'
  | 'mitered_chest'
  | 'dual_flap';

export type ShirtButtonType =
  | 'pearl_white'
  | 'charcoal_dark'
  | 'horn_wood'
  | 'navy_matte'
  | 'metal_silver';

export type ShirtFabricType =
  | 'egyptian_cotton'
  | 'oxford_weave'
  | 'poplin_crisp'
  | 'linen_breeze'
  | 'twill_herringbone';

export type ShirtCuffClosureType = 'button' | 'cufflink';

export type ShirtCufflinkStyle = 'round' | 'square' | 'rectangle';

export interface ShirtDesignDetails {
  collarStyle: ShirtCollarStyle | string;
  collarName: string;
  cuffStyle: ShirtCuffStyle | string;
  cuffName: string;
  cuffClosure?: ShirtCuffClosureType | string;
  cuffClosureName?: string;
  cufflinkStyle?: ShirtCufflinkStyle | string;
  cufflinkName?: string;
  cufflinkNote?: string;
  placketStyle?: ShirtPlacketStyle | string;
  placketName?: string;
  pocketStyle: ShirtPocketStyle | string;
  pocketName: string;
  buttonType: ShirtButtonType | string;
  buttonTypeName: string;
  fabricType: ShirtFabricType | string;
  fabricTypeName: string;
  fabricColor: string;      // Hex color
  fabricColorName: string;  // Arabic color name
  additionalNotes?: string;
}

export interface PantsMeasurements {
  unit: MeasurementUnit;
  waist?: number;     // الخصر
  hips?: number;      // الأرداف
  thigh?: number;     // الفخذ
  knee?: number;      // الركبة
  length?: number;    // الطول
  hemWidth?: number;  // فتحة الرجل
  notes?: string;     // ملاحظات مقاس البنطال
}

export type PantsCutStyle =
  | 'slim_fit'
  | 'regular_fit'
  | 'straight_fit'
  | 'tapered_fit'
  | 'wide_fit'
  | 'italian_fit'
  | 'classic_fit'
  | 'relaxed_fit'
  | 'formal_fit'
  | 'classic_straight'
  | 'tailored_slim'
  | 'relaxed_comfort'
  | 'pleated_formal';

export type PantsRiseStyle = 'low_rise' | 'mid_rise' | 'high_rise';

export type PantsPleatStyle = 'no_pleats' | 'single_pleat' | 'double_pleats';

export type PantsPocketStyle =
  | 'slant_side'
  | 'straight_besom'
  | 'back_plain'
  | 'back_buttoned'
  | 'side_cargo'
  | 'flap_coin'
  | 'minimal_hidden';

export type PantsWaistClosureStyle =
  | 'belt_loops_zip'
  | 'extended_tab'
  | 'side_adjusters'
  | 'elastic_drawstring';

export type PantsFabricType =
  | 'wool_suiting'
  | 'cotton_twill'
  | 'linen_summer'
  | 'gabardine_stretch'
  | 'tropical_light';

export type PantsWaistStyle =
  | 'belt_loops'
  | 'extended_tab'
  | 'side_adjusters'
  | 'elastic_waist';

export type PantsClosureStyle =
  | 'zip_button'
  | 'button_fly'
  | 'hook_bar_hidden'
  | 'drawstring_zip';

export type PantsHemStyle =
  | 'plain_hem'
  | 'turn_up_cuff'
  | 'cropped_hem'
  | 'elastic_hem'
  | 'slit_hem'
  | 'blind_hem';

export type PantsCreaseStyle = 'no_crease' | 'front_crease';

export type PantsBeltStyle =
  | 'none'
  | 'leather_black'
  | 'leather_brown'
  | 'suede_tan'
  | 'woven_navy';

export interface PantsDesignDetails {
  cutStyle: PantsCutStyle | string;
  cutName: string;
  riseStyle?: PantsRiseStyle | string;
  riseName?: string;
  pleatStyle?: PantsPleatStyle | string;
  pleatName?: string;
  pocketStyle: PantsPocketStyle | string;
  pocketName: string;
  waistClosureStyle: PantsWaistClosureStyle | string;
  waistClosureName: string;
  waistStyle?: PantsWaistStyle | string;
  waistName?: string;
  closureStyle?: PantsClosureStyle | string;
  closureName?: string;
  beltStyle?: PantsBeltStyle | string;
  beltName?: string;
  hemStyle?: PantsHemStyle | string;
  hemName?: string;
  creaseStyle?: PantsCreaseStyle | string;
  creaseName?: string;
  fabricType: PantsFabricType | string;
  fabricTypeName: string;
  fabricColor: string;      // Hex color
  fabricColorName: string;  // Arabic color name
  additionalNotes?: string;
}

export interface SuitJacketMeasurements {
  unit: MeasurementUnit;
  chest?: number;         // الصدر
  shoulder?: number;      // الكتف
  waist?: number;         // الخصر
  sleeveLength?: number;  // الكم
  length?: number;        // الطول
  notes?: string;
}

export type SuitJacketCollarStyle = 'notch_lapel' | 'peak_lapel' | 'shawl_lapel';
export type SuitJacketButtonStyle = 'single_2btn' | 'single_1btn' | 'single_3btn' | 'double_breasted';
export type SuitJacketPocketStyle = 'flap_welt' | 'besom_jetted' | 'patch_casual';
export type SuitFabricType =
  | 'wool_suiting'
  | 'cashmere_wool'
  | 'tweed_textured'
  | 'linen_blend'
  | 'tropical_wool';

export type SuitJacketFrontOpeningStyle =
  | 'rounded_cutaway'
  | 'straight_classic'
  | 'wide_open_casual';

export type SuitJacketSleeveStyle =
  | 'buttons_4_kissing'
  | 'buttons_3_classic'
  | 'surgeon_cuffs'
  | 'plain_minimal';

export interface SuitJacketDesignDetails {
  collarStyle: SuitJacketCollarStyle | string;
  collarName: string;
  frontOpeningStyle?: SuitJacketFrontOpeningStyle | string;
  frontOpeningName?: string;
  sleeveStyle?: SuitJacketSleeveStyle | string;
  sleeveName?: string;
  buttonStyle: SuitJacketButtonStyle | string;
  buttonName: string;
  pocketStyle: SuitJacketPocketStyle | string;
  pocketName: string;
  fabricType: SuitFabricType | string;
  fabricTypeName: string;
  fabricColor: string;
  fabricColorName: string;
  additionalNotes?: string;
}

export interface SuitVestMeasurements {
  unit: MeasurementUnit;
  chest?: number;    // الصدر
  shoulder?: number; // الكتف
  waist?: number;    // الخصر
  length?: number;   // الطول
  notes?: string;
}

export type SuitVestCollarStyle = 'v_neck_classic' | 'lapel_vest' | 'u_neck';
export type SuitVestButtonStyle = 'single_4btn' | 'single_5btn' | 'double_6btn';
export type SuitVestPocketStyle = 'two_welt' | 'four_welt' | 'welt_watch';

export interface SuitVestDesignDetails {
  collarStyle: SuitVestCollarStyle | string;
  collarName: string;
  buttonStyle: SuitVestButtonStyle | string;
  buttonName: string;
  pocketStyle: SuitVestPocketStyle | string;
  pocketName: string;
  fabricType: SuitFabricType | string;
  fabricTypeName: string;
  fabricColor: string;
  fabricColorName: string;
  additionalNotes?: string;
}

export interface SuitPieceOrderData<M, D> {
  measurements: M;
  design: D;
  price: number;
  status: OrderStatus;
  fabricSource?: 'inventory' | 'client_provided';
  inventoryFabricId?: string;
  inventoryFabricName?: string;
  inventoryFabricColorId?: string;
  inventoryFabricColorName?: string;
  inventoryFabricColorHex?: string;
  fabricMeters?: number;
  fabricDetails?: string;
  notes?: string;
}

export interface OrderAccessoryItem {
  label?: string;
  color?: string;
  price?: number;
}

export interface SuitOrderDetails {
  hasVest: boolean;
  pricingMode: 'components' | 'package';
  packagePrice?: number;
  jacket: SuitPieceOrderData<SuitJacketMeasurements, SuitJacketDesignDetails>;
  pants: SuitPieceOrderData<PantsMeasurements, PantsDesignDetails>;
  vest?: SuitPieceOrderData<SuitVestMeasurements, SuitVestDesignDetails>;
  accessory?: OrderAccessoryItem;
}

export interface Client {
  id: string;
  workshopId?: string;
  branchId?: string;
  workshopType?: WorkshopType;
  name: string;
  phone: string;
  category: GarmentCategory;
  measurements: ClientMeasurements;
  yalakMeasurements?: YalakMeasurements;
  shirtMeasurements?: ShirtMeasurements;
  pantsMeasurements?: PantsMeasurements;
  suitJacketMeasurements?: SuitJacketMeasurements;
  suitVestMeasurements?: SuitVestMeasurements;
  notes?: string;
  address?: string;
  city?: string;
  createdAt?: string;
  updatedAt?: string;
  totalOrdersCount?: number;
  totalSpent?: number;
  dueBalance?: number;
  parentClientId?: string;
  parentClientName?: string;
  parentRelation?: string;
}

export type ThobeOrderStatus = 
  | 'received'    // استلام الطلب والقماش
  | 'cutting'     // مرحلة القص
  | 'sewing'      // مرحلة الخياطة والتجميع
  | 'fitting'     // مرحلة القياس / البروفة
  | 'ready'       // جاهز للاستلام
  | 'delivered';  // تم التسليم للعميل

export type OrderStatus = ThobeOrderStatus | 'cancelled';

export type ThobeLightingMode = 'natural' | 'warm' | 'bright' | 'dim';

export interface ThobeDesignOptions {
  ageCategory?: 'adult' | 'kids';
  cutStyle?: 'saudi_classic' | 'kuwaiti_loose' | 'qatari_royal' | 'emirati_clean' | 'moroccan_heritage' | 'slim_fit' | string;
  cutName?: string;
  collarStyle?: 'collar_turn_down' | 'collar_mandarin' | 'collar_kuwaiti' | 'collar_royal' | 'collar_qatari' | 'collar_double_button' | string;
  collarName?: string;
  collarButtons?: 'single' | 'double' | 'hidden';
  collarHeight?: string;
  sleeveStyle?: 'classic_straight' | 'loose_wide' | 'slim_tapered' | string;
  sleeveName?: string;
  cuffStyle?: 'plain' | 'french_square' | 'french_round' | 'pointed_cut' | 'elastic' | string;
  cuffName?: string;
  cuffWidth?: string;
  pocketStyle?: 'hidden' | 'external_pointed' | 'external_square' | 'pen_pocket' | string;
  pocketName?: string;
  hasPocket?: boolean;
  placketStyle?: 'hidden_zip' | 'exposed_buttons' | 'fly_front' | 'plain_minimal' | string;
  placketName?: string;
  fabricTexture?: 'crisp' | 'semi_crisp' | 'soft_draped' | 'cotton_blend' | 'wool_rich' | string;
  fabricTextureName?: string;
  fabricFinish?: 'matte' | 'satin_sheen' | 'cotton_weave' | 'textured_twill' | string;
  fabricFinishName?: string;
  fabricPattern?: 'plain' | 'twill' | 'micro_check' | 'pin_stripe' | string;
  fabricPatternName?: string;
  thobeColor?: string;
  thobeColorName?: string;
  buttonType?: 'pearl' | 'bone' | 'gold' | 'silver' | string;
  buttonTypeName?: string;
  buttonCount?: number;
  embroideryInitial?: string;
  hasEmbroidery?: boolean;
  embroideryPlacement?: 'pocket' | 'collar' | 'cuff' | 'none';
  embroideryThreadColor?: string;
  chestCutWidth?: string;
  backPleatStyle?: 'single_inverted' | 'straight_plain' | 'double_side';
  lighting?: ThobeLightingMode;
  lightingName?: string;
  designSnapshot?: string;
}

export interface CustomMeasurementField {
  id: string;
  name: string;
  value: number | '';
  unit: MeasurementUnit;
}

export type FabricUnit = 'meter' | 'yard' | 'roll' | 'piece';

export type FabricColorTrackingMode = 'none' | 'total_only' | 'per_color';

export type FabricSeason = 'summer' | 'winter' | 'all_season';

export interface FabricColorVariant {
  id: string;
  name: string;
  colorHex?: string;
  quantity?: number;
  isHidden?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryFabric {
  id: string;
  workshopId?: string;
  name: string;
  category?: string;
  skuCode?: string;
  supplierName?: string;
  originCountry?: string;
  composition?: string;
  season?: FabricSeason;
  fabricWidthCm?: number;
  color: string;
  colorHex?: string;
  colorTrackingMode?: FabricColorTrackingMode;
  colors?: FabricColorVariant[];
  quantity: number;
  unit: FabricUnit;
  purchasePrice?: number;
  sellingPrice?: number;
  minAlertThreshold: number;
  location?: string;
  notes?: string;
  imageUrl?: string;
  lastInventoryDate?: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// CONTINUOUS INVENTORY AUDIT & RECONCILIATION TYPES
// ==========================================
export type InventoryVarianceType = 'match' | 'shortage' | 'surplus';

export interface InventoryAuditItem {
  itemId: string;
  itemName: string;
  category?: string;
  color?: string;
  colorHex?: string;
  unit: string;
  location?: string;
  systemQuantity: number;        // رصيد النظام المسجل
  actualQuantity: number;        // الكمية الفعلية المقاسة
  variance: number;              // actual - system
  varianceType: InventoryVarianceType;
  unitCost: number;              // سعر التكلفة للوحدة
  varianceValue: number;         // القيمة المالية للفارق
  adjustmentReason?: string;     // سبب العجز أو الزيادة
  isReconciled: boolean;
}

export interface InventoryAuditSession {
  id: string;
  workshopId: string;
  sessionNumber: string;         // e.g. AUD-2026-001
  date: string;                  // e.g. 2026-10-22
  time?: string;
  auditorName: string;
  status: 'draft' | 'completed';
  scope: 'all' | 'thobe_fabrics' | 'low_stock';
  totalItemsCount: number;
  matchedCount: number;
  shortageCount: number;
  surplusCount: number;
  totalShortageQty: number;
  totalSurplusQty: number;
  totalShortageValue: number;    // إجمالي قيمة العجز
  totalSurplusValue: number;     // إجمالي قيمة الزيادة
  netFinancialVariance: number;  // صافي الأثر المالي
  notes?: string;
  items: InventoryAuditItem[];
  completedAt?: string;
  approvedBy?: string;
}

export interface OrderPaymentRecord {
  id: string;
  orderId: string;
  voucherNumber?: string;
  amount: number;
  date: string;
  paymentMethod?: 'cash' | 'card' | 'transfer' | string;
  recordedBy: string;
  receiverName?: string;
  note?: string;
  isInitialDeposit?: boolean;
  createdAt: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  status: OrderStatus;
  timestamp: string;
  changedBy?: string;
  notes?: string;
}

export interface GraduationMember {
  id?: string;
  name: string;
  sizeOrHeight: string;
  notes?: string;
  capSize?: string;
  quantity?: number;
}

export interface GraduationKitComponents {
  robe?: boolean;
  cap?: boolean;
  sash?: boolean;
}

export type GraduationCapStyle =
  | 'square_classic'
  | 'square_curved'
  | 'velvet_tam'
  | 'royal_trimmed';

export type GraduationTasselStyle =
  | 'classic_right'
  | 'classic_left'
  | 'double_cord'
  | 'beaded_gold';

export type GraduationSashStyle =
  | 'classic_v'
  | 'angled_modern'
  | 'straight_fringe'
  | 'cape_shawl'
  | 'layered_double';

export type GraduationSashTrimStyle =
  | 'gold_border'
  | 'double_stitch'
  | 'sadu_heritage'
  | 'minimal_clean';

export type GraduationRobeCut =
  | 'academic_pleated'
  | 'bisht_abaya'
  | 'open_front'
  | 'doctoral_bars';

export type GraduationSleeveStyle =
  | 'bell_wide'
  | 'straight_cuff'
  | 'slit_cape'
  | 'doctoral_velvet';

export type GraduationCollarStyle =
  | 'hidden_zipper'
  | 'mandarin_stand'
  | 'shawl_lapel'
  | 'buttons_placket';

export interface GraduationDesignOptions {
  capStyle?: GraduationCapStyle;
  tasselStyle?: GraduationTasselStyle;
  sashStyle?: GraduationSashStyle;
  sashTrimStyle?: GraduationSashTrimStyle;
  robeCut?: GraduationRobeCut;
  sleeveStyle?: GraduationSleeveStyle;
  collarStyle?: GraduationCollarStyle;
  robeColor?: string;
  sashColor?: string;
}

export interface GraduationOrderDetails {
  components?: GraduationKitComponents;
  ceremonyDate?: string;
  sashEmbroideryText?: string;
  threadColor?: string;
  batchName?: string;
  quantity?: number;
  bulkDiscountPct?: number;
  members?: GraduationMember[];
  design?: GraduationDesignOptions;
}

export interface Order {
  id: string;
  orderNumber: string;
  workshopId?: string;
  branchId?: string;
  branchName?: string;
  familyGroupId?: string;
  familyGroupName?: string;
  workshopType?: WorkshopType;
  customerId?: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  type?: OrderProductType | 'necktie';
  garmentType: string;
  category: GarmentCategory;
  thobeModel?: string;
  thobeModelName?: string;
  fabricSource?: 'inventory' | 'client_provided';
  inventoryFabricId?: string;
  inventoryFabricName?: string;
  inventoryFabricColorId?: string;
  inventoryFabricColorName?: string;
  inventoryFabricColorHex?: string;
  inventoryUsedQuantity?: number;
  inventoryDeducted?: boolean;
  fabricDetails: string;
  fabricType?: string;
  fabricColor?: string;
  fabricMeters?: number;
  fabricLocation?: string;
  status: OrderStatus;
  isUrgent: boolean;
  receivedDate: string;
  fittingDate?: string;
  deliveryDate: string;
  totalPrice: number;
  deposit: number;
  paidAmount?: number;
  remainingPrice: number;
  paymentMethod?: 'cash' | 'card' | 'transfer' | string;
  payments?: OrderPaymentRecord[];
  notes?: string;
  orderCategory?: 'regular' | 'graduation';
  graduationDetails?: GraduationOrderDetails;
  thobeDesign?: ThobeDesignOptions;
  designSnapshot?: string;
  measurements?: ClientMeasurements;
  yalakDetails?: YalakDesignDetails;
  yalakMeasurements?: YalakMeasurements;
  shirtDetails?: ShirtDesignDetails;
  shirtMeasurements?: ShirtMeasurements;
  pantsDetails?: PantsDesignDetails;
  pantsMeasurements?: PantsMeasurements;
  suitDetails?: SuitOrderDetails;
  accessory?: OrderAccessoryItem;
  necktieDetails?: NecktieSaleDetails;
  combinedGroupId?: string;
  linkedOrderId?: string;
  linkedOrderNumber?: string;
  statusHistory?: OrderStatusHistoryEntry[];
  trackingToken?: string;
  isFabricScrapped?: boolean;
  fabricScrappedAt?: string;
  fabricScrappedBy?: string;
  fabricScrappedReason?: string;
  scrappedQuantity?: number;
  assignedTailorId?: string;
  assignedTailorName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicOrderTrackingData {
  trackingToken: string;
  workshopId: string;
  orderId: string;
  orderNumber: string;
  type: OrderProductType | 'necktie';
  garmentType: string;
  fabricDetails: string;
  fabricColor?: string;
  status: OrderStatus;
  isUrgent: boolean;
  receivedDate: string;
  fittingDate?: string;
  deliveryDate: string;
  statusHistory: OrderStatusHistoryEntry[];
  thobeDesign?: ThobeDesignOptions;
  yalakDetails?: YalakDesignDetails;
  shirtDetails?: ShirtDesignDetails;
  pantsDetails?: PantsDesignDetails;
  suitDetails?: SuitOrderDetails;
  necktieDetails?: NecktieSaleDetails;
  shopName: string;
  shopCity?: string;
  shopTagline?: string;
  shopPhone?: string;
  shopWhatsapp?: string;
  updatedAt: string;
}

export interface FabricRecommendation {
  name: string;
  category: string;
  recommendedNeedle: string;
  recommendedThread: string;
  machineTension: string;
  stitchLength: string;
  tips: string;
}

export type UserRole = 'owner' | 'tailor' | 'receptionist' | 'accountant';

export type WorkshopStaffPermission =
  | 'dashboard.view'
  | 'clients.view'
  | 'clients.manage'
  | 'orders.view_all'
  | 'orders.view_assigned'
  | 'orders.create'
  | 'orders.edit_status'
  | 'orders.assign_tailor'
  | 'orders.delete'
  | 'customizer.use'
  | 'inventory.view'
  | 'inventory.manage'
  | 'finance.payments'
  | 'finance.expenses'
  | 'finance.reports'
  | 'settings.view'
  | 'staff.manage';

export interface User {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: UserRole;
  jobTitle?: string;
  phone?: string;
  avatar?: string;
  shopId?: string;
  shopName?: string;
  permissions?: WorkshopStaffPermission[];
  hasPin?: boolean;
  isSimulation?: boolean;
}

export interface SimulationSession {
  isSimulating: boolean;
  shopId: string;
  shopName: string;
  ownerName?: string;
  shopCity?: string;
  shopPhone?: string;
  businessType?: string;
  workshopType?: WorkshopType;
  planName?: string;
  startedAt: string;
  reason?: string;
  mode?: 'readonly' | 'authorized_support';
  impersonatorName?: string;
  impersonatorRole?: AdminRole;
}

export type SubscriptionPlanId = 'trial' | 'basic' | 'pro' | 'enterprise' | 'monthly' | 'quarterly' | 'yearly';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  maxOrdersPerMonth: number | 'unlimited';
  maxStaff: number;
  features: string[];
  isPopular?: boolean;
  badge?: string;
}

export interface ShopFeatures {
  fabricCalculator?: boolean;
  tailorGuide?: boolean;
  thobeCustomizer: boolean;
  whatsappAlerts: boolean;
  dataExport: boolean;
  staffManagement: boolean;
}

export interface ShopProductTypes {
  thobe: boolean;
  yalak: boolean;
  shirt: boolean;
  pants: boolean;
  suit: boolean;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success';
  isActive: boolean;
  createdAt: string;
}

export interface AdminActionLog {
  id: string;
  action: string;
  targetShopId?: string;
  targetShopName: string;
  details: string;
  timestamp: string;
  adminUser: string;
}

export type WorkshopType = 'thobe';

export type ThobeTab = 
  | 'dashboard' 
  | 'orders' 
  | 'yalak'
  | 'graduation'
  | 'clients' 
  | 'inventory' 
  | 'neckties'
  | 'suppliers'
  | 'returns'
  | 'tailorDeliveries'
  | 'invoices'
  | 'activity'
  | 'customizer' 
  | 'accounts'
  | 'reports'
  | 'settings'
  | 'admin';

export type AppTab = ThobeTab;

export interface TailorShop {
  id: string;
  name: string;
  ownerName?: string;
  username?: string;
  tempPassword?: string;
  subscriptionPeriod?: 'trial' | 'monthly' | 'quarterly' | 'semi-annual' | 'yearly' | string;
  planName?: string;
  planDurationDays?: number;
  tagline?: string;
  commercialReg?: string;
  taxNumber?: string;
  city: string;
  address: string;
  phone: string;
  whatsapp?: string;
  workshopType?: WorkshopType;
  businessType: 'thobe' | 'dress' | 'suit' | 'all';
  planId: SubscriptionPlanId;
  subscriptionStartDate: string;
  subscriptionEndDate: string;
  isTrial: boolean;
  autoRenew: boolean;
  isActive?: boolean;
  status?: 'active' | 'suspended' | 'trial' | string;
  adminNotes?: string;
  suspensionReason?: string;
  featuresEnabled?: Partial<ShopFeatures>;
  availableProductTypes?: Partial<ShopProductTypes>;
  maxStaffAllowed?: number;
  maxOrdersMonthly?: number | 'unlimited';
  paymentStatus?: 'paid' | 'pending' | 'trial' | 'exempt';
  lastPaymentDate?: string;
  lastPaymentAmount?: number;
  createdAt?: string;
  updatedAt?: string;
  archivedAt?: string;
  archivedBy?: string;
  archiveReason?: string;
  subscriptionHistory?: SubscriptionHistoryEntry[];
  lifecycleHistory?: WorkshopLifecycleEvent[];
}

export type AdminRole = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF' | 'WORKSHOP';

export type AdminPermission =
  | 'VIEW_WORKSHOPS'
  | 'EDIT_WORKSHOPS'
  | 'DELETE_WORKSHOPS'
  | 'ARCHIVE_WORKSHOPS'
  | 'MANAGE_SHOP_FEATURES'
  | 'MANAGE_PRODUCT_TYPES'
  | 'SIMULATE_WORKSHOP'
  | 'VIEW_USERS'
  | 'EDIT_USERS'
  | 'MANAGE_SUBSCRIPTIONS'
  | 'MANAGE_FINANCE'
  | 'MANAGE_SUPPORT'
  | 'VIEW_MONITORING'
  | 'VIEW_ORDERS'
  | 'MANAGE_ANNOUNCEMENTS'
  | 'MANAGE_SETTINGS'
  | 'VIEW_LOGS'
  | 'EXPORT_BACKUPS'
  | 'MANAGE_ADMINS'
  | 'PURGE_PLATFORM';

export interface AdminAccount {
  id: string;
  name: string;
  username: string;
  role: AdminRole;
  rolePresetId?: string;
  email: string;
  phone?: string;
  password?: string;
  hasCustomPassword?: boolean;
  permissions: AdminPermission[];
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AdminSession {
  token: string;
  admin: AdminAccount;
  role: AdminRole;
  permissions: AdminPermission[];
  expiresAt: number;
  signature: string;
}

export interface SensitiveActionRequest {
  id: string;
  title: string;
  description: string;
  actionType: string;
  requiredPermission: AdminPermission;
  severity: 'medium' | 'high' | 'critical';
  requiresPin?: boolean;
  targetName?: string;
  targetId?: string;
  details?: string;
  confirmText?: string;
}

export interface AdminRolePreset {
  id: string;
  name: string;
  description: string;
  baseRole: Exclude<AdminRole, 'WORKSHOP'>;
  permissions: AdminPermission[];
}

export interface SubscriptionHistoryEntry {
  id: string;
  timestamp: string;
  action: 'create' | 'extend' | 'custom_duration' | 'upgrade' | 'downgrade' | 'trial' | 'suspend' | 'reactivate' | 'archive' | 'restore';
  actor: string;
  reason: string;
  previousPlanId?: string;
  newPlanId?: string;
  previousEndDate?: string;
  newEndDate?: string;
  daysDelta?: number;
  amountRecorded?: number;
}

export interface WorkshopLifecycleEvent {
  id: string;
  timestamp: string;
  actor: string;
  fromStage: string;
  toStage: string;
  reason: string;
}

export interface PlatformPlanConfig {
  id: string;
  name: string;
  description: string;
  price: number;
  monthlyEquivalent: number;
  durationDays: number;
  trialDays: number;
  maxStaff: number;
  maxOrdersMonthly: number | 'unlimited';
  features: ShopFeatures;
  productTypes: ShopProductTypes;
  highlights: string[];
  isActive: boolean;
  isSystemDefault?: boolean;
  updatedAt?: string;
}

export type SupportTicketCategory = 'subscription' | 'technical' | 'measurements' | 'inventory' | 'billing' | 'other';
export type SupportTicketPriority = 'urgent' | 'high' | 'medium' | 'low';
export type SupportTicketStatus = 'open' | 'in_progress' | 'waiting_shop' | 'resolved' | 'closed';

export interface SupportTicketReply {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  message: string;
  isInternalNote: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  workshopId: string;
  workshopName: string;
  subject: string;
  description: string;
  category: SupportTicketCategory;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  assignedAdminId?: string;
  assignedAdminName?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  replies: SupportTicketReply[];
}

export type SystemErrorSeverity = 'critical' | 'high' | 'medium' | 'low';
export type SystemErrorStatus = 'open' | 'investigating' | 'resolved';

export interface SystemErrorRecord {
  id: string;
  signature: string;
  timestamp: string;
  lastSeenAt: string;
  module: string;
  endpoint: string;
  method: string;
  statusCode: number;
  errorType: string;
  severity: SystemErrorSeverity;
  message: string;
  occurrences: number;
  affectedScope: string;
  status: SystemErrorStatus;
  resolvedBy?: string;
  resolvedAt?: string;
  resolutionNote?: string;
}

export interface SystemMonitoringSnapshot {
  capturedAt: string;
  uptimeSeconds: number;
  nodeVersion: string;
  environment: string;
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
  };
  apiMetrics: {
    totalRequests: number;
    success2xx: number;
    client4xx: number;
    server5xx: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    slowRequestsCount: number;
    requestsLastHour: number;
    errorRatePct: number;
    topEndpoints: Array<{
      route: string;
      count: number;
      errors: number;
      avgMs: number;
    }>;
  };
  services: Array<{
    id: string;
    name: string;
    status: 'operational' | 'degraded' | 'unconfigured';
    detail: string;
    measuredValue?: string;
  }>;
  storageFiles: Array<{
    name: string;
    sizeKb: number;
    exists: boolean;
  }>;
  errors: SystemErrorRecord[];
}

export type FinanceEntryType = 'subscription' | 'renewal' | 'upgrade' | 'discount' | 'refund' | 'manual_invoice';
export type FinancePaymentStatus = 'confirmed' | 'pending' | 'expected' | 'cancelled';

export interface FinanceLedgerEntry {
  id: string;
  invoiceNumber: string;
  workshopId: string;
  workshopName: string;
  planId: string;
  planName: string;
  type: FinanceEntryType;
  paymentStatus: FinancePaymentStatus;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  paymentMethod: 'bank_transfer' | 'mada' | 'cash' | 'stc_pay' | 'manual';
  periodLabel: string;
  recordedAt: string;
  confirmedAt?: string;
  recordedBy: string;
  reason: string;
  referenceCode?: string;
}

export interface GlobalPlatformSettings {
  platformName: string;
  supportPhone: string;
  supportWhatsapp: string;
  supportEmail: string;
  allowPublicRegistration: boolean;
  defaultTrialDays: number;
  defaultPlanId: string;
  defaultCurrency: string;
  expiryWarningDays: number;
  errorRateAlertThresholdPct: number;
  aiAssistantEnabled: boolean;
  aiDemoHourlyLimit: number;
  defaultFeatures: ShopFeatures;
  defaultProductTypes: ShopProductTypes;
  updatedAt?: string;
  updatedBy?: string;
}

export type AlertTriageStatus = 'open' | 'acknowledged' | 'resolved';
export interface AlertTriageRecord {
  alertId: string;
  status: AlertTriageStatus;
  updatedAt: string;
  updatedBy: string;
  note?: string;
}

