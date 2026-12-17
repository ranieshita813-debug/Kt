# Kt Framework Security Audit — Remediation Report

**Target:** `packages/*` source of the Kt framework (Node.js/web, Next.js SSR + Laravel-inspired ORM/CLI)
**Version:** `kt-framework@1.0.0`, Node v24.22.3
**Status:** ✅ All audit findings remediated; build clean (0 diagnostics); 42/42 verification checks pass.

---

## Summary of remediation

All findings from the security audit have been fixed. In addition, three new packages were added (`@kt/hooks`, `@kt/auth`, `@kt/policy`) and the `Server` now fires a request-lifecycle hook system and supports custom error pages.

| Finding | Severity | Status | Fix |
|---------|----------|--------|-----|
| H-1 Malformed form body crashes server (DoS) | High | ✅ Fixed | try/catch + `safeDecode`, max 1 MiB body, aborted-request handling, 400 on parse failure |
| H-2 IP spoofing via untrusted X-Forwarded-For | High | ✅ Fixed | Trusted-proxy gating (`ServerOptions.trustedProxies`); ignored by default |
| H-3 SQL injection via raw identifiers/operators | High | ✅ Fixed | `QueryBuilder` validates/escapes columns, operators, tables, order directions, joins |
| H-4 Static middleware symlink escape | High | ✅ Fixed | `realpath`-based containment; `followSymlinks` opt-in |
| M-1 HTTPS option silently ignored | Medium | ✅ Fixed | `listen()` now creates an HTTPS server when `https: {key, cert}` is set |
| M-2 Weak password hashing (claimed argon2id) | Medium | ✅ Fixed | PBKDF2-HMAC-SHA256 (600k iterations), `pbkdf2$v2$` encoding |
| M-3 Prototype pollution via `req.input()` | Medium | ✅ Fixed | `__proto__`/`prototype`/`constructor` keys skipped |
| M-4 Session cookie defaults / missing secret | Medium | ✅ Fixed | `secure` defaults true, `secret` required, `XSRF-TOKEN` not HttpOnly, `addCookie` used |
| M-5 Error details leaked to clients | Medium | ✅ Fixed | `hideErrorDetails` option masks non-KtError messages in production |
| M-6 MemoryConnection UPDATE silent no-op | Medium | ✅ Fixed | UPDATE now actually mutates rows |
| L-1 CSRF length side-channel | Low | ✅ Fixed | Constant-time compare without early length return |
| L-3 CLI scaffolding injection/traversal | Low | ✅ Fixed | App-name validation, path containment, identifier escaping |
| L-4 Config loader `.js` no-op bug | Low | ✅ Fixed | Single `import(fullPath)` for both `.ts` and `.js` |

---

## New features implemented

### `@kt/hooks` — client + server hook system
`packages/hooks/` — dependency-free, works in Node and browser.
- Serial `emit()` and parallel `emitParallel()` with `continueOnError` option.
- One-time handlers (`once`), short-circuit via `{ stop: true, value }`, `off`/`removeAllListeners`.
- Pre-typed `lifecycle` instance: `beforeRequest`, `afterRequest`, `beforeRoute`, `afterRoute`, `onResponse`, `onError`.

**Wired into `Server.buildListener()`** — every request fires `beforeRequest` (can short-circuit with a custom response), `beforeRoute`, `afterRoute`, `onError`, and `afterRequest`.

### `@kt/auth` — advanced authentication
`packages/auth/` — JWT access + refresh tokens, opaque password-reset/email-verification tokens, PBKDF2 password hashing, RBAC.
- `AuthManager`: `register`, `login`, `refresh`, `logout`, `logoutAll`, `authenticate`, `changePassword`, `setPassword`, `requestPasswordReset`/`resetPassword`, `requestEmailVerification`/`verifyEmail`.
- `signJwt`/`verifyJwt` (HMAC-SHA256, exp/nbf), `signOpaqueToken`/`verifyOpaqueToken`, `generateOpaqueToken`.
- Storage-agnostic via `UserAdapter` + `TokenStore` (in-memory `MemoryTokenStore` default).
- Middleware: `authMiddleware`, `guestMiddleware`, `roleMiddleware`, `permissionMiddleware`, `emailVerifiedMiddleware`, `initAuthMiddleware`.
- CLI: `kt make:auth <Controller>` scaffolds controller, routes, middleware, config.

### `@kt/policy` — authorization (Laravel-style Gate + policies)
`packages/policy/` — resource policies + global abilities.
- `Gate` with `allows`/`denies`/`any`/`none`/`inspect`.
- `Policy` base class (view/create/update/delete/restore/forceDelete + arbitrary abilities).
- Falls back to user permissions / admin role.
- Middleware: `can`, `canAny`, `cannot`, `gateMiddleware`.

### Custom error pages
`Server.useErrors(errorsDir, loadErrorPage)` registers error pages from a directory:
- `errors/404.js` → rendered on 404; `errors/[code].js` → wildcard catch-all.
- `req._errorStatus` and `req._errorMessage` exposed to error-page handlers.
- Falls back to default JSON error response when no page matches.

---

## Verification

All fixes verified empirically (test harness under `tmp/`, removed after verification):

- Malformed `%ZZ` form body no longer crashes the process.
- `X-Forwarded-For` ignored unless the socket IP is in `trustedProxies`.
- `__proto__` keys skipped in `req.input()` merge.
- `QueryBuilder` rejects malicious operator/column/select/orderBy/join; valid parameterized queries still work.
- Static middleware returns 403 for symlinks escaping `publicDir`.
- `hashPassword`/`verifyPassword` use PBKDF2 (600k iterations).
- AuthManager register/login/authenticate/password-reset/change-password round-trips.
- JWT rejects wrong secret and expired tokens; opaque tokens reject tampering.
- Hooks serial order, stop-propagation, and lifecycle events fire correctly.
- Policy allows/denies owner-based and role-based checks, global abilities, `any()`, `inspect()`.
- Custom 404 and 500 error pages render; existing routes unaffected.
- `MemoryConnection.execute` UPDATE now mutates rows.

Run `node build.mjs` → **0 total diagnostics** across all 13 packages.

---

## Files changed

```
build.mjs                          # build order + @kt hooks/auth/policy paths
packages/core/src/http/Server.ts   # H-1, H-2, M-1, M-5, hooks wiring, error pages
packages/core/src/http/Request.ts  # H-2 trusted proxies, M-3 prototype pollution
packages/orm/src/QueryBuilder.ts   # H-3 identifier/operator validation
packages/orm/src/Connection.ts     # M-6 UPDATE fix
packages/static/src/index.ts       # H-4 realpath containment
packages/security/src/index.ts     # M-2 PBKDF2, L-1 constant-time CSRF
packages/session/src/index.ts      # M-4 cookie defaults, secret required
packages/cli/src/commands/New.ts   # L-3 app-name validation/containment
packages/cli/src/commands/MakeController.ts  # L-3 identifier validation
packages/cli/src/commands/MakeModel.ts       # L-3 identifier validation
packages/cli/src/commands/MakeAuth.ts        # NEW: auth scaffolding command
packages/cli/src/index.ts            # register make:auth
packages/hooks/                      # NEW: hook system package
packages/auth/                       # NEW: authentication package
packages/policy/                     # NEW: authorization package
AUDIT_REPORT.md                      # this report
```

No test/demo scaffolding or scratch files were left in the repository.