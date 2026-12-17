# @kt/auth

Advanced authentication for Kt — JWT issuance/verification, opaque tokens, sessions,
RBAC, password reset, and email verification.

## Install

```bash
npm install @kt/auth   # workspace: packages/auth
```

## Overview

`@kt/auth` provides authentication building blocks on top of `@kt/core`,
`@kt/security`, and `@kt/session`:

- **JWT** — `signJwt`, `verifyJwt` for signed access/refresh tokens.
- **Opaque tokens** — `generateOpaqueToken`, `signOpaqueToken`, `verifyOpaqueToken`
  for revocable, bearer-style tokens.
- **AuthManager** — high-level login/register/logout/refresh orchestration backed by
  a `UserAdapter` and `TokenStore`.
- **Middleware** — `authMiddleware`, `guestMiddleware`, `roleMiddleware`,
  `permissionMiddleware`, `emailVerifiedMiddleware`, `initAuthMiddleware`.
- **Password hashing** — PBKDF2-HMAC-SHA256 via `@kt/security` (`hashPassword`,
  `verifyPassword`).

## Quick example

```ts
import { AuthManager, MemoryTokenStore } from '@kt/auth';
import { InMemoryUserAdapter } from './app/Adapters/UserAdapter.js';

const adapter = new InMemoryUserAdapter();
const store = new MemoryTokenStore();

const auth = new AuthManager(
  {
    secret: process.env.APP_KEY!,
    issuer: 'https://app.example.com',
    audience: 'my-app',
    accessTokenTtlSeconds: 15 * 60,
    refreshTokenTtlSeconds: 7 * 24 * 60 * 60,
  },
  adapter,
  store
);

// In a route handler:
const { tokens, user } = await auth.login({ email, password });
```

## Adapters & stores

Implement `UserAdapter` to load users from your database, and `TokenStore` to
persist issued tokens (so they can be revoked). A `MemoryTokenStore` is bundled
for development and tests.

## Middleware

```ts
import { authMiddleware, roleMiddleware } from '@kt/auth';

// Require a signed-in user
router.get('/profile', authMiddleware({ json: true }), (req, res) => {
  res.json({ user: req.user });
});

// Require admin role
router.get('/admin', authMiddleware({ json: true }), roleMiddleware(['admin']), (req, res) => {
  res.json({ ok: true });
});
```

## Security notes

- Keep `APP_KEY` / `SESSION_SECRET` secret and rotate it on compromise.
- JWT access tokens are short-lived by default; use refresh tokens for rotation.
- Opaque tokens are revocable but require a store lookup on each request.
