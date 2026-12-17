/*──────────────────────── @kt/security — API keys ────────────────────────
 * API key generation, hashing, and middleware for authenticating service
 * callers. Keys are hashed (PBKDF2) before storage; only the plaintext key is
 * shown once at creation time.
 *
 *   import { createApiKeyManager, apiKeyMiddleware } from '@kt/security/apikey';
 *
 *   const manager = createApiKeyManager(store);
 *   const { key, keyId } = await manager.create('billing-service'); // show `key` once
 *   server.use(apiKeyMiddleware(manager));  // requires X-API-KEY header
 * ─────────────────────────────────────────────────────────────*/

import { pbkdf2 as nodePbkdf2, randomBytes as nodeRandomBytes } from 'node:crypto';
import { constantTimeEq } from './totp.js';

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyHash: string;
  createdAt: number;
  lastUsedAt?: number;
  scopes?: string[];
  active?: boolean;
}

export interface ApiKeyStore {
  getById(id: string): Promise<ApiKeyRecord | null>;
  getByHash(hash: string): Promise<ApiKeyRecord | null>;
  create(record: Omit<ApiKeyRecord, 'keyHash'> & { keyHash: string }): Promise<void>;
  updateLastUsed(id: string): Promise<void>;
}

export interface ApiKeyManagerOptions {
  /** Key ID prefix. Default 'ak'. */
  prefix?: string;
  /** Entropy bytes for the key. Default 32. */
  keyBytes?: number;
  /** PBKDF2 iterations. Default 600_000. */
  iterations?: number;
}

const ITERATIONS = 600_000;

async function pbkdf2(password: string, salt: Buffer, iterations: number, keylen: number, digest: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    nodePbkdf2(password, salt, iterations, keylen, digest, (err: Error | null, derivedKey: Buffer) => {
      if (err) reject(err); else resolve(derivedKey);
    });
  });
}

export class ApiKeyManager {
  private store: ApiKeyStore;
  private prefix: string;
  private keyBytes: number;
  private iterations: number;

  constructor(store: ApiKeyStore, opts: ApiKeyManagerOptions = {}) {
    this.store = store;
    this.prefix = opts.prefix ?? 'ak';
    this.keyBytes = opts.keyBytes ?? 32;
    this.iterations = opts.iterations ?? ITERATIONS;
  }

  /** Create a new API key. Returns { id, key, name, scopes } — `key` is the
   *  plaintext value shown exactly once; store it securely by the caller. */
  async create(opts: { name: string; scopes?: string[] }): Promise<ApiKeyRecord & { key: string }> {
    const key = this.prefix + '_' + nodeRandomBytes(this.keyBytes).toString('base64url');
    const salt = nodeRandomBytes(16);
    const hash = await pbkdf2(key, salt, this.iterations, 32, 'sha256');
    const keyHash = `pbkdf2$v2$${this.iterations}$${salt.toString('base64')}$${hash.toString('base64')}`;
    const id = `${this.prefix}_${nodeRandomBytes(8).toString('hex')}`;
    const record: ApiKeyRecord = { id, name: opts.name, keyHash, createdAt: Date.now(), scopes: opts.scopes, active: true };
    await this.store.create({ ...record, keyHash });
    return { ...record, key };
  }

  /** Verify a plaintext key against a stored record. Returns the record or null. */
  async verify(plaintext: string): Promise<ApiKeyRecord | null> {
    // Find candidate by id prefix embedded in key: ak_<id>_<base64url>
    const match = /^[a-z]+_([a-z0-9]+)_/.exec(plaintext);
    let candidate: ApiKeyRecord | null = null;
    if (match) candidate = await this.store.getById(match[1]);
    if (!candidate) {
      // Fallback: hash-compare against all (store must support getByHash with a derived hash).
      candidate = await this.store.getByHash(plaintext);
      if (!candidate) return null;
    }
    const ok = await this.compare(plaintext, candidate.keyHash);
    if (!ok || candidate.active === false) return null;
    await this.store.updateLastUsed(candidate.id);
    return candidate;
  }

  private async compare(plaintext: string, keyHash: string): Promise<boolean> {
    const parts = keyHash.split('$');
    if (parts.length !== 5 || parts[0] !== 'pbkdf2' || parts[1] !== 'v2') return false;
    const iterations = Number(parts[2]);
    const salt = Buffer.from(parts[3], 'base64');
    const hash = parts[4];
    const computed = await pbkdf2(plaintext, salt, iterations, 32, 'sha256');
    return constantTimeEq(computed.toString('base64'), hash);
  }

  /** Middleware factory: authenticates via `X-API-KEY` header and attaches
   *  `req.apiKey` (the record) on success; throws 401 otherwise. */
  middleware(opts: { headerName?: string; message?: string; requiredScopes?: string[] } = {}) {
    const header = opts.headerName ?? 'x-api-key';
    const message = opts.message ?? 'Invalid or missing API key';
    const required = opts.requiredScopes ?? [];
    return async (req: any, _res: any, next: () => void | Promise<void>): Promise<void> => {
      const raw = req.headers?.[header] ?? req.headers?.[header.toLowerCase()];
      const token = Array.isArray(raw) ? raw[0] : raw;
      if (!token) { const e: any = new Error(message); e.statusCode = 401; e.code = 'API_KEY_REQUIRED'; throw e; }
      const record = await this.verify(token);
      if (!record) { const e: any = new Error(message); e.statusCode = 401; e.code = 'API_KEY_INVALID'; throw e; }
      if (required.length && !required.some((s) => (record.scopes ?? []).includes(s))) {
        const e: any = new Error('Insufficient scope'); e.statusCode = 403; e.code = 'API_KEY_INSUFFICIENT_SCOPE'; throw e;
      }
      (req as any).apiKey = record;
      await next();
    };
  }
}

export function createApiKeyManager(store: ApiKeyStore, opts?: ApiKeyManagerOptions) {
  return new ApiKeyManager(store, opts);
}

export default { ApiKeyManager, createApiKeyManager };
