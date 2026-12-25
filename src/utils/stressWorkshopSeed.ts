import {
  TailorShop,
  Client,
  Order,
  InventoryFabric,
  OrderStatus,
  OrderPaymentRecord,
} from '../types';
import {
  THOBE_CUT_STYLES,
  COLLAR_STYLES,
  CUFF_STYLES,
  PLACKET_STYLES,
  POCKET_STYLES,
  FABRIC_TEXTURES,
  THOBE_COLORS,
} from '../data/thobeDesignOptions';
import { normalizeThobeDesign } from './thobeGeometry';
import { normalizeShirtDesign } from '../data/shirtOptions';
import { normalizePantsDesign } from '../data/pantsOptions';
import { createDefaultSuitOrderDetails, normalizeSuitOrderDetails } from '../data/suitOptions';
import { generateTrackingToken, buildInitialStatusHistory } from './trackingUtils';
import {
  getStoredClients,
  saveStoredClients,
  getStoredOrders,
  saveStoredOrders,
  getStoredFabrics,
  saveStoredFabrics,
} from './storage';

import {
  STRESS_WORKSHOP_ID,
  STRESS_WORKSHOP_USERNAME,
  STRESS_TEST_SHOP,
} from './stressWorkshopMeta';

export { STRESS_WORKSHOP_ID, STRESS_WORKSHOP_USERNAME, STRESS_TEST_SHOP };

const STRESS_SEEDED_FLAG_KEY = 'ghorzah_stress_workshop_seeded_v1';
const ADMIN_SHOPS_STORAGE_KEY = 'tailor_admin_shops_list';

const FIRST_NAMES = [
  'محمد', 'فهد', 'خالد', 'عبدالعزيز', 'سعد', 'طارق', 'عبدالله', 'فيصل', 'سلطان', 'ماجد',
  'تركي', 'سلمان', 'راشد', 'نايف', 'بندر', 'ناصر', 'إبراهيم', 'يوسف', 'عمر', 'أحمد',
  'مشاري', 'وليد', 'بدر', 'زياد', 'معاذ', 'أنس', 'عادل', 'حسين', 'صالح', 'حمد',
];

const MIDDLE_NAMES = [
  'بن سعود', 'بن خالد', 'بن فهد', 'بن عبدالله', 'بن محمد', 'بن ناصر', 'بن سلمان',
  'بن إبراهيم', 'بن عبدالعزيز', 'بن صالح', 'بن حمد', 'بن سعد',
];

const FAMILY_NAMES = [
  'العتيبي', 'القحطاني', 'الدوسري', 'الشمري', 'الحربي', 'المطيري', 'الزهراني', 'الغامدي',
  'السبيعي', 'الشهري', 'العنزي', 'الراجحي', 'السديري', 'المنصور', 'العليان', 'التميمي',
  'القرشي', 'الجهني', 'المالكي', 'البقمي', 'اليامي', 'السالم', 'التويجري', 'المهنا',
];

const DISTRICTS = [
  'الرياض - حي النخيل', 'الرياض - حي الملقا', 'الرياض - حي العليا', 'الرياض - حي السليمانية',
  'الرياض - حي حطين', 'الرياض - حي الياسمين', 'الرياض - حي الروضة', 'الرياض - حي النرجس',
  'جدة - حي الروضة', 'الدمام - حي الشاطئ', 'الخبر - الحزام الذهبي', 'بريدة - حي الصفراء',
];

