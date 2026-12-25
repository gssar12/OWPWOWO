import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GHORZAH_LOCAL_DB_NAME,
  GHORZAH_LOCAL_DB_VERSION,
  LOCAL_DB_STORE_SPECS,
  canonicalizeForDigest,
  classifyLocalStorageKey,
  computeRecordDigest,
  normalizeKeyRecords,
  validateCoreRelationships,
  verifyStoreIntegrity,
} from '../src/utils/localDbSchema.ts';

test('schema uses exact database name ghorzah_local_db_v1 and unique store names', () => {
  assert.equal(GHORZAH_LOCAL_DB_NAME, 'ghorzah_local_db_v1');
  assert.equal(GHORZAH_LOCAL_DB_VERSION, 1);
  const names = LOCAL_DB_STORE_SPECS.map((s) => s.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of ['clients', 'orders', 'fabrics', 'expenses', 'movements', 'audits', 'kv_snapshot', 'migration_meta']) {
    assert.ok(names.includes(required as typeof names[number]), `Missing store ${required}`);
  }
});

test('classifyLocalStorageKey routes all business keys and excludes auth secrets', () => {
  assert.equal(classifyLocalStorageKey('tailor_assistant_clients_v1').targetStore, 'clients');
  assert.equal(classifyLocalStorageKey('tailor_assistant_orders_v2').targetStore, 'orders');
  assert.equal(classifyLocalStorageKey('tailor_assistant_fabrics_v1').targetStore, 'fabrics');

  const exp = classifyLocalStorageKey('ghorzah_workshop_expenses_v1_shop-demo-1');
  assert.equal(exp.targetStore, 'expenses');
  assert.equal(exp.workshopId, 'shop-demo-1');

  const mov = classifyLocalStorageKey('thobe_workshop_movements_shop-1');
  assert.equal(mov.targetStore, 'movements');
  assert.equal(mov.workshopId, 'shop-1');

  const aud = classifyLocalStorageKey('workshop_inventory_audit_sessions_shop-2');
  assert.equal(aud.targetStore, 'audits');
  assert.equal(aud.workshopId, 'shop-2');

  const assign = classifyLocalStorageKey('ghorzah_tailor_assign_shop-3');
  assert.equal(assign.targetStore, 'tailor_assignments');
  assert.equal(assign.kind, 'map');

  assert.equal(classifyLocalStorageKey('ghorzah_trash_bin_v1_shop-1').targetStore, 'trash_bin');
  assert.equal(classifyLocalStorageKey('ghorzah_branches_v1_shop-1').targetStore, 'branches');
  assert.equal(classifyLocalStorageKey('ghorzah_family_groups_v1_shop-1').targetStore, 'family_groups');
  assert.equal(classifyLocalStorageKey('ghorzah_order_ratings_v1').targetStore, 'order_ratings');
  assert.equal(classifyLocalStorageKey('khayyat_whatsapp_custom_templates_v1').targetStore, 'whatsapp_templates');
  assert.equal(classifyLocalStorageKey('khayat_custom_yalak_models_v1').targetStore, 'custom_models');
  assert.equal(classifyLocalStorageKey('ghorzah_custom_thobe_presets_v1_shop-1').targetStore, 'custom_models');
  assert.equal(classifyLocalStorageKey('workshop_simple_prefs_v3').targetStore, 'settings');
  assert.equal(classifyLocalStorageKey('tailor_app_currency_v1').targetStore, 'settings');

  // Sensitive auth/session keys MUST remain untouched in localStorage
  for (const excluded of [
    'ghorzah_offline_wks_verifiers_v1',
    'ghorzah_offline_admin_verifiers_v1',
    'tailor_app_security_attempts',
    'tailor_app_security_logs',
    'tailor_current_user_v2',
    'ghorzah_offline_demo_state_v1',
    'ghorzah_customer_display_state_v1_shop-1',
  ]) {
    assert.equal(classifyLocalStorageKey(excluded).skipMigration, true, `${excluded} should be excluded`);
  }
});

test('canonicalizeForDigest is deterministic regardless of object key order', () => {
  const a = { z: 1, a: { b: 2, c: [3, { y: 9, x: 8 }] } };
  const b = { a: { c: [3, { x: 8, y: 9 }], b: 2 }, z: 1 };
  assert.equal(canonicalizeForDigest(a), canonicalizeForDigest(b));
});

