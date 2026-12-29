import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memStorage = new Map<string, string>();
const sessStorage = new Map<string, string>();

const makeStorage = (store: Map<string, string>) => ({
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => {
    store.clear();
  },
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() {
    return store.size;
  },
});

if (!globalThis.localStorage) {
  (globalThis as any).localStorage = makeStorage(memStorage);
}
if (!globalThis.sessionStorage) {
  (globalThis as any).sessionStorage = makeStorage(sessStorage);
}
if (!globalThis.window) {
  (globalThis as any).window = globalThis;
}
if (!globalThis.CustomEvent) {
  (globalThis as any).CustomEvent = class CustomEvent<T = unknown> extends Event {
    detail: T;
    constructor(type: string, init?: { detail?: T }) {
      super(type);
      this.detail = init?.detail as T;
    }
  };
}
if (!(globalThis.window as any).dispatchEvent) {
  (globalThis.window as any).dispatchEvent = () => true;
}
if (!(globalThis.window as any).addEventListener) {
  (globalThis.window as any).addEventListener = () => {};
}

import { normalizeThobeDesign } from '../src/utils/thobeGeometry.ts';
import { normalizeYalakDesign } from '../src/utils/yalakGeometry.ts';
import { normalizeShirtDesign, isShirtOrder } from '../src/data/shirtOptions.ts';
import {
  PANTS_CLOSURE_STYLES,
  PANTS_CREASE_STYLES,
  PANTS_CUT_STYLES,
  PANTS_HEM_STYLES,
  PANTS_MEASUREMENT_FIELDS,
  PANTS_PLEAT_STYLES,
  PANTS_POCKET_STYLES,
  PANTS_RISE_STYLES,
  getPantsCutOption,
  isPantsOrder,
  normalizePantsDesign,
  resolveCanonicalPantsCutId,
} from '../src/data/pantsOptions.ts';
import {
  createDefaultSuitOrderDetails,
  normalizeSuitOrderDetails,
  computeSuitOrderPricing,
  deriveSuitOverallStatus,
  getSuitPieceList,
  isSuitOrder,
} from '../src/data/suitOptions.ts';
import { resolveOrderProductType } from '../src/utils/productTypes.ts';
import {
  buildZatcaPhase1TlvBase64,
  calculateVatBreakdown,
  generateZatcaQrDataUrl,
} from '../src/utils/zatcaQr.ts';
import {
  calculateOrderFinancials,
  addOrderPayment,
  updateOrderPayment,
  deleteOrderPayment,
} from '../src/utils/orderFinancials.ts';
import {
  getStoredClients,
  saveStoredClients,
  getStoredOrders,
  saveStoredOrders,
  saveStoredFabrics,
  getStoredFabrics,
  deductFabricStock,
  restoreFabricStock,
} from '../src/utils/storage.ts';
import {
  recordThobeFabricMovement,
  getWorkshopThobeMovements,
  logThobeStockAdjustmentAudit,
  type ThobeStockMovement,
} from '../src/utils/thobeInventoryStorage.ts';
import {
  scrapOrderInventoryFabric,
  unscrapOrderInventoryFabric,
} from '../src/utils/fabricScrapService.ts';
import {
  getFabricColorAllocationSummary,
  getLinkedOrdersForFabricColor,
  getSelectableFabricColors,
  isOrderLinkedToFabricColor,
  normalizeInventoryFabric,
  validateBatchFabricAndColorStock,
  validateFabricColorsConfiguration,
} from '../src/utils/fabricColors.ts';
import {
  computeSalesSummary,
  computeOrdersKPIs,
  computeProductSplitSummary,
  computeInventoryAnalytics,
  computeDesignAnalytics,
  exportOrdersToCSV,
} from '../src/utils/reportCalculations.ts';
import {
  generateTrackingToken,
  isValidTrackingToken,
  extractTrackingTokenFromScan,
  buildPublicOrderTrackingPayload,
  generateCode128Bars,
} from '../src/utils/trackingUtils.ts';
import {
  normalizeNumericDigits,
  cacheWorkshopOfflineVerifier,
  verifyWorkshopOfflineCredentials,
  cacheAdminGateOfflineVerifier,
  verifyAdminGateOffline,
  cacheAdminPinOfflineVerifier,
  verifyAdminPinOffline,
  verifyAdminUnifiedOffline,
  hasAnyOfflineAdminConfigured,
  clearOfflineAdminVault,
} from '../src/utils/offlineAuth.ts';
import { validateBackupFileContent } from '../src/utils/backupStorage.ts';
import {
  getWhatsAppDirectUrl,
  getWhatsAppAppProtocolUrl,
  getSmsDirectUrl,
} from '../src/utils/phoneUtils.ts';
import {
  generatePaymentVoucherText,
  savePendingWhatsAppMessage,
  getPendingWhatsAppMessages,
  removePendingWhatsAppMessage,
  clearPendingWhatsAppMessages,
} from '../src/utils/whatsAppStorage.ts';
import {
  syncSingleOrderTrackingToServer,
  deleteOrderTrackingOnServer,
  getPendingTrackingSyncCount,
} from '../src/utils/trackingSyncClient.ts';
import {
  syncWorkshopProfileDisplayToServer,
  getPendingProfileSyncCount,
  fetchAdminBootstrapStatus,
  claimAdminBootstrap,
} from '../src/utils/authStorage.ts';
import {
  isShopSubscriptionExpired,
  countCurrentMonthOrders,
  checkMonthlyOrderQuota,
} from '../src/utils/featureFlags.ts';
import { getShopSubscriptionDetails, isAdminAuthenticated, setAdminAuthenticated } from '../src/utils/adminStorage.ts';
import {
  setOfflineVerifiedAdminSession,
  isOfflineAdminSessionActive,
  clearAdminSession,
} from '../src/utils/rbacSecurity.ts';
import { isPortalGateUnlocked, lockPortalGate } from '../src/utils/cryptoSecurity.ts';
import { hasOfflineAdminSessionFlag } from '../src/utils/sessionTokens.ts';
import {
  escapeCsvCell,
  exportOrdersToCsv,
} from '../src/utils/adminExportUtils.ts';
import {
  buildValidatedGeminiContents,
  buildKhayatSystemInstruction,
} from '../server/khayatAssistant.ts';
import {
  buildAssistantScopedAnalytics,
  buildAssistantRecordsIndex,
} from '../src/utils/assistantAnalytics.ts';
import {
  buildFabricBoltTagSvg,
  buildFabricUsageIndex,
  buildInventoryCsvContent,
  buildSeasonBreakdown,
  buildSupplierSummary,
  getFabricCuttingYield,
  getFabricReorderSuggestion,
  getFabricValuation,
  getOffcutRecommendation,
} from '../src/utils/inventoryInsights.ts';
import type { Client, InventoryFabric, Order, TailorShop, User } from '../src/types.ts';

const SHOP_ID = 'shop-test-01';

beforeEach(() => {
  memStorage.clear();
  sessStorage.clear();
  localStorage.setItem(
    'tailor_app_current_user',
    JSON.stringify({
      id: 'u-owner-1',
      name: 'محمد السالم',
      email: 'owner@test.sa',
      role: 'owner',
      shopId: SHOP_ID,
      shopName: 'مشغل النخبة',
      phone: '0500000001',
    })
  );
});

describe('Garment Design & Suit Pricing Engines', () => {
  it('normalizes Thobe, Yalak, Shirt, Pants, and 3-piece Suit accurately', () => {
    const thobe = normalizeThobeDesign({ ageCategory: 'adult', thobeColor: '#FAF8F3' });
    assert.equal(thobe.ageCategory, 'adult');

    const yalak = normalizeYalakDesign({
      modelId: 'classic_reversible',
      collarStyle: 'shawl_round',
      buttonCount: 6,
    });
    assert.equal(yalak.isReversible, true);
    assert.equal(yalak.buttonCount, 6);

    const shirt = normalizeShirtDesign({
      collarStyle: 'mandarin_stand',
      cuffStyle: 'french_double',
      cuffClosure: 'cufflink',
      cufflinkStyle: 'square',
      placketStyle: 'covered_fly',
      pocketStyle: 'mitered_chest',
    });
    assert.equal(shirt.collarStyle, 'mandarin_stand');
    assert.equal(shirt.cuffClosure, 'cufflink');
    assert.equal(shirt.placketStyle, 'covered_fly');

    const pants = normalizePantsDesign({
      cutStyle: 'pleated_formal',
      waistStyle: 'side_adjusters',
      closureStyle: 'hook_bar_hidden',
      hemStyle: 'turn_up_cuff',
      pocketStyle: 'flap_coin',
    });
    assert.equal(pants.cutStyle, 'pleated_formal');
    assert.equal(pants.waistClosureStyle, 'side_adjusters');
    assert.equal(pants.hemStyle, 'turn_up_cuff');

    const suitRaw = createDefaultSuitOrderDetails({ hasVest: true });
    suitRaw.jacket.status = 'sewing';
    suitRaw.pants.status = 'ready';
    if (suitRaw.vest) suitRaw.vest.status = 'cutting';

    const suit = normalizeSuitOrderDetails(suitRaw);
    assert.equal(computeSuitOrderPricing(suit).effectiveTotal, 1100);
    assert.equal(deriveSuitOverallStatus(suit), 'cutting');
    assert.equal(getSuitPieceList(suit).length, 3);

    suit.pricingMode = 'package';
    suit.packagePrice = 950;
    assert.equal(computeSuitOrderPricing(suit).effectiveTotal, 950);
  });
});