const FABRIC_CATALOG: Array<{
  name: string;
  color: string;
  colorHex: string;
  purchasePrice: number;
  location: string;
  qty: number;
  threshold: number;
  category: string;
}> = [
  { name: 'تيوبو ياباني فاخر', color: 'أبيض ناصع', colorHex: '#FFFFFF', purchasePrice: 26, location: 'رف A-01', qty: 185, threshold: 20, category: 'ثوب' },
  { name: 'سميراميس ياباني أصلي', color: 'أبيض لؤلؤي', colorHex: '#FAF9F6', purchasePrice: 24, location: 'رف A-02', qty: 142, threshold: 20, category: 'ثوب' },
  { name: 'شكيب قطن سويسري', color: 'سكري ملكي', colorHex: '#F8F6EE', purchasePrice: 32, location: 'رف A-03', qty: 96, threshold: 15, category: 'ثوب' },
  { name: 'سلك كوري بارد', color: 'كريمي عاجي', colorHex: '#F3EBDD', purchasePrice: 19, location: 'رف A-04', qty: 164, threshold: 20, category: 'ثوب' },
  { name: 'كاكا ياباني ربع واقف', color: 'أوف وايت', colorHex: '#F4F0E8', purchasePrice: 28, location: 'رف B-01', qty: 118, threshold: 15, category: 'ثوب' },
  { name: 'ريتشي ياباني صيفي', color: 'ثلجي بارد', colorHex: '#EBF1F5', purchasePrice: 22, location: 'رف B-02', qty: 11, threshold: 15, category: 'ثوب' },
  { name: 'تترون شتوي ناعم', color: 'بيج رملي', colorHex: '#EDE6DA', purchasePrice: 29, location: 'رف B-03', qty: 78, threshold: 12, category: 'ثوب' },
  { name: 'لكزس شتوي إنجليزي', color: 'رمادي بلاتيني', colorHex: '#C8CDD0', purchasePrice: 42, location: 'رف C-01', qty: 64, threshold: 10, category: 'ثوب' },
  { name: 'صوف كشميري شتوي', color: 'كحلي ديواني', colorHex: '#1E3A5F', purchasePrice: 55, location: 'رف C-02', qty: 52, threshold: 10, category: 'ثوب' },
  { name: 'صوف إيطالي ميرينو', color: 'أسود ملكي', colorHex: '#111215', purchasePrice: 68, location: 'رف C-03', qty: 39, threshold: 8, category: 'بدلة' },
  { name: 'صوف شتوي فاخر', color: 'عنابي شتوي', colorHex: '#4A121A', purchasePrice: 48, location: 'رف C-04', qty: 8, threshold: 10, category: 'ثوب' },
  { name: 'جوخ إنجليزي ثقيل', color: 'زيتي ملكي', colorHex: '#2D3B2D', purchasePrice: 52, location: 'رف D-01', qty: 44, threshold: 10, category: 'ثوب' },
  { name: 'بوبلين مصري طويل التيلة', color: 'أبيض قطني', colorHex: '#FFFFFF', purchasePrice: 25, location: 'رف D-02', qty: 88, threshold: 12, category: 'قميص' },
  { name: 'قطن أكسفورد مخطط', color: 'سماوي فاتح', colorHex: '#DCE8F2', purchasePrice: 27, location: 'رف D-03', qty: 56, threshold: 10, category: 'قميص' },
  { name: 'تويل رسمي مضاد للتجعد', color: 'رمادي فحمي', colorHex: '#4B5563', purchasePrice: 36, location: 'رف D-04', qty: 72, threshold: 12, category: 'بنطال' },
  { name: 'كتان صيفي طبيعي', color: 'بيج صحراوي', colorHex: '#E8DFC8', purchasePrice: 34, location: 'رف E-01', qty: 47, threshold: 10, category: 'ثوب' },
];

const CLIENT_NOTES = [
  'يفضل ياقة مرتفعة وحشوة متوسطة',
  'مقاس مريح بالصدر مع وسع جلوة إضافي',
  'ثوب رسمي للمناسبات مع كبك فرنسي',
  'قماش صيفي خفيف وسحاب مخفي',
  'يفضل استلام الطلب قبل المساء',
  'ملاحظة: الكتف الأيمن نازل نصف إنش',
  'بدون جيب خارجي - مظهر مينيمال',
  '',
];

const ORDER_STATUSES_WEIGHTED: OrderStatus[] = [
  'received', 'received',
  'cutting', 'cutting', 'cutting',
  'sewing', 'sewing', 'sewing', 'sewing',
  'fitting', 'fitting',
  'ready', 'ready', 'ready',
  'delivered', 'delivered', 'delivered', 'delivered',
  'cancelled',
];

const PAYMENT_METHODS: Array<'card' | 'cash' | 'transfer'> = ['card', 'card', 'cash', 'transfer'];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomHalfStep(min: number, max: number): number {
  const steps = Math.round((max - min) * 2);
  return Number((min + randomInt(0, steps) * 0.5).toFixed(1));
}

function offsetDateIso(daysDelta: number): string {
  const d = new Date(Date.now() + daysDelta * 86400000);
  return d.toISOString().slice(0, 10);
}

function generateRandomPhone(): string {
  const prefixes = ['050', '053', '054', '055', '056', '058', '059'];
  const rest = String(randomInt(1000000, 9999999));
  return `${pickRandom(prefixes)}${rest}`;
}

export function buildStressFabrics(workshopId: string): InventoryFabric[] {
  const today = offsetDateIso(0);
  return FABRIC_CATALOG.map((item, idx) => ({
    id: `stress-fab-${workshopId}-${idx + 1}`,
    workshopId,
    name: item.name,
    category: item.category,
    color: item.color,
    colorHex: item.colorHex,
    quantity: item.qty,
    unit: 'meter',
    purchasePrice: item.purchasePrice,
    minAlertThreshold: item.threshold,
    location: item.location,
    notes: 'صنف تجريبي لاختبار الضغط والمخزون',
    lastInventoryDate: today,
    createdAt: offsetDateIso(-90),
    updatedAt: today,
  }));
}

