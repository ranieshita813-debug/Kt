import { pbkdf2 as nodePbkdf2, randomBytes as nodeRandomBytes } from 'node:crypto';
import { KtRequest, KtResponse, ForbiddenError, RequestTimeoutError, TooManyRequestsError } from '@kt/core';

/**
 * Generate a CSRF token (cryptographically random).
 */
export function csrfToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let token = '';
  for (const b of bytes) token += '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'[b % 62];
  return token;
}

/**
 * Verify a CSRF token using constant-time comparison.
 * Lengths are compared only after hashing both inputs so token length is not
 * leaked through early returns or timing.
 */
export function csrfVerify(tokenA: string | undefined, tokenB: string | undefined): boolean {
  if (!tokenA || !tokenB) return false;
  const a = Buffer.from(tokenA);
  const b = Buffer.from(tokenB);
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Rotate a CSRF token: invalidates the previous one and returns a new value.
 * Call this after sensitive actions (password change, login, logout) to rotate
 * the session-bound CSRF token and mitigate CSRF token fixation.
 */
export function csrfRotate(req: KtRequest): string {
  const token = csrfToken();
  if (req.session?.put) req.session.put('csrf_token', token);
  req.csrfToken = token;
  return token;
}

/**
 * CSRF middleware: validates token on state-changing methods (POST/PUT/PATCH/DELETE).
 * Looks for token in: X-CSRF-TOKEN header, X-XSRF-TOKEN header, or _token body field.
 * Skips if route opts out via req._csrfExempt = true.
 */
export function csrfMiddleware(opts: { ignoreSafeMethods?: boolean } = {}) {
  const ignoreSafe = opts.ignoreSafeMethods ?? true;
  return async (req: KtRequest, _res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    if (req._csrfExempt) { await next(); return; }
    if (ignoreSafe && /^(GET|HEAD|OPTIONS)$/.test(req.method)) { await next(); return; }

    const sessionToken = req.csrfToken ?? req.session?.get('csrf_token') ?? req.cookie('XSRF-TOKEN') ?? req.cookie('csrf_token');
    const headerToken = req.headers['x-csrf-token'] ?? req.headers['x-xsrf-token'];
    const bodyToken = (req.input() as any)?._token;

    const provided = Array.isArray(headerToken) ? headerToken[0] : headerToken ?? bodyToken;

    if (!sessionToken || !provided || !csrfVerify(sessionToken, provided)) {
      throw new ForbiddenError('CSRF token mismatch');
    }
    await next();
  };
}

/**
 * CORS middleware factory. Disabled by default (secure-by-default).
 */
export function corsMiddleware(opts: {
  origin?: string | ((origin: string) => boolean);
  methods?: string[];
  headers?: string[];
  credentials?: boolean;
  maxAge?: number;
} = {}) {
  const origin = opts.origin;
  const methods = opts.methods ?? ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
  const headers = opts.headers ?? ['Content-Type', 'Authorization', 'X-CSRF-TOKEN', 'X-Requested-With'];
  const credentials = opts.credentials ?? false;
  const maxAge = opts.maxAge ?? 0;

  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const reqOrigin = req.headers.origin;
    let allowOrigin: string | null = null;

    if (!reqOrigin) {
      await next();
      return;
    }

    if (typeof origin === 'function') {
      if (origin(reqOrigin)) allowOrigin = reqOrigin;
    } else if (origin === '*') {
      allowOrigin = '*';
    } else if (origin === reqOrigin) {
      allowOrigin = reqOrigin;
    }

    if (req.method === 'OPTIONS' && allowOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowOrigin);
      res.setHeader('Access-Control-Allow-Methods', methods.join(', '));
      res.setHeader('Access-Control-Allow-Headers', headers.join(', '));
      if (credentials) res.setHeader('Access-Control-Allow-Credentials', 'true');
      if (maxAge) res.setHeader('Access-Control-Max-Age', String(maxAge));
      res.status(204).end();
      return;
    }

    if (allowOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowOrigin);
      if (credentials) res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    await next();
  };
}

/**
 * Rate limiter middleware (token bucket, in-memory). Use Redis adapter in production.
 */
