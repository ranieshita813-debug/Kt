/*──────────────────────── @kt/security — request signing (HMAC) ────────────────────────
 * Verify that a request was signed by a party sharing a secret key, and that it
 * hasn't been tampered with or replayed. Ideal for webhooks and service-to-service
 * calls.
 *
 *   import { signRequest, verifyRequestSignature, createSigningMiddleware } from '@kt/security/signing';
 *
 *   const signature = await signRequest({ method, path, body }, secret);   // caller
 *   // receiver:
 *   server.use(createSigningMiddleware({ secret, header: 'x-ktsignature' }));
 * ─────────────────────────────────────────────────────────────*/

import { createHmac, timingSafeEqual } from 'node:crypto';
import { constantTimeEq } from './totp.js';

export interface SignOptions {
  /** Header name carrying the signature. Default 'x-ktsignature'. */
  header?: string;
  /** Max age in ms for a signed request (replay protection). Default 5 minutes. */
  maxAgeMs?: number;
  /** Shared secret. */
  secret: string;
  /** Include the timestamp header name. Default 'x-kttimestamp'. */
  timestampHeader?: string;
}

function canonicalString(parts: { method: string; path: string; body?: string; timestamp?: number }): string {
  const body = parts.body ?? '';
  return `${parts.method.toUpperCase()}\n${parts.path}\n${parts.timestamp ?? 0}\n${body}`;
}

/** Produce an HMAC-SHA256 signature hex string for a request. */
export async function signRequest(opts: {
  method: string;
  path: string;
  body?: string | object;
  secret: string;
  timestamp?: number;
}): Promise<{ signature: string; timestamp: number }> {
  const timestamp = opts.timestamp ?? Date.now();
  const body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body ?? {});
  const canonical = canonicalString({ method: opts.method, path: opts.path, body, timestamp });
  const signature = createHmac('sha256', opts.secret).update(canonical).digest('hex');
  return { signature, timestamp };
}

/** Verify an HMAC signature and freshness. Returns true if valid and not stale. */
export async function verifyRequestSignature(opts: {
  method: string;
  path: string;
  body?: string | object;
  signature: string;
  timestamp: number;
  secret: string;
  maxAgeMs?: number;
}): Promise<boolean> {
  const now = Date.now();
  const maxAge = opts.maxAgeMs ?? 5 * 60 * 1000;
  if (Math.abs(now - opts.timestamp) > maxAge) return false;
  const { signature } = await signRequest({
    method: opts.method, path: opts.path, body: opts.body, secret: opts.secret, timestamp: opts.timestamp,
  });
  return constantTimeEq(signature, opts.signature);
}

/** Express/Kt-style middleware: verifies the `x-ktsignature` header against the
 *  request body, method, path, and `x-kttimestamp`. Attaches nothing on success. */
export function createSigningMiddleware(opts: SignOptions) {
  const header = opts.header ?? 'x-ktsignature';
  const tsHeader = opts.timestampHeader ?? 'x-kttimestamp';
  const maxAgeMs = opts.maxAgeMs ?? 5 * 60 * 1000;
  return async (req: any, res: any, next: () => void | Promise<void>): Promise<void> => {
    const signature = req.headers?.[header] ?? req.headers?.[header.toLowerCase()];
    const timestamp = req.headers?.[tsHeader] ?? req.headers?.[tsHeader.toLowerCase()];
    const ts = timestamp ? Number(timestamp) : 0;
    const sig = Array.isArray(signature) ? signature[0] : signature;
    if (!sig) { const e: any = new Error('Missing request signature'); e.statusCode = 401; e.code = 'SIGNATURE_REQUIRED'; throw e; }
    const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const ok = await verifyRequestSignature({
      method: req.method, path: req.pathname, body, signature: sig, timestamp: ts, secret: opts.secret, maxAgeMs,
    });
    if (!ok) { const e: any = new Error('Invalid or stale request signature'); e.statusCode = 401; e.code = 'SIGNATURE_INVALID'; throw e; }
    await next();
  };
}

export default { signRequest, verifyRequestSignature, createSigningMiddleware };
