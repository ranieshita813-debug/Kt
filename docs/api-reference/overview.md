---
title: API Reference
description: API reference for @kt/* packages.
---

# API Reference

## @kt/core

### Server

```typescript
import { Server } from '@kt/core';

const server = new Server({ port: 3000, host: '0.0.0.0' });
server.use(middleware);
await server.usePages('./pages', loadPage);
await server.listen(3000, '0.0.0.0');
await server.close();
```

### Router

```typescript
import { Router } from '@kt/core';

const router = new Router();
router.get('/path', handler, middleware);
router.post('/path', handler, middleware);
router.urlFor('name', { id: '1' });
router.match('GET', '/path');
```

### Request

```typescript
req.method      // HTTP method
req.url         // Full URL
req.pathname    // Path without query
req.query       // URLSearchParams
req.ip          // Client IP
req.cookies()   // Parse cookies
req.cookie(name)// Get single cookie
req.input()     // Get all input (query + body)
req.inputOnly(key) // Get single input
req._params     // Route parameters
req.session     // Session (if middleware active)
req.csrfToken   // CSRF token (if session active)
```

### Response

```typescript
res.status(code)    // Set status code
res.setHeader(name, value) // Set header
res.json(body, status)  // Send JSON
res.html(body, status)  // Send HTML
res.text(body, status)  // Send text
res.send(body, status, contentType) // Send raw
res.redirect(url, status) // Redirect
res.stream()  // Get raw response for streaming
res.ended     // Check if response ended
```

## @kt/view

```typescript
import { renderToString, renderToStream, Layout, Container, Heading, createElement } from '@kt/view';

const html = await renderToString(element);
renderToStream(element, res, req);
```

## @kt/orm

```typescript
import { Model, QueryBuilder, Connection, SQLiteConnection } from '@kt/orm';

class User extends Model {
  static table = 'users';
  static fillable = ['name', 'email'];
}

await User.create({ name: 'Alice' });
await User.find(1);
await User.all();
await User.where('email', 'x');
await User.delete();
```

## @kt/security

```typescript
import { csrfMiddleware, rateLimitMiddleware, secureHeadersMiddleware, corsMiddleware, validate, hashPassword, verifyPassword } from '@kt/security';

secureHeadersMiddleware()
csrfMiddleware()
rateLimitMiddleware({ windowMs: 60000, maxRequests: 100 })
corsMiddleware({ origin: 'https://example.com' })
validate(input, schema)
await hashPassword(password)
await verifyPassword(password, hash)
```

## @kt/session

```typescript
import { sessionMiddleware } from '@kt/session';

server.use(sessionMiddleware({
  cookieName: 'kt_session',
  secret: 'your-secret',
  secure: false,
  sameSite: 'strict',
}));

// In route handler
req.session.get('key')
req.session.put('key', 'value')
req.session.forget('key')
req.session.flush()
await req.session.save()
await req.session.destroy()
```

## @kt/cache

```typescript
import { CacheManager, MemoryStore } from '@kt/cache';

const cache = new CacheManager(new MemoryStore());
await cache.get(key)
await cache.set(key, value, ttl)
await cache.forget(key)
await cache.flush()
await cache.remember(key, ttl, fn)
```
