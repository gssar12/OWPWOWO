import fs from 'fs';
import crypto from 'crypto';

interface CacheEntry {
  value: unknown;
  mtimeMs: number;
}

export class JsonCacheStore {
  private cache = new Map<string, CacheEntry>();
  private writeChains = new Map<string, Promise<void>>();
  private pendingAsyncPayloads = new Map<string, string>();
  private activeAsyncPaths = new Set<string>();

  private readFresh<T>(filePath: string, validate: (parsed: unknown) => parsed is T, fallback: T): T {
    try {
      const cached = this.cache.get(filePath);
      if (cached && this.activeAsyncPaths.has(filePath) && validate(cached.value)) {
        return structuredClone(cached.value);
      }
      const stat = fs.statSync(filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs && validate(cached.value)) {
        return structuredClone(cached.value);
      }
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (validate(parsed)) {
        this.cache.set(filePath, { value: structuredClone(parsed), mtimeMs: stat.mtimeMs });
        return parsed;
      }
    } catch {
      const cached = this.cache.get(filePath);
      if (cached && this.activeAsyncPaths.has(filePath) && validate(cached.value)) {
        return structuredClone(cached.value);
      }
    }
    return fallback;
  }

  readArray<T>(filePath: string): T[] {
    return this.readFresh<T[]>(filePath, (val): val is T[] => Array.isArray(val), []);
  }

  readObject<T extends Record<string, unknown>>(filePath: string, fallback: T): T {
    return this.readFresh<T>(
      filePath,
      (val): val is T => Boolean(val && typeof val === 'object' && !Array.isArray(val)),
      fallback
    );
  }

  writeSync(filePath: string, data: unknown): void {
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    const serialized = JSON.stringify(data, null, 2);
    this.pendingAsyncPayloads.delete(filePath);
    try {
      fs.writeFileSync(tmpPath, serialized, { encoding: 'utf-8', mode: 0o600 });
      fs.renameSync(tmpPath, filePath);
      const stat = fs.statSync(filePath);
      this.cache.set(filePath, { value: structuredClone(data), mtimeMs: stat.mtimeMs });
    } catch {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup failure
      }
    }
  }

  /**
   * Queues an atomic async disk flush (coalescing rapid bursts to only the latest snapshot)
   * while updating the in-memory cache immediately so subsequent reads never miss recent writes.
   */
  writeAsyncQueued(filePath: string, data: unknown): void {
    const serialized = JSON.stringify(data, null, 2);
    this.cache.set(filePath, { value: structuredClone(data), mtimeMs: Date.now() });
    this.activeAsyncPaths.add(filePath);
    const hadPending = this.pendingAsyncPayloads.has(filePath);
    this.pendingAsyncPayloads.set(filePath, serialized);
    if (hadPending) return;

    const prev = this.writeChains.get(filePath) || Promise.resolve();
    const nextChain = prev
      .catch(() => {})
      .then(async () => {
        try {
          while (this.pendingAsyncPayloads.has(filePath)) {
            const payload = this.pendingAsyncPayloads.get(filePath)!;
            this.pendingAsyncPayloads.delete(filePath);
            const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
            try {
              await fs.promises.writeFile(tmpPath, payload, { encoding: 'utf-8', mode: 0o600 });
              await fs.promises.rename(tmpPath, filePath);
              const stat = await fs.promises.stat(filePath);
              const cur = this.cache.get(filePath);
              if (cur && !this.pendingAsyncPayloads.has(filePath)) {
                cur.mtimeMs = stat.mtimeMs;
              }
            } catch {
              try {
                await fs.promises.unlink(tmpPath);
              } catch {
                // ignore cleanup failure
              }
            }
          }
        } finally {
          if (!this.pendingAsyncPayloads.has(filePath)) {
            this.activeAsyncPaths.delete(filePath);
          }
        }
      });
    this.writeChains.set(filePath, nextChain);
  }

  async flushPending(): Promise<void> {
    await Promise.allSettled(Array.from(this.writeChains.values()));
  }

  invalidate(filePath: string): void {
    this.cache.delete(filePath);
  }
}

export async function hashScryptSecretAsync(plain: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(plain, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyScryptSecretAsync(plain: string, stored?: string | null): Promise<boolean> {
  if (!plain || !stored || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const expectedBuf = Buffer.from(hexHash, 'hex');
    const actualBuf = await new Promise<Buffer>((resolve, reject) => {
      crypto.scrypt(plain, salt, expectedBuf.length, (err, key) => {
        if (err) reject(err);
        else resolve(key);
      });
    });
    return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
  } catch {
    return false;
  }
}
