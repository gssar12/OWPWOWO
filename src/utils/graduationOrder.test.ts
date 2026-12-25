import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGraduationMembers,
  duplicateGraduationMember,
  extractSizeFromString,
  getGraduationSafeStartDate,
  getSuggestedGraduationDeliveryDate,
  isDeliveryAfterCeremony,
  normalizeSizeToken,
  parseWhatsAppGraduationList,
} from './graduationOrder';
import { GraduationMember } from '../types';

test('duplicateGraduationMember clones member size, notes, and specs next to source with clean name by default', () => {
  const members: GraduationMember[] = [
    { id: 'gm-1', name: 'أحمد بن فهد الراجحي', sizeOrHeight: '58', notes: 'كم كلاسيك، طول 145' },
    { id: 'gm-2', name: 'خالد المنصور', sizeOrHeight: '54', notes: 'بدون جيب' },
  ];

  let idCounter = 100;
  const next = duplicateGraduationMember(members, 'gm-1', () => `gm-${++idCounter}`);

  assert.equal(next.length, 3);
  // Source is at index 0
  assert.equal(next[0].id, 'gm-1');
  assert.equal(next[0].name, 'أحمد بن فهد الراجحي');

  // Duplicated member is inserted at index 1 with clean name for immediate typing and no duplicate alert
  assert.equal(next[1].id, 'gm-101');
  assert.equal(next[1].name, '');
  assert.equal(next[1].sizeOrHeight, '58');
  assert.equal(next[1].notes, 'كم كلاسيك، طول 145');

  // Next original member is shifted to index 2
  assert.equal(next[2].id, 'gm-2');
  assert.equal(next[2].name, 'خالد المنصور');
  assert.equal(next[2].sizeOrHeight, '54');
});

test('duplicateGraduationMember supports preserving name when clearName is false', () => {
  const members: GraduationMember[] = [
    { id: 'gm-1', name: 'سلطان العتيبي', sizeOrHeight: '56', notes: 'كم ملكي' },
  ];
  const next = duplicateGraduationMember(members, 'gm-1', () => 'gm-clone-1', { clearName: false });
  assert.equal(next.length, 2);
  assert.equal(next[1].name, 'سلطان العتيبي');
  assert.equal(next[1].sizeOrHeight, '56');
});

test('duplicateGraduationMember gracefully returns same list if target key is missing', () => {
  const members: GraduationMember[] = [
    { id: 'gm-1', name: 'سلطان العتيبي', sizeOrHeight: '56', notes: '' },
  ];
  const next = duplicateGraduationMember(members, 'non-existent-id');
  assert.equal(next.length, 1);
  assert.equal(next[0].name, 'سلطان العتيبي');
});

test('duplicateGraduationMember preserves capSize and quantity when present', () => {
  const members: GraduationMember[] = [
    {
      id: 'gm-1',
      name: 'عبدالرحمن الشمري',
      sizeOrHeight: 'XL',
      notes: 'تطريز ذهبي خاص',
      capSize: '58 سم',
      quantity: 1,
    },
  ];
  const next = duplicateGraduationMember(members, 'gm-1', () => 'gm-clone-1');
  assert.equal(next.length, 2);
  assert.equal(next[1].id, 'gm-clone-1');
  assert.equal(next[1].name, '');
  assert.equal(next[1].sizeOrHeight, 'XL');
  assert.equal(next[1].notes, 'تطريز ذهبي خاص');
  assert.equal(next[1].capSize, '58 سم');
});

test('analyzeGraduationMembers reports correct counts and sizes with duplicated entries', () => {
  const members: GraduationMember[] = [
    { id: 'gm-1', name: 'طالب 1', sizeOrHeight: '56', notes: 'ملاحظة' },
    { id: 'gm-2', name: 'طالب 2', sizeOrHeight: '56', notes: 'ملاحظة' },
    { id: 'gm-3', name: '', sizeOrHeight: '58' },
  ];
  const analysis = analyzeGraduationMembers(members);
  assert.equal(analysis.completedCount, 2);
  assert.equal(analysis.sizeEntries.find((s) => s.label === 'مقاس 56')?.count, 2);
});

