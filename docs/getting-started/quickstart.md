---
title: Quickstart
description: Build your first Kt app in minutes.
---

# Quick Start

Build a simple "Hello World" application in 5 minutes.

## 1. Create the App

```bash
node packages/cli/dist/bin/kt.js new hello-kt
cd hello-kt
npm install
```

## 2. Add a Route

Edit `routes/web.ts`:

```typescript
import { Route } from '@kt/core';

export const routes = (router: any) => {
  router.get('/', (_req, res) => {
    res.html('<h1>Hello, Kt!</h1><p>Your framework is running.</p>');
  });

  router.get('/about', (_req, res) => {
    res.json({ name: 'Kt', version: '1.0.0' });
  });
};
```

## 3. Start the Server

```bash
node dist/server.js
```

## 4. Test It

```bash
curl http://localhost:3000/
# <h1>Hello, Kt!</h1><p>Your framework is running.</p>

curl http://localhost:3000/about
# {"name":"Kt","version":"1.0.0"}
```

## 5. Add a Database Model

```bash
npx kt make:model Post
```

Edit `app/Models/Post.ts`:

```typescript
import { Model } from '@kt/orm';

export class Post extends Model {
  static table = 'posts';
  static fillable = ['title', 'body', 'published'];
}
```

Use it in a route:

```typescript
router.get('/posts', async (_req, res) => {
  const posts = await Post.all();
  res.json({ posts });
});
```

That's it! You have a full-stack web framework running. Continue to the [Routing Guide](./../routing/overview.md) to learn more.
