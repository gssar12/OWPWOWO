import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classifyBlockquoteKind,
  splitTermDefinition,
  stabilizeStreamingMarkdown,
  isMarkdownTableRow,
  isMarkdownTableSeparator,
  parseTableCells,
} from '../src/components/assistant/AssistantContentRenderer';
import {
  formatAssistantTextForPlainCopy,
  parseAssistantReplyActions,
} from '../src/utils/assistantStorage';
import {
  analyzeKhayatPromptRouting,
  buildKhayatSystemInstruction,
} from '../server/khayatAssistant';

test('classifyBlockquoteKind separates editorial warnings, tips, summaries, notes, and genuine WhatsApp drafts', () => {
  const warning = classifyBlockquoteKind('تنبيه: لا تقص القماش قبل غسل القطن إذا كان ينكمش.');
  assert.equal(warning.kind, 'warning');
  assert.equal(warning.title, 'تنبيه');
  assert.match(warning.body, /لا تقص القماش/);

  const summary = classifyBlockquoteKind('**الخلاصة:** القماش الياباني أنسب للاستخدام اليومي.');
  assert.equal(summary.kind, 'summary');
  assert.equal(summary.title, 'الخلاصة');

  const tip = classifyBlockquoteKind('ملاحظة: احفظ مقاسات العميل أولاً لتسهيل إعادة التفصيل.');
  assert.equal(tip.kind, 'tip');
  assert.equal(tip.title, 'ملاحظة');

  // Offline status note must NEVER be mislabeled as a WhatsApp client message
  const offlineNote = classifyBlockquoteKind(
    'أنت تعمل حالياً بدون اتصال بالإنترنت — هذه خلاصة مباشرة من بيانات مشغلك المحلية.'
  );
  assert.equal(offlineNote.kind, 'note');

  // Explicit WhatsApp tag
  const explicitWa = classifyBlockquoteKind('[WHATSAPP] حياك الله أبو فهد، ثوبك جاهز للاستلام.');
  assert.equal(explicitWa.kind, 'whatsapp');
  assert.match(explicitWa.body, /حياك الله أبو فهد/);

  // Contextual WhatsApp message preceded by heading
  const contextualWa = classifyBlockquoteKind(
    'مساء الخير، نود تذكيرك بموعد البروفة غداً الساعة 5 مساءً.',
    'رسالة مقترحة للواتساب:'
  );
  assert.equal(contextualWa.kind, 'whatsapp');

  // Client greeting starter
  const greetingWa = classifyBlockquoteKind('السلام عليكم أستاذ خالد، طلبك رقم #104 جاهز للتسليم.');
  assert.equal(greetingWa.kind, 'whatsapp');
});

test('splitTermDefinition extracts structured Arabic term-definition bullets accurately', () => {
  const parsed = splitTermDefinition('**القماش الياباني**: يتميز بثبات لونه ومقاومته للتجعد.');
  assert.deepEqual(parsed, {
    term: 'القماش الياباني',
    definition: 'يتميز بثبات لونه ومقاومته للتجعد.',
  });

  const dashed = splitTermDefinition('**الجبزور** — فتحة الصدر الأمامية للثوب.');
  assert.deepEqual(dashed, {
    term: 'الجبزور',
    definition: 'فتحة الصدر الأمامية للثوب.',
  });

  const plainBullet = splitTermDefinition('نقطة عادية بدون مصطلح بارز');
  assert.equal(plainBullet, null);
});