describe('ZATCA Phase-1 QR & Order Financial Ledger', () => {
  it('generates valid ZATCA TLV tags and QR PNG data URL', async () => {
    const vat = calculateVatBreakdown(1150);
    assert.equal(vat.subtotal, 1000);
    assert.equal(vat.vatAmount, 150);

    const tlvB64 = buildZatcaPhase1TlvBase64({
      sellerName: 'مشغل النخبة',
      vatNumber: '300000000000003',
      timestampIso: '2026-11-28T12:00:00Z',
      totalWithVat: vat.totalInclusive,
      vatAmount: vat.vatAmount,
    });
    const rawBuf = Buffer.from(tlvB64, 'base64');
    let pos = 0;
    const tags: Array<[number, string]> = [];
    while (pos < rawBuf.length) {
      const tag = rawBuf[pos];
      const len = rawBuf[pos + 1];
      tags.push([tag, rawBuf.subarray(pos + 2, pos + 2 + len).toString('utf8')]);
      pos += 2 + len;
    }
    assert.deepEqual(
      tags.map((t) => t[0]),
      [1, 2, 3, 4, 5]
    );
    assert.equal(tags[3][1], '1150.00');
    assert.equal(tags[4][1], '150.00');

    const qrUrl = await generateZatcaQrDataUrl({
      sellerName: 'مشغل النخبة',
      vatNumber: '300000000000003',
      timestampIso: '2026-11-28T12:00:00Z',
      totalWithVat: vat.totalInclusive,
      vatAmount: vat.vatAmount,
    });
    assert.ok(qrUrl.startsWith('data:image/png;base64,'));
  });

  it('enforces payment math, overpayment protection, cancelled guard, and tenant isolation', () => {
    const suit = normalizeSuitOrderDetails(createDefaultSuitOrderDetails({ hasVest: true }));
    let order: Order = {
      id: 'ord-1',
      workshopId: SHOP_ID,
      orderNumber: 'SU-26-1001',
      clientId: 'cli-1',
      clientName: 'خالد العتيبي',
      clientPhone: '0551112233',
      type: 'suit',
      category: 'suit',
      garmentType: 'بدلة رسمية 3 قطع',
      fabricDetails: 'صوف رسمي - كحلي',
      totalPrice: 950,
      deposit: 200,
      remainingPrice: 750,
      status: 'cutting',
      receivedDate: '2026-11-20',
      deliveryDate: '2026-12-05',
      isUrgent: true,
      suitDetails: suit,
    };

    assert.equal(isSuitOrder(order), true);
    assert.equal(isPantsOrder(order), false);
    assert.equal(calculateOrderFinancials(order).remainingPrice, 750);

    const payRes = addOrderPayment({
      workshopId: SHOP_ID,
      order,
      amount: 300,
      paymentMethod: 'card',
      recordedBy: 'محمد السالم',
    });
    assert.equal(payRes.success, true);
    order = payRes.updatedOrder;
    assert.equal(order.deposit, 500);

    const overRes = addOrderPayment({
      workshopId: SHOP_ID,
      order,
      amount: 600,
      paymentMethod: 'cash',
      recordedBy: 'محمد السالم',
    });
    assert.equal(overRes.success, false);

    const updRes = updateOrderPayment({
      workshopId: SHOP_ID,
      order,
      paymentId: payRes.payment!.id,
      amount: 400,
    });
    assert.equal(updRes.success, true);
    assert.equal(updRes.updatedOrder.deposit, 600);

    const delRes = deleteOrderPayment({
      workshopId: SHOP_ID,
      order: updRes.updatedOrder,
      paymentId: payRes.payment!.id,
    });
    assert.equal(delRes.success, true);
    assert.equal(delRes.updatedOrder.deposit, 200);

    const crossRes = addOrderPayment({
      workshopId: SHOP_ID,
      order: { ...order, workshopId: 'other-shop' },
      amount: 50,
      recordedBy: 'محمد السالم',
    });
    assert.equal(crossRes.success, false);
    assert.equal(calculateOrderFinancials({ ...order, status: 'cancelled' }).remainingPrice, 0);
  });
});

describe('Inventory, Reports, Tracking & Offline Auth', () => {
  it('tracks inventory movements and blocks insufficient stock withdrawal', () => {
    saveStoredFabrics([
      {
        id: 'fab-1',
        workshopId: SHOP_ID,
        name: 'تيوبو ياباني كريمي',
        category: 'ثوب',
        color: 'كريمي',
        colorHex: '#FAF8F3',
        quantity: 20,
        unit: 'meter',
        minAlertThreshold: 10,
        purchasePrice: 45,
        createdAt: '2026-11-20T00:00:00.000Z',
        updatedAt: '2026-11-20T00:00:00.000Z',
      },
    ]);

    const mv1 = recordThobeFabricMovement({
      workshopId: SHOP_ID,
      fabricId: 'fab-1',
      type: 'order_consumption',
      quantity: 3.5,
      reason: 'تفصيل ثوب',
      performedBy: 'محمد السالم',
      orderId: 'ord-th-1',
      orderNumber: 'TH-26-1002',
    });
    assert.equal(mv1.success, true);
    assert.equal(mv1.newQuantity, 16.5);

    const mvFail = recordThobeFabricMovement({
      workshopId: SHOP_ID,
      fabricId: 'fab-1',
      type: 'out',
      quantity: 50,
      reason: 'صرف زائد',
      performedBy: 'محمد السالم',
    });
    assert.equal(mvFail.success, false);
    assert.equal(getWorkshopThobeMovements(SHOP_ID).length, 1);
  });

  it('computes accurate sales & 5-garment split analytics', () => {
    const thobe = normalizeThobeDesign({ ageCategory: 'adult' });
    const yalak = normalizeYalakDesign({ modelId: 'classic_reversible' });
    const shirt = normalizeShirtDesign({ collarStyle: 'mandarin_stand', placketStyle: 'covered_fly' });
    const pants = normalizePantsDesign({ cutStyle: 'pleated_formal', hemStyle: 'turn_up_cuff' });
    const suit = normalizeSuitOrderDetails(createDefaultSuitOrderDetails({ hasVest: true }));

    const sampleOrders: Order[] = [
      {
        id: 'o-suit', workshopId: SHOP_ID, orderNumber: 'SU-1', clientId: 'c1', clientName: 'خالد',
        clientPhone: '050', type: 'suit', category: 'suit', garmentType: 'بدلة', fabricDetails: 'صوف',
        totalPrice: 950, deposit: 200, remainingPrice: 750, status: 'cutting', receivedDate: '2026-11-20', deliveryDate: '2026-12-05',
        isUrgent: true, suitDetails: suit,
      },
      {
        id: 'o-thobe', workshopId: SHOP_ID, orderNumber: 'TH-1', clientId: 'c2', clientName: 'سعد',
        clientPhone: '050', type: 'thobe', category: 'thobe', garmentType: 'ثوب', fabricDetails: 'أبيض',
        totalPrice: 300, deposit: 300, remainingPrice: 0, status: 'ready', receivedDate: '2026-11-21', deliveryDate: '2026-11-28',
        isUrgent: false, thobeDesign: thobe,
      },
      {
        id: 'o-yalak', workshopId: SHOP_ID, orderNumber: 'YL-1', clientId: 'c3', clientName: 'فهد',
        clientPhone: '050', type: 'yalak', category: 'yalak', garmentType: 'يلق', fabricDetails: 'جوخ',
        totalPrice: 400, deposit: 100, remainingPrice: 300, status: 'sewing', receivedDate: '2026-11-22', deliveryDate: '2026-11-29',
        isUrgent: false, yalakDetails: yalak,
      },
      {
        id: 'o-shirt', workshopId: SHOP_ID, orderNumber: 'SH-1', clientId: 'c4', clientName: 'عمر',
        clientPhone: '050', type: 'shirt', category: 'shirt', garmentType: 'قميص', fabricDetails: 'قطن',
        totalPrice: 180, deposit: 180, remainingPrice: 0, status: 'delivered', receivedDate: '2026-11-23', deliveryDate: '2026-11-26',
        isUrgent: false, shirtDetails: shirt,
      },
      {
        id: 'o-pants', workshopId: SHOP_ID, orderNumber: 'PN-1', clientId: 'c5', clientName: 'طارق',
        clientPhone: '050', type: 'pants', category: 'pants', garmentType: 'بنطال', fabricDetails: 'صوف',
        totalPrice: 220, deposit: 0, remainingPrice: 220, status: 'received', receivedDate: '2026-11-24', deliveryDate: '2026-11-30',
        isUrgent: false, pantsDetails: pants,
      },
    ];

    assert.equal(isShirtOrder(sampleOrders[3]), true);
    const sales = computeSalesSummary(sampleOrders);
    assert.equal(sales.totalSales, 2050);
    assert.equal(sales.totalPaid, 780);
    assert.equal(sales.totalRemaining, 1270);

    const split = computeProductSplitSummary(sampleOrders);
    assert.equal(split.thobe.ordersCount, 1);
    assert.equal(split.yalak.ordersCount, 1);
    assert.equal(split.shirt.ordersCount, 1);
    assert.equal(split.pants.ordersCount, 1);
    assert.equal(split.suit.ordersCount, 1);

    const kpis = computeOrdersKPIs(sampleOrders);
    assert.equal(kpis.totalOrders, 5);

    saveStoredFabrics([]);
    const invAnalytics = computeInventoryAnalytics(sampleOrders, getStoredFabrics(SHOP_ID));
    assert.equal(invAnalytics.totalFabricsInStock, 0);
    assert.ok(invAnalytics.totalMetersConsumed > 0);
  });

  it('builds complete public tracking payloads for all 5 garments including shirt placket and suit pieces', () => {
    const tok = generateTrackingToken();
    assert.equal(isValidTrackingToken(tok), true);
    assert.equal(extractTrackingTokenFromScan(`https://ghorzah.app/?track=${tok}`).trackingToken, tok);
    const bars = generateCode128Bars('SU-26-1001');
    assert.ok(bars && bars.bars.length > 20 && bars.totalWidth > 50);

    const shirt = normalizeShirtDesign({
      collarStyle: 'mandarin_stand',
      cuffStyle: 'french_double',
      cuffClosure: 'cufflink',
      cufflinkStyle: 'square',
      placketStyle: 'covered_fly',
      pocketStyle: 'mitered_chest',
    });
    const shirtPayload = buildPublicOrderTrackingPayload(
      {
        id: 'o-sh', workshopId: SHOP_ID, orderNumber: 'SH-1', clientId: 'c1', clientName: 'عمر',
        clientPhone: '050', type: 'shirt', category: 'shirt', garmentType: 'قميص', fabricDetails: 'قطن',
        totalPrice: 180, deposit: 180, remainingPrice: 0, status: 'delivered', receivedDate: '2026-11-23', deliveryDate: '2026-11-26',
        isUrgent: false, shirtDetails: shirt,
      },
      { id: SHOP_ID, name: 'مشغل النخبة' } as any
    );
    assert.equal(shirtPayload.shirtDetails?.placketStyle, 'covered_fly');
    assert.equal(shirtPayload.shirtDetails?.cuffClosure, 'cufflink');
    assert.equal(shirtPayload.shirtDetails?.cufflinkStyle, 'square');

    const pants = normalizePantsDesign({
      cutStyle: 'pleated_formal',
      waistStyle: 'side_adjusters',
      closureStyle: 'hook_bar_hidden',
      hemStyle: 'turn_up_cuff',
    });
    const pantsPayload = buildPublicOrderTrackingPayload(
      {
        id: 'o-pn', workshopId: SHOP_ID, orderNumber: 'PN-1', clientId: 'c2', clientName: 'طارق',
        clientPhone: '050', type: 'pants', category: 'pants', garmentType: 'بنطال', fabricDetails: 'صوف',
        totalPrice: 220, deposit: 0, remainingPrice: 220, status: 'received', receivedDate: '2026-11-24', deliveryDate: '2026-11-30',
        isUrgent: false, pantsDetails: pants,
      },
      { id: SHOP_ID, name: 'مشغل النخبة' } as any
    );
    assert.equal(pantsPayload.pantsDetails?.waistStyle, 'side_adjusters');
    assert.equal(pantsPayload.pantsDetails?.closureStyle, 'hook_bar_hidden');
    assert.equal(pantsPayload.pantsDetails?.hemStyle, 'turn_up_cuff');

    const suit = normalizeSuitOrderDetails(createDefaultSuitOrderDetails({ hasVest: true }));
    const suitPayload = buildPublicOrderTrackingPayload(
      {
        id: 'o-su', workshopId: SHOP_ID, orderNumber: 'SU-1', clientId: 'c3', clientName: 'خالد',
        clientPhone: '050', type: 'suit', category: 'suit', garmentType: 'بدلة', fabricDetails: 'صوف',
        totalPrice: 950, deposit: 200, remainingPrice: 750, status: 'cutting', receivedDate: '2026-11-20', deliveryDate: '2026-12-05',
        isUrgent: true, suitDetails: suit,
      },
      { id: SHOP_ID, name: 'مشغل النخبة' } as any
    );
    assert.equal(suitPayload.type, 'suit');
    assert.ok(suitPayload.suitDetails?.jacket && suitPayload.suitDetails?.pants && suitPayload.suitDetails?.vest);

    const yalak = normalizeYalakDesign({ modelId: 'classic_single', frontOpeningStyle: 'hidden_placket' });
    const yalakPayload = buildPublicOrderTrackingPayload(
      {
        id: 'o-yl', workshopId: SHOP_ID, orderNumber: 'YL-1', clientId: 'c4', clientName: 'فهد',
        clientPhone: '050', type: 'yalak', category: 'yalak', garmentType: 'يلق', fabricDetails: 'جوخ',
        totalPrice: 400, deposit: 100, remainingPrice: 300, status: 'sewing', receivedDate: '2026-11-22', deliveryDate: '2026-11-29',
        isUrgent: false, yalakDetails: yalak,
      },
      { id: SHOP_ID, name: 'مشغل النخبة' } as any
    );
    assert.equal(yalakPayload.yalakDetails?.frontOpeningStyle, 'hidden_placket');
  });

  it('verifies offline PBKDF2 auth, Arabic/Persian digits, and backup validation', async () => {
    assert.equal(normalizeNumericDigits('٩٨١٨٢٠'), '981820');
    assert.equal(normalizeNumericDigits('۹۸۱۸۲۰'), '981820');

    await cacheAdminGateOfflineVerifier('9jassar18');
    assert.equal((await verifyAdminGateOffline('9jassar18')).valid, true);
    assert.equal((await verifyAdminGateOffline('wrong')).valid, false);

    await cacheAdminPinOfflineVerifier('981820', 'SUPER_ADMIN');
    assert.equal(
      (await verifyAdminPinOffline(normalizeNumericDigits('٩٨١٨٢٠'), 'SUPER_ADMIN')).valid,
      true
    );

    await cacheWorkshopOfflineVerifier(
      {
        id: 'u-1', name: 'خياط', username: 'tailor1', email: 't@sa', phone: '050',
        role: 'tailor', shopId: SHOP_ID, shopName: 'مشغل النخبة', isActive: true,
      },
      'Pass1234!'
    );
    assert.equal((await verifyWorkshopOfflineCredentials('tailor1', 'Pass1234!')).valid, true);
    assert.equal((await verifyWorkshopOfflineCredentials('tailor1', 'bad')).valid, false);

    assert.equal(validateBackupFileContent('{invalid}').isValid, false);
    assert.equal(
      validateBackupFileContent(
        JSON.stringify({
          version: '1.0',
          exportedAt: new Date().toISOString(),
          shopProfile: { id: SHOP_ID, name: 'مشغل النخبة' },
          clients: [],
          orders: [],
          fabrics: [],
        })
      ).isValid,
      true
    );
  });
});

