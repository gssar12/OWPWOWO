import type { TailorShop } from '../types';

export const STRESS_WORKSHOP_ID = 'shop-stress-test';
export const STRESS_WORKSHOP_USERNAME = 'stress_tailor';

export const STRESS_TEST_SHOP: TailorShop = {
  id: STRESS_WORKSHOP_ID,
  name: 'مشغل الضغط العالي للاختبار (سحب وحمل مكثف)',
  ownerName: 'سلمان بن فهد العتيبي (اختبار القدرة)',
  username: STRESS_WORKSHOP_USERNAME,
  subscriptionPeriod: 'yearly',
  planName: 'باقة الفروع والمصانع',
  planDurationDays: 365,
  tagline: 'بيئة اختبار تحمل النظام تحت مئات الطلبات والعملاء العشوائيين',
  commercialReg: '1010998877',
  taxNumber: '300998877600003',
  city: 'الرياض',
  address: 'طريق الملك فهد - برج الاختبار التقني',
  phone: '0559900112',
  whatsapp: '0559900112',
  workshopType: 'thobe',
  businessType: 'all',
  planId: 'enterprise',
  subscriptionStartDate: new Date().toISOString().slice(0, 10),
  subscriptionEndDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  isTrial: false,
  autoRenew: true,
  isActive: true,
  maxStaffAllowed: 50,
  maxOrdersMonthly: 'unlimited',
  featuresEnabled: {
    fabricCalculator: true,
    tailorGuide: true,
    thobeCustomizer: true,
    whatsappAlerts: true,
    dataExport: true,
    staffManagement: true,
  },
  availableProductTypes: {
    thobe: true,
    yalak: true,
    shirt: true,
    pants: true,
    suit: true,
  },
  adminNotes: 'مشغل مخصص لاختبار قدرة النظام تحت الضغط العالي (مئات الطلبات والعملاء العشوائية).',
};
