---
title: Routing
description: Programmatic and file-based routing in Kt.
---

# Routing

Kt supports two routing modes: **programmatic** and **file-based**. You can use both in the same application.

## Programmatic Routing

Register routes directly in your route files:

```typescript
import { Route } from '@kt/core';

export const routes = (router: any) => {
  // Basic routes
  router.get('/', (req, res) => res.html('<h1>Home</h1>'));
  router.post('/login', (req, res) => res.json({ ok: true }));
  router.put('/users/:id', (req, res) => res.json({ updated: true }));
  router.delete('/users/:id', (req, res) => res.json({ deleted: true }));
  router.patch('/users/:id', (req, res) => res.json({ patched: true }));

  // Route parameters
  router.get('/users/:id', (req, res) => {
    const id = req._params?.id;
    res.json({ userId: id });
  });

  // Wildcard/splat routes
  router.get('/files/*', (req, res) => {
    const path = req._params?.splat;
    res.json({ filePath: path });
  });

  // Named routes (for URL generation)
  router.get('/profile', (req, res) => res.html('Profile'), []).name('profile');
  
  // Generate URL
  const url = router.urlFor('profile'); // '/profile'
};
```

### Route Methods

| Method | Description |
|--------|-------------|
| `router.get()` | Handle GET requests |
| `router.post()` | Handle POST requests |
| `router.put()` | Handle PUT requests |
| `router.patch()` | Handle PATCH requests |
| `router.delete()` | Handle DELETE requests |
| `router.any()` | Handle any HTTP method |

## File-Based Routing

Files in the `pages/` directory automatically become routes:

```
pages/
├── index.ts              -> GET /
├── about.ts              -> GET /about
├── users/
│   ├── index.ts          -> GET /users
│   └── [id].ts           -> GET /users/:id
└── blog/
    └── [[...slug]].ts    -> GET /blog/* (splat)
```

### Enable File-Based Routing

```typescript
import { Server } from '@kt/core';

const server = new Server({ port: 3000 });

await server.usePages('./pages', async (filePath) => {
  const mod = await import(filePath);
  return mod.default; // The page handler
});
```

### Page Handler Signature

Each page exports a default handler:

```typescript
// pages/users/[id].ts
export default async (req, res) => {
  const id = req._params?.id;
  res.json({ userId: id });
};
```

## Route Groups

Group routes with shared prefix, middleware, and name prefix:

```typescript
router.group('/api', (api: any) => {
  api.get('/users', (req, res) => res.json(users));
  api.post('/users', (req, res) => res.json({ created: true }));
}, [authMiddleware]); // middleware applied to all routes in group
```

## Middleware

Apply middleware to routes or groups:

```typescript
// Route-level middleware
router.get('/admin', (req, res) => res.html('Admin'), [authMiddleware, csrfMiddleware]);

// Group-level middleware
router.group('/admin', (api: any) => {
  api.get('/dashboard', (req, res) => res.html('Dashboard'));
}, [authMiddleware]);
```

## Router API

| Method | Description |
|--------|-------------|
| `router.get(path, handler, middleware?)` | Register GET route |
| `router.post(path, handler, middleware?)` | Register POST route |
| `router.put(path, handler, middleware?)` | Register PUT route |
| `router.patch(path, handler, middleware?)` | Register PATCH route |
| `router.delete(path, handler, middleware?)` | Register DELETE route |
| `router.any(path, handler, middleware?)` | Register any method route |
| `router.group(prefix, routes, middleware?)` | Create route group |
| `router.urlFor(name, params)` | Generate URL for named route |
| `router.match(method, pathname)` | Match request to route |
