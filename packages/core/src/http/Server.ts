import { createServer, Server as HttpServer, RequestListener } from 'node:http';
import { createServer as createHttpsServer, Server as HttpsServer } from 'node:https';
import { KtRequest } from './Request.js';
import { KtResponse } from './Response.js';
import { Router, type RouteHandler } from '../router/Router.js';
import { FileRouter, type PageRoute } from '../router/FileRouter.js';
import { runWithContext, generateRequestId } from '../context/index.js';
import { toErrorResponse, HttpException, RequestTimeoutError, type KtError } from '../error/index.js';
import { Hooks, lifecycle, type KtLifecycleEvents, type RequestContext, type ResponseInfo, type RouteMatchInfo } from '@kt/hooks';
import { join } from 'node:path';

const MAX_BODY_SIZE = 1024 * 1024; // 1 MiB

function safeDecode(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

function hookShouldStop(result: unknown): result is { stop: true; value?: unknown } {
  return Boolean(result && typeof result === 'object' && (result as { stop?: unknown }).stop === true);
}

function parseBody(req: import('node:http').IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let data = '';
    let aborted = false;
    const onAbort = () => { aborted = true; req.destroy(); };
    req.on('aborted', onAbort);
    req.on('close', () => { if (!aborted) onAbort(); });
    req.on('data', (chunk) => {
      if (aborted) return;
      data += chunk.toString();
      if (Buffer.byteLength(data) > MAX_BODY_SIZE) {
        aborted = true;
        req.destroy();
        reject(new Error('Request body too large'));
      }
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const ct = req.headers['content-type'] ?? '';
        if (ct.includes('application/json')) {
          try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); }
        } else if (ct.includes('application/x-www-form-urlencoded')) {
          const params: Record<string, any> = {};
          for (const pair of data.split('&')) {
            const [k, v] = pair.split('=').map(safeDecode);
            if (k !== undefined && k !== '__proto__' && k !== 'prototype' && k !== 'constructor') {
              params[k] = v;
            }
          }
          resolve(params);
        } else {
          resolve(data || undefined);
        }
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export type Middleware = (
  req: KtRequest,
  res: KtResponse,
  next: () => void | Promise<void>
) => void | Promise<void>;

/**
 * Options for {@link Server.useWeb}.
 */
export interface UseWebOptions {
  /** Loader for page files. Defaults to dynamic import() returning `mod.default`. */
  loadPage?: (absolutePath: string) => Promise<RouteHandler>;
  /** Loader for error page files. Defaults to dynamic import() returning `mod.default`. */
  loadErrorPage?: (absolutePath: string) => Promise<RouteHandler>;
}

/**
 * Result of {@link Server.useWeb}.
 */
export interface UseWebResult {
  routes: PageRoute[];
  errors: PageRoute[];
}

export interface ServerOptions {
  port?: number;
  host?: string;
  https?: {
    key: string;
    cert: string;
  };
  middleware?: Middleware[];
  /** Trusted proxy IPs/CIDRs. When empty, X-Forwarded-For/X-Real-Ip are ignored for req.ip. */
  trustedProxies?: string[];
  /** When true, non-KtError messages are replaced with a generic message in responses. */
  hideErrorDetails?: boolean;
  /** Hooks instance for request lifecycle events (defaults to the shared @kt/hooks lifecycle). */
  hooks?: Hooks;
  /** Per-request timeout in milliseconds. Requests exceeding it receive a 408. */
  timeout?: number;
}

/**
 * A single recorded error detail.
 */
export interface ErrorDetail {
  statusCode: number;
  message: string;
  path: string;
  method: string;
  timestamp: number;
}

/**
 * In-memory store of all errors encountered by the server, keyed by status code.
 * Useful for introspection, logging, and error-page reporting.
 */
export class ErrorStore {
  private errors: Map<number, ErrorDetail[]> = new Map();

  /** Record an error detail. Keeps the most recent 50 entries per status code. */
  record(detail: ErrorDetail): void {
    const list = this.errors.get(detail.statusCode) ?? [];
    list.push(detail);
    if (list.length > 50) list.shift();
    this.errors.set(detail.statusCode, list);
  }

  /** All errors grouped by status code. */
  all(): Map<number, ErrorDetail[]> {
    return new Map(this.errors);
  }

  /** Errors for a specific status code. */
  forStatus(statusCode: number): ErrorDetail[] {
    return [...(this.errors.get(statusCode) ?? [])];
  }

  /** Total number of recorded errors. */
  size(): number {
    let total = 0;
    for (const list of this.errors.values()) total += list.length;
    return total;
  }
}

export class Server {
  private server: HttpServer | HttpsServer | null = null;
  private router: Router;
  private errorRouter: Router;
  private globalMiddleware: Middleware[] = [];
  private port: number;
  private host: string;
  private https?: { key: string; cert: string };
  private trustedProxies: string[];
  private hideErrorDetails: boolean;
  private hooks: Hooks;
  private timeout: number;
  private errors: ErrorStore;

  constructor(options: ServerOptions = {}) {
    this.router = new Router();
    this.errorRouter = new Router();
    this.port = options.port ?? 3000;
    this.host = options.host ?? '0.0.0.0';
    this.globalMiddleware = options.middleware ?? [];
    this.https = options.https;
    this.trustedProxies = options.trustedProxies ?? [];
    this.hideErrorDetails = options.hideErrorDetails ?? false;
    this.hooks = options.hooks ?? lifecycle;
    this.timeout = options.timeout ?? 0;
    this.errors = new ErrorStore();
  }

  getRouter(): Router {
    return this.router;
  }

  use(middleware: Middleware): this {
    this.globalMiddleware.push(middleware);
    return this;
  }

  /**
   * Enable file-system routing from a pages directory.
   * Each .ts/.js file under pagesDir becomes a GET route:
   *   pages/index.ts          -> GET /
   *   pages/about.ts          -> GET /about
   *   pages/users/[id].ts     -> GET /users/:id
   *   pages/blog/[[...slug]].ts -> GET /blog/*splat
   *
   * loadPage is an async function that maps a file path to a route handler.
   */
  async usePages(
    pagesDir: string,
    loadPage: (absolutePath: string) => Promise<RouteHandler>
  ): Promise<PageRoute[]> {
    const fileRouter = new FileRouter(this.router, pagesDir);
    return fileRouter.scan(loadPage);
  }

  /**
   * Register error pages from a directory. Each file becomes an error handler:
   *   errors/404.tsx   -> rendered on 404
   *   errors/500.tsx   -> rendered on 500
   *   errors/[code].tsx -> rendered on any status code (catch-all)
   *
   * The error context is exposed on the request as:
   *   req._errorStatus   (number)  - the HTTP status code
   *   req._errorMessage  (string)  - the error / not-found message
   *
   * loadErrorPage maps a file path to a route handler (req, res) => void | Promise<void>.
   */
  async useErrors(
    errorsDir: string,
    loadErrorPage: (absolutePath: string) => Promise<RouteHandler>
  ): Promise<PageRoute[]> {
    const fileRouter = new FileRouter(this.errorRouter, errorsDir);
    return fileRouter.scan(loadErrorPage);
  }

  /**
   * Enable the `/routes` convention: file-based routes from `routes/pages/` and custom
   * error pages from `routes/errors/`. No `routes/web.ts` file is required.
   *
   *   routes/pages/index.tsx        -> GET /
   *   routes/pages/about.tsx        -> GET /about
   *   routes/pages/users/[id].tsx   -> GET /users/:id
   *   routes/errors/404.tsx         -> rendered on 404
   *   routes/errors/500.tsx         -> rendered on 500
   *
   * Each page file exports a default route handler `(req, res) => void | Promise<void>`.
   */
  async useWeb(
    webDir: string,
    options: UseWebOptions = {}
  ): Promise<UseWebResult> {
    const pagesDir = join(webDir, 'pages');
    const errorsDir = join(webDir, 'errors');

    /** Import a page file, transparently using the pre-compiled `.js` output
     *  when the source is `.ts`/`.tsx` (callers pre-compile via @kt/jsx `compileDir`). */
    const loadTsxPage = async (absolutePath: string): Promise<RouteHandler> => {
      const jsPath = absolutePath.replace(/\.(tsx|ts)$/, '.js');
      try {
        const mod = await import(jsPath);
        return (mod.default ?? mod) as RouteHandler;
      } catch {
        // Fall back to importing the source directly (environments with a TSX loader).
        const mod = await import(absolutePath);
        return (mod.default ?? mod) as RouteHandler;
      }
    };

    const loadPage = options.loadPage ?? loadTsxPage;
    const loadErrorPage =
      options.loadErrorPage ?? loadTsxPage;

    const [routes, errors] = await Promise.all([
      this.usePages(pagesDir, loadPage),
      this.useErrors(errorsDir, loadErrorPage).catch(() => [] as PageRoute[]),
    ]);

    return { routes, errors };
  }

  /**
   * Render a registered error page for a given status code, falling back to a
   * wildcard [code] page. Returns true if an error page was rendered.
   *
   * Error pages are registered under paths like `/404` (exact) and `/:code`
   * (wildcard), relative to the errors directory.
   */
  private async renderErrorPage(
    req: KtRequest,
    res: KtResponse,
    statusCode: number,
    message: string
  ): Promise<boolean> {
    // Try exact match first (e.g. /404), then wildcard (/:code).
    for (const path of [`/${statusCode}`, '/:code']) {
      const match = this.errorRouter.match('GET', path);
      if (!match) continue;
      (req as any)._errorStatus = statusCode;
      (req as any)._errorMessage = message;
      (req as any)._params = match.params;
      await match.route.handler(req, res);
      return true;
    }
    return false;
  }

  /**
   * Render a self-contained HTML fallback error page when no custom error page
   * matches. Contains no view dependency (avoids the core→view→seo→core cycle)
   * and works even when `@kt/view` is unavailable.
   */
  private renderFallbackErrorPage(
    req: KtRequest,
    res: KtResponse,
    statusCode: number,
    message: string
  ): void {
    const escaped = String(message).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const title = statusCode === 404 ? 'Not Found' : statusCode === 500 ? 'Internal Server Error' : 'Error';
    const body = `
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${title} · Kt</title>
<style>body{font-family:system-ui,sans-serif;background:#0B0D12;color:#E6E8EE;display:grid;place-items:center;min-height:100vh;margin:0}.card{background:#161A22;border-radius:1rem;padding:2rem 3rem;text-align:center;box-shadow:0 20px 50px -24px rgba(11,13,18,.6)}.pill{display:inline-flex;align-items:center;gap:.5rem;font-size:.75rem;font-weight:500;border:1px solid #E6E8EE;border-radius:9999px;padding:.4rem .9rem;color:#9AA3B5}.dot{width:.5rem;height:.5rem;border-radius:50%;background:#E11D2E}h1{font-size:2rem;margin:1rem 0;color:#fff}p{color:#9AA3B5;max-width:28rem;margin:0 auto 1.5rem} .btn{display:inline-flex;align-items:center;justify-content:center;height:3rem;padding:0 1.7rem;border-radius:9999px;font-weight:700;text-decoration:none}.btn-p{background:#E11D2E;color:#fff}.btn-s{border:1.5px solid #E6E8EE;color:#E6E8EE;margin-left:.5rem}</style></head>
<body><div class="card"><div class="pill"><span class="dot"></span>error · ${statusCode}</div><h1>${title}</h1><p>${escaped}</p><a href="/" class="btn btn-p">Go to homepage</a><button class="btn btn-s" onclick="history.back()">Go back</button></div></body></html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(statusCode).html(body);
  }

  /**
   * Build the Node request listener that runs middleware + router.
   * Fires @kt/hooks lifecycle events at each stage.
   */
  buildListener(): RequestListener {
    return async (rawReq, rawRes) => {
      const req = new KtRequest(rawReq, rawRes, undefined, {
        trustedProxies: this.trustedProxies,
      });
      const res = new KtResponse(rawRes);

      // Security headers baseline
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

      const requestId = generateRequestId();
      const startTime = Date.now();

      const ctx: RequestContext = {
        requestId,
        ip: req.ip,
        method: req.method,
        path: req.pathname,
      };

      // ---- beforeRequest hook (may short-circuit with a custom response) ----
      const before = await this.hooks.emit('beforeRequest', ctx);
      if (hookShouldStop(before)) {
        const payload = (before as any).value;
        let beforeStatusCode = 200;
        if (payload) {
          beforeStatusCode = (payload as any).statusCode ?? 200;
          res.status(beforeStatusCode).json((payload as any).body ?? { error: 'Hook Intercepted' });
        } else {
          res.status(204).end();
          beforeStatusCode = 204;
        }
        await this.hooks.emit('afterRequest', ctx, { statusCode: beforeStatusCode });
        return;
      }

      const handleRequest = async (): Promise<void> => {
        await runWithContext(
          { requestId, traceId: requestId, ip: req.ip, startTime },
          async () => {
            let statusCode = 200;
            try {
              // Parse request body before middleware/route handlers run
              let body: any = undefined;
              try {
                body = await parseBody(rawReq);
              } catch {
                res.status(400).json({ error: 'Bad Request', code: 'BAD_REQUEST', statusCode: 400 });
                statusCode = 400;
                return;
              }
              (req as any).body = body;

              await this.runMiddlewareChain(req, res, this.globalMiddleware);
              if (res.ended) return;

              // ---- beforeRoute hook ----
              await this.hooks.emit('beforeRoute', {
                routeName: null,
                path: req.pathname,
                params: {},
              });

              const match = this.router.match(req.method, req.pathname);
              if (!match) {
                statusCode = 404;
                this.recordError({ statusCode: 404, message: 'Not Found', path: req.pathname, method: req.method });
                const rendered = await this.renderErrorPage(req, res, 404, 'Not Found');
                if (rendered) return;
                this.renderFallbackErrorPage(req, res, 404, 'Not Found');
                return;
              }

              // Attach matched params to request context
              (req as any)._params = match.params;
              (res as any)._routeName = match.route.name;

              await this.hooks.emit('beforeRoute', {
                routeName: match.route.name,
                path: match.route.path,
                params: match.params,
              });

              await this.runMiddlewareChain(req, res, match.route.middleware);
              if (res.ended) return;

              await match.route.handler(req, res);
              if (!res.ended) {
                res.status(204).end();
                statusCode = 204;
              }
              await this.hooks.emit('afterRoute', {
                routeName: match.route.name,
                path: match.route.path,
                params: match.params,
              }, { statusCode, headers: {} });
            } catch (err) {
              const error = err as Error;
              await this.hooks.emit('onError', error, ctx);
              const errStatus = (error as KtError & { statusCode?: number }).statusCode ?? 500;
              statusCode = errStatus;

              // Record error details (status, message, path, timestamp) for all error codes.
              this.recordError({ statusCode: errStatus, message: error.message ?? 'Internal Server Error', path: req.pathname, method: req.method });

              const rendered = await this.renderErrorPage(req, res, errStatus, error.message ?? 'Internal Server Error');
              if (rendered) return;
              this.renderFallbackErrorPage(req, res, errStatus, error.message ?? 'Internal Server Error');
            } finally {
              await this.hooks.emit('afterRequest', ctx, { statusCode, headers: {} });
              // ---- onResponse hook ----
              try {
                await this.hooks.emit('onResponse', {
                  statusCode: res.res.statusCode ?? statusCode,
                  body: undefined,
                  headers: Object.fromEntries(
                    Object.entries(res.res.getHeaders() as Record<string, string | string[] | undefined>).map(
                      ([k, v]) => [k, Array.isArray(v) ? v.join(', ') : String(v ?? '')]
                    )
                  ),
                });
              } catch {
                // Hook failures must not clobber an already-sent response.
              }
            }
          }
        );
      };

      if (this.timeout && this.timeout > 0) {
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new RequestTimeoutError()), this.timeout);
        });
        try {
          await Promise.race([handleRequest(), timeoutPromise]);
        } catch (err) {
          // Request timed out: send a 408 if the response has not been sent yet.
          // handleRequest() may still be running in the background (slow handler);
          // we detach it and let the response close.
          if (!res.ended) {
            this.handleError(err as Error, req, res);
          }
        }
      } else {
        await handleRequest();
      }
    };
  }

  /**
   * Record an error detail (status code, message, path, method, timestamp).
   * Called for every error the server handles so all error codes are stored.
   */
  recordError(detail: Omit<ErrorDetail, 'timestamp'>): void {
    this.errors.record({ ...detail, timestamp: Date.now() });
  }

  /** All recorded errors, grouped by status code. */
  getErrors(): Map<number, ErrorDetail[]> {
    return this.errors.all();
  }

  private async runMiddlewareChain(
    req: KtRequest,
    res: KtResponse,
    middleware: Middleware[]
  ): Promise<void> {
    let index = 0;
    const next = async (): Promise<void> => {
      if (index >= middleware.length) return;
      const mw = middleware[index++];
      await mw(req, res, next);
    };
    await next();
  }

  private handleError(err: Error, req: KtRequest, res: KtResponse): void {
    if (res.ended) return;
    const response = toErrorResponse(err);
    // In production (hideErrorDetails), do not leak implementation error text to clients.
    res.status(response.statusCode).json({
      error: this.hideErrorDetails && !(err instanceof HttpException) ? 'Internal Server Error' : response.error,
      code: response.code,
      statusCode: response.statusCode,
    });
  }

  /**
   * Start listening on the configured port.
   */
  listen(port?: number, host?: string): Promise<void> {
    const listenPort = port ?? this.port;
    const listenHost = host ?? this.host;
    this.port = listenPort;
    this.host = listenHost;

    const listener = this.buildListener();
    const scheme = this.https ? 'https' : 'http';

    return new Promise((resolve, reject) => {
      this.server = this.https
        ? createHttpsServer({ key: this.https.key, cert: this.https.cert }, listener)
        : createServer(listener);
      this.server.listen(listenPort, listenHost, async () => {
        console.log(`[Kt] Server running on ${scheme}://${listenHost}:${listenPort}`);
        try {
          await this.hooks.emit('onBoot');
        } catch (err) {
          console.error('[Kt] onBoot hook failed:', err);
        }
        resolve();
      });
      this.server.on('error', reject);
    });
  }

  /**
   * Stop the server.
   */
  close(): Promise<void> {
    if (!this.server) return Promise.resolve();
    return new Promise(async (resolve, reject) => {
      this.server!.close(async (err) => {
        if (err) { reject(err); return; }
        try {
          await this.hooks.emit('onShutdown');
        } catch (hookErr) {
          console.error('[Kt] onShutdown hook failed:', hookErr);
        }
        resolve();
      });
    });
  }

  getPort(): number {
    return this.server?.address() ? (this.server.address() as any).port : this.port;
  }
}