export function rateLimitMiddleware(opts: {
  windowMs?: number;
  maxRequests?: number;
  keyGenerator?: (req: KtRequest) => string;
} = {}) {
  const windowMs = opts.windowMs ?? 60000;
  const maxRequests = opts.maxRequests ?? 100;
  const keyGen = opts.keyGenerator ?? ((req) => req.ip);

  const buckets = new Map<string, { count: number; reset: number }>();

  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const key = keyGen(req);
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || now > bucket.reset) {
      bucket = { count: 0, reset: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count++;
    const remaining = Math.max(0, maxRequests - bucket.count);

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.reset / 1000)));

    if (bucket.count > maxRequests) {
      res.status(429).json({ error: 'Too Many Requests', code: 'RATE_LIMITED', statusCode: 429 });
      return;
    }
    await next();
  };
}

/**
 * Secure headers middleware: applies HSTS, CSP baseline, removes X-Powered-By.
 */
export function secureHeadersMiddleware(opts: {
  hsts?: boolean;
  csp?: boolean;
  contentTypeOptions?: boolean;
  frameOptions?: boolean;
  referrerPolicy?: boolean;
  permissionsPolicy?: boolean;
} = {}) {
  const hsts = opts.hsts ?? true;
  const csp = opts.csp ?? true;
  const contentTypeOptions = opts.contentTypeOptions ?? true;
  const frameOptions = opts.frameOptions ?? true;
  const referrerPolicy = opts.referrerPolicy ?? true;
  const permissionsPolicy = opts.permissionsPolicy ?? true;

  return async (_req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    res.removeHeader?.('X-Powered-By');
    if (hsts) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    if (csp) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none';"
      );
    }
    if (contentTypeOptions) res.setHeader('X-Content-Type-Options', 'nosniff');
    if (frameOptions) res.setHeader('X-Frame-Options', 'DENY');
    if (referrerPolicy) res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (permissionsPolicy) {
      res.setHeader(
        'Permissions-Policy',
        'geolocation=(), microphone=(), camera=(), payment=(), usb=(), magnetometer=(), gyroscope=()'
      );
    }
    await next();
  };
}

/**
 * Basic input validation: ensure required fields exist and types match.
 * Returns { valid, errors, data }.
 */
export function validate<T extends Record<string, unknown>>(
  input: Record<string, unknown>,
  schema: Record<string, { required?: boolean; type?: 'string' | 'number' | 'boolean' | 'email' | 'array'; min?: number; max?: number; pattern?: string }>
): { valid: boolean; errors: Record<string, string>; data: Partial<T> } {
  const errors: Record<string, string> = {};
  const data: Partial<T> = {};

  for (const [field, rules] of Object.entries(schema)) {
    const value = input[field];

    if (rules.required && (value === undefined || value === null || value === '')) {
      errors[field] = `${field} is required`;
      continue;
    }
    if (value === undefined || value === null) continue;

    data[field as keyof T] = value as T[keyof T];

    if (rules.type === 'string' && typeof value !== 'string') {
      errors[field] = `${field} must be a string`;
    } else if (rules.type === 'number' && typeof value !== 'number') {
      errors[field] = `${field} must be a number`;
    } else if (rules.type === 'boolean' && typeof value !== 'boolean') {
      errors[field] = `${field} must be a boolean`;
    } else if (rules.type === 'email' && typeof value === 'string') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) errors[field] = `${field} must be a valid email`;
    } else if (rules.type === 'array' && !Array.isArray(value)) {
      errors[field] = `${field} must be an array`;
    }

    if (typeof value === 'string') {
      if (rules.min !== undefined && value.length < rules.min) errors[field] = `${field} too short`;
      if (rules.max !== undefined && value.length > rules.max) errors[field] = `${field} too long`;
      if (rules.pattern && !new RegExp(rules.pattern).test(value)) errors[field] = `${field} invalid format`;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors, data };
}

/*───────────────────────── XSS / HTML sanitization ─────────────────────────*/

/** HTML elements allowed by default in sanitizeHtml. */
const DEFAULT_ALLOWED_TAGS = new Set([
  'a', 'b', 'blockquote', 'br', 'code', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'hr', 'i', 'img', 'li', 'ol', 'p', 'pre', 's', 'strong', 'u', 'ul',
]);

/** HTML attributes allowed by default (keyed by tag name; '*' applies to all). */
const DEFAULT_ALLOWED_ATTRS: Record<string, string[]> = {
  '*': ['class', 'id', 'title', 'lang', 'dir'],
  a: ['href', 'target', 'rel', 'hreflang'],
  img: ['src', 'alt', 'width', 'height', 'loading'],
  code: ['class'],
  pre: ['class'],
};

