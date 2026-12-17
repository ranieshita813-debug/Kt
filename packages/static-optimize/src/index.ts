/**
 * @kt/static-optimize
 *
 * Automatic static optimization for the Kt framework.
 *
 * - `prerender()` crawls the server's GET routes and renders each to static
 *   HTML files under an output directory (great for SEO and CDN hosting).
 * - `createStaticOptimizer()` returns Kt middleware that serves prerendered
 *   static files when they exist, falling back to live SSR for dynamic routes.
 *
 * @example
 *   import { Server } from '@kt/core';
 *   import { prerender, createStaticOptimizer } from '@kt/static-optimize';
 *   const server = new Server();
 *   // ... register routes ...
 *
 *   // Build-time: prerender all crawlable routes to dist/
 *   await prerender(server, { outDir: './dist' });
 *
 *   // Runtime: serve static files, fall back to SSR.
 *   server.use(createStaticOptimizer(server, { outDir: './dist' }));
 *   await server.listen(3000);
 */

import { mkdir, readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Server } from '@kt/core';
import { KtRequest, KtResponse, Middleware } from '@kt/core';
import { createServerlessHandler, ServerlessRequest } from '@kt/serverless';

export interface PrerenderOptions {
  /** Output directory for static HTML files. Defaults to './dist'. */
  outDir?: string;
  /** Only prerender routes whose path matches this prefix. */
  prefix?: string;
  /** Explicit list of routes to prerender (overrides crawling). */
  routes?: string[];
  /** File name for directory indexes. Defaults to 'index.html'. */
  indexFile?: string;
  /** Also write a .html copy of each route. Defaults to true. */
  writeHtmlCopy?: boolean;
}

/** Result of prerendering a single route. */
export interface PrerenderResult {
  path: string;
  statusCode: number;
  file: string;
}

/**
 * Crawl the server's GET routes and prerender each to a static HTML file.
 *
 * Only routes without path parameters (`:id`, `*`) are crawled, since they
 * have predictable URLs. Pass `routes` to prerender specific paths instead.
 */
export async function prerender(
  server: Server,
  opts: PrerenderOptions = {}
): Promise<PrerenderResult[]> {
  const outDir = opts.outDir ?? './dist';
  const indexFile = opts.indexFile ?? 'index.html';
  const writeHtmlCopy = opts.writeHtmlCopy ?? false;
  const prefix = opts.prefix ?? '/';

  const routes: string[] = opts.routes ?? crawlRoutes(server, prefix);

  const handle = createServerlessHandler(server);
  const results: PrerenderResult[] = [];

  for (const path of routes) {
    const request: ServerlessRequest = {
      method: 'GET',
      url: path,
      headers: {},
      clientIp: '127.0.0.1',
    };
    const response = await handle(request);
    const html = Buffer.from(response.body).toString('utf8');

    // Write <path>/index.html for clean URLs.
    const dir = join(outDir, path === '/' ? '' : path.replace(/\/$/, ''));
    await mkdir(dir, { recursive: true });
    const indexPath = join(dir, indexFile);
    await writeFile(indexPath, html);
    results.push({ path, statusCode: response.statusCode, file: indexPath });

    // Optional: also write <path>.html as a fallback.
    if (writeHtmlCopy) {
      const htmlPath = join(outDir, path === '/' ? 'index' : path.replace(/\/$/, '') + '.html');
      await mkdir(dir, { recursive: true });
      await writeFile(htmlPath, html);
    }
    console.log(`[static-optimize] ${path} → ${indexPath} (${response.statusCode})`);
  }

  return results;
}

/** Crawl GET routes without path parameters from the server's router. */
function crawlRoutes(server: Server, prefix: string): string[] {
  const router = server.getRouter();
  const routes = router.getRoutes();
  const seen = new Set<string>();
  for (const route of routes) {
    if (route.method !== 'GET' && route.method !== 'ANY') continue;
    if (route.path.includes(':') || route.path.includes('*')) continue;
    const path = route.path === '/' ? '/' : route.path.replace(/\/$/, '');
    if (path.startsWith(prefix)) seen.add(path);
  }
  return [...seen].sort();
}

async function writeFile(file: string, content: string): Promise<void> {
  const fs = await import('node:fs/promises');
  await fs.writeFile(file, content, 'utf8');
}

/** Options for createStaticOptimizer. */
export interface StaticOptimizerOptions {
  /** Directory containing prerendered static HTML files. Defaults to './dist'. */
  outDir?: string;
  /** File name for directory indexes. Defaults to 'index.html'. */
  indexFile?: string;
  /** When true, fall back to live SSR if no static file matches. Defaults to true. */
  ssrFallback?: boolean;
}

/**
 * Create Kt middleware that serves prerendered static HTML when available,
 * falling back to live SSR (the next middleware / route handler) otherwise.
 *
 * @example
 *   server.use(createStaticOptimizer(server, { outDir: './dist' }));
 */
export function createStaticOptimizer(
  server: Server,
  opts: StaticOptimizerOptions = {}
): Middleware {
  const outDir = opts.outDir ?? './dist';
  const indexFile = opts.indexFile ?? 'index.html';
  const ssrFallback = opts.ssrFallback ?? true;

  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const path = req.pathname === '/' ? '' : req.pathname.replace(/\/$/, '');
    const candidates = [
      join(outDir, path, indexFile),           // /about -> outDir/about/index.html
      join(outDir, `${path}.html`),             // /about -> outDir/about.html
      join(outDir, path === '' ? indexFile : `${path}/index.html`),
    ];

    for (const file of candidates) {
      try {
        const fileStat = await stat(file);
        if (!fileStat.isFile()) continue;
        const html = await readFile(file, 'utf8');
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(html);
        return;
      } catch {
        // try next candidate
      }
    }

    if (ssrFallback) {
      await next();
    } else {
      res.status(404).setHeader('Content-Type', 'application/json').end(JSON.stringify({ error: 'Not Found' }));
    }
  };
}