test('stabilizeStreamingMarkdown cleans partial tags, unclosed bold/code, and incomplete tables', () => {
  const partialTag = stabilizeStreamingMarkdown('الثوب جاهز الآن [ACTION:OPEN_ORDER:10', true);
  assert.equal(partialTag, 'الثوب جاهز الآن');

  const unclosedBold = stabilizeStreamingMarkdown('الفرق بين **القماش الياباني', true);
  assert.equal(unclosedBold, 'الفرق بين **القماش الياباني**');

  const incompletePipe = stabilizeStreamingMarkdown('مقارنة سريعة:\n| النوع | السعر', true);
  assert.equal(incompletePipe, 'مقارنة سريعة:');

  assert.equal(isMarkdownTableRow('| النوع | الميزة |'), true);
  assert.equal(isMarkdownTableSeparator('| --- | :---: |'), true);
  assert.deepEqual(parseTableCells('| ياباني | عملي |'), ['ياباني', 'عملي']);
});

test('formatAssistantTextForPlainCopy strips markdown syntax cleanly while preserving Arabic structure', () => {
  const raw = [
    '## مقارنة الأقمشة',
    'الاختيار يعتمد على **الموسم** و`الاستخدام`.',
    '| النوع | السعر |',
    '| --- | --- |',
    '| ياباني | 280 ر.س |',
    '> الخلاصة: الياباني أنسب للدوام اليومي.',
    '[ACTION:NAVIGATE_TAB:inventory|فتح المخزون]',
    '[FOLLOWUP:عرض المخزون|اعرض لي الأقمشة المتوفرة]',
  ].join('\n');

  const plain = formatAssistantTextForPlainCopy(raw);
  assert.ok(!plain.includes('##'));
  assert.ok(!plain.includes('**'));
  assert.ok(!plain.includes('[ACTION:'));
  assert.ok(!plain.includes('[FOLLOWUP:'));
  assert.ok(!plain.includes('| --- |'));
  assert.match(plain, /مقارنة الأقمشة/);
  assert.match(plain, /الخلاصة: الياباني أنسب للدوام اليومي/);

  const parsed = parseAssistantReplyActions(raw);
  assert.equal(parsed.actions.length, 1);
  assert.equal(parsed.actions[0].type, 'NAVIGATE_TAB');
  assert.equal(parsed.followUps.length, 1);
});

test('analyzeKhayatPromptRouting routes greetings fast, explanations to smart model, and neckties/pants guides properly', () => {
  const greeting = analyzeKhayatPromptRouting('السلام عليكم', 'fast', false);
  assert.equal(greeting.needsTools, false);
  assert.equal(greeting.preferSmartModel, false);

  const explanation = analyzeKhayatPromptRouting('اشرح لي الفرق بين القماش الياباني والكوري', 'fast', false);
  assert.equal(explanation.preferSmartModel, true);

  const necktieGuide = analyzeKhayatPromptRouting('كيف أضيف طلب كرفتات جديد؟', 'fast', false);
  assert.equal(necktieGuide.needsTools, true);
  assert.ok(necktieGuide.toolSubset?.includes('start_interactive_guide'));
  assert.equal(necktieGuide.preferSmartModel, true);

  const deepMode = analyzeKhayatPromptRouting('هلا', 'deep', false);
  assert.equal(deepMode.needsTools, true);
  assert.equal(deepMode.preferSmartModel, true);
});

test('buildKhayatSystemInstruction includes neckties, explanation pedagogy, and enforces tailor RBAC', () => {
  const ownerPrompt = buildKhayatSystemInstruction('thobe', { role: 'owner', name: 'دار الأصالة' }, 'fast', 'general', false);
  assert.match(ownerPrompt, /الكرفتات/);
  assert.match(ownerPrompt, /neckties/);
  assert.match(ownerPrompt, /الخلاصة/);
  assert.match(ownerPrompt, /تنبيه:/);

  const tailorPrompt = buildKhayatSystemInstruction('thobe', { role: 'tailor', name: 'دار الأصالة' }, 'fast', 'tailor', false);
  assert.match(tailorPrompt, /ممنوع ذكر أي مبالغ/);
  assert.ok(!tailorPrompt.includes('read_reports'));
  assert.ok(!tailorPrompt.includes('manage_staff_rbac'));
});
