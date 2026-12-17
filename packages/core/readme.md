# @kt/core

Kt core: HTTP server, request/response, router, middleware pipeline. The
foundation package of the Kt framework.

## Install

```bash
npm install @kt/core   # workspace: packages/core
```

## Overview

```ts
import { Server, Router } from '@kt/core';

const server = new Server({ port: 3000, host: '0.0.0.0' });
const router = server.getRouter();

router.get('/hello', (_req, res) => {
  res.json({ message: 'Hello, Kt' });
});

await server.listen();
console.log('Server ready on :3000');
```

## Exports

- `Server`, `ServerOptions` — the HTTP server.
- `Middleware` — middleware function signature `(req, res, next) => void \| Promise<void>`.
- `ErrorStore`, `ErrorDetail` — error storage.
- `KtRequest`, `KtRequestInput`, `KtResponse`, `JsonBody` — request/response.
- `Router`, `Route`, `RouteHandler`, `RouterMiddleware` — routing.
- `FileRouter`, `PageRoute`, `fileToRoutePath` — file-based routing.
- `UseWebOptions`, `UseWebResult` — `/routes` convention options.
- `KtError`, `HttpException`, `NotFoundError`, `UnauthorizedError`, `ForbiddenError`,
  `TooManyRequestsError`, `RequestTimeoutError`, `ValidationError`, `toErrorResponse`.
- Context helpers: `runWithContext`, `getContext`, `getContextValue`,
  `setContextValue`, `generateRequestId`, `RequestContext`.

## File-based routes (`/routes` convention)

Call `server.useWeb('./routes')` to mount file-based pages from
`routes/pages/` and custom error pages from `routes/errors/`:

```
routes/pages/index.tsx        -> GET /
routes/pages/about.tsx        -> GET /about
routes/pages/users/[id].tsx   -> GET /users/:id
routes/errors/404.tsx         -> rendered on 404
routes/errors/500.tsx         -> rendered on 500
```

No `routes/web.ts` file is required.

## Programmatic routes

```ts
router.get('/api/posts', (req, res) => res.json({ posts }));
router.post('/api/posts', (req, res) => res.status(201).json({ created: true }));
```

## Dependencies

None (zero-dependency foundation).
