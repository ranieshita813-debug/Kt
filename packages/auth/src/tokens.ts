/**
 * Token utilities for @kt/auth.
 *
 * - JWT (JSON Web Tokens) signed with HMAC-SHA256 via Web Crypto.
 * - Opaque random tokens (password reset, email verification) signed with HMAC.
 *
 * All signing/verification uses the Web Crypto API available in Node 24+.
 */

import { constantTimeEq } from '@kt/security';

const JWT_ALG = 'HS256';
const HEADER = { alg: JWT_ALG, typ: 'JWT' };

function base64UrlEncode(data: ArrayBuffer | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  return Buffer.from(bytes).toString('base64url');
}

function base64UrlDecode(input: string): Uint8Array {
  // base64url -> standard base64
  let base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  const buf = Buffer.from(base64, 'base64');
  return new Uint8Array(buf);
}

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

/**
 * Sign a JWT. Payload is any JSON-serializable object.
 * `expiresIn` is seconds from now (optional).
 */
export async function signJwt(
  payload: Record<string, unknown>,
  secret: string,
  opts?: { expiresInSeconds?: number; notBefore?: boolean }
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claims: Record<string, unknown> = { ...payload, iat: now };
  if (opts?.expiresInSeconds) claims.exp = now + opts.expiresInSeconds;

  const headerB64 = base64UrlEncode(JSON.stringify(HEADER));
  const payloadB64 = base64UrlEncode(JSON.stringify(claims));
  const signingInput = `${headerB64}.${payloadB64}`;

  const key = await importKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  const sigB64 = base64UrlEncode(sig);

  return `${signingInput}.${sigB64}`;
}

/**
 * Verify a JWT and return its payload, or null if invalid/expired.
 */
export async function verifyJwt<Payload extends Record<string, unknown> = Record<string, unknown>>(
  token: string,
  secret: string
): Promise<Payload | null> {
  try {
    const [headerB64, payloadB64, sigB64] = token.split('.');
    if (!headerB64 || !payloadB64 || !sigB64) return null;

    const signingInput = `${headerB64}.${payloadB64}`;
    const key = await importKey(secret);
    const sig = base64UrlDecode(sigB64);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sig,
      new TextEncoder().encode(signingInput)
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlDecode(payloadB64));
    const payload = JSON.parse(payloadJson) as Payload;

    if (payload.exp !== undefined && typeof payload.exp === 'number') {
      if (Math.floor(Date.now() / 1000) >= payload.exp) return null;
    }
    if (payload.nbf !== undefined && typeof payload.nbf === 'number') {
      if (Math.floor(Date.now() / 1000) < payload.nbf) return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Generate a cryptographically random opaque token (URL-safe).
 */
export function generateOpaqueToken(lengthBytes = 32): string {
  const bytes = crypto.getRandomValues(new Uint8Array(lengthBytes));
  return Buffer.from(bytes).toString('base64url');
}

/**
 * Sign an opaque token with HMAC so it can be verified later (e.g. password reset).
 * Returns `token.signature` where signature is base64url HMAC of the token.
 */
export async function signOpaqueToken(token: string, secret: string): Promise<string> {
  const key = await importKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(token));
  return `${token}.${base64UrlEncode(sig)}`;
}

/**
 * Verify a signed opaque token. Returns the token string if valid, else null.
 * Uses constant-time comparison on the signature.
 */
export async function verifyOpaqueToken(
  signed: string,
  secret: string
): Promise<string | null> {
  try {
    const dot = signed.lastIndexOf('.');
    if (dot === -1) return null;
    const token = signed.slice(0, dot);
    const sigB64 = signed.slice(dot + 1);
    const key = await importKey(secret);
    const sig = base64UrlDecode(sigB64);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sig,
      new TextEncoder().encode(token)
    );
    if (!valid) return null;
    return token;
  } catch {
    return null;
  }
}

/**
 * Constant-time equality helper for comparing secrets (e.g. reset tokens).
 */
export function constantTimeEqStr(a: string, b: string): boolean {
  return constantTimeEq(a, b);
}
