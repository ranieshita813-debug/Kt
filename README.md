# Kt

**Kt** is a fast, secure, full-stack Node.js web framework — Next.js-style SSR and routing with Laravel-inspired ORM, CLI, authentication, and security tooling, shipped as a set of focused `@kt/*` packages.

| | |
|---|---|
| Version | 1.1.0 |
| License | MIT |
| Node | >=20 |
| Repository | github.com/ranieshita813-debug/kt |

## Packages

| Package | Description |
|---|---|
| [`@kt/cli`](packages/cli) | `new`, `serve`, `build`, and `make:*` scaffolding commands (`kt` binary) |
| [`@kt/core`](packages/core) | HTTP server, router, middleware pipeline, request/response |
| [`@kt/view`](packages/view) | React SSR rendering, layouts, partials, error pages |
| [`@kt/orm`](packages/orm) | Active-record Model, fluent query builder, migrations, seeders |
| [`@kt/auth`](packages/auth) | JWT sessions, RBAC, password reset, email verification |
| [`@kt/policy`](packages/policy) | Laravel-style Gate and resource policies |
| [`@kt/session`](packages/session) | Encrypted signed cookies and server-side stores |
| [`@kt/security`](packages/security) | CSRF, CORS, rate limiting, secure headers, TOTP, signing |
| [`@kt/cache`](packages/cache) | Memory store with Redis adapter, tag invalidation |
| [`@kt/config`](packages/config) | Env-based typed config loading |
| [`@kt/validation`](packages/validation) | Schema validation for requests and forms |
| [`@kt/mail`](packages/mail) | Pluggable mail transports and Mailable classes |
| [`@kt/logger`](packages/logger) | Structured JSON logging with request IDs |
| [`@kt/utils`](packages/utils) | Objects, arrays, strings, async, date helpers |
| [`@kt/fetch`](packages/fetch) | Isomorphic HTTP client (Node + browser) |
| [`@kt/client`](packages/client) | React components and hooks for client apps |
| [`@kt/seo`](packages/seo) | Meta tags, Open Graph, JSON-LD, sitemap, robots.txt |
| [`@kt/serverless`](packages/serverless) | AWS Lambda, Vercel, Netlify, Cloudflare, GCF adapters |
| [`@kt/static`](packages/static) | Static asset serving with hashed filenames |
| [`@kt/static-optimize`](packages/static-optimize) | Route prerendering with SSR fallback |
| [`@kt/compiler`](packages/compiler) | `.ktx` compiler: reactivity macros + source maps |
| [`@kt/runtime`](packages/runtime) | Fine-grained reactive runtime (signals, effects) |
| [`@kt/hooks`](packages/hooks) | Typed request-lifecycle hook system |
| [`@kt/vite-plugin`](packages/vite-plugin) | Vite plugin for `.ktx` with HMR |

## Install

Create a new application:

```bash
npm install -g @kt/cli   # or: npx @kt/cli
kt new my-app
cd my-app
npm install
npx kt serve             # http://localhost:3000
```

Or develop inside the monorepo:

```bash
git clone https://github.com/ranieshita813-debug/kt.git
cd kt
npm install
node build.mjs           # builds all @kt/* packages
node packages/cli/dist/bin/kt.js new my-app
cd my-app && npm install && npx kt serve
```

## Quick start

```bash
kt new my-app
cd my-app
npx kt serve --port 3000
```

`kt new` scaffolds `app/`, `config/`, `database/`, `routes/`, `views/`, and `public/assets/`.

### Your first route

`routes/pages/index.tsx`:

```tsx
import { renderToString } from '@kt/view';

export default async (_req, res) => {
  res.html(await renderToString(
    <h1>Welcome to Kt</h1>
  ));
};
```

File-based routing: `routes/pages/about.tsx` → `GET /about`, `routes/pages/users/[id].tsx` → `GET /users/:id`.

## Core features

### HTTP server (`@kt/core`)

```ts
import { Server } from '@kt/core';

const server = new Server({ port: 3000, hideErrorDetails: true });
server.use((req, res, next) => { /* middleware */ next(); });
server.get('/hello', (_req, res) => res.json({ ok: true }));
await server.listen();
```

Security baseline: automatic security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), trusted-proxy gating for `req.ip`, 1 MiB body limit, malformed-body handling, and production error masking. See the [security docs](docs/security/overview.md).

### ORM (`@kt/orm`)

```ts
import { Model } from '@kt/orm';

class User extends Model {
  static table = 'users';
  static fillable = ['name', 'email'];
}

const user = await User.query().where('email', '=' , 'a@example.com').first();
```

Parameterized queries throughout; identifiers, operators, and order directions are validated to prevent SQL injection.

### Authentication (`@kt/auth`)

JWT access + refresh tokens, opaque password-reset/email-verification tokens, PBKDF2-HMAC-SHA256 password hashing, RBAC, and storage-agnostic adapters:

```ts
import { AuthManager } from '@kt/auth';

const auth = new AuthManager(adapter);
await auth.register({ email, password });
const tokens = await auth.login({ email, password });
```

Scaffold with `kt make:auth <Controller>`.

### CLI

```bash
kt new <app>             # scaffold a new application
kt serve [--port] [--host]
kt build                 # production build
kt make:model User
kt make:controller PostController
kt make:migration create_posts
kt make:auth AuthController
kt make:middleware LogRequests
kt make:policy PostPolicy
kt make:request StorePostRequest
kt make:seeder users
kt make:mail WelcomeMail
kt migrate
kt key:generate
```

### More

- [Caching](docs/cache/overview.md) — memory/Redis stores with tags
- [Sessions](docs/session/overview.md) — encrypted signed cookies
- [Configuration](docs/config/overview.md) — env-based typed config
- [Validation](docs/validation/overview.md) — request/schema validation
- [Mail](docs/mail/overview.md) — pluggable transports
- [SEO](docs/seo/overview.md) — meta tags, Open Graph, sitemap
- [Serverless](docs/deployment/overview.md) — Lambda/Vercel/Netlify/Cloudflare adapters
- [CLI reference](docs/cli/overview.md)

## Security

Kt was security-audited: all findings (DoS via malformed bodies, IP spoofing, SQL injection, static symlink escape, prototype pollution, session cookie defaults, CSRF side-channel, CLI traversal, error leakage) are remediated and verified. See [AUDIT_REPORT.md](AUDIT_REPORT.md).

## Deployment

See [docs/deployment/overview.md](docs/deployment/overview.md) for Node, Docker, and serverless deployment guides.

## Contributing

1. Fork the repo
2. `npm install` and `node build.mjs`
3. `npm test` (vitest suite — 116 tests)
4. Submit a pull request

## License

[MIT](LICENSE)