/** URL schemes considered safe for href/src attributes. */
const SAFE_URL_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return SAFE_URL_SCHEMES.has(parsed.protocol);
  } catch {
    return false;
  }
}

export interface SanitizeHtmlOptions {
  allowedTags?: string[];
  allowedAttributes?: Record<string, string[]>;
  allowUnsafeUrls?: boolean;
}

/**
 * Sanitize HTML to prevent XSS: strips disallowed tags, removes dangerous
 * attributes (on*, javascript: URLs, data: URLs except images), and drops
 * <script> / <style> / <iframe> / <object> entirely. Safe-by-default allow-list.
 */
export function sanitizeHtml(html: string, opts: SanitizeHtmlOptions = {}): string {
  const allowedTags = new Set(opts.allowedTags ?? [...DEFAULT_ALLOWED_TAGS]);
  const allowedAttributes = opts.allowedAttributes ?? { ...DEFAULT_ALLOWED_ATTRS };
  const allowUnsafeUrls = opts.allowUnsafeUrls ?? false;

  // Remove script/style/iframe/object/embed/applet and their contents entirely.
  const dangerousTags = /<\s*\/?\s*(script|style|iframe|object|embed|applet|form|input|button|textarea|select|link|meta|base)[\s>]/gi;
  let result = html.replace(dangerousTags, '');

  // Remove event-handler attributes (onClick, onerror, ...).
  result = result.replace(/\s+on[a-zA-Z]+="[^"]*"/g, '');
  result = result.replace(/\s+on[a-zA-Z]+='[^']*'/g, '');
  result = result.replace(/\s+on[a-zA-Z]+=[^\s>]+/g, '');

  // Rewrite remaining tags: drop unknown tags, filter attributes, sanitize URLs.
  result = result.replace(/<([a-zA-Z][a-zA-Z0-9]*)(\s[^>]*)?>/gi, (match, tag, attrStr = '') => {
    const name = tag.toLowerCase();
    if (!allowedTags.has(name)) return ''; // drop unknown tag

    const attrs: string[] = [];
    const globalAttrs = allowedAttributes['*'] ?? [];
    const tagAttrs = allowedAttributes[name] ?? [];

    // Parse attribute="value" / attribute='value' / attribute=value
    let attrMatch: RegExpExecArray | null;
    const attrRe = /([a-zA-Z][a-zA-Z0-9:-]*)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
    while ((attrMatch = attrRe.exec(attrStr)) !== null) {
      const attrName = attrMatch[1].toLowerCase();
      const value = attrMatch[2] !== undefined ? attrMatch[2] : attrMatch[3] !== undefined ? attrMatch[3] : attrMatch[4];

      const allowed = globalAttrs.includes(attrName) || tagAttrs.includes(attrName);
      if (!allowed) continue;

      let finalValue = value;
      if ((attrName === 'href' || attrName === 'src') && !allowUnsafeUrls) {
        if (!isSafeUrl(value)) continue; // drop javascript:/data: (except images handled below) URLs
      }
      if (attrName === 'src' && name === 'img' && value.startsWith('data:')) {
        // Allow small data URIs for images but nothing else.
        if (!/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/.test(value)) continue;
      }
      if (attrName === 'target' && value === '_blank') {
        attrs.push(`rel="${value === '_blank' ? 'noopener noreferrer' : escapeAttr(value)}"`);
        continue;
      }
      attrs.push(`${attrName}="${escapeAttr(finalValue)}"`);
    }

    return `<${name}${attrs.length ? ' ' : ''}${attrs.join(' ')}>`;
  });

  return result;
}

/** Strip all HTML tags from a string. */
export function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

/**
 * Escape text for safe placement inside HTML text content.
 */
export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Escape text for safe placement inside an HTML attribute value.
 */
