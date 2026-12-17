# @kt/static

Kt static: static asset serving with esbuild bundling and hashed filenames.

## Install

```bash
npm install @kt/static   # workspace: packages/static
```

## Overview

```ts
import { staticMiddleware } from '@kt/static';

server.use(staticMiddleware({
  publicDir: './public',
  urlPrefix: '/assets',
  maxAge: 31536000, // 1 year
}));
```

## Features

- Serves files from a public directory with correct MIME types.
- Path-traversal protection (`..` and symlink escape rejected unless allowed).
- Directory index (`index.html`) support.
- Configurable `Cache-Control` via `maxAge`.
- Hashed filenames for cache-busting (via esbuild bundling).

## Options

| Option | Default |
|---|---|
| `publicDir` | (required) |
| `urlPrefix` | `'/'` |
| `maxAge` | `0` |
| `followSymlinks` | `false` |

## Dependencies

None.
