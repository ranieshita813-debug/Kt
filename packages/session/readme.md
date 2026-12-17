# @kt/session

Kt session: encrypted signed cookies and server-side session stores.

## Install

```bash
npm install @kt/session   # workspace: packages/session
```

## Overview

```ts
import { Session, sessionMiddleware } from '@kt/session';

server.use(sessionMiddleware({
  cookieName: 'kt_session',
  secret: process.env.SESSION_SECRET!,
  secure: process.env.APP_ENV === 'production',
  sameSite: 'lax',
  maxAge: 1209600, // 2 weeks
}));
```

In a route handler:

```ts
router.get('/cart', (req, res) => {
  const session = req.session;
  const cart = session.get('cart') ?? [];
  session.put('cart', cart);
  res.json({ cart });
});
```

## API

- `Session` — server-side session backed by an encrypted, signed cookie
  (AES-GCM + HMAC via Web Crypto).
  - `get(key)`, `put(key, value)`, `forget(key)`, `flush()`, `save()`, `destroy()`.
- `sessionMiddleware(opts)` — attaches `req.session`, sets `csrfToken`,
  issues `kt_session` (HttpOnly) and `XSRF-TOKEN` cookies on every response.

## Security

- Session cookie is `HttpOnly`, `SameSite`, and `Secure` by default.
- Tokens are AES-GCM encrypted + HMAC signed; tampered cookies are rejected.
- CSRF token is issued per session and validated by `@kt/security` `csrfMiddleware`.

## Dependencies

None.