describe('Multi-Color Fabric Inventory & Guardrails', () => {
  const makeJapanesePerColorFabric = (): InventoryFabric =>
    normalizeInventoryFabric({
      id: 'fab-jp-1',
      workshopId: SHOP_ID,
      name: 'ياباني',
      category: 'ثوب',
      color: 'متعدد الألوان',
      colorHex: '#FFFFFF',
      colorTrackingMode: 'per_color',
      quantity: 500,
      unit: 'meter',
      minAlertThreshold: 20,
      purchasePrice: 55,
      colors: [
        { id: 'c-white', name: 'أبيض', colorHex: '#FFFFFF', quantity: 150, isHidden: false },
        { id: 'c-black', name: 'أسود', colorHex: '#111827', quantity: 100, isHidden: false },
        { id: 'c-navy', name: 'كحلي', colorHex: '#1E3A8A', quantity: 200, isHidden: false },
        { id: 'c-cream', name: 'سكري', colorHex: '#F5E6C8', quantity: 50, isHidden: false },
      ],
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
    });

  it('validates configuration rules and prevents mixing tracked/untracked colors or exceeding total', () => {
    const validPerColor = validateFabricColorsConfiguration({
      totalQuantity: 500,
      mode: 'per_color',
      colors: [
        { id: 'c1', name: 'أبيض', colorHex: '#FFFFFF', quantity: 150 },
        { id: 'c2', name: 'أسود', colorHex: '#111827', quantity: 100 },
        { id: 'c3', name: 'كحلي', colorHex: '#1E3A8A', quantity: 200 },
        { id: 'c4', name: 'سكري', colorHex: '#F5E6C8', quantity: 50 },
      ],
    });
    assert.equal(validPerColor.valid, true);
    assert.equal(validPerColor.allocatedSum, 500);
    assert.equal(validPerColor.unallocatedQuantity, 0);

    const exceedTotal = validateFabricColorsConfiguration({
      totalQuantity: 400,
      mode: 'per_color',
      colors: [
        { name: 'أبيض', quantity: 250 },
        { name: 'أسود', quantity: 200 },
      ],
    });
    assert.equal(exceedTotal.valid, false);

    const mixedColors = validateFabricColorsConfiguration({
      totalQuantity: 300,
      mode: 'per_color',
      colors: [
        { name: 'أبيض', quantity: 150 },
        { name: 'أسود', quantity: '' },
      ],
    });
    assert.equal(mixedColors.valid, false);

    const negativeColor = validateFabricColorsConfiguration({
      totalQuantity: 100,
      mode: 'per_color',
      colors: [{ name: 'أبيض', quantity: -5 }],
    });
    assert.equal(negativeColor.valid, false);

    const totalOnly = validateFabricColorsConfiguration({
      totalQuantity: 120,
      mode: 'total_only',
      colors: [{ name: 'أبيض' }, { name: 'كحلي' }],
    });
    assert.equal(totalOnly.valid, true);
    assert.equal(totalOnly.sanitizedColors[0].quantity, undefined);
  });

  it('deducts & restores per-color balances coupled 1:1 with total without double deduction', () => {
    const fab = makeJapanesePerColorFabric();
    saveStoredFabrics([fab]);

    const mv1 = recordThobeFabricMovement({
      workshopId: SHOP_ID,
      fabricId: fab.id,
      colorId: 'c-white',
      colorName: 'أبيض',
      type: 'order_consumption',
      quantity: 3.5,
      reason: 'تفصيل ثوب',
      performedBy: 'محمد السالم',
      orderId: 'ord-jp-1',
      orderNumber: 'TH-1001',
    });
    assert.equal(mv1.success, true);
    assert.equal(mv1.newQuantity, 496.5);
    assert.equal(mv1.newColorQuantity, 146.5);

    const storedAfterDeduct = getStoredFabrics(SHOP_ID)[0];
    assert.equal(storedAfterDeduct.quantity, 496.5);
    assert.equal(storedAfterDeduct.colors?.find((c) => c.id === 'c-white')?.quantity, 146.5);
    assert.equal(storedAfterDeduct.colors?.find((c) => c.id === 'c-black')?.quantity, 100);
    assert.equal(getFabricColorAllocationSummary(storedAfterDeduct).allocatedSum, 496.5);

    const movLog = getWorkshopThobeMovements(SHOP_ID)[0];
    assert.equal(movLog.fabricColorId, 'c-white');
    assert.equal(movLog.fabricColorName, 'أبيض');

    // Return / restore via storage helper preserves 1:1 balance
    const rest = restoreFabricStock(fab.id, 3.5, SHOP_ID, { colorId: 'c-white', colorName: 'أبيض' });
    assert.equal(rest.success, true);
    assert.equal(rest.remaining, 500);
    const storedAfterRestore = getStoredFabrics(SHOP_ID)[0];
    assert.equal(storedAfterRestore.colors?.find((c) => c.id === 'c-white')?.quantity, 150);

    // Block adjustment reducing total below allocated color sum
    const badAdjust = recordThobeFabricMovement({
      workshopId: SHOP_ID,
      fabricId: fab.id,
      type: 'adjustment',
      quantity: 450,
      reason: 'جرد خاطئ',
      performedBy: 'محمد السالم',
    });
    assert.equal(badAdjust.success, false);

    // Scrap and unscrap an order updates color & total symmetrically
    const sampleOrder: Order = {
      id: 'ord-jp-scrap',
      workshopId: SHOP_ID,
      orderNumber: 'TH-2002',
      clientId: 'cli-1',
      clientName: 'خالد',
      clientPhone: '050',
      type: 'thobe',
      category: 'thobe',
      garmentType: 'thobe',
      fabricSource: 'inventory',
      inventoryFabricId: fab.id,
      inventoryFabricName: fab.name,
      inventoryFabricColorId: 'c-cream',
      inventoryFabricColorName: 'سكري',
      inventoryFabricColorHex: '#F5E6C8',
      inventoryUsedQuantity: 4,
      inventoryDeducted: false,
      fabricDetails: 'ياباني — سكري',
      fabricColor: 'سكري',
      fabricMeters: 4,
      totalPrice: 300,
      deposit: 100,
      remainingPrice: 200,
      status: 'cutting',
      receivedDate: '2026-12-01',
      deliveryDate: '2026-12-07',
      isUrgent: false,
    };
    const scrapRes = scrapOrderInventoryFabric(sampleOrder, SHOP_ID, 'محمد السالم', 'قص قماش قبل الإلغاء');
    assert.equal(scrapRes.success, true);
    const afterScrap = getStoredFabrics(SHOP_ID)[0];
    assert.equal(afterScrap.quantity, 496);
    assert.equal(afterScrap.colors?.find((c) => c.id === 'c-cream')?.quantity, 46);

    const unscrapRes = unscrapOrderInventoryFabric(scrapRes.updatedOrder, SHOP_ID, 'محمد السالم');
    assert.equal(unscrapRes.success, true);
    const afterUnscrap = getStoredFabrics(SHOP_ID)[0];
    assert.equal(afterUnscrap.quantity, 500);
    assert.equal(afterUnscrap.colors?.find((c) => c.id === 'c-cream')?.quantity, 50);

    // Scrapping an active order whose stock was already deducted must not double-deduct
    const alreadyDeductedScrap = scrapOrderInventoryFabric(
      { ...sampleOrder, id: 'ord-jp-scrap-deducted', inventoryDeducted: true },
      SHOP_ID,
      'محمد السالم',
      'تلف بعد القص'
    );
    assert.equal(alreadyDeductedScrap.success, true);
    const afterAlreadyDeducted = getStoredFabrics(SHOP_ID)[0];
    assert.equal(afterAlreadyDeducted.quantity, 500);
    assert.equal(afterAlreadyDeducted.colors?.find((c) => c.id === 'c-cream')?.quantity, 50);

    // Total-only mode deducts ONLY from fabric.quantity
    const totalOnlyFab = normalizeInventoryFabric({
      id: 'fab-total-only',
      workshopId: SHOP_ID,
      name: 'كوري فاخر',
      color: 'متعدد',
      colorTrackingMode: 'total_only',
      quantity: 80,
      unit: 'meter',
      minAlertThreshold: 10,
      colors: [
        { id: 'tc-1', name: 'سماوي', colorHex: '#7DD3FC', isHidden: false },
        { id: 'tc-2', name: 'رمادي', colorHex: '#94A3B8', isHidden: false },
      ],
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
    });
    saveStoredFabrics([totalOnlyFab]);
    const deductTotalOnly = deductFabricStock(totalOnlyFab.id, 5, SHOP_ID, { colorId: 'tc-1', colorName: 'سماوي' });
    assert.equal(deductTotalOnly.success, true);
    assert.equal(deductTotalOnly.remaining, 75);
    assert.equal(getStoredFabrics(SHOP_ID)[0].colors?.[0].quantity, undefined);
  });

  it('validates batch & color-switch stock, enforces delete locks, and respects hidden colors', () => {
    const fab = normalizeInventoryFabric({
      ...makeJapanesePerColorFabric(),
      quantity: 120,
      colors: [
        { id: 'c-white', name: 'أبيض', colorHex: '#FFFFFF', quantity: 5, isHidden: false },
        { id: 'c-black', name: 'أسود', colorHex: '#111827', quantity: 10, isHidden: false },
        { id: 'c-navy', name: 'كحلي', colorHex: '#1E3A8A', quantity: 80, isHidden: true },
      ],
    });

    // Combined order exceeding single color (3.5 + 3.0 = 6.5 > 5 available on white)
    const exceedWhite = validateBatchFabricAndColorStock(
      [
        {
          fabricSource: 'inventory',
          inventoryFabricId: fab.id,
          inventoryFabricColorId: 'c-white',
          inventoryFabricColorName: 'أبيض',
          inventoryUsedQuantity: 3.5,
        },
        {
          fabricSource: 'inventory',
          inventoryFabricId: fab.id,
          inventoryFabricColorId: 'c-white',
          inventoryFabricColorName: 'أبيض',
          inventoryUsedQuantity: 3,
        },
      ],
      [],
      [fab]
    );
    assert.equal(exceedWhite.valid, false);

    // Same combined batch split across two colors (white 3.5 <= 5, black 3 <= 10) succeeds
    const splitColorsOk = validateBatchFabricAndColorStock(
      [
        {
          fabricSource: 'inventory',
          inventoryFabricId: fab.id,
          inventoryFabricColorId: 'c-white',
          inventoryFabricColorName: 'أبيض',
          inventoryUsedQuantity: 3.5,
        },
        {
          fabricSource: 'inventory',
          inventoryFabricId: fab.id,
          inventoryFabricColorId: 'c-black',
          inventoryFabricColorName: 'أسود',
          inventoryUsedQuantity: 3,
        },
      ],
      [],
      [fab]
    );
    assert.equal(splitColorsOk.valid, true);

    // Hidden color is excluded for new orders, but retained when editing an existing linked order
    const visibleForNew = getSelectableFabricColors(fab);
    assert.deepEqual(
      visibleForNew.colors.map((c) => c.id),
      ['c-white', 'c-black']
    );
    const withExistingHidden = getSelectableFabricColors(fab, 'c-navy', 'كحلي');
    assert.deepEqual(
      withExistingHidden.colors.map((c) => c.id),
      ['c-white', 'c-black', 'c-navy']
    );

    // Order color linking blocks deletion of used colors
    const linkedOrder: Order = {
      id: 'ord-linked-1',
      workshopId: SHOP_ID,
      orderNumber: 'TH-9001',
      clientId: 'c1',
      clientName: 'سلمان',
      clientPhone: '050',
      type: 'thobe',
      category: 'thobe',
      garmentType: 'thobe',
      fabricSource: 'inventory',
      inventoryFabricId: fab.id,
      inventoryFabricColorId: 'c-navy',
      inventoryFabricColorName: 'كحلي',
      inventoryUsedQuantity: 3.5,
      fabricDetails: 'ياباني — كحلي',
      totalPrice: 300,
      deposit: 100,
      remainingPrice: 200,
      status: 'received',
      receivedDate: '2026-12-01',
      deliveryDate: '2026-12-05',
      isUrgent: false,
    };
    assert.equal(isOrderLinkedToFabricColor(linkedOrder, fab.id, 'c-navy', 'كحلي'), true);
    assert.equal(isOrderLinkedToFabricColor(linkedOrder, fab.id, 'c-white', 'أبيض'), false);
    assert.equal(getLinkedOrdersForFabricColor([linkedOrder], fab.id, 'c-navy', 'كحلي').length, 1);

    // Editing linked order to switch from hidden c-navy (3.5) -> c-white (3.5 <= 5) validates cleanly
    const editColorSwitch = validateBatchFabricAndColorStock(
      [
        {
          id: linkedOrder.id,
          fabricSource: 'inventory',
          inventoryFabricId: fab.id,
          inventoryFabricColorId: 'c-white',
          inventoryFabricColorName: 'أبيض',
          inventoryUsedQuantity: 3.5,
        },
      ],
      [linkedOrder],
      [fab]
    );
    assert.equal(editColorSwitch.valid, true);
  });
});