export function buildStressClients(workshopId: string, count: number, startSeq = 1): Client[] {
  const clients: Client[] = [];
  for (let i = 0; i < count; i++) {
    const seq = startSeq + i;
    const isKid = i % 9 === 0;
    const fullName = `${pickRandom(FIRST_NAMES)} ${pickRandom(MIDDLE_NAMES)} ${pickRandom(FAMILY_NAMES)}`;
    const frontLen = isKid ? randomHalfStep(34, 46) : randomHalfStep(54, 62);
    clients.push({
      id: `stress-cli-${workshopId}-${Date.now().toString(36)}-${seq}-${randomInt(100, 999)}`,
      workshopId,
      workshopType: 'thobe',
      name: fullName,
      phone: generateRandomPhone(),
      category: 'thobe',
      address: pickRandom(DISTRICTS),
      createdAt: offsetDateIso(-randomInt(1, 150)),
      notes: pickRandom(CLIENT_NOTES),
      measurements: {
        unit: 'inch',
        category: 'thobe',
        thobeFrontLength: frontLen,
        thobeBackLength: Number((frontLen + 0.5).toFixed(1)),
        shoulder: isKid ? randomHalfStep(13, 15.5) : randomHalfStep(17, 20.5),
        sleeveLength: isKid ? randomHalfStep(16, 20.5) : randomHalfStep(23, 27),
        chest: isKid ? randomHalfStep(16, 19.5) : randomHalfStep(21, 27.5),
        waist: isKid ? randomHalfStep(15, 18.5) : randomHalfStep(19.5, 26),
        neck: isKid ? randomHalfStep(12.5, 14.5) : randomHalfStep(15, 18),
        wrist: isKid ? randomHalfStep(7, 8.5) : randomHalfStep(8.5, 10.5),
        thobeBottomWidth: isKid ? randomHalfStep(24, 27) : randomHalfStep(29, 36),
        specialNotes: pickRandom(CLIENT_NOTES),
      },
    });
  }
  return clients;
}

