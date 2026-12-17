# @kt/security

Kt security: CSRF, CORS, rate limiting, input validation, secure headers, and
crypto. Secure by default.

## Install

```bash
npm install @kt/security   # workspace: packages/security
```

## Overview

```ts
import {
  csrfMiddleware,
  corsMiddleware,
  rateLimitMiddleware,
  secureHeadersMiddleware,
  validate,
  sanitizeHtml,
  hashPassword,
  verifyPassword,
} from '@kt/security';
```

## Middleware

| Middleware | Purpose |
|---|---|
| `csrfMiddleware` | CSRF token validation on state-changing methods |
| `corsMiddleware` | Cross-origin resource sharing (disabled by default) |
| `rateLimitMiddleware` | Token-bucket rate limiting (in-memory) |
| `secureHeadersMiddleware` | HSTS, CSP, X-Content-Type-Options, X-Frame-Options, etc. |
| `ipDenylistMiddleware` / `ipAllowlistMiddleware` | IP/CIDR access control |
| `timeoutMiddleware` | Request timeout (408) |
| `cspNonceMiddleware` | CSP nonce per request |

## Validation & sanitization

```ts
const { valid, errors, data } = validate(body, {
  email: { required: true, type: 'email' },
  password: { required: true, type: 'string', min: 8 },
});

const clean = sanitizeHtml(html); // XSS-safe allow-list
```

## Crypto

- `hashPassword` / `verifyPassword` — PBKDF2-HMAC-SHA256 (600k iterations, OWASP baseline).
- `csrfToken` / `csrfVerify` / `csrfRotate` — CSRF token generation & verification.
- `secureCookie` — build Secure/SameSite/HttpOnly cookie fragments.
- `constantTimeEq` — timing-safe comparison.

## Password policy

`validateStrongPassword(password, policy)` enforces length, case, digits, symbols,
and common-password checks.

## Dependencies

None.