describe('Phone URL Guards & Admin CSV Export Financial Accuracy', () => {
  it('returns empty string for missing or non-digit phone numbers across WhatsApp and SMS URLs', () => {
    for (const invalid of ['', '   ', '---', 'abc']) {
      assert.equal(getWhatsAppDirectUrl(invalid, 'مرحباً'), '');
      assert.equal(getWhatsAppAppProtocolUrl(invalid, 'مرحباً'), '');
      assert.equal(getSmsDirectUrl(invalid, 'مرحباً'), '');
    }

    assert.equal(
      getWhatsAppDirectUrl('0551234567', 'جاهز'),
      'https://wa.me/966551234567?text=%D8%AC%D8%A7%D9%87%D8%B2'
    );
    assert.equal(
      getWhatsAppAppProtocolUrl('0551234567', 'جاهز'),
      'whatsapp://send?phone=966551234567&text=%D8%AC%D8%A7%D9%87%D8%B2'
    );
    assert.equal(
      getSmsDirectUrl('055-123-4567', 'جاهز'),
      'sms:0551234567?body=%D8%AC%D8%A7%D9%87%D8%B2'
    );
  });

  it('escapes spreadsheet formulas without corrupting plain negative numbers', () => {
    assert.equal(escapeCsvCell(-50), '"-50"');
    assert.equal(escapeCsvCell('-12.5'), '"-12.5"');
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
    assert.equal(escapeCsvCell('+cmd|calc'), `"'+cmd|calc"`);
    assert.equal(escapeCsvCell('-cmd|calc'), `"'-cmd|calc"`);
    assert.equal(escapeCsvCell('@SUM(1,2)'), `"'@SUM(1,2)"`);
  });

  it('uses calculateOrderFinancials for installment and cancelled orders in exportOrdersToCsv', async () => {
    const capturedBlobs: Blob[] = [];
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    const origDocument = (globalThis as any).document;

    URL.createObjectURL = (blob: Blob | MediaSource) => {
      capturedBlobs.push(blob as Blob);
      return 'blob:test-csv';
    };
    URL.revokeObjectURL = () => {};
    (globalThis as any).document = {
      createElement: () => ({
        href: '',
        download: '',
        click: () => {},
      }),
      body: {
        appendChild: () => {},
        removeChild: () => {},
      },
    };

    try {
      const installmentOrder: Order = {
        id: 'ord-csv-1',
        workshopId: SHOP_ID,
        orderNumber: 'TH-3001',
        clientId: 'c-1',
        clientName: 'خالد العتيبي',
        clientPhone: '0551112223',
        type: 'thobe',
        category: 'thobe',
        garmentType: 'thobe',
        fabricDetails: 'ياباني — أبيض',
        totalPrice: 500,
        deposit: 100,
        remainingPrice: 400,
        payments: [
          {
            id: 'p1',
            orderId: 'ord-csv-1',
            amount: 150,
            date: '2026-12-01',
            paymentMethod: 'cash',
            recordedBy: 'u-owner-1',
            isInitialDeposit: true,
            createdAt: '2026-12-01T10:00:00Z',
          },
          {
            id: 'p2',
            orderId: 'ord-csv-1',
            amount: 200,
            date: '2026-12-02',
            paymentMethod: 'card',
            recordedBy: 'u-owner-1',
            createdAt: '2026-12-02T10:00:00Z',
          },
        ],
        status: 'sewing',
        receivedDate: '2026-12-01',
        deliveryDate: '2026-12-05',
        isUrgent: false,
      };
      const cancelledOrder: Order = {
        id: 'ord-csv-2',
        workshopId: SHOP_ID,
        orderNumber: 'TH-3002',
        clientId: 'c-2',
        clientName: 'ماجد الحربي',
        clientPhone: '0559998887',
        type: 'thobe',
        category: 'thobe',
        garmentType: 'thobe',
        fabricDetails: 'كوري — سكري',
        totalPrice: 400,
        deposit: 100,
        remainingPrice: 300,
        payments: [
          {
            id: 'p3',
            orderId: 'ord-csv-2',
            amount: 100,
            date: '2026-12-01',
            paymentMethod: 'cash',
            recordedBy: 'u-owner-1',
            isInitialDeposit: true,
            createdAt: '2026-12-01T10:00:00Z',
          },
        ],
        status: 'cancelled',
        receivedDate: '2026-12-01',
        deliveryDate: '2026-12-05',
        isUrgent: false,
      };

      const ok = exportOrdersToCsv([installmentOrder, cancelledOrder], { [SHOP_ID]: 'مشغل الاختبار' });
      assert.equal(ok, true);
      assert.equal(capturedBlobs.length, 1);

      const csvText = await capturedBlobs[0].text();
      assert.match(csvText, /"TH-3001".*"500","350","150"/);
      assert.match(csvText, /"TH-3002".*"400","100","0"/);
    } finally {
      URL.createObjectURL = origCreateObjectUrl;
      URL.revokeObjectURL = origRevokeObjectUrl;
      (globalThis as any).document = origDocument;
    }
  });
});