test('normalizeKeyRecords + verifyStoreIntegrity pass 100% match across array, map, object, and scalar', () => {
  const ordersRaw = JSON.stringify([
    { id: 'ord-1', workshopId: 'shop-1', clientId: 'cli-1', totalPrice: 350 },
    { id: 'ord-2', workshopId: 'shop-1', clientId: 'cli-2', totalPrice: 420 },
  ]);
  const ordersCls = classifyLocalStorageKey('tailor_assistant_orders_v2');
  const normalized = normalizeKeyRecords(ordersRaw, ordersCls);
  assert.equal(normalized.recordCount, 2);
  assert.equal(normalized.duplicateIds.length, 0);

  // Reordered copy with reordered object keys should still match 100%
  const readBack = [
    { ...normalized.records[1], payload: { totalPrice: 420, clientId: 'cli-2', workshopId: 'shop-1', id: 'ord-2' } },
    { ...normalized.records[0], payload: { clientId: 'cli-1', totalPrice: 350, id: 'ord-1', workshopId: 'shop-1' } },
  ];
  const check = verifyStoreIntegrity('tailor_assistant_orders_v2', 'orders', normalized.records, readBack);
  assert.equal(check.ok, true);
  assert.equal(check.sourceCount, 2);
  assert.equal(check.migratedCount, 2);
  assert.equal(check.sourceDigest, check.migratedDigest);

  // Map key (tailor assignments)
  const mapCls = classifyLocalStorageKey('ghorzah_tailor_assign_shop-1');
  const mapNorm = normalizeKeyRecords(
    JSON.stringify({ 'ord-1': { orderId: 'ord-1', workshopId: 'shop-1', tailorName: 'سالم' } }),
    mapCls
  );
  assert.equal(mapNorm.recordCount, 1);
  assert.equal(verifyStoreIntegrity(mapCls.sourceKey, 'tailor_assignments', mapNorm.records, mapNorm.records).ok, true);

  // Scalar key (currency)
  const curCls = classifyLocalStorageKey('tailor_app_currency_v1');
  const curNorm = normalizeKeyRecords('SAR', curCls);
  assert.equal(curNorm.recordCount, 1);
  assert.equal(curNorm.records[0].payload, 'SAR');
  assert.equal(verifyStoreIntegrity(curCls.sourceKey, 'settings', curNorm.records, curNorm.records).ok, true);
});

test('verifyStoreIntegrity detects missing records, modified payloads, and duplicates', () => {
  const cls = classifyLocalStorageKey('tailor_assistant_clients_v1');
  const norm = normalizeKeyRecords(
    JSON.stringify([
      { id: 'c1', workshopId: 'shop-1', name: 'أحمد' },
      { id: 'c2', workshopId: 'shop-1', name: 'خالد' },
    ]),
    cls
  );

  // Missing record
  const missing = verifyStoreIntegrity(cls.sourceKey, 'clients', norm.records, [norm.records[0]]);
  assert.equal(missing.ok, false);
  assert.deepEqual(missing.missingIds, ['tailor_assistant_clients_v1::c2']);

  // Modified payload (corrupted field)
  const tampered = [
    norm.records[0],
    { ...norm.records[1], payload: { id: 'c2', workshopId: 'shop-1', name: 'معدّل' } },
  ];
  const digestFail = verifyStoreIntegrity(cls.sourceKey, 'clients', norm.records, tampered);
  assert.equal(digestFail.ok, false);
  assert.match(digestFail.reason || '', /digest_mismatch/);

  // Duplicate ID in destination
  const dup = verifyStoreIntegrity(cls.sourceKey, 'clients', norm.records, [norm.records[0], norm.records[0]]);
  assert.equal(dup.ok, false);
  assert.match(dup.reason || '', /duplicate_ids_detected/);

  // Corrupt JSON parse fails cleanly without throwing
  const badJson = normalizeKeyRecords('{broken-json', cls);
  assert.ok(badJson.parseError);
  assert.equal(badJson.recordCount, 0);

  assert.notEqual(computeRecordDigest(norm.records), computeRecordDigest(tampered));
});

test('validateCoreRelationships accurately counts linked and orphaned records', () => {
  const report = validateCoreRelationships({
    clients: [{ id: 'c1', workshopId: 'shop-a' }],
    orders: [
      { id: 'o1', workshopId: 'shop-a', clientId: 'c1', inventoryFabricId: 'f1' },
      { id: 'o2', workshopId: 'shop-a', clientId: 'missing-client', inventoryFabricId: 'missing-fabric' },
    ],
    fabrics: [{ id: 'f1', workshopId: 'shop-a' }],
    movements: [
      { id: 'm1', fabricId: 'f1', orderId: 'o1' },
      { id: 'm2', fabricId: 'f-missing' },
    ],
    audits: [{ id: 'a1', items: [{ itemId: 'f1' }, { itemId: 'f-gone' }] }],
  });

  assert.equal(report.ordersWithValidClient, 1);
  assert.equal(report.ordersWithOrphanClient, 1);
  assert.equal(report.ordersWithFabricRef, 2);
  assert.equal(report.ordersWithValidFabric, 1);
  assert.equal(report.ordersWithOrphanFabric, 1);
  assert.equal(report.movementsWithValidFabric, 1);
  assert.equal(report.movementsWithOrphanFabric, 1);
  assert.equal(report.movementsWithOrderRef, 1);
  assert.equal(report.movementsWithValidOrder, 1);
  assert.equal(report.auditsTotalItems, 2);
  assert.equal(report.auditsWithValidFabricItems, 1);
  assert.deepEqual(report.workshopsDetected, ['shop-a']);
});
