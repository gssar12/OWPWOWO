import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THREAD_COLOR_HEX,
  buildGraduationPreviewState,
  getEmbroideryTextContrastColor,
  mixColors,
  resolveSashEmbroidery,
  resolveThreadColor,
  splitEmbroideryText,
} from './graduationPreview';

test('resolveThreadColor matches Arabic and English thread names accurately', () => {
  assert.equal(resolveThreadColor('ذهبي').hex, '#D9B266');
  assert.equal(resolveThreadColor('فضي لامع').hex, '#C7CDD4');
  assert.equal(resolveThreadColor('عنابي').hex, '#8F2D43');
  assert.equal(resolveThreadColor('أحمر').hex, '#B92B32');
  assert.equal(resolveThreadColor('كحلي').hex, '#244A7C');
  assert.equal(resolveThreadColor('Royal Blue').hex, '#2B6CB0');
  assert.equal(resolveThreadColor('أخضر زمردي').hex, '#1F6F4E');
  assert.equal(resolveThreadColor('أبيض').hex, '#F4F2EE');
  assert.equal(resolveThreadColor('أسود').hex, '#1F2429');
  assert.equal(resolveThreadColor('#c9a227').hex, '#C9A227');
});

test('resolveThreadColor falls back calmly to default gold when empty or unknown', () => {
  const empty = resolveThreadColor('');
  assert.equal(empty.hex, DEFAULT_THREAD_COLOR_HEX);
  assert.equal(empty.isDefault, true);

  const custom = resolveThreadColor('لون خاص مميز');
  assert.equal(custom.hex, DEFAULT_THREAD_COLOR_HEX);
  assert.equal(custom.label, 'لون خاص مميز');
  assert.equal(custom.isDefault, true);
});

test('getEmbroideryTextContrastColor preserves legible contrast on dark and light sashes', () => {
  // Gold on dark petrol -> keeps gold
  assert.equal(getEmbroideryTextContrastColor('#D9B266', '#154A52'), '#D9B266');
  // Black on black -> lifts to warm light gold
  assert.equal(getEmbroideryTextContrastColor('#1F2429', '#1F2429'), '#F3E3B8');
  // Ivory on ivory -> darkens to espresso
  assert.equal(getEmbroideryTextContrastColor('#EDE2CB', '#F3EBDC'), '#2E2318');
});

test('mixColors interpolates smoothly between hex values', () => {
  assert.equal(mixColors('#000000', '#FFFFFF', 0), '#000000');
  assert.equal(mixColors('#000000', '#FFFFFF', 1), '#FFFFFF');
  assert.equal(mixColors('#000000', '#FFFFFF', 0.5), '#808080');
});

test('splitEmbroideryText handles dot-separated Arabic strings and long titles without trimming with ellipsis', () => {
  assert.deepEqual(splitEmbroideryText('عبدالله محمد · دفعة 2027'), [
    'عبدالله محمد',
    'دفعة 2027',
  ]);
  assert.deepEqual(splitEmbroideryText('خريج 2027'), ['خريج 2027']);
  assert.deepEqual(splitEmbroideryText(''), []);
  const wrapped = splitEmbroideryText('كلية الهندسة جامعة الملك سعود دفعة 2027');
  assert.equal(wrapped.length, 2);

  // Very long graduate names must keep all words and not end in ellipsis
  const longName = 'عبدالرحمن بن عبدالعزيز بن فهد بن سعود التميمي';
  const lines = splitEmbroideryText(longName);
  assert.equal(lines.some((l) => l.endsWith('…')), false);
  const dotSeparatedLong = splitEmbroideryText('الدكتور سلطان بن عبدالعزيز العتيبي · كلية الطب والجراحة 2027');
  assert.equal(dotSeparatedLong[0], 'الدكتور سلطان بن عبدالعزيز العتيبي');
  assert.equal(dotSeparatedLong[1], 'كلية الطب والجراحة 2027');
});