describe('Pre-Launch Security & Integrity Hardening', () => {
  it('enforces offline admin vault gate isolation for non-SUPER_ADMIN roles', async () => {
    await cacheAdminGateOfflineVerifier('MasterGate999');
    const superAttempt = await verifyAdminUnifiedOffline('MasterGate999', 'SUPER_ADMIN');
    assert.equal(superAttempt.valid, true);

    const adminAttempt = await verifyAdminUnifiedOffline('MasterGate999', 'ADMIN');
    assert.equal(adminAttempt.hasCached, false);
    assert.equal(adminAttempt.valid, false);

    const staffAttempt = await verifyAdminUnifiedOffline('MasterGate999', 'STAFF');
    assert.equal(staffAttempt.hasCached, false);
    assert.equal(staffAttempt.valid, false);
  });

  it('enforces shop suspension, local subscription expiry, and monthly order quota excluding cancelled orders', () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const localIso = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

    assert.equal(isShopSubscriptionExpired({ subscriptionEndDate: localIso(yesterday) } as any), true);
    assert.equal(isShopSubscriptionExpired({ subscriptionEndDate: localIso(today) } as any), false);
    assert.equal(getShopSubscriptionDetails(localIso(today)).daysRemaining, 0);
    assert.equal(getShopSubscriptionDetails(localIso(tomorrow)).daysRemaining, 1);
    assert.equal(getShopSubscriptionDetails(localIso(yesterday)).daysRemaining, -1);

    const currentMonthPrefix = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    const sampleMonthOrders: Order[] = [
      {
        id: 'q1',
        workshopId: SHOP_ID,
        orderNumber: 'TH-Q1',
        clientId: 'c1',
        clientName: 'عميل 1',
        clientPhone: '0500000001',
        type: 'thobe',
        category: 'thobe',
        garmentType: 'thobe',
        fabricDetails: 'أبيض',
        totalPrice: 200,
        deposit: 50,
        remainingPrice: 150,
        status: 'received',
        receivedDate: currentMonthPrefix,
        deliveryDate: currentMonthPrefix,
        isUrgent: false,
      },
      {
        id: 'q2',
        workshopId: SHOP_ID,
        orderNumber: 'TH-Q2',
        clientId: 'c2',
        clientName: 'عميل 2',
        clientPhone: '0500000002',
        type: 'thobe',
        category: 'thobe',
        garmentType: 'thobe',
        fabricDetails: 'أبيض',
        totalPrice: 200,
        deposit: 0,
        remainingPrice: 0,
        status: 'cancelled',
        receivedDate: currentMonthPrefix,
        deliveryDate: currentMonthPrefix,
        isUrgent: false,
      },
    ];
    assert.equal(countCurrentMonthOrders(sampleMonthOrders, SHOP_ID), 1);

    const suspendedQuota = checkMonthlyOrderQuota(
      sampleMonthOrders,
      { id: SHOP_ID, isActive: false, maxOrdersMonthly: 100, subscriptionEndDate: localIso(tomorrow) } as any
    );
    assert.equal(suspendedQuota.allowed, false);

    const expiredQuota = checkMonthlyOrderQuota(
      sampleMonthOrders,
      { id: SHOP_ID, isActive: true, maxOrdersMonthly: 100, subscriptionEndDate: localIso(yesterday) } as any
    );
    assert.equal(expiredQuota.allowed, false);

    const validQuota = checkMonthlyOrderQuota(
      sampleMonthOrders,
      { id: SHOP_ID, isActive: true, maxOrdersMonthly: 2, subscriptionEndDate: localIso(tomorrow) } as any
    );
    assert.equal(validQuota.allowed, true);
    assert.equal(validQuota.currentCount, 1);
  });

  it('picks newest payment voucher chronologically even when payments array is prepended', () => {
    const voucher = generatePaymentVoucherText({
      shop: { id: SHOP_ID, name: 'مشغل النخبة', city: 'الرياض' } as any,
      order: {
        id: 'ord-v-1',
        workshopId: SHOP_ID,
        orderNumber: 'TH-888',
        clientId: 'c1',
        clientName: 'عبدالله الدوسري',
        clientPhone: '0550000000',
        type: 'thobe',
        category: 'thobe',
        garmentType: 'ثوب',
        fabricDetails: 'أبيض',
        totalPrice: 600,
        deposit: 450,
        remainingPrice: 150,
        status: 'ready',
        receivedDate: '2026-12-01',
        deliveryDate: '2026-12-05',
        isUrgent: false,
        // Prepended order: newest payment is at index 0
        payments: [
          {
            id: 'p-new',
            orderId: 'ord-v-1',
            amount: 250,
            date: '2026-12-04',
            paymentMethod: 'transfer',
            recordedBy: 'محاسب',
            createdAt: '2026-12-04 14:00',
          },
          {
            id: 'p-old',
            orderId: 'ord-v-1',
            amount: 200,
            date: '2026-12-01',
            paymentMethod: 'cash',
            recordedBy: 'محاسب',
            isInitialDeposit: true,
            createdAt: '2026-12-01 10:00',
          },
        ],
      },
    });
    assert.match(voucher, /\*250/);
    assert.match(voucher, /تحويل بنكي/);
  });

  it('logs accurate non-zero stock adjustment deltas and neutralizes report CSV formulas + local weekdays', async () => {
    logThobeStockAdjustmentAudit({
      workshopId: SHOP_ID,
      fabricId: 'fab-adj',
      fabricName: 'قطن مصري',
      unit: 'meter',
      before: 18,
      after: 25.5,
      reason: 'جرد دوري',
      performedBy: 'محمد السالم',
    });
    const logs = getWorkshopThobeMovements(SHOP_ID);
    assert.equal(logs[0].type, 'adjustment');
    assert.equal(logs[0].quantityBefore, 18);
    assert.equal(logs[0].quantityAfter, 25.5);
    assert.equal(logs[0].quantity, 7.5);

    // Local weekday parsing check (2026-12-06 is Sunday = index 0 regardless of UTC offset)
    const insights = computeDesignAnalytics([
      {
        id: 'o-sun',
        workshopId: SHOP_ID,
        orderNumber: 'TH-SUN',
        clientId: 'c1',
        clientName: '=HYPERLINK("http://evil","Click")',
        clientPhone: '+123',
        type: 'thobe',
        category: 'thobe',
        garmentType: 'thobe',
        fabricDetails: 'أبيض',
        totalPrice: 300,
        deposit: 100,
        remainingPrice: 200,
        status: 'received',
        receivedDate: '2026-12-06',
        deliveryDate: '2026-12-10',
        isUrgent: false,
      },
    ]);
    assert.equal(insights.weekdayActivity[0].dayName, 'الأحد');
    assert.equal(insights.weekdayActivity[0].count, 1);

    const capturedBlobs: Blob[] = [];
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    const origDocument = (globalThis as any).document;
    URL.createObjectURL = (blob: Blob | MediaSource) => {
      capturedBlobs.push(blob as Blob);
      return 'blob:test-report-csv';
    };
    URL.revokeObjectURL = () => {};
    (globalThis as any).document = {
      createElement: () => ({
        setAttribute: () => {},
        click: () => {},
      }),
      body: {
        appendChild: () => {},
        removeChild: () => {},
      },
    };
    try {
      exportOrdersToCSV(
        [
          {
            id: 'o-inj',
            workshopId: SHOP_ID,
            orderNumber: 'TH-INJ',
            clientId: 'c1',
            clientName: '=CMD|calc',
            clientPhone: '@SUM(1,2)',
            type: 'thobe',
            category: 'thobe',
            garmentType: 'thobe',
            fabricDetails: 'أبيض',
            totalPrice: 300,
            deposit: 100,
            remainingPrice: 200,
            status: 'received',
            receivedDate: '2026-12-06',
            deliveryDate: '2026-12-10',
            isUrgent: false,
          },
        ],
        'report-check'
      );
      const csvText = await capturedBlobs[0].text();
      assert.match(csvText, /"'=CMD\|calc"/);
      assert.match(csvText, /"'@SUM\(1,2\)"/);
    } finally {
      URL.createObjectURL = origCreateObjectUrl;
      URL.revokeObjectURL = origRevokeObjectUrl;
      (globalThis as any).document = origDocument;
    }
  });
});