export function buildStressOrders(
  workshopId: string,
  clientsPool: Client[],
  fabricsPool: InventoryFabric[],
  count: number,
  startSeq = 1
): Order[] {
  const adultCuts = THOBE_CUT_STYLES.filter((c) => !c.id.startsWith('kids'));
  const kidsCuts = THOBE_CUT_STYLES.filter((c) => c.id.startsWith('kids'));
  const orders: Order[] = [];

  for (let i = 0; i < count; i++) {
    const seq = startSeq + i;
    const client = clientsPool[i % clientsPool.length] || clientsPool[0];
    const status = pickRandom(ORDER_STATUSES_WEIGHTED);
    const receivedDelta = -randomInt(0, 120);
    const fittingDelta = receivedDelta + randomInt(3, 6);
    const deliveryDelta =
      status === 'delivered'
        ? receivedDelta + randomInt(5, 12)
        : status === 'ready'
        ? randomInt(-2, 3)
        : randomInt(-3, 14);

    const receivedDate = offsetDateIso(receivedDelta);
    const fittingDate = offsetDateIso(fittingDelta);
    const deliveryDate = offsetDateIso(deliveryDelta);

    const roll = Math.random();
    const garmentKind: 'thobe' | 'shirt' | 'pants' | 'suit' =
      roll < 0.78 ? 'thobe' : roll < 0.87 ? 'shirt' : roll < 0.94 ? 'pants' : 'suit';

    const fabric = fabricsPool.length > 0 ? pickRandom(fabricsPool) : undefined;
    const isInventory = Boolean(fabric) && Math.random() < 0.72;
    const isUrgent = status !== 'delivered' && status !== 'cancelled' && Math.random() < 0.16;

    let totalPrice = 240;
    let garmentType = 'سعودي كلاسيك أصيل';
    let fabricMeters = 3.5;
    let orderNumberPrefix = 'TH';
    let thobeDesign: Order['thobeDesign'];
    let shirtDetails: Order['shirtDetails'];
    let pantsDetails: Order['pantsDetails'];
    let suitDetails: Order['suitDetails'];

    if (garmentKind === 'thobe') {
      const isKid = (client.measurements?.thobeFrontLength || 58) < 48;
      const cut = isKid ? pickRandom(kidsCuts) : pickRandom(adultCuts);
      const collar = pickRandom(COLLAR_STYLES);
      const cuff = pickRandom(CUFF_STYLES);
      const placket = pickRandom(PLACKET_STYLES);
      const pocket = pickRandom(POCKET_STYLES);
      const texture = pickRandom(FABRIC_TEXTURES);
      const color = pickRandom(THOBE_COLORS);

      garmentType = `${cut.shortName || cut.name} · ${collar.shortName || collar.name}`;
      fabricMeters = isKid ? randomHalfStep(2.0, 2.75) : randomHalfStep(3.25, 4.0);
      totalPrice = isKid ? randomInt(130, 190) : randomInt(200, 380);
      if (isUrgent) totalPrice += 40;

      thobeDesign = normalizeThobeDesign(
        {
          ageCategory: isKid ? 'kids' : 'adult',
          cutStyle: cut.id,
          cutName: cut.name,
          collarStyle: collar.id,
          collarName: collar.name,
          cuffStyle: cuff.id,
          cuffName: cuff.name,
          placketStyle: placket.id,
          placketName: placket.name,
          pocketStyle: pocket.id,
          pocketName: pocket.name,
          fabricTexture: texture.id,
          fabricTextureName: texture.name,
          thobeColor: color.id,
          thobeColorName: color.name,
        },
        cut.name,
        client.measurements
      );
    } else if (garmentKind === 'shirt') {
      orderNumberPrefix = 'SH';
      garmentType = 'قميص تفصيل رسمي';
      fabricMeters = 2.0;
      totalPrice = randomInt(160, 260);
      shirtDetails = normalizeShirtDesign({
        collarStyle: pickRandom(['classic_point', 'spread_collar', 'mandarin_stand', 'button_down']),
        cuffStyle: pickRandom(['single_round', 'single_angled', 'french_double']),
        placketStyle: pickRandom(['standard_placket', 'covered_fly', 'plain_front']),
      });
    } else if (garmentKind === 'pants') {
      orderNumberPrefix = 'PN';
      garmentType = 'بنطال قماش رسمي';
      fabricMeters = 1.5;
      totalPrice = randomInt(180, 280);
      pantsDetails = normalizePantsDesign({
        cutStyle: pickRandom(['classic_straight', 'pleated_formal', 'tapered_slim']),
        waistStyle: pickRandom(['belt_loops', 'side_adjusters']),
        hemStyle: pickRandom(['plain_hem', 'turn_up_cuff']),
      });
    } else {
      orderNumberPrefix = 'SU';
      const hasVest = Math.random() < 0.45;
      garmentType = hasVest ? 'بدلة رسمية 3 قطع' : 'بدلة رسمية قطعتين';
      fabricMeters = hasVest ? 3.5 : 3.0;
      totalPrice = hasVest ? randomInt(950, 1450) : randomInt(750, 1150);
      suitDetails = normalizeSuitOrderDetails(createDefaultSuitOrderDetails({ hasVest }), status);
    }

    const payMethod = pickRandom(PAYMENT_METHODS);
    let deposit = 0;
    if (status === 'delivered') {
      deposit = totalPrice;
    } else if (status === 'cancelled') {
      deposit = 0;
    } else if (Math.random() < 0.8) {
      deposit = Math.min(totalPrice, Math.round((totalPrice * pickRandom([0.25, 0.4, 0.5, 1])) / 10) * 10);
    }
    const remainingPrice = status === 'cancelled' ? 0 : Math.max(0, totalPrice - deposit);

    const orderId = `stress-ord-${workshopId}-${Date.now().toString(36)}-${seq}-${randomInt(100, 999)}`;
    const orderNumber = `${orderNumberPrefix}-ST-${String(seq).padStart(4, '0')}`;
    const payments: OrderPaymentRecord[] =
      deposit > 0
        ? [
            {
              id: `pay-${orderId}-1`,
              orderId,
              amount: deposit,
              date: receivedDate,
              paymentMethod: payMethod,
              recordedBy: 'استقبال المشغل (اختبار)',
              note: deposit === totalPrice ? 'سداد كامل المبلغ' : 'دفعة مقدمة',
              createdAt: `${receivedDate} 11:30`,
            },
          ]
        : [];

    const draftOrder: Order = {
      id: orderId,
      orderNumber,
      workshopId,
      workshopType: 'thobe',
      type: garmentKind,
      category: garmentKind,
      clientId: client.id,
      customerId: client.id,
      clientName: client.name,
      clientPhone: client.phone,
      garmentType,
      fabricSource: isInventory ? 'inventory' : 'client_provided',
      inventoryFabricId: isInventory ? fabric?.id : undefined,
      inventoryUsedQuantity: isInventory ? fabricMeters : undefined,
      fabricDetails: isInventory && fabric ? `${fabric.name} - ${fabric.color}` : 'قماش خاص من العميل',
      fabricMeters,
      fabricLocation: fabric?.location || 'الرف العام',
      status,
      receivedDate,
      fittingDate,
      deliveryDate,
      totalPrice,
      deposit,
      remainingPrice,
      paymentMethod: payMethod,
      payments,
      isUrgent,
      measurements: client.measurements,
      notes: isUrgent ? 'طلب مستعجل - أولوية قصوى' : pickRandom(CLIENT_NOTES),
      trackingToken: generateTrackingToken(),
      ...(thobeDesign ? { thobeDesign } : {}),
      ...(shirtDetails ? { shirtDetails } : {}),
      ...(pantsDetails ? { pantsDetails } : {}),
      ...(suitDetails ? { suitDetails } : {}),
    };

    draftOrder.statusHistory = buildInitialStatusHistory(draftOrder);
    orders.push(draftOrder);
  }

  return orders;
}

