# @kt/static-optimize

Automatic static optimization for the Kt framework: prerender routes to static
HTML and serve them with SSR fallback.

## Install

```bash
npm install @kt/static-optimize   # workspace: packages/static-optimize
```

Dependencies: `@kt/core`, `@kt/serverless`.

## Overview

```ts
import { Server } from '@kt/core';
import { prerender, createStaticOptimizer } from '@kt/static-optimize';

const server = new Server();
// … register routes …

// Build-time: prerender all crawlable GET routes to dist/
await prerender(server, { outDir: './dist' });

// Runtime: serve static files, fall back to live SSR.
server.use(createStaticOptimizer(server, { outDir: './dist' }));
await server.listen(3000);
```

## API

- `prerender(server, options)` — crawl GET routes without path params and render
  each to `<path>/index.html` under `outDir`.
- `createStaticOptimizer(server, options)` — middleware that serves prerendered
  static HTML when available, falling back to live SSR.

## Options (`PrerenderOptions`)

| Option | Default |
|---|---|
| `outDir` | `'./dist'` |
| `prefix` | `'/'` |
| `routes` | (crawled when omitted) |
| `indexFile` | `'index.html'` |
| `writeHtmlCopy` | `false` |

## Options (`StaticOptimizerOptions`)

| Option | Default |
|---|---|
| `outDir` | `'./dist'` |
| `indexFile` | `'index.html'` |
| `ssrFallback` | `true` |

## Notes

- Only parameter-less GET routes are crawled (predictable URLs). Pass `routes`
  to prerender specific paths.
- Great for SEO and CDN hosting; dynamic routes still use live SSR.