describe('Smart AI Assistant Resilience, Turn Alternation & Analytics Scaling', () => {
  it('enforces strict Gemini user/model alternation, merges consecutive turns, and preserves user attachments', () => {
    const contents = buildValidatedGeminiContents([
      { role: 'assistant', content: 'رسالة ترحيبية أولية من المساعد' },
      { role: 'model', content: '   ' },
      { role: 'user', content: 'مرحباً' },
      {
        role: 'user',
        content: 'هذه صورة القماش',
        attachments: [{ mimeType: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUg==' }],
      },
      { role: 'assistant', content: 'أهلاً بك، تم استلام الصورة.' },
      { role: 'model', content: 'كيف أساعدك فيها؟' },
      { role: 'user', content: 'احسب لي التكلفة' },
    ]);

    assert.equal(contents[0].role, 'user');
    assert.equal(contents.length, 3);
    assert.deepEqual(
      contents.map((c) => c.role),
      ['user', 'model', 'user']
    );
    assert.equal(contents[0].parts.length, 3);
    assert.equal((contents[0].parts[1] as any).inlineData?.mimeType, 'image/png');
    assert.equal(contents[1].parts.length, 2);

    // Trailing model turn gets normalized with a closing user prompt
    const trailingModel = buildValidatedGeminiContents([
      { role: 'user', content: 'أهلاً' },
      { role: 'assistant', content: 'أهلاً بك' },
    ]);
    assert.equal(trailingModel[trailingModel.length - 1].role, 'user');
  });

  it('keeps fast mode system prompt lighter than deep mode and redacts financials for tailor role', () => {
    const sampleContext = {
      name: 'مشغل النخبة',
      city: 'الرياض',
      role: 'tailor' as const,
      analytics: {
        authorized: true,
        riyadhDate: '2026-12-08',
        riyadhWeekday: 'الثلاثاء',
        shop: { id: SHOP_ID, name: 'مشغل النخبة', city: 'الرياض', currencySymbol: 'ر.س' },
        user: {
          name: 'خياط الورشة',
          role: 'tailor' as const,
          permissions: {
            canViewFinancials: false,
            canViewProfitAndCost: false,
            canRecordPayments: false,
            canDeleteRecords: false,
          },
        },
        financials: {
          allTime: {
            totalSales: 99999,
            totalPaid: 80000,
            totalRemaining: 19999,
            collectionRate: 80,
            averageOrderValue: 500,
            ordersCount: 200,
          },
        },
      },
    };

    const fastPrompt = buildKhayatSystemInstruction('thobe', sampleContext as any, 'fast', 'general', false);
    const deepPrompt = buildKhayatSystemInstruction('thobe', sampleContext as any, 'deep', 'general', false);

    assert.ok(fastPrompt.length < deepPrompt.length, 'Expected fast prompt to be smaller than deep prompt');
    assert.ok(!fastPrompt.includes('99999'), 'Tailor prompt must not expose financial totals');
    assert.ok(!deepPrompt.includes('99999'), 'Tailor deep prompt must not expose financial totals');
  });

  it('computes accurate owner totals, strips tailor financials, and scales cleanly over 1,200 orders', () => {
    const shop: TailorShop = {
      id: SHOP_ID,
      name: 'مشغل النخبة',
      ownerName: 'محمد السالم',
      phone: '0500000001',
      city: 'الرياض',
      workshopType: 'thobe',
    } as TailorShop;

    const ownerUser: User = {
      id: 'u-owner',
      name: 'محمد السالم',
      email: 'owner@test.sa',
      role: 'owner',
      shopId: SHOP_ID,
      shopName: 'مشغل النخبة',
      phone: '0500000001',
    } as User;

    const tailorUser: User = {
      ...ownerUser,
      id: 'u-tailor',
      name: 'خياط 1',
      role: 'tailor',
    } as User;

    const clients: Client[] = Array.from({ length: 400 }, (_, i) => ({
      id: `cli-${i}`,
      workshopId: SHOP_ID,
      name: `عميل رقم ${i}`,
      phone: `055${String(1000000 + i)}`,
      createdAt: '2026-12-01',
    })) as Client[];

    const fabrics: InventoryFabric[] = Array.from({ length: 120 }, (_, i) => ({
      id: `fab-${i}`,
      workshopId: SHOP_ID,
      name: `قماش ${i}`,
      color: 'أبيض',
      quantity: 45,
      unit: 'meter',
      minAlertThreshold: 10,
      purchasePrice: 40,
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
    })) as InventoryFabric[];

    const orders: Order[] = Array.from({ length: 1200 }, (_, i) => {
      const cli = clients[i % clients.length];
      return {
        id: `ord-${i}`,
        workshopId: SHOP_ID,
        orderNumber: `TH-${1000 + i}`,
        clientId: cli.id,
        clientName: cli.name,
        clientPhone: cli.phone,
        type: 'thobe',
        category: 'thobe',
        garmentType: 'ثوب',
        fabricDetails: 'ياباني — أبيض',
        fabricMeters: 3.5,
        totalPrice: 300,
        deposit: 200,
        remainingPrice: 100,
        status: i % 5 === 0 ? 'ready' : 'sewing',
        receivedDate: '2026-12-01',
        deliveryDate: '2026-12-12',
        isUrgent: i % 10 === 0,
      } as Order;
    });

    const t0 = performance.now();
    const ownerAnalytics = buildAssistantScopedAnalytics({
      shop,
      workshopType: 'thobe',
      currentUser: ownerUser,
      orders,
      clients,
      fabrics,
    });
    const recordsIndex = buildAssistantRecordsIndex({
      shop,
      currentUser: ownerUser,
      orders,
      clients,
      fabrics,
    });
    const elapsedMs = performance.now() - t0;

    assert.equal(ownerAnalytics.authorized, true);
    assert.equal(ownerAnalytics.operations.totalOrders, 1200);
    assert.equal(ownerAnalytics.financials?.allTime.totalSales, 360000);
    assert.equal(ownerAnalytics.financials?.allTime.totalPaid, 240000);
    assert.equal(ownerAnalytics.financials?.allTime.totalRemaining, 120000);
    assert.equal(recordsIndex.orders.length, 150);
    assert.equal(recordsIndex.clients.length, 150);
    assert.equal(recordsIndex.fabrics.length, 80);
    assert.ok(elapsedMs < 250, `Expected O(O+C+F) analytics+index under 250ms, took ${elapsedMs.toFixed(2)}ms`);

    const tailorAnalytics = buildAssistantScopedAnalytics({
      shop,
      workshopType: 'thobe',
      currentUser: tailorUser,
      orders,
      clients,
      fabrics,
    });
    assert.equal(tailorAnalytics.financials, undefined);
    assert.equal(tailorAnalytics.operations.recentActiveOrdersSample[0]?.totalPrice, undefined);
  });
});

describe('Men’s Pants Cuts, Tailoring Options & Measurements Persistence', () => {
  it('defines all 7 canonical men’s pants cuts with 4-zone fit profiles and preserves legacy ID compatibility', () => {
    const expectedIds = [
      'slim_fit',
      'regular_fit',
      'straight_fit',
      'tapered_fit',
      'wide_fit',
    ] as const;

    assert.deepEqual(
      PANTS_CUT_STYLES.map((c) => c.id),
      expectedIds
    );

    assert.deepEqual(
      PANTS_RISE_STYLES.map((r) => r.id),
      ['low_rise', 'mid_rise', 'high_rise']
    );
    assert.deepEqual(
      PANTS_PLEAT_STYLES.map((p) => p.id),
      ['no_pleats', 'single_pleat', 'double_pleats']
    );
    assert.deepEqual(
      PANTS_POCKET_STYLES.map((p) => p.id),
      ['slant_side', 'straight_besom', 'back_plain', 'back_buttoned', 'side_cargo']
    );
    assert.deepEqual(
      PANTS_HEM_STYLES.map((h) => h.id),
      ['plain_hem', 'turn_up_cuff', 'cropped_hem', 'elastic_hem']
    );
    assert.deepEqual(
      PANTS_CREASE_STYLES.map((c) => c.id),
      ['no_crease', 'front_crease']
    );
    assert.deepEqual(
      PANTS_CLOSURE_STYLES.map((c) => c.id),
      ['zip_button', 'button_fly']
    );

    for (const id of expectedIds) {
      const opt = getPantsCutOption(id);
      assert.equal(opt.id, id);
      assert.ok(opt.shortName.length > 0);
      assert.ok(opt.englishName.length > 0);
      assert.ok(opt.fitProfile.waist && opt.fitProfile.thigh && opt.fitProfile.knee && opt.fitProfile.hem);

      const normalized = normalizePantsDesign({ cutStyle: id });
      assert.equal(normalized.cutStyle, id);
      assert.equal(normalized.cutName, opt.label);
    }

    assert.equal(resolveCanonicalPantsCutId('classic_straight'), 'regular_fit');
    assert.equal(resolveCanonicalPantsCutId('classic_fit'), 'regular_fit');
    assert.equal(resolveCanonicalPantsCutId('formal_fit'), 'regular_fit');
    assert.equal(resolveCanonicalPantsCutId('tailored_slim'), 'slim_fit');
    assert.equal(resolveCanonicalPantsCutId('italian_fit'), 'slim_fit');
    assert.equal(resolveCanonicalPantsCutId('relaxed_fit'), 'wide_fit');
    assert.equal(resolveCanonicalPantsCutId('relaxed_comfort'), 'wide_fit');

    const legacyNorm = normalizePantsDesign({ cutStyle: 'tailored_slim' });
    assert.equal(legacyNorm.cutStyle, 'tailored_slim');
    assert.equal(resolveCanonicalPantsCutId(legacyNorm.cutStyle), 'slim_fit');
  });

  it('includes all required measurement fields and persists all 7 pants tailoring sections cleanly', () => {
    const fieldKeys = PANTS_MEASUREMENT_FIELDS.map((f) => f.key);
    for (const req of ['waist', 'thigh', 'knee', 'hemWidth', 'length', 'hips'] as const) {
      assert.ok(fieldKeys.includes(req), `Missing measurement field: ${req}`);
    }

    const pantsDesign = normalizePantsDesign({
      cutStyle: 'tapered_fit',
      riseStyle: 'high_rise',
      pleatStyle: 'double_pleats',
      pocketStyle: 'back_buttoned',
      hemStyle: 'cropped_hem',
      creaseStyle: 'front_crease',
      closureStyle: 'button_fly',
      fabricType: 'wool_suiting',
      fabricColor: '#1B2D48',
    });
    assert.equal(pantsDesign.cutStyle, 'tapered_fit');
    assert.equal(pantsDesign.riseStyle, 'high_rise');
    assert.equal(pantsDesign.pleatStyle, 'double_pleats');
    assert.equal(pantsDesign.pocketStyle, 'back_buttoned');
    assert.equal(pantsDesign.hemStyle, 'cropped_hem');
    assert.equal(pantsDesign.creaseStyle, 'front_crease');
    assert.equal(pantsDesign.closureStyle, 'button_fly');

    const clientMeas = {
      unit: 'cm' as const,
      waist: 88,
      hips: 105,
      thigh: 62,
      knee: 44,
      length: 103,
      hemWidth: 18.5,
      notes: 'تضييق تدريجي مريح عند الكاحل',
    };

    const client: Client = {
      id: 'cli-pants-7',
      workshopId: SHOP_ID,
      name: 'فيصل الشمري',
      phone: '0554443322',
      category: 'pants',
      measurements: { unit: 'cm', category: 'pants' },
      createdAt: '2026-12-08',
      pantsMeasurements: clientMeas,
    };
    saveStoredClients([client]);

    const order: Order = {
      id: 'ord-pants-7',
      workshopId: SHOP_ID,
      orderNumber: 'PN-26-7711',
      clientId: client.id,
      clientName: client.name,
      clientPhone: client.phone,
      type: 'pants',
      category: 'pants',
      garmentType: 'بنطال',
      fabricDetails: 'صوف رسمي فاخر — كحلي رسمي',
      fabricMeters: 1.5,
      totalPrice: 260,
      deposit: 100,
      remainingPrice: 160,
      status: 'received',
      receivedDate: '2026-12-08',
      deliveryDate: '2026-12-12',
      isUrgent: false,
      pantsDetails: pantsDesign,
      pantsMeasurements: clientMeas,
    };
    saveStoredOrders([order]);

    const savedClient = getStoredClients().find((c) => c.id === client.id);
    const savedOrder = getStoredOrders().find((o) => o.id === order.id);

    assert.ok(savedClient?.pantsMeasurements);
    assert.equal(savedClient?.pantsMeasurements?.thigh, 62);
    assert.equal(savedClient?.pantsMeasurements?.hemWidth, 18.5);
    assert.ok(savedOrder);
    assert.equal(isPantsOrder(savedOrder), true);
    assert.equal(savedOrder?.pantsDetails?.cutStyle, 'tapered_fit');
    assert.equal(savedOrder?.pantsDetails?.riseStyle, 'high_rise');
    assert.equal(savedOrder?.pantsDetails?.pleatStyle, 'double_pleats');
    assert.equal(savedOrder?.pantsDetails?.pocketStyle, 'back_buttoned');
    assert.equal(savedOrder?.pantsDetails?.hemStyle, 'cropped_hem');
    assert.equal(savedOrder?.pantsDetails?.creaseStyle, 'front_crease');
    assert.equal(savedOrder?.pantsDetails?.closureStyle, 'button_fly');
    assert.equal(savedOrder?.pantsMeasurements?.knee, 44);
    assert.equal(savedOrder?.pantsMeasurements?.length, 103);

    const payload = buildPublicOrderTrackingPayload(savedOrder!, {
      id: SHOP_ID,
      name: 'مشغل النخبة',
    } as any);
    assert.equal(payload.pantsDetails?.cutStyle, 'tapered_fit');
    assert.equal(payload.pantsDetails?.riseStyle, 'high_rise');
    assert.equal(payload.pantsDetails?.pleatStyle, 'double_pleats');
    assert.equal(payload.pantsDetails?.pocketStyle, 'back_buttoned');
    assert.equal(payload.pantsDetails?.hemStyle, 'cropped_hem');
    assert.equal(payload.pantsDetails?.creaseStyle, 'front_crease');
    assert.equal(payload.pantsDetails?.closureStyle, 'button_fly');
  });
});

describe('Inventory Insights, Yield, Valuation & CSV Export', () => {
  it('computes garment cutting yield with narrow-width allowance, valuation, and reorder suggestions', () => {
    const standardFab: InventoryFabric = {
      id: 'fab-std',
      workshopId: SHOP_ID,
      name: 'تيوبو ياباني فاخر',
      skuCode: 'TYB-01',
      supplierName: 'مؤسسة النسيج',
      originCountry: 'اليابان',
      composition: 'بوليستر معالج 100%',
      season: 'summer',
      fabricWidthCm: 150,
      category: 'أقمشة صيفية',
      color: 'أبيض طبيعي',
      colorHex: '#FAF9F6',
      quantity: 35,
      unit: 'meter',
      minAlertThreshold: 10,
      purchasePrice: 40,
      sellingPrice: 65,
      createdAt: '2026-12-01',
      updatedAt: '2026-12-08',
    };

    const stdYield = getFabricCuttingYield(standardFab);
    assert.equal(stdYield.isNarrowWidth, false);
    assert.equal(stdYield.items.find((i) => i.id === 'thobe')?.count, 10);
    assert.equal(stdYield.items.find((i) => i.id === 'pants')?.count, 23);

    const narrowYield = getFabricCuttingYield({
      quantity: 35,
      unit: 'meter',
      fabricWidthCm: 112,
    });
    assert.equal(narrowYield.isNarrowWidth, true);
    assert.ok((narrowYield.items.find((i) => i.id === 'thobe')?.count ?? 0) < 10);

    const val = getFabricValuation(standardFab);
    assert.equal(val.costTotal, 1400);
    assert.equal(val.retailTotal, 2275);
    assert.equal(val.unitProfit, 25);
    assert.equal(val.marginPct, 38);

    const okReorder = getFabricReorderSuggestion(standardFab);
    assert.equal(okReorder.needsReorder, false);

    const lowReorder = getFabricReorderSuggestion({
      quantity: 4,
      minAlertThreshold: 10,
      purchasePrice: 40,
    });
    assert.equal(lowReorder.needsReorder, true);
    assert.equal(lowReorder.targetStock, 30);
    assert.equal(lowReorder.suggestedAddQty, 26);
    assert.equal(lowReorder.estimatedCost, 1040);
  });

  it('indexes linked direct and suit-subpiece orders and exports formula-safe CSV', () => {
    const fab: InventoryFabric = {
      id: 'fab-wool',
      workshopId: SHOP_ID,
      name: '=SUM(1,2) صوف إنجليزي',
      skuCode: 'WL-99',
      supplierName: '@EvilSupplier',
      originCountry: 'إنجلترا',
      composition: 'صوف 100%',
      season: 'winter',
      fabricWidthCm: 150,
      category: 'صوف إنجليزي',
      color: 'كحلي',
      colorHex: '#1E3A8A',
      quantity: 12,
      unit: 'meter',
      minAlertThreshold: 5,
      purchasePrice: 90,
      sellingPrice: 150,
      createdAt: '2026-12-01',
      updatedAt: '2026-12-08',
    };

    const suit = normalizeSuitOrderDetails(createDefaultSuitOrderDetails({ hasVest: false }));
    suit.jacket.fabricSource = 'inventory';
    suit.jacket.inventoryFabricId = fab.id;
    suit.jacket.fabricMeters = 2.2;
    suit.pants.fabricSource = 'inventory';
    suit.pants.inventoryFabricId = fab.id;
    suit.pants.fabricMeters = 1.4;

    const orders: Order[] = [
      {
        id: 'o-direct',
        workshopId: SHOP_ID,
        orderNumber: 'PN-11',
        clientId: 'c1',
        clientName: 'ماجد',
        clientPhone: '050',
        type: 'pants',
        category: 'pants',
        garmentType: 'بنطال',
        fabricSource: 'inventory',
        inventoryFabricId: fab.id,
        inventoryUsedQuantity: 1.5,
        fabricDetails: 'صوف كحلي',
        totalPrice: 250,
        deposit: 100,
        remainingPrice: 150,
        status: 'delivered',
        receivedDate: '2026-12-05',
        deliveryDate: '2026-12-07',
        isUrgent: false,
      },
      {
        id: 'o-suit-sub',
        workshopId: SHOP_ID,
        orderNumber: 'SU-22',
        clientId: 'c2',
        clientName: 'خالد',
        clientPhone: '050',
        type: 'suit',
        category: 'suit',
        garmentType: 'بدلة',
        fabricDetails: 'بدلة صوف',
        totalPrice: 1200,
        deposit: 400,
        remainingPrice: 800,
        status: 'sewing',
        receivedDate: '2026-12-06',
        deliveryDate: '2026-12-10',
        isUrgent: false,
        suitDetails: suit,
      },
      {
        id: 'o-cancelled',
        workshopId: SHOP_ID,
        orderNumber: 'PN-99',
        clientId: 'c3',
        clientName: 'سالم',
        clientPhone: '050',
        type: 'pants',
        category: 'pants',
        garmentType: 'بنطال',
        fabricSource: 'inventory',
        inventoryFabricId: fab.id,
        inventoryUsedQuantity: 2,
        fabricDetails: 'ملغي',
        totalPrice: 250,
        deposit: 0,
        remainingPrice: 0,
        status: 'cancelled',
        receivedDate: '2026-12-04',
        deliveryDate: '2026-12-06',
        isUrgent: false,
      },
    ];

    const usageIndex = buildFabricUsageIndex([fab], orders, []);
    const stats = usageIndex.get(fab.id);
    assert.ok(stats);
    assert.equal(stats.totalOrdersCount, 2);
    assert.equal(stats.activeOrdersCount, 1);
    assert.equal(stats.deliveredOrdersCount, 1);
    assert.equal(stats.totalOrdersConsumedQty, 5.1);

    const csv = buildInventoryCsvContent({
      fabrics: [fab],
      usageIndex,
      currencySymbol: 'ر.س',
    });
    assert.ok(csv.startsWith('\uFEFF'));
    assert.match(csv, /"'=SUM\(1,2\) صوف إنجليزي"/);
    assert.match(csv, /"'@EvilSupplier"/);
    assert.match(csv, /"WL-99"/);
  });

  it('tracks recentMovements chronologically, computes offcut advice, season/supplier breakdowns, and escapes bolt tag SVG', () => {
    const nowIso = '2026-12-09T10:00:00.000Z';
    const fabrics: InventoryFabric[] = [
      {
        id: 'fab-s-1',
        workshopId: SHOP_ID,
        skuCode: 'SM-101',
        name: 'سميراميس ياباني',
        category: 'ياباني',
        season: 'summer',
        originCountry: 'اليابان',
        composition: 'بوليستر معالج',
        fabricWidthCm: 145,
        color: 'أبيض',
        colorHex: '#FAF8F3',
        colors: [
          { id: 'col-1', name: 'أبيض', colorHex: '#FAF8F3', quantity: 12 },
          { id: 'col-2', name: 'كريمي', colorHex: '#F2E7D0', quantity: 8 },
        ],
        quantity: 20,
        unit: 'meter',
        minAlertThreshold: 5,
        purchasePrice: 40,
        sellingPrice: 70,
        supplierName: 'النسيج الذهبي',
        location: 'رف أ-1',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'fab-w-1',
        workshopId: SHOP_ID,
        skuCode: 'WN-202',
        name: 'صوف إنجليزي',
        category: 'أصواف',
        season: 'winter',
        originCountry: 'إنجلترا',
        composition: 'صوف 100%',
        fabricWidthCm: 120,
        color: 'كحلي',
        colorHex: '#1B2E46',
        quantity: 4,
        unit: 'yard',
        minAlertThreshold: 5,
        purchasePrice: 100,
        sellingPrice: 160,
        supplierName: 'النسيج الذهبي',
        location: 'رف ب-2',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    const movementsNewestFirst: ThobeStockMovement[] = Array.from({ length: 10 }, (_, idx) => ({
      id: `mov-${idx}`,
      fabricId: 'fab-s-1',
      fabricName: 'سميراميس ياباني',
      workshopId: SHOP_ID,
      type: idx % 2 === 0 ? 'order_consumption' : 'in',
      quantity: idx % 2 === 0 ? -3.5 : 5,
      quantityBefore: 10,
      quantityAfter: idx % 2 === 0 ? 6.5 : 15,
      unit: 'meter',
      date: `2026-12-${String(20 - idx).padStart(2, '0')}T10:00:00.000Z`,
      reason: idx % 2 === 0 ? 'قص طلب' : 'توريد',
      performedBy: 'محمد السالم',
    }));

    const usageIndex = buildFabricUsageIndex(fabrics, [], movementsNewestFirst);
    const stats = usageIndex.get('fab-s-1');
    assert.ok(stats);
    assert.equal(stats.totalMovementsCount, 10);
    assert.equal(stats.recentMovements.length, 8);
    // Chronological order inside recentMovements (oldest of the latest 8 first)
    assert.equal(stats.recentMovements[0].id, 'mov-7');
    assert.equal(stats.recentMovements[7].id, 'mov-0');

    // Offcut recommendations (standard vs narrow width)
    const zeroLeft = getOffcutRecommendation(0.02, 145);
    assert.equal(zeroLeft.leftoverMeters, 0);
    assert.equal(zeroLeft.isRemnant, false);

    const normalOffcut = getOffcutRecommendation(2.1, 145);
    assert.equal(normalOffcut.isRemnant, false);
    assert.ok(normalOffcut.fittingGarments.some((g) => g.id === 'shirt' && g.count === 1));

    const narrowOffcut = getOffcutRecommendation(2.1, 120);
    // Narrow width multiplies shirt 2.0m * 1.15 = 2.3m, so 2.1m cannot fit shirt, fits pants (1.5*1.15=1.725m)
    assert.equal(narrowOffcut.fittingGarments.some((g) => g.id === 'shirt'), false);
    assert.ok(narrowOffcut.fittingGarments.some((g) => g.id === 'pants' && g.count === 1));

    const collarRemnant = getOffcutRecommendation(0.9, 145);
    assert.equal(collarRemnant.isRemnant, true);
    assert.match(collarRemnant.canCutLabel, /للياقات/);

    // Season & Supplier breakdowns
    const seasons = buildSeasonBreakdown(fabrics);
    assert.equal(seasons.length, 2);
    assert.equal(seasons[0].season, 'summer');
    assert.equal(seasons[0].sharePct, 50);
    assert.equal(seasons[1].season, 'winter');
    assert.equal(seasons[1].totalMeters, 3.66); // 4 yards * 0.9144 rounded

    const suppliers = buildSupplierSummary(fabrics);
    assert.equal(suppliers.length, 1);
    assert.equal(suppliers[0].supplierName, 'النسيج الذهبي');
    assert.equal(suppliers[0].count, 2);
    assert.equal(suppliers[0].lowCount, 1);
    assert.equal(suppliers[0].costValue, 20 * 40 + 4 * 100);

    // Bolt hang-tag SVG XML escaping & metadata
    const svg = buildFabricBoltTagSvg({
      fabric: {
        ...fabrics[0],
        name: 'كتان <فاخر> & قطن',
      },
      workshopName: 'مشغل "النخبة"',
      currencySymbol: 'ر.س',
    });
    assert.ok(svg.startsWith('<?xml version="1.0"'));
    assert.match(svg, /كتان &lt;فاخر&gt; &amp; قطن/);
    assert.match(svg, /مشغل &quot;النخبة&quot;/);
    assert.match(svg, /#SM-101/);
    assert.match(svg, /fill="#FAF8F3"/);
    assert.match(svg, /fill="#F2E7D0"/);
  });
});

describe('Offline Sync Queues & WhatsApp Outbox', () => {
  it('queues order tracking upserts and deletes when offline/unsynced without duplicating tokens', async () => {
    const order: Order = {
      id: 'ord-off-1',
      workshopId: SHOP_ID,
      orderNumber: 'TH-901',
      trackingToken: 'trk_offline_test_token_001',
      clientId: 'c-off-1',
      clientName: 'عبدالله',
      clientPhone: '0551234567',
      type: 'thobe',
      category: 'thobe',
      garmentType: 'ثوب كلاسيكي',
      fabricDetails: 'تيوبو أبيض',
      totalPrice: 320,
      deposit: 120,
      remainingPrice: 200,
      status: 'cutting',
      receivedDate: '2026-12-08',
      deliveryDate: '2026-12-12',
      isUrgent: false,
    };

    assert.equal(getPendingTrackingSyncCount(), 0);
    await syncSingleOrderTrackingToServer(order, { id: SHOP_ID, name: 'مشغل النخبة' } as TailorShop);
    assert.equal(getPendingTrackingSyncCount(), 1);

    // Repeating same token deduplicates rather than creating duplicate entries
    await syncSingleOrderTrackingToServer(
      { ...order, status: 'ready' },
      { id: SHOP_ID, name: 'مشغل النخبة' } as TailorShop
    );
    assert.equal(getPendingTrackingSyncCount(), 1);

    // Deleting the same tracking token replaces the pending upsert with a delete item
    await deleteOrderTrackingOnServer(SHOP_ID, 'trk_offline_test_token_001');
    assert.equal(getPendingTrackingSyncCount(), 1);
  });

  it('queues workshop profile display updates offline keyed by shop id', async () => {
    assert.equal(getPendingProfileSyncCount(), 0);
    const shop: TailorShop = {
      id: SHOP_ID,
      name: 'مشغل النخبة المحدّث',
      phone: '0559998887',
      whatsapp: '966559998887',
      city: 'الرياض',
    } as TailorShop;

    await syncWorkshopProfileDisplayToServer(shop);
    assert.equal(getPendingProfileSyncCount(), 1);

    // Updating the same shop keeps a single latest queued entry
    await syncWorkshopProfileDisplayToServer({ ...shop, city: 'جدة' });
    assert.equal(getPendingProfileSyncCount(), 1);
  });

  it('saves, lists, removes, and clears offline WhatsApp outbox messages', () => {
    assert.equal(getPendingWhatsAppMessages(SHOP_ID).length, 0);

    const saved = savePendingWhatsAppMessage({
      orderId: 'ord-wa-1',
      orderNumber: 'TH-777',
      clientName: 'خالد المطيري',
      clientPhone: '0501112233',
      message: 'طلبكم جاهز للاستلام',
      templateLabel: 'جاهز للاستلام',
      workshopId: SHOP_ID,
    });

    assert.ok(saved.id.startsWith('pending_'));
    const list = getPendingWhatsAppMessages(SHOP_ID);
    assert.equal(list.length, 1);
    assert.equal(list[0].orderNumber, 'TH-777');

    removePendingWhatsAppMessage(saved.id);
    assert.equal(getPendingWhatsAppMessages(SHOP_ID).length, 0);

    savePendingWhatsAppMessage({
      clientName: 'فهد',
      clientPhone: '0504445566',
      message: 'إشعار تجربة',
      workshopId: SHOP_ID,
    });
    assert.equal(getPendingWhatsAppMessages(SHOP_ID).length, 1);
    clearPendingWhatsAppMessages();
    assert.equal(getPendingWhatsAppMessages(SHOP_ID).length, 0);
  });
});

describe('Admin Cross-Device Fail-Closed Bootstrap Security', () => {
  it('rolls back local admin vault cleanly via clearOfflineAdminVault', async () => {
    await cacheAdminGateOfflineVerifier('SecretPass99');
    assert.equal(hasAnyOfflineAdminConfigured(), true);
    clearOfflineAdminVault();
    assert.equal(hasAnyOfflineAdminConfigured(), false);
  });

  it('never opens first-time admin setup or allows local-only claim when offline', async () => {
    const origNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: false },
    });
    try {
      const status = await fetchAdminBootstrapStatus();
      assert.equal(status.needsSetup, false);
      assert.equal(status.cloudCheckFailed, true);

      const claimRes = await claimAdminBootstrap({ masterPassword: 'TestPassword123' });
      assert.equal(claimRes.success, false);
      assert.equal(hasAnyOfflineAdminConfigured(), false);
    } finally {
      if (origNavDesc) {
        Object.defineProperty(globalThis, 'navigator', origNavDesc);
      } else {
        delete (globalThis as any).navigator;
      }
    }
  });

  it('unlocks portal gate in-memory for cloud/offline biometric admin sessions without trusting sessionStorage forgery', () => {
    clearAdminSession();
    lockPortalGate();

    // Forged sessionStorage flag must NEVER unlock the gate or offline admin session
    sessionStorage.setItem('ghorzah_ss_offline_admin_active', '1');
    assert.equal(hasOfflineAdminSessionFlag(), false);
    assert.equal(isPortalGateUnlocked(), false);
    assert.equal(isAdminAuthenticated(), false);

    // Genuine verified offline/cloud-vault session (e.g. WebAuthn passkey or PBKDF2 login) unlocks gate strictly in memory
    setOfflineVerifiedAdminSession({
      role: 'SUPER_ADMIN',
      adminId: 'admin-super-primary',
    });
    setAdminAuthenticated(true, 'SUPER_ADMIN');
    assert.equal(isOfflineAdminSessionActive(), true);
    assert.equal(isAdminAuthenticated(), true);
    assert.equal(isPortalGateUnlocked(), true);
    assert.equal(sessionStorage.getItem('ghorzah_ss_offline_admin_active'), null);

    // Clearing or locking re-locks immediately
    clearAdminSession();
    assert.equal(isPortalGateUnlocked(), false);
    assert.equal(isAdminAuthenticated(), false);
    assert.equal(isOfflineAdminSessionActive(), false);
  });
});

describe('Luxury Report Export Engine (A4 Editorial & Excel-Native RTL)', () => {
  it('renders luxury A4 HTML with garment breakdown, status badges, and grand totals footers', async () => {
    const { buildFormalReportHtml } = await import('../src/utils/reportPrintAndExport.ts');
    const sampleOrder: any = {
      id: 'ord-rpt-1',
      orderNumber: '9001',
      clientId: 'cl-1',
      clientName: 'خالد المنصور',
      clientPhone: '0551234567',
      garmentType: 'ثوب شتوي',
      status: 'ready',
      receivedDate: '2026-03-01',
      deliveryDate: '2026-03-10',
      price: 450,
      deposit: 200,
      paidAmount: 200,
      remainingAmount: 250,
      paymentMethod: 'card',
      payments: [
        {
          id: 'pay-1',
          voucherNumber: 'REC-9001-01',
          amount: 200,
          date: '2026-03-01',
          paymentMethod: 'card',
          receiverName: 'المحاسب',
          note: 'عربون مقدم',
        },
      ],
    };

    const html = buildFormalReportHtml({
      shop: { id: 'shop-1', name: 'دار غُرزة الملكية', city: 'الرياض', phone: '0500000000' } as any,
      workshopType: 'thobe',
      reportTitle: 'التقرير المالي الشهري',
      periodLabel: 'مارس 2026',
      orders: [sampleOrder],
      expenses: [
        {
          id: 'exp-1',
          shopId: 'shop-1',
          title: 'شراء أزرار فاخرة',
          category: 'materials',
          paymentMethod: 'cash',
          amount: 80,
          date: '2026-03-02',
          createdAt: '2026-03-02',
        } as any,
      ],
    });

    assert.ok(html.includes('royal-header'), 'should use luxury royal header banner');
    assert.ok(html.includes('توزيع الطلبات حسب نوع التفصيل'), 'should include garment demand breakdown section');
    assert.ok(html.includes('<tfoot>'), 'should render grand totals footer rows');
    assert.ok(html.includes('الإجمالي المعتمد'), 'should label orders grand total row');
    assert.ok(html.includes('badge-emerald'), 'should render semantic status badges');
    assert.ok(html.includes('دار غُرزة الملكية'), 'should embed shop name');
  });

  it('renders Excel-native RTL workbook with mso-number-format, totals, and spreadsheet formula neutralization', async () => {
    const { buildFormalReportHtml } = await import('../src/utils/reportPrintAndExport.ts');
    const maliciousOrder: any = {
      id: 'ord-rpt-2',
      orderNumber: '9002',
      clientId: 'cl-2',
      clientName: '=CMD|"/C calc"!A0',
      clientPhone: '0559999999',
      garmentType: 'ثوب صيفي',
      status: 'delivered',
      receivedDate: '2026-03-05',
      deliveryDate: '2026-03-12',
      price: 300,
      deposit: 300,
      paidAmount: 300,
      remainingAmount: 0,
      paymentMethod: 'transfer',
    };

    const excelHtml = buildFormalReportHtml(
      {
        shop: { id: 'shop-1', name: 'مشغل الأصالة' } as any,
        workshopType: 'thobe',
        reportTitle: 'تقرير إكسل',
        periodLabel: 'الكل',
        orders: [maliciousOrder],
      },
      true
    );

    assert.ok(excelHtml.includes('<x:DisplayRightToLeft/>'), 'should enable native Excel RTL layout');
    assert.ok(excelHtml.includes('mso-number-format'), 'should declare Excel accounting numeric formats');
    assert.ok(excelHtml.includes('total-row'), 'should include bold Excel grand-total rows');
    assert.ok(excelHtml.includes('&#39;=CMD|'), 'should neutralize leading formula injection in Excel mode');
  });
});



