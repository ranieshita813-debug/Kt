/**
 * @kt/cli — automated server bootstrap
 *
 * `createServer()` builds a fully-wired Kt Server with secure defaults:
 * security headers, CSRF, rate limiting, CORS (opt-in), session, hooks
 * lifecycle, per-request timeout, and error pages — all driven by options
 * and environment variables. No manual middleware wiring required.
 *
 * Lives in @kt/cli (built after @kt/core, @kt/security, @kt/session) so there
 * is no circular type dependency.
 *
 * @example
 *   import { createServerFromEnv } from '@kt/cli';
 *   import { router } from './routes.js';
 *   const server = createServerFromEnv({ port: 3000 });
 *   server.getRouter().use(router);
 *   await server.listen();
 */

import { Server, type ServerOptions, Middleware } from '@kt/core';
import {
  secureHeadersMiddleware,
  csrfMiddleware,
  rateLimitMiddleware,
  corsMiddleware,
  ipDenylistMiddleware,
  ipAllowlistMiddleware,
  timeoutMiddleware,
  cspNonceMiddleware,
} from '@kt/security';
import { sessionMiddleware } from '@kt/session';

/** Options for createServer, extending ServerOptions with automation toggles. */
export interface BootstrapOptions extends ServerOptions {
  /** Enable secure headers middleware (HSTS, CSP, X-Frame-Options, etc.). Default true. */
  secureHeaders?: boolean;
  /** Enable CSRF protection on state-changing methods. Default true. */
  csrf?: boolean;
  /** Enable rate limiting. Default true. */
  rateLimit?: boolean;
  /** Enable CORS. Default false (secure-by-default). */
  cors?: boolean;
  /** Enable session middleware. Default false unless session.secret is set. */
  session?: boolean;
  /** Session secret (required when session is enabled). */
  sessionSecret?: string;
  /** Per-request timeout in ms. Default 30000. */
  timeout?: number;
  /** IP deny list (CIDRs supported). */
  denyIps?: string[];
  /** IP allow list (CIDRs supported). When set, only these IPs may access. */
  allowIps?: string[];
  /** Additional global middleware to run after built-ins. */
  middleware?: Middleware[];
}

/**
 * Create a Server with secure, automated defaults.
 *
 * Applies, in order:
 *   1. IP allow/deny lists
 *   2. Secure headers (HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy)
 *   3. CSP nonce (req.cspNonce)
 *   4. CORS (only when enabled)
 *   5. Rate limiting
 *   6. CSRF protection (POST/PUT/PATCH/DELETE)
 *   7. Session (when enabled)
 *   8. Per-request timeout
 *   9. User-supplied middleware
 *   10. Router
 */
export function createServer(opts: BootstrapOptions = {}): Server {
  const server = new Server({
    port: opts.port,
    host: opts.host,
    https: opts.https,
    trustedProxies: opts.trustedProxies,
    hideErrorDetails: opts.hideErrorDetails ?? true,
    hooks: opts.hooks,
    timeout: opts.timeout ?? 30_000,
  });

  // 1. IP allow/deny lists
  if (opts.denyIps?.length) {
    server.use(ipDenylistMiddleware({ ips: opts.denyIps }));
  }
  if (opts.allowIps?.length) {
    server.use(ipAllowlistMiddleware({ ips: opts.allowIps }));
  }

  // 2. Secure headers
  if (opts.secureHeaders !== false) {
    server.use(secureHeadersMiddleware({}));
  }

  // 3. CSP nonce (available on req.cspNonce for inline scripts)
  server.use(cspNonceMiddleware());

  // 4. CORS (opt-in)
  if (opts.cors) {
    server.use(corsMiddleware({ origin: '*', credentials: true }));
  }

  // 5. Rate limiting
  if (opts.rateLimit !== false) {
    server.use(rateLimitMiddleware({ windowMs: 60_000, maxRequests: 100 }));
  }

  // 6. CSRF
  if (opts.csrf !== false) {
    server.use(csrfMiddleware({ ignoreSafeMethods: true }));
  }

  // 7. Session
  if (opts.session !== false && opts.sessionSecret) {
    server.use(sessionMiddleware({
      cookieName: 'kt_session',
      secret: opts.sessionSecret,
      secure: opts.https !== undefined,
      sameSite: 'lax',
      maxAge: 1209600,
    }));
  }

  // 8. User-supplied middleware runs after built-ins
  for (const mw of opts.middleware ?? []) {
    server.use(mw);
  }

  return server;
}

/** Create a server from environment variables with sensible defaults. */
export function createServerFromEnv(opts: Partial<BootstrapOptions> = {}): Server {
  const port = opts.port ?? (process.env.PORT ? Number(process.env.PORT) : 3000);
  const host = opts.host ?? process.env.HOST ?? '0.0.0.0';
  const sessionSecret = opts.sessionSecret ?? process.env.SESSION_SECRET ?? process.env.APP_KEY;
  let https;
  if (process.env.HTTPS_KEY && process.env.HTTPS_CERT) {
    https = { key: process.env.HTTPS_KEY, cert: process.env.HTTPS_CERT };
  }

  return createServer({
    ...opts,
    port,
    host,
    https,
    hideErrorDetails: opts.hideErrorDetails ?? true,
    sessionSecret: sessionSecret ?? undefined,
    cors: process.env.CORS_ENABLED === 'true',
    rateLimit: process.env.RATE_LIMIT_ENABLED !== 'false',
    csrf: process.env.CSRF_ENABLED !== 'false',
    secureHeaders: process.env.SECURE_HEADERS_ENABLED !== 'false',
    session: sessionSecret ? true : false,
    timeout: process.env.REQUEST_TIMEOUT_MS ? Number(process.env.REQUEST_TIMEOUT_MS) : undefined,
  });
}

