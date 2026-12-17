/*──────────────────────── @kt/security — TOTP (2FA) ────────────────────────
 * Time-based One-Time Password (RFC 6238) for two-factor authentication.
 * Works in Node and modern browsers (uses Web Crypto where available).
 *
 *   import { generateTotpSecret, totpUri, verifyTotp } from '@kt/security/totp';
 *
 *   const secret = generateTotpSecret();            // base32 secret
 *   const uri = totpUri(secret, 'user@example.com', 'Kt App'); // otpauth:// URI
 *   const valid = verifyTotp(secret, '123456');     // true/false
 * ─────────────────────────────────────────────────────────────*/

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function getCrypto(): Crypto {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') return crypto as Crypto;
  throw new Error('Web Crypto API is required for TOTP');
}

/** Generate a random base32-encoded TOTP secret (160 bits / 32 chars). */
export function generateTotpSecret(length = 32): string {
  const bytes = new Uint8Array(Math.ceil((length * 5) / 8));
  getCrypto().getRandomValues(bytes);
  let out = '';
  let bits = 0, bitCount = 0;
  for (const b of bytes) {
    bits = (bits << 8) | b; bitCount += 8;
    while (bitCount >= 5) {
      out += BASE32[(bits >>> (bitCount - 5)) & 31]; bitCount -= 5;
    }
  }
  return out.slice(0, length);
}

function decodeBase32(input: string): Uint8Array {
  const s = input.trim().replace(/[=]+$/, '').toUpperCase();
  let bits = 0, bitCount = 0; const out: number[] = [];
  for (const ch of s) {
    const v = BASE32.indexOf(ch); if (v === -1) continue;
    bits = (bits << 5) | v; bitCount += 5;
    if (bitCount >= 8) { out.push((bits >>> (bitCount - 8)) & 0xff); bitCount -= 8; }
  }
  return new Uint8Array(out);
}

async function hmacSha1(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const crypto = getCrypto();
  const imported = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', imported, data);
  return new Uint8Array(sig);
}

function dynamicTruncation(hash: Uint8Array): number {
  const offset = hash[hash.length - 1] & 0x0f;
  const binary = ((hash[offset] & 0x7f) << 24) |
                 ((hash[offset + 1] & 0xff) << 16) |
                 ((hash[offset + 2] & 0xff) << 8) |
                 (hash[offset + 3] & 0xff);
  return binary % 1_000_000;
}

function timeStep(now = Date.now()): number {
  return Math.floor(now / 30_000);
}

/** Compute the 6-digit TOTP code for a secret at the current time step. */
export async function totpCode(secret: string, now = Date.now()): Promise<string> {
  const key = decodeBase32(secret);
  let counter = BigInt(timeStep(now));
  const data = new Uint8Array(8);
  for (let i = 7; i >= 0; i--) { data[i] = Number(counter & 0xffn); counter >>= 8n; }
  const hash = await hmacSha1(key, data);
  return String(dynamicTruncation(hash)).padStart(6, '0');
}

/** Build an `otpauth://` provisioning URI (for Google Authenticator, Authy, etc.). */
export function totpUri(secret: string, account: string, issuer = 'Kt'): string {
  const enc = (s: string) => encodeURIComponent(s);
  return `otpauth://totp/${enc(issuer)}:${enc(account)}?secret=${enc(secret)}&issuer=${enc(issuer)}&digits=6&period=30`;
}

/** Verify a user-supplied 6-digit code against a secret. Accepts the current
 *  and adjacent time steps (±1) to tolerate clock drift / entry delay. */
export async function verifyTotp(secret: string, code: string, now = Date.now()): Promise<boolean> {
  const expected = /^\d{6}$/.test(code) ? code : '';
  if (!expected) return false;
  const step = timeStep(now);
  for (let offset = -1; offset <= 1; offset++) {
    const c = await totpCode(secret, (step + offset) * 30_000);
    if (constantTimeEq(c, expected)) return true;
  }
  return false;
}

export function constantTimeEq(a: string, b: string): boolean {
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  const len = Math.max(ba.length, bb.length);
  let diff = ba.length ^ bb.length;
  for (let i = 0; i < len; i++) diff |= (ba[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

export default { generateTotpSecret, totpUri, totpCode, verifyTotp, constantTimeEq };
