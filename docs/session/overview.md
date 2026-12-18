---
title: Sessions
description: Encrypted, signed session cookies.
---

# Sessions

Kt provides encrypted, signed session cookies using Web Crypto (AES-GCM + HMAC-SHA256).

## Setup

```typescript
import { sessionMiddleware } from '@kt/session';

server.use(sessionMiddleware({
  cookieName: 'kt_session',
  secret: process.env.SESSION_SECRET, // Required
  secure: false,                      // true in production (HTTPS)
  sameSite: 'strict',                 // 'strict', 'lax', or 'none'
  maxAge: 1209600,                    // 2 weeks
}));
```

## Using Sessions

```typescript
router.get('/session', async (req, res) => {
  const sess = req.session;

  // Read
  const value = sess.get('key');

  // Write
  sess.put('key', 'value');

  // Remove
  sess.forget('key');

  // Clear all
  sess.flush();

  // Persist to cookie
  await sess.save();

  res.json({ value: sess.get('key') });
});
```

## CSRF Token Integration

The session middleware automatically generates a CSRF token and stores it in the session:

```typescript
router.get('/', (req, res) => {
  const csrfToken = req.csrfToken; // Available on request
  res.html(`<input type="hidden" name="_token" value="${csrfToken}" />`);
});
```

## Security

- Cookies are `HttpOnly` (not accessible via JavaScript)
- Cookies are `SameSite=Strict` by default
- Cookies are `Secure` in production (HTTPS only)
- Session data is encrypted with AES-GCM
- Session data is signed with HMAC-SHA256
- Tampered cookies are rejected
