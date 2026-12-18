---
title: Security
description: Secure-by-default headers, CSRF, CORS, rate limiting.
---

# Security

Kt is **secure-by-default**. Every security feature is enabled unless explicitly disabled.

## Secure Headers

Applied automatically on every response:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy` (baseline)
- `X-Powered-By` removed

```typescript
import { secureHeadersMiddleware } from '@kt/security';

server.use(secureHeadersMiddleware());
```

## CSRF Protection

Per-session CSRF tokens validated on state-changing methods (POST/PUT/PATCH/DELETE):

```typescript
import { csrfMiddleware } from '@kt/security';

router.post('/login', (req, res) => res.json({ ok: true }), csrfMiddleware());
```

The session middleware automatically generates and sets an `XSRF-TOKEN` cookie. Include it in requests:

```javascript
// Form
<input type="hidden" name="_token" value="{{ csrfToken }}" />

// Header
fetch('/api/users', {
  headers: { 'X-CSRF-TOKEN': token }
});
```

## CORS

**Disabled by default.** Enable explicitly when needed:

```typescript
import { corsMiddleware } from '@kt/security';

server.use(corsMiddleware({
  origin: 'https://example.com',
  methods: ['GET', 'POST'],
  credentials: true,
}));
```

## Rate Limiting

Token-bucket rate limiter:

```typescript
import { rateLimitMiddleware } from '@kt/security';

server.use(rateLimitMiddleware({
  windowMs: 60000,    // 1 minute
  maxRequests: 100,   // 100 requests per minute
}));
```

Response headers:
- `X-RateLimit-Limit`
- `X-RateLimit-Remaining`
- `X-RateLimit-Reset`

Returns `429 Too Many Requests` when limit exceeded.

## Input Validation

Validate request input with schemas:

```typescript
import { validate } from '@kt/security';

const result = validate(req.input(), {
  email: { required: true, type: 'email' },
  name: { required: true, type: 'string', min: 2, max: 50 },
  age: { required: false, type: 'number', min: 0, max: 150 },
});

if (!result.valid) {
  return res.status(422).json({ errors: result.errors });
}
const data = result.data; // Validated, stripped of unknown fields
```

## Password Hashing

```typescript
import { hashPassword, verifyPassword } from '@kt/security';

const hash = await hashPassword('secret123');
const valid = await verifyPassword('secret123', hash);
```

## SQL Injection Protection

All ORM queries use parameterized bindings:

```typescript
// Safe
await User.where('email', userInput);

// Never do this
// await db.query(`SELECT * FROM users WHERE email = '${userInput}'`);
```
