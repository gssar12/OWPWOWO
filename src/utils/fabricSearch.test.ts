import test from 'node:test';
import assert from 'node:assert/strict';
import type { InventoryFabric } from '../types';
import {
  isTextileSearchQuery,
  matchFabricQuery,
  searchFabricsForPalette,
} from './fabricSearch';

const SAMPLE_FABRICS: InventoryFabric[] = [
  {
    id: 'fab-1',
    workshopId: 'shop-demo-1',
    name: 'سميراميس ياباني فاخر',
    category: 'سميراميس',
    skuCode: 'SMR-JP-101',
    supplierName: 'مؤسسة نسيج الخليج',
    originCountry: 'اليابان',
    composition: 'بوليستر معالج ربع واقف',
    season: 'summer',
    fabricWidthCm: 150,
    color: 'أبيض طبيعي',
    colorHex: '#FAF9F6',
    quantity: 45.0,
    unit: 'meter',
    purchasePrice: 20,
    sellingPrice: 32,
    minAlertThreshold: 8,
    location: 'الرف A-1',
    notes: 'قماش ربع واقف بارد، مناسب للثياب الرسمية واليومية',
    createdAt: '2026-09-01',
    updatedAt: '2026-09-20',
  },
  {
    id: 'fab-2',
    workshopId: 'shop-demo-1',
    name: 'تيبو ياباني أصلي',
    category: 'أقمشة صيفية',
    skuCode: 'TPO-JP-204',
    supplierName: 'دار الأقمشة اليابانية',
    originCountry: 'اليابان · تويوبو',
    composition: 'بوليستر فاخر نصف واقف',
    season: 'all_season',
    fabricWidthCm: 150,
    color: 'سكري فاتح',
    colorHex: '#FDFBF7',
    quantity: 32.5,
    unit: 'meter',
    purchasePrice: 24,
    sellingPrice: 38,
    minAlertThreshold: 7,
    location: 'الرف A-2',
    notes: 'قماش رسمي فاخر نصف واقف عالي الجودة',
    createdAt: '2026-09-01',
    updatedAt: '2026-09-18',
  },
  {
    id: 'fab-5',
    workshopId: 'shop-demo-1',
    name: 'سلك كوري ممتاز',
    category: 'مخلوط سلك',
    skuCode: 'SLK-KR-118',
    supplierName: 'شركة الشرق للأقمشة',
    originCountry: 'كوريا الجنوبية',
    composition: 'سلك مخلوط بارد',
    season: 'summer',
    fabricWidthCm: 148,
    color: 'كريمي هادئ',
    colorHex: '#FFFDF0',
    quantity: 26.0,
    unit: 'meter',
    purchasePrice: 18,
    sellingPrice: 29,
    minAlertThreshold: 5,
    location: 'الرف A-3',
    notes: 'بارد وخفيف جداً ذو مسامية عالية',
    createdAt: '2026-09-10',
    updatedAt: '2026-09-21',
  },
];

test('isTextileSearchQuery identifies generic textile trigger words accurately', () => {
  assert.equal(isTextileSearchQuery('قماش'), true);
  assert.equal(isTextileSearchQuery('أقمشة'), true);
  assert.equal(isTextileSearchQuery('اقمشة صيفية'), true);
  assert.equal(isTextileSearchQuery('طاقات'), true);
  assert.equal(isTextileSearchQuery('خامة'), true);
  assert.equal(isTextileSearchQuery('سميراميس'), true);
  assert.equal(isTextileSearchQuery('تويوبو'), true);
  assert.equal(isTextileSearchQuery('سلك'), true);
  assert.equal(isTextileSearchQuery('محمد'), false);
  assert.equal(isTextileSearchQuery('0501234567'), false);
});

test('matchFabricQuery matches generic textile query "قماش" for all fabrics in inventory', () => {
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[0], 'قماش'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[1], 'أقمشة'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[2], 'طاقات الأقمشة'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[0], 'مخزون الأقمشة'), true);
});

test('matchFabricQuery matches compound textile query like "قماش سميراميس"', () => {
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[0], 'قماش سميراميس'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[1], 'قماش سميراميس'), false);
});

test('matchFabricQuery matches Arabic feminine adjective stems like "أقمشة يابانية"', () => {
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[0], 'أقمشة يابانية'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[1], 'أقمشة يابانية'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[2], 'أقمشة يابانية'), false);
});

test('matchFabricQuery matches seasonal keywords like "أقمشة صيفية"', () => {
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[0], 'أقمشة صيفية'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[1], 'أقمشة صيفية'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[2], 'أقمشة صيفية'), true);
});

test('matchFabricQuery matches location and SKU codes', () => {
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[0], 'A-1'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[0], 'SMR-JP-101'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[1], 'A-2'), true);
  assert.equal(matchFabricQuery(SAMPLE_FABRICS[2], 'SLK-KR-118'), true);
});

test('searchFabricsForPalette returns sorted fabrics and respects limit', () => {
  const allTextile = searchFabricsForPalette(SAMPLE_FABRICS, 'قماش', 2);
  assert.equal(allTextile.length, 2);

  const exactBrand = searchFabricsForPalette(SAMPLE_FABRICS, 'سميراميس');
  assert.equal(exactBrand.length, 1);
  assert.equal(exactBrand[0].name, 'سميراميس ياباني فاخر');

  const koreanSilk = searchFabricsForPalette(SAMPLE_FABRICS, 'قماش سلك كوري');
  assert.equal(koreanSilk.length, 1);
  assert.equal(koreanSilk[0].name, 'سلك كوري ممتاز');
});