test('buildGraduationPreviewState flags empty, capOnly, sashOnly and adjusts framing', () => {
  const emptyState = buildGraduationPreviewState({
    components: { robe: false, cap: false, sash: false },
  });
  assert.equal(emptyState.isEmpty, true);
  assert.equal(emptyState.activeCount, 0);

  const capOnly = buildGraduationPreviewState({
    components: { robe: false, cap: true, sash: false },
    zoom: 'fit',
  });
  assert.equal(capOnly.capOnly, true);
  assert.equal(capOnly.viewBox, '62 10 196 152');

  const sashOnly = buildGraduationPreviewState({
    components: { robe: false, cap: false, sash: true },
    sashEmbroideryText: 'أحمد العتيبي · 2027',
    threadColor: 'فضي',
    zoom: 'fit',
  });
  assert.equal(sashOnly.sashOnly, true);
  assert.equal(sashOnly.threadHex, '#C7CDD4');
  assert.equal(sashOnly.viewBox, '62 102 196 250');

  const fullZoomSash = buildGraduationPreviewState({
    components: { robe: true, cap: true, sash: true },
    zoom: 'sash',
  });
  assert.equal(fullZoomSash.viewBox, '68 108 184 240');

  const robeZoom = buildGraduationPreviewState({
    components: { robe: true, cap: true, sash: true },
    design: {
      capStyle: 'velvet_tam',
      sashStyle: 'cape_shawl',
      sashTrimStyle: 'sadu_heritage',
      robeCut: 'bisht_abaya',
      sleeveStyle: 'slit_cape',
      collarStyle: 'mandarin_stand',
      robeColor: '#123D34',
      sashColor: '#5E1A2A',
    },
    zoom: 'robe',
  });
  assert.equal(robeZoom.viewBox, '22 108 276 280');
  assert.equal(robeZoom.design.capStyle, 'velvet_tam');
  assert.equal(robeZoom.design.sashStyle, 'cape_shawl');
  assert.equal(robeZoom.design.sashTrimStyle, 'sadu_heritage');
  assert.equal(robeZoom.design.robeCut, 'bisht_abaya');
  assert.equal(robeZoom.design.sleeveStyle, 'slit_cape');
  assert.equal(robeZoom.design.collarStyle, 'mandarin_stand');
  assert.equal(robeZoom.design.robeColor, '#123D34');
  assert.equal(robeZoom.design.sashColor, '#5E1A2A');
});

test('resolveSashEmbroidery automatically picks graduate name and supports switching', () => {
  const members = [
    { name: 'سلطان بن فهد الراجحي' },
    { name: 'خالد بن إبراهيم المنصور' },
    { name: 'عبدالله محمد الشمري' },
    { name: 'فيصل الدوسري' },
  ];

  // 1. When embroidery text is empty, defaults to first graduate
  const res1 = resolveSashEmbroidery({
    sashEmbroideryText: '',
    members,
    activeMemberIndex: 0,
  });
  assert.equal(res1.effectiveText, 'سلطان بن فهد الراجحي');
  assert.equal(res1.source, 'member');
  assert.equal(res1.totalNamedMembers, 4);

  // 2. Switches to second graduate when activeMemberIndex is 1
  const res2 = resolveSashEmbroidery({
    sashEmbroideryText: '',
    members,
    activeMemberIndex: 1,
  });
  assert.equal(res2.effectiveText, 'خالد بن إبراهيم المنصور');
  assert.equal(res2.activeMemberIndex, 1);

  // 3. Switches to fourth graduate when activeMemberIndex is 3
  const res4 = resolveSashEmbroidery({
    sashEmbroideryText: '',
    members,
    activeMemberIndex: 3,
  });
  assert.equal(res4.effectiveText, 'فيصل الدوسري');

  // 4. Clamps index gracefully if greater than members length
  const clamped = resolveSashEmbroidery({
    sashEmbroideryText: '',
    members,
    activeMemberIndex: 99,
  });
  assert.equal(clamped.effectiveText, 'فيصل الدوسري');
  assert.equal(clamped.activeMemberIndex, 3);

  // 5. Supports template placeholder {الاسم}
  const templated = resolveSashEmbroidery({
    sashEmbroideryText: 'المهندس / {الاسم} · 2027',
    members,
    activeMemberIndex: 1,
  });
  assert.equal(templated.effectiveText, 'المهندس / خالد بن إبراهيم المنصور · 2027');
  assert.equal(templated.source, 'member');

  // 6. Explicit custom text is honored
  const custom = resolveSashEmbroidery({
    sashEmbroideryText: 'دفعة خريجي هندسة 2027',
    members,
    activeMemberIndex: 0,
  });
  assert.equal(custom.effectiveText, 'دفعة خريجي هندسة 2027');
  assert.equal(custom.source, 'custom');

  // 7. Empty members returns empty string gracefully
  const empty = resolveSashEmbroidery({
    sashEmbroideryText: '',
    members: [],
  });
  assert.equal(empty.effectiveText, '');
  assert.equal(empty.source, 'empty');
});

test('buildGraduationPreviewState displays student name on sash by default and reflects switching', () => {
  const members = [
    { name: 'سلطان بن فهد الراجحي' },
    { name: 'خالد بن إبراهيم المنصور' },
  ];

  const state1 = buildGraduationPreviewState({
    components: { sash: true },
    sashEmbroideryText: '',
    members,
    activeMemberIndex: 0,
  });

  assert.equal(state1.embroideryText, 'سلطان بن فهد الراجحي');
  assert.equal(state1.isAutoMemberName, true);
  assert.equal(state1.activeMemberName, 'سلطان بن فهد الراجحي');
  assert.equal(state1.activeMemberIndex, 0);
  assert.deepEqual(state1.embroideryDisplayLines, ['سلطان بن فهد', 'الراجحي']);

  const state2 = buildGraduationPreviewState({
    components: { sash: true },
    sashEmbroideryText: '',
    members,
    activeMemberIndex: 1,
  });

  assert.equal(state2.embroideryText, 'خالد بن إبراهيم المنصور');
  assert.equal(state2.activeMemberName, 'خالد بن إبراهيم المنصور');
  assert.equal(state2.activeMemberIndex, 1);
});

