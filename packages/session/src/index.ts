import { KtRequest, KtResponse } from '@kt/core';

function generateCsrfToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let token = '';
  for (const b of bytes) token += '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'[b % 62];
  return token;
}

export interface SessionData {
  [key: string]: any;
}

export interface SessionOptions {
  cookieName: string;
  secret: string;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
  path?: string;
  maxAge?: number;
}

/**
 * Server-side session backed by an encrypted, signed cookie.
 * Uses Web Crypto (AES-GCM + HMAC) available in Node 24.
 */
export class Session {
  private data: SessionData = {};
  private loaded = false;
  private destroyed = false;

  constructor(
    private req: KtRequest,
    private res: KtResponse,
    private options: SessionOptions
  ) {
    if (!this.options.secret) {
      throw new Error('Session requires a non-empty `secret` option');
    }
  }

  async load(): Promise<void> {
    if (this.loaded) return;
    const token = this.req.cookie(this.options.cookieName);
    if (token) {
      try {
        const decrypted = await decryptToken(token, this.options.secret);
        this.data = JSON.parse(decrypted);
      } catch {
        this.data = {};
      }
    }
    this.loaded = true;
  }

  get(key: string): any {
    return this.data[key];
  }

  put(key: string, value: any): void {
    this.data[key] = value;
  }

  forget(key: string): void {
    delete this.data[key];
  }

  flush(): void {
    this.data = {};
  }

  async save(): Promise<void> {
    if (this.destroyed) return;
    const payload = JSON.stringify(this.data);
    const token = await encryptToken(payload, this.options.secret);
    const secure = this.options.secure ?? true; // Secure by default; opt out for HTTP-only dev
    const sameSite = this.options.sameSite ?? 'strict';
    const maxAge = this.options.maxAge ?? 1209600; // 2 weeks
    const cookie = `${this.options.cookieName}=${encodeURIComponent(token)}; Path=${this.options.path ?? '/'}; Max-Age=${maxAge}; SameSite=${sameSite}${secure ? '; Secure' : ''}; HttpOnly`;
    this.addCookie(cookie);
  }

  /**
   * Add a Set-Cookie header without overwriting existing ones.
   */
  addCookie(cookie: string): void {
    const existing = this.res.getHeader('Set-Cookie');
    if (existing === undefined || existing === null) {
      this.res.setHeader('Set-Cookie', cookie);
      return;
    }
    const arr: string[] = Array.isArray(existing) ? existing : [String(existing)];
    arr.push(cookie);
    this.res.setHeader('Set-Cookie', arr);
  }

  async destroy(): Promise<void> {
    this.destroyed = true;
    this.data = {};
    const secure = this.options.secure ?? true;
    const sameSite = this.options.sameSite ?? 'strict';
    const cookie = `${this.options.cookieName}=; Path=${this.options.path ?? '/'}; Max-Age=0; SameSite=${sameSite}${secure ? '; Secure' : ''}; HttpOnly`;
    this.addCookie(cookie);
  }

  toJSON(): SessionData {
    return { ...this.data };
  }
}

/**
 * Middleware factory to attach a Session to the request/response.
 */
export function sessionMiddleware(opts: SessionOptions) {
  if (!opts.secret) {
    throw new Error('sessionMiddleware requires a non-empty `secret` option');
  }
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    (req as any).session = new Session(req, res, opts);
    await (req.session as Session).load();
    // Prefer existing CSRF token from session or cookie; generate only if none exists
    let csrf = (req.session as Session).get('csrf_token') ?? req.cookie('XSRF-TOKEN');
    if (!csrf) {
      csrf = generateCsrfToken();
      (req.session as Session).put('csrf_token', csrf);
    }
    (req as any).csrfToken = csrf;
    // Always persist session so kt_session cookie is set on every response
    await (req.session as Session).save();
    const sameSite = opts.sameSite ?? 'strict';
    const secure = opts.secure ?? true;
    // XSRF-TOKEN is readable by JavaScript so clients can send it via the
    // X-XSRF-TOKEN header (double-submit pattern). Do NOT mark HttpOnly.
    const xsrfCookie = `XSRF-TOKEN=${encodeURIComponent(csrf)}; Path=${opts.path ?? '/'}; SameSite=${sameSite}${secure ? '; Secure' : ''}`;
    (req.session as Session).addCookie(xsrfCookie);
    await next();
  };
}

/**
 * Encrypt + sign a string using AES-GCM + HMAC-SHA256.
 */
async function encryptToken(plaintext: string, secret: string): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HKDF', hash: 'SHA-256' },
    false,
    ['deriveKey']
  );
  const encKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('kt-enc'), info: new TextEncoder().encode('enc') },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const pt = new TextEncoder().encode(plaintext);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, encKey, pt);
  const macKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('kt-mac'), info: new TextEncoder().encode('mac') },
    keyMaterial,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', macKey, ct);
  const combined = new Uint8Array([...iv, ...new Uint8Array(ct), ...new Uint8Array(mac)]);
  return Buffer.from(combined).toString('base64url');
}

async function decryptToken(token: string, secret: string): Promise<string> {
  const combined = Buffer.from(token, 'base64url');
  const iv = combined.slice(0, 12);
  const ct = combined.slice(12, combined.length - 32);
  const mac = combined.slice(combined.length - 32);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HKDF', hash: 'SHA-256' },
    false,
    ['deriveKey']
  );
  const macKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('kt-mac'), info: new TextEncoder().encode('mac') },
    keyMaterial,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const valid = await crypto.subtle.verify('HMAC', macKey, mac, ct);
  if (!valid) throw new Error('Invalid session signature');

  const encKey = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('kt-enc'), info: new TextEncoder().encode('enc') },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, encKey, ct);
  return new TextDecoder().decode(pt);
}