export function ensureStressShopInLocalRegistry(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(ADMIN_SHOPS_STORAGE_KEY);
    const list: TailorShop[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return;
    if (!list.some((s) => s?.id === STRESS_WORKSHOP_ID)) {
      const next = [STRESS_TEST_SHOP, ...list];
      localStorage.setItem(ADMIN_SHOPS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
}

export function injectStressLoadToWorkshop(
  workshopId: string = STRESS_WORKSHOP_ID,
  addOrdersCount: number = 150
): { addedOrders: number; addedClients: number; totalWorkshopOrders: number } {
  ensureStressShopInLocalRegistry();

  const allFabrics = getStoredFabrics();
  let workshopFabrics = allFabrics.filter((f) => f.workshopId === workshopId);
  if (workshopFabrics.length === 0) {
    const createdFabrics = buildStressFabrics(workshopId);
    saveStoredFabrics([...createdFabrics, ...allFabrics]);
    workshopFabrics = createdFabrics;
  }

  const allClients = getStoredClients();
  let workshopClients = allClients.filter((c) => c.workshopId === workshopId);
  const desiredNewClients = Math.max(15, Math.min(80, Math.round(addOrdersCount / 4)));
  const newClients = buildStressClients(
    workshopId,
    workshopClients.length === 0 ? Math.max(45, desiredNewClients) : desiredNewClients,
    workshopClients.length + 1
  );
  saveStoredClients([...newClients, ...allClients]);
  workshopClients = [...newClients, ...workshopClients];

  const allOrders = getStoredOrders();
  const existingWorkshopOrdersCount = allOrders.filter((o) => o.workshopId === workshopId).length;
  const newOrders = buildStressOrders(
    workshopId,
    workshopClients,
    workshopFabrics,
    addOrdersCount,
    existingWorkshopOrdersCount + 1
  );
  saveStoredOrders([...newOrders, ...allOrders], { skipProductTypeGate: true });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('workshopStatusChanged', { detail: { shopId: workshopId } }));
  }

  return {
    addedOrders: newOrders.length,
    addedClients: newClients.length,
    totalWorkshopOrders: existingWorkshopOrdersCount + newOrders.length,
  };
}

export function clearWorkshopStressData(workshopId: string = STRESS_WORKSHOP_ID): void {
  const remainingOrders = getStoredOrders().filter((o) => o.workshopId !== workshopId);
  saveStoredOrders(remainingOrders, { skipProductTypeGate: true });

  const remainingClients = getStoredClients().filter((c) => c.workshopId !== workshopId);
  saveStoredClients(remainingClients);

  const remainingFabrics = getStoredFabrics().filter((f) => f.workshopId !== workshopId);
  saveStoredFabrics(remainingFabrics);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('workshopStatusChanged', { detail: { shopId: workshopId } }));
  }
}

export function ensureStressWorkshopSeededOnce(): void {
  if (typeof window === 'undefined') return;
  try {
    ensureStressShopInLocalRegistry();
    const alreadySeeded = localStorage.getItem(STRESS_SEEDED_FLAG_KEY) === 'true';
    if (alreadySeeded) return;

    const existingStressOrders = getStoredOrders().filter((o) => o.workshopId === STRESS_WORKSHOP_ID);
    if (existingStressOrders.length === 0) {
      injectStressLoadToWorkshop(STRESS_WORKSHOP_ID, 150);
    }
    localStorage.setItem(STRESS_SEEDED_FLAG_KEY, 'true');
  } catch {
    // ignore storage errors
  }
}