test('analyzeGraduationMembers identifies missing size members with exact names and indices', () => {
  const members = [
    { id: 'gm-1', name: 'سلطان الراجحي', sizeOrHeight: '170' },
    { id: 'gm-2', name: 'خالد المنصور', sizeOrHeight: '' },
    { id: 'gm-3', name: 'عبدالله الشمري', sizeOrHeight: '175' },
    { id: 'gm-4', name: 'فيصل الدوسري', sizeOrHeight: '' },
  ];
  const analysis = analyzeGraduationMembers(members);
  assert.equal(analysis.completedCount, 2);
  assert.equal(analysis.missingSizeCount, 2);
  assert.equal(analysis.missingSizeMembers.length, 2);
  assert.equal(analysis.missingSizeMembers[0].name, 'خالد المنصور');
  assert.equal(analysis.missingSizeMembers[0].displayIndex, 2);
  assert.equal(analysis.missingSizeMembers[1].name, 'فيصل الدوسري');
  assert.equal(analysis.missingSizeMembers[1].displayIndex, 4);
  assert.equal(analysis.missingSizeNamesText, '#2 خالد المنصور، #4 فيصل الدوسري');
});

test('graduation date helpers calculate safe timeline accurately', () => {
  assert.equal(getGraduationSafeStartDate('2026-05-20'), '2026-05-06');
  assert.equal(getSuggestedGraduationDeliveryDate('2026-05-20'), '2026-05-19');
  assert.equal(isDeliveryAfterCeremony('2026-05-21', '2026-05-20'), true);
  assert.equal(isDeliveryAfterCeremony('2026-05-19', '2026-05-20'), false);
});

test('normalizeSizeToken standardizes Arabic numerals and letter sizes', () => {
  assert.equal(normalizeSizeToken('٥٦'), '56');
  assert.equal(normalizeSizeToken('58'), '58');
  assert.equal(normalizeSizeToken('xl'), 'XL');
  assert.equal(normalizeSizeToken('2xl'), '2XL');
});

test('extractSizeFromString extracts sizes and notes correctly', () => {
  const ex1 = extractSizeFromString('مقاس 58 - كم ملكي');
  assert.equal(ex1.size, '58');
  assert.equal(ex1.remainingNote, 'كم ملكي');

  const ex2 = extractSizeFromString('56');
  assert.equal(ex2.size, '56');

  const ex3 = extractSizeFromString('XL بدون جيب');
  assert.equal(ex3.size, 'XL');
  assert.equal(ex3.remainingNote, 'بدون جيب');

  // Heights in cm: 170 and 175 must never split into 17 and note 0 or 5
  const ex4 = extractSizeFromString('مقاس 170');
  assert.equal(ex4.size, '170');
  assert.equal(ex4.remainingNote, '');

  const ex5 = extractSizeFromString('175');
  assert.equal(ex5.size, '175');
  assert.equal(ex5.remainingNote, '');

  const ex6 = extractSizeFromString('طول 170 سم - وسيع');
  assert.equal(ex6.size, '170');
  assert.equal(ex6.remainingNote, 'وسيع');

  const ex7 = extractSizeFromString('مقاس ١٧٥');
  assert.equal(ex7.size, '175');
  assert.equal(ex7.remainingNote, '');
});