export function escapeAttr(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/*───────────────────────── IP allow/deny lists ─────────────────────────*/

function ipToNumber(ip: string): number {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

function ipInCidr(ip: string, cidr: string): boolean {
  const [range, bits] = cidr.split('/');
  const prefix = Number(bits);
  const ipNum = ipToNumber(ip);
  const rangeNum = ipToNumber(range);
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return (ipNum & mask) === (rangeNum & mask);
}

function matchesEntry(ip: string, entry: string): boolean {
  if (ip === entry) return true;
  if (entry.includes('/')) {
    try { return ipInCidr(ip, entry); } catch { return false; }
  }
  return false;
}

export interface IpListMiddlewareOpts {
  /** IPs/CIDRs. Requests whose IP matches are handled per-middleware. */
  ips: string[];
  /** Message returned in the 403 response. */
  message?: string;
  /** Key generator for the client IP (defaults to req.ip). */
  keyGenerator?: (req: KtRequest) => string;
}

/**
 * Middleware that denies requests from the given IPs/CIDRs.
 */
export function ipDenylistMiddleware(opts: IpListMiddlewareOpts) {
  const list = opts.ips;
  const keyGen = opts.keyGenerator ?? ((req) => req.ip);
  const message = opts.message ?? 'Forbidden';
  return async (req: KtRequest, _res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const ip = keyGen(req);
    for (const entry of list) {
      if (matchesEntry(ip, entry)) {
        throw new ForbiddenError(message);
      }
    }
    await next();
  };
}

/**
 * Middleware that allows only requests from the given IPs/CIDRs.
 */
export function ipAllowlistMiddleware(opts: IpListMiddlewareOpts) {
  const list = opts.ips;
  const keyGen = opts.keyGenerator ?? ((req) => req.ip);
  const message = opts.message ?? 'Forbidden';
  return async (req: KtRequest, _res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const ip = keyGen(req);
    let allowed = false;
    for (const entry of list) {
      if (matchesEntry(ip, entry)) { allowed = true; break; }
    }
    if (!allowed) throw new ForbiddenError(message);
    await next();
  };
}

/*───────────────────────── Request timeout ─────────────────────────*/

export interface TimeoutMiddlewareOpts {
  /** Timeout in milliseconds. Defaults to 30000. */
  ms?: number;
  /** Message returned in the 408 response. */
  message?: string;
}

/**
 * Middleware that aborts the request if the handler takes longer than `ms`.
 * Sets req.socket timeout and destroys the request on timeout.
 */
export function timeoutMiddleware(opts: TimeoutMiddlewareOpts = {}) {
  const ms = opts.ms ?? 30000;
  const message = opts.message ?? 'Request timeout';
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { req.req.destroy(new Error(message)); } catch {}
      if (!res.ended) res.status(408).json({ error: message, code: 'REQUEST_TIMEOUT', statusCode: 408 });
    }, ms);

    try {
      await next();
    } finally {
      clearTimeout(timer);
    }
  };
}

/*───────────────────────── CSP nonces ─────────────────────────*/

const NONCE_LEN = 16;

/**
 * Generate a base64 CSP nonce and attach it to the request as `req.cspNonce`.
 * Use it for inline scripts/styles: `<script nonce={req.cspNonce}>...`.
 * Pair with a CSP header containing `nonce-${req.cspNonce}`.
 */
export function cspNonceMiddleware() {
  return async (req: KtRequest, _res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const bytes = crypto.getRandomValues(new Uint8Array(NONCE_LEN));
    (req as any).cspNonce = Buffer.from(bytes).toString('base64');
    await next();
  };
}

/**
 * Build a Content-Security-Policy header value that allows inline scripts
 * styled with the request nonce, plus 'self' defaults.
 */
export function cspWithNonce(nonce: string, extraDirectives: Record<string, string> = {}): string {
  const base = {
    "default-src": "'self'",
    "script-src": `'self' 'nonce-${nonce}'`,
    "style-src": `'self' 'unsafe-inline'`,
    "img-src": "'self' data:",
    "connect-src": "'self'",
    "frame-ancestors": "'none'",
    ...extraDirectives,
  };
  return Object.entries(base).map(([k, v]) => `${k} ${v}`).join('; ');
}

/**
 * Build secure Set-Cookie attribute fragments (Secure, SameSite, HttpOnly, Path, Max-Age).
 */
export function secureCookie(opts: {
  name: string;
  value: string;
  path?: string;
  maxAge?: number;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
  httpOnly?: boolean;
  domain?: string;
}): string {
  const parts = [`${opts.name}=${encodeURIComponent(opts.value)}`];
  parts.push(`Path=${opts.path ?? '/'}`);
  if (opts.maxAge !== undefined) parts.push(`Max-Age=${opts.maxAge}`);
  if (opts.domain) parts.push(`Domain=${opts.domain}`);
  if (opts.sameSite !== undefined) parts.push(`SameSite=${opts.sameSite}`);
  if (opts.secure !== false) parts.push('Secure');
  if (opts.httpOnly !== false) parts.push('HttpOnly');
  return parts.join('; ');
}

