import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';

import {
  JsonCacheStore,
  hashScryptSecretAsync,
  verifyScryptSecretAsync,
} from '../server/jsonCacheStore.ts';
import {
  withTimeout,
  fetchWithTimeout,
  coalescedCachedGet,
  invalidateCachedGet,
} from '../src/utils/networkResilience.ts';
import { computeWindowedListRange } from '../src/utils/useWindowedList.ts';

describe('Server JsonCacheStore & Non-Blocking Scrypt', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghorzah-perf-test-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('caches reads by mtime, returns isolated clones, and invalidates cleanly', () => {
    const store = new JsonCacheStore();
    const arrFile = path.join(tmpDir, 'items.json');
    const objFile = path.join(tmpDir, 'config.json');

    store.writeSync(arrFile, [{ id: '1', name: 'A' }]);
    const first = store.readArray<{ id: string; name: string }>(arrFile);
    assert.equal(first.length, 1);
    first[0].name = 'MUTATED';

    const second = store.readArray<{ id: string; name: string }>(arrFile);
    assert.equal(second[0].name, 'A', 'Cached array clones must protect internal cache');

    store.writeSync(objFile, { theme: 'sand', count: 3 });
    assert.deepEqual(store.readObject(objFile, {}), { theme: 'sand', count: 3 });

    store.invalidate(objFile);
    fs.writeFileSync(objFile, JSON.stringify({ theme: 'navy', count: 9 }), 'utf-8');
    assert.deepEqual(store.readObject(objFile, {}), { theme: 'navy', count: 9 });
  });

  it('coalesces rapid async queued writes without losing latest snapshot', async () => {
    const store = new JsonCacheStore();
    const logFile = path.join(tmpDir, 'logs.json');

    for (let i = 1; i <= 25; i++) {
      store.writeAsyncQueued(logFile, [{ seq: i }]);
    }

    // Immediate read during queued async flush must see latest snapshot (#25)
    const immediate = store.readArray<{ seq: number }>(logFile);
    assert.deepEqual(immediate, [{ seq: 25 }]);

    await store.flushPending();
    const onDisk = JSON.parse(fs.readFileSync(logFile, 'utf-8'));
    assert.deepEqual(onDisk, [{ seq: 25 }]);
  });

  it('hashes and verifies scrypt secrets asynchronously', async () => {
    const hashed = await hashScryptSecretAsync('Ghorzah@2026!');
    assert.ok(hashed.startsWith('scrypt$'));
    assert.equal(await verifyScryptSecretAsync('Ghorzah@2026!', hashed), true);
    assert.equal(await verifyScryptSecretAsync('WrongPass', hashed), false);
    assert.equal(await verifyScryptSecretAsync('', hashed), false);
  });
});

describe('Network Timeouts & In-Flight Request Coalescing', () => {
  beforeEach(() => {
    invalidateCachedGet();
  });

  it('resolves fast promises and rejects stalled promises in withTimeout', async () => {
    const ok = await withTimeout(Promise.resolve(42), 200, 'fast_op');
    assert.equal(ok, 42);

    await assert.rejects(
      () => withTimeout(new Promise(() => {}), 25, 'stalled_op'),
      /Timeout after 25ms \(stalled_op\)/
    );
  });

  it('aborts hung fetch calls via fetchWithTimeout and propagates external abort', async () => {
    const originalFetch = globalThis.fetch;
    try {
      (globalThis as any).fetch = (_url: unknown, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        });

      await assert.rejects(() => fetchWithTimeout('http://localhost:3000/slow', undefined, 25), /Aborted/);

      const external = new AbortController();
      const pending = fetchWithTimeout('http://localhost:3000/ext', { signal: external.signal }, 5000);
      external.abort();
      await assert.rejects(() => pending, /Aborted/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('coalesces concurrent GETs and serves cached responses until invalidated', async () => {
    let calls = 0;
    const fetcher = async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 15));
      return { ok: true, calls };
    };

    const [a, b, c] = await Promise.all([
      coalescedCachedGet('admin:shops', fetcher, 5000),
      coalescedCachedGet('admin:shops', fetcher, 5000),
      coalescedCachedGet('admin:shops', fetcher, 5000),
    ]);
    assert.equal(calls, 1);
    assert.deepEqual(a, { ok: true, calls: 1 });
    assert.deepEqual(b, { ok: true, calls: 1 });
    assert.deepEqual(c, { ok: true, calls: 1 });

    // Cached hit
    const cached = await coalescedCachedGet('admin:shops', fetcher, 5000);
    assert.equal(calls, 1);
    assert.deepEqual(cached, { ok: true, calls: 1 });

    // Nullish result must not poison cache
    let nullCalls = 0;
    const firstNull = await coalescedCachedGet(
      'admin:nullable',
      async () => {
        nullCalls++;
        return null;
      },
      5000
    );
    const secondNull = await coalescedCachedGet(
      'admin:nullable',
      async () => {
        nullCalls++;
        return { recovered: true };
      },
      5000
    );
    assert.equal(firstNull, null);
    assert.deepEqual(secondNull, { recovered: true });
    assert.equal(nullCalls, 2);

    // Prefix invalidation clears cached entries cleanly
    invalidateCachedGet('admin:shops');
    const afterInvalidation = await coalescedCachedGet('admin:shops', fetcher, 5000);
    assert.equal(calls, 2);
    assert.deepEqual(afterInvalidation, { ok: true, calls: 2 });
  });
});

describe('Windowed List Pure Range Geometry', () => {
  it('computes accurate overscan bounds at top, middle, bottom, and off-screen positions', () => {
    assert.deepEqual(
      computeWindowedListRange({
        totalRows: 0,
        estimateRowHeight: 245,
        gapPx: 14,
        overscanRows: 3,
        viewTopRel: 0,
        viewBottomRel: 900,
      }),
      { startRow: 0, endRow: 0 }
    );

    // Container below viewport: pre-warms top overscan window cleanly
    assert.deepEqual(
      computeWindowedListRange({
        totalRows: 40,
        estimateRowHeight: 200,
        gapPx: 10,
        overscanRows: 2,
        viewTopRel: -1400,
        viewBottomRel: -500,
      }),
      { startRow: 0, endRow: 1 }
    );

    // Scrolled into middle with variable measured row heights
    const mid = computeWindowedListRange({
      totalRows: 50,
      estimateRowHeight: 200,
      gapPx: 10,
      overscanRows: 2,
      viewTopRel: 2100,
      viewBottomRel: 2900,
      getRowHeight: (r) => (r % 2 === 0 ? 220 : 180),
    });
    // Average step = 210px -> rows ~10..14 visible, with overscan 2 -> ~8..16
    assert.ok(mid.startRow >= 7 && mid.startRow <= 9);
    assert.ok(mid.endRow >= 15 && mid.endRow <= 18);

    // Container completely above viewport: clamps to bottom overscan
    const above = computeWindowedListRange({
      totalRows: 20,
      estimateRowHeight: 200,
      gapPx: 10,
      overscanRows: 2,
      viewTopRel: 9000,
      viewBottomRel: 9900,
    });
    assert.deepEqual(above, { startRow: 17, endRow: 20 });
  });
});
