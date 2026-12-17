/*──────────────────────── @kt/security — brute-force lockout ────────────────────────
 * Tracks failed authentication attempts per identifier (e.g. username/IP) and
 * enforces a temporary lockout after a configurable threshold. In-memory by
 * default; supply a custom store for multi-server deployments.
 *
 *   import { lockoutMiddleware } from '@kt/security/lockout';
 *   server.use(lockoutMiddleware({ maxAttempts: 5, lockoutMs: 15 * 60 * 1000 }));
 * ─────────────────────────────────────────────────────────────*/

export interface LockoutStore {
  get(key: string): Promise<{ attempts: number; lockedUntil: number } | null>;
  set(key: string, value: { attempts: number; lockedUntil: number }, ttlMs: number): Promise<void>;
  del(key: string): Promise<void>;
}

/** Simple in-memory store (single-server). Entries expire automatically after TTL. */
export class MemoryLockoutStore implements LockoutStore {
  private data = new Map<string, { value: { attempts: number; lockedUntil: number }; expiry: number }>();

  async get(key: string) {
    const entry = this.data.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) { this.data.delete(key); return null; }
    return entry.value;
  }
  async set(key: string, value: { attempts: number; lockedUntil: number }, ttlMs: number) {
    this.data.set(key, { value, expiry: Date.now() + ttlMs });
  }
  async del(key: string) { this.data.delete(key); }
}

export interface LockoutOptions {
  /** Failed attempts allowed before lockout. Default 5. */
  maxAttempts?: number;
  /** Lockout duration in ms. Default 15 minutes. */
  lockoutMs?: number;
  /** Window in ms within which attempts count. Default 1 hour. */
  windowMs?: number;
  /** Generate the lockout key from the request (default: req.ip). */
  keyGenerator?: (req: { ip: string; [k: string]: any }) => string;
  /** Message returned in the 423 response. */
  message?: string;
  /** Called with (key, attempts) on each recorded failure. */
  onFailure?: (key: string, attempts: number) => void;
  /** Called with (key) when lockout triggers. */
  onLockout?: (key: string) => void;
}

export interface LockoutResult {
  locked: boolean;
  attempts: number;
  lockedUntil: number | null;
  remainingMs: number;
}

/** Increment the failure counter for a key and report lockout state. */
export class LockoutManager {
  private store: LockoutStore;
  private maxAttempts: number;
  private lockoutMs: number;
  private windowMs: number;

  constructor(store: LockoutStore, opts: LockoutOptions = {}) {
    this.store = store;
    this.maxAttempts = opts.maxAttempts ?? 5;
    this.lockoutMs = opts.lockoutMs ?? 15 * 60 * 1000;
    this.windowMs = opts.windowMs ?? 60 * 60 * 1000;
  }

  async recordFailure(key: string): Promise<LockoutResult> {
    const now = Date.now();
    const current = await this.store.get(key);
    const attempts = (current && now < (current.lockedUntil ?? 0)) ? current.attempts + 1 : 1;
    const lockedUntil = attempts >= this.maxAttempts ? now + this.lockoutMs : null;
    await this.store.set(key, { attempts, lockedUntil: lockedUntil ?? 0 }, this.windowMs);
    if (lockedUntil) { (opts as any).onLockout?.(key); }
    else { (opts as any).onFailure?.(key, attempts); }
    return { locked: !!lockedUntil, attempts, lockedUntil, remainingMs: lockedUntil ? lockedUntil - now : 0 };
  }

  async status(key: string): Promise<LockoutResult> {
    const now = Date.now();
    const current = await this.store.get(key);
    if (!current) return { locked: false, attempts: 0, lockedUntil: null, remainingMs: 0 };
    const locked = now < current.lockedUntil;
    return { locked, attempts: current.attempts, lockedUntil: current.lockedUntil || null, remainingMs: locked ? current.lockedUntil - now : 0 };
  }

  async reset(key: string): Promise<void> {
    await this.store.del(key);
  }

  /** Middleware: reject with 423 Locked while the key is locked out; record
   *  failures yourself via manager.recordFailure() in your auth handler, then
   *  call manager.reset(key) on successful login. */
  middleware(opts: LockoutOptions = {}) {
    const keyGen = opts.keyGenerator ?? ((req) => req.ip);
    const message = opts.message ?? 'Too many failed attempts. Try again later.';
    return async (req: any, _res: any, next: () => void | Promise<void>): Promise<void> => {
      const key = keyGen(req);
      const st = await this.status(key);
      if (st.locked) {
        const err: any = new Error(message);
        err.statusCode = 423;
        err.code = 'ACCOUNT_LOCKED';
        err.retryAfter = Math.ceil(st.remainingMs / 1000);
        throw err;
      }
      await next();
    };
  }
}

const opts: any = {};
export function createLockoutManager(store: LockoutStore, options: LockoutOptions = {}) {
  return new LockoutManager(store, options);
}

export default { LockoutManager, MemoryLockoutStore, createLockoutManager };