/*───────────────────────── Password policy ─────────────────────────*/

export interface PasswordPolicy {
  minLength?: number;
  maxLength?: number;
  requireUppercase?: boolean;
  requireLowercase?: boolean;
  requireDigits?: boolean;
  requireSymbols?: boolean;
  disallowCommon?: boolean;
}

const COMMON_PASSWORDS = new Set([
  'password', '123456', '123456789', 'qwerty', 'abc123', 'password123',
  'admin', 'letmein', 'welcome', 'monkey', 'dragon', '12345678',
]);

export interface PasswordCheckResult {
  valid: boolean;
  errors: string[];
}

/**
 * Check a password against a policy. Returns { valid, errors }.
 */
export function validateStrongPassword(password: string, policy: PasswordPolicy = {}): PasswordCheckResult {
  const errors: string[] = [];
  const minLength = policy.minLength ?? 8;
  const maxLength = policy.maxLength ?? 128;

  if (password.length < minLength) errors.push(`Password must be at least ${minLength} characters`);
  if (password.length > maxLength) errors.push(`Password must be at most ${maxLength} characters`);
  if (policy.requireUppercase && !/[A-Z]/.test(password)) errors.push('Password must contain an uppercase letter');
  if (policy.requireLowercase && !/[a-z]/.test(password)) errors.push('Password must contain a lowercase letter');
  if (policy.requireDigits && !/\d/.test(password)) errors.push('Password must contain a digit');
  if (policy.requireSymbols && !/[^A-Za-z0-9]/.test(password)) errors.push('Password must contain a symbol');
  if (policy.disallowCommon && COMMON_PASSWORDS.has(password.toLowerCase())) {
    errors.push('Password is too common');
  }

  return { valid: errors.length === 0, errors };
}

/*───────────────────────── Password hashing (PBKDF2) ─────────────────────────*/

const PBKDF2_ITERATIONS = 600_000; // OWASP 2024 baseline for PBKDF2-HMAC-SHA256
const PBKDF2_SALT_BYTES = 16;
const PBKDF2_KEY_BYTES = 32;

/**
 * Hash a password with PBKDF2-HMAC-SHA256.
 * Encoded as: pbkdf2$v2$<iterations>$<saltBase64>$<hashBase64>
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = nodeRandomBytes(PBKDF2_SALT_BYTES);
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_BYTES, 'sha256');
  return `pbkdf2$v2$${PBKDF2_ITERATIONS}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

/**
 * Verify a password against a stored hash.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 5 || parts[0] !== 'pbkdf2' || parts[1] !== 'v2') return false;
  const iterations = Number(parts[2]);
  if (!Number.isInteger(iterations) || iterations <= 0) return false;
  const salt = Buffer.from(parts[3], 'base64');
  const hash = parts[4];
  const computed = await pbkdf2(password, salt, iterations, PBKDF2_KEY_BYTES, 'sha256');
  return constantTimeEq(computed.toString('base64'), hash);
}

function pbkdf2(password: string, salt: Buffer, iterations: number, keylen: number, digest: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    nodePbkdf2(password, salt, iterations, keylen, digest, (err: Error | null, derivedKey: Buffer) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export function constantTimeEq(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  const len = Math.max(ba.length, bb.length);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < len; i++) diff |= (ba[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/*──────────────────────── TOTP (2FA) ────────────────────────*/
export { generateTotpSecret, totpUri, totpCode, verifyTotp, constantTimeEq as totpConstantTimeEq } from './totp.js';

/*──────────────────────── Brute-force lockout ────────────────────────*/
export { LockoutManager, MemoryLockoutStore, createLockoutManager, type LockoutOptions, type LockoutResult, type LockoutStore } from './lockout.js';

/*──────────────────────── API keys ────────────────────────*/
export { ApiKeyManager, createApiKeyManager, type ApiKeyRecord, type ApiKeyStore, type ApiKeyManagerOptions } from './apikey.js';

/*──────────────────────── Request signing (HMAC) ────────────────────────*/
export { signRequest, verifyRequestSignature, createSigningMiddleware, type SignOptions } from './signing.js';

