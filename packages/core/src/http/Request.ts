import { IncomingMessage, ServerResponse } from 'node:http';
import { getContext } from '../context/index.js';

export interface ParsedCookies {
  [name: string]: string;
}

const DANGEROUS_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

export interface KtRequestInput {
  [key: string]: string | string[] | undefined;
}

export interface ServerTrustOptions {
  /** Set of trusted proxy IPs/CIDRs. When empty, forwarding headers are ignored. */
  trustedProxies?: string[];
}

export class KtRequest {
  public readonly url: string;
  public readonly method: string;
  public readonly headers: IncomingMessage['headers'];
  public readonly socket: IncomingMessage['socket'];
  public readonly ip: string;
  public readonly query: URLSearchParams;
  public readonly pathname: string;
  public readonly body: any = undefined;
  public readonly files: Map<string, any> = new Map();

  // Security/session extensions (populated by middleware)
  public _csrfExempt?: boolean;
  public csrfToken?: string;
  public _params?: Record<string, string>;
  public session?: any;

  private _cookies: ParsedCookies | null = null;
  private _input: KtRequestInput | null = null;

  constructor(
    public readonly req: IncomingMessage,
    public readonly res: ServerResponse,
    rawBody?: any,
    opts: ServerTrustOptions = {}
  ) {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    this.url = req.url ?? '/';
    this.method = req.method ?? 'GET';
    this.headers = req.headers;
    this.socket = req.socket;
    this.ip = this.extractIp(opts.trustedProxies ?? []);
    this.query = url.searchParams;
    this.pathname = url.pathname;
    this.body = rawBody;
  }

  private extractIp(trustedProxies: string[]): string {
    const socketAddr = this.socket.remoteAddress ?? '127.0.0.1';
    // Only trust forwarding headers when the immediate connection comes from a trusted proxy.
    if (trustedProxies.length === 0 || !this.isTrusted(socketAddr, trustedProxies)) {
      return socketAddr;
    }
    const forwarded = this.headers['x-forwarded-for'];
    if (Array.isArray(forwarded)) {
      // Take the rightmost untrusted hop (the client) — leftmost entries may be spoofed by proxies.
      const candidates = forwarded.map((s) => s.trim()).filter(Boolean);
      for (let i = candidates.length - 1; i >= 0; i--) {
        if (!this.isTrusted(candidates[i], trustedProxies)) {
          return candidates[i];
        }
      }
      return socketAddr;
    }
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    const realIp = this.headers['x-real-ip'];
    if (typeof realIp === 'string') return realIp;
    return socketAddr;
  }

  private isTrusted(ip: string, trusted: string[]): boolean {
    if (trusted.includes(ip)) return true;
    // Support CIDR notation (e.g. '10.0.0.0/8').
    for (const entry of trusted) {
      if (entry.includes('/')) {
        try {
          if (this.ipInCidr(ip, entry)) return true;
        } catch {
          // ignore malformed CIDR
        }
      }
    }
    return false;
  }

  private ipInCidr(ip: string, cidr: string): boolean {
    const [range, bits] = cidr.split('/');
    const prefix = Number(bits);
    const ipNum = this.ipToNumber(ip);
    const rangeNum = this.ipToNumber(range);
    const mask = (0xffffffff << (32 - prefix)) >>> 0;
    return (ipNum & mask) === (rangeNum & mask);
  }

  private ipToNumber(ip: string): number {
    return ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
  }

  /**
   * Parse and return cookies from the Cookie header.
   */
  cookies(): ParsedCookies {
    if (this._cookies) return this._cookies;
    const cookieHeader = this.headers.cookie;
    const cookies: ParsedCookies = {};
    if (cookieHeader) {
      for (const part of cookieHeader.split(';')) {
        const [name, ...valueParts] = part.trim().split('=');
        if (name) cookies[name.trim()] = valueParts.join('=');
      }
    }
    this._cookies = cookies;
    return cookies;
  }

  cookie(name: string): string | undefined {
    return this.cookies()[name];
  }

  /**
   * Return parsed body + query input merged. Query params take precedence?
   * Body takes precedence over query (form POST bodies usually do).
   */
  input(): KtRequestInput {
    if (this._input) return this._input;
    const input: KtRequestInput = {};
    // Query params
    for (const [key, value] of this.query) {
      if (input[key] === undefined) {
        input[key] = value;
      } else if (Array.isArray(input[key])) {
        (input[key] as string[]).push(value);
      } else {
        input[key] = [input[key] as string, value];
      }
    }
    // Body
    if (this.body && typeof this.body === 'object') {
      for (const [key, value] of Object.entries(this.body)) {
        if (isDangerousKey(key)) continue;
        input[key] = value as string | string[];
      }
    }
    this._input = input;
    return input;
  }

  inputOnly(key: string): string | undefined {
    const val = this.input()[key];
    if (val === undefined) return undefined;
    if (Array.isArray(val)) return val[0];
    return val;
  }

  get context() {
    return getContext();
  }
}