test('parseWhatsAppGraduationList parses 170 and 175 student heights without splitting into notes', () => {
  const rawHeightsList = `
1. سلطان بن فهد الراجحي (مقاس 170)
2- خالد بن إبراهيم المنصور (175)
3) عبدالله محمد الشمري - 170 سم - كم ملكي
4. فيصل بن مشعل الدوسري 175
• تركي بن ناصر القحطاني (طول ١٧٠)
• بدر الحربي - مقاس 175 - بدون جيب
• عمر السديري (165)
  `;

  const parsed = parseWhatsAppGraduationList(rawHeightsList);
  assert.equal(parsed.length, 7);

  // 1: 170 with "مقاس 170" in parens
  assert.equal(parsed[0].name, 'سلطان بن فهد الراجحي');
  assert.equal(parsed[0].sizeOrHeight, '170');
  assert.equal(parsed[0].notes, '');

  // 2: 175 bare number in parens
  assert.equal(parsed[1].name, 'خالد بن إبراهيم المنصور');
  assert.equal(parsed[1].sizeOrHeight, '175');
  assert.equal(parsed[1].notes, '');

  // 3: 170 with unit and trailing note
  assert.equal(parsed[2].name, 'عبدالله محمد الشمري');
  assert.equal(parsed[2].sizeOrHeight, '170');
  assert.equal(parsed[2].notes, 'كم ملكي');

  // 4: 175 suffix after name
  assert.equal(parsed[3].name, 'فيصل بن مشعل الدوسري');
  assert.equal(parsed[3].sizeOrHeight, '175');
  assert.equal(parsed[3].notes, '');

  // 5: Arabic numerals ١٧٠
  assert.equal(parsed[4].name, 'تركي بن ناصر القحطاني');
  assert.equal(parsed[4].sizeOrHeight, '170');
  assert.equal(parsed[4].notes, '');

  // 6: 175 with prefix and trailing note
  assert.equal(parsed[5].name, 'بدر الحربي');
  assert.equal(parsed[5].sizeOrHeight, '175');
  assert.equal(parsed[5].notes, 'بدون جيب');

  // 7: 165
  assert.equal(parsed[6].name, 'عمر السديري');
  assert.equal(parsed[6].sizeOrHeight, '165');
  assert.equal(parsed[6].notes, '');
});

test('parseWhatsAppGraduationList parses numbered and bulleted WhatsApp messages cleanly', () => {
  const rawWhatsApp = `
السلام عليكم ورحمة الله
هذي أسماء دفعة تخرج ثانوية الملك فيصل:
1. سلطان بن فهد الراجحي (مقاس 58) - كم ملكي
2- خالد بن إبراهيم المنصور (56)
٣. عبدالله محمد الشمري
4) فيصل الدوسري - XL
• طارق بن سعد الزهراني (طول 145)
شكراً لكم يا غالي
  `;

  const parsed = parseWhatsAppGraduationList(rawWhatsApp, '54');
  assert.equal(parsed.length, 5);

  // 1
  assert.equal(parsed[0].name, 'سلطان بن فهد الراجحي');
  assert.equal(parsed[0].sizeOrHeight, '58');
  assert.equal(parsed[0].notes, 'كم ملكي');

  // 2
  assert.equal(parsed[1].name, 'خالد بن إبراهيم المنصور');
  assert.equal(parsed[1].sizeOrHeight, '56');

  // 3 (uses fallback default size)
  assert.equal(parsed[2].name, 'عبدالله محمد الشمري');
  assert.equal(parsed[2].sizeOrHeight, '54');

  // 4
  assert.equal(parsed[3].name, 'فيصل الدوسري');
  assert.equal(parsed[3].sizeOrHeight, 'XL');

  // 5 (145 is recognized as student height in cm)
  assert.equal(parsed[4].name, 'طارق بن سعد الزهراني');
  assert.equal(parsed[4].sizeOrHeight, '145');
  assert.equal(parsed[4].notes, '');
});

test('parseWhatsAppGraduationList handles plain multiline names without numbers', () => {
  const raw = `
سعود بن ناصر التميمي
محمد بن عبدالعزيز آل سعود
مشعل بن حمد الحربي
  `;
  const parsed = parseWhatsAppGraduationList(raw);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].name, 'سعود بن ناصر التميمي');
  assert.equal(parsed[1].name, 'محمد بن عبدالعزيز آل سعود');
  assert.equal(parsed[2].name, 'مشعل بن حمد الحربي');
});

test('parseWhatsAppGraduationList gracefully returns empty array for empty inputs', () => {
  assert.deepEqual(parseWhatsAppGraduationList(''), []);
  assert.deepEqual(parseWhatsAppGraduationList('   \n\n  '), []);
});
