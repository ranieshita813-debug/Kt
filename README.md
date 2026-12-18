<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo.svg">
    <img src="logo.svg" alt="Kt logo" width="160" height="160">
  </picture>
</p>

<h1 align="center">Kt</h1>

<p align="center">
  A fast, secure, full-stack Node.js web framework — Next.js-style SSR and routing with a Laravel-inspired ORM, CLI, authentication, and security tooling, shipped as a set of focused <code>@kt/*</code> packages.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@kt/cli"><img src="https://img.shields.io/npm/v/@kt/cli.svg?label=%40kt%2Fcli&color=6366f1" alt="npm @kt/cli"></a>
  <a href="https://www.npmjs.com/package/@kt/core"><img src="https://img.shields.io/npm/v/@kt/core.svg?label=%40kt%2Fcore&color=6366f1" alt="npm @kt/core"></a>
  <a href="https://github.com/ranieshita813-debug/Kt/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/ranieshita813-debug/Kt/ci.yml?label=CI&color=10b981" alt="CI"></a>
  <a href="https://github.com/ranieshita813-debug/Kt/blob/main/LICENSE"><img src="https://img.shields.io/github/license/ranieshita813-debug/Kt.svg?color=ec4899" alt="License"></a>
  <a href="https://github.com/ranieshita813-debug/Kt/issues"><img src="https://img.shields.io/github/issues/ranieshita813-debug/Kt.svg?color=a855f7" alt="Issues"></a>
  <a href="https://github.com/ranieshita813-debug/Kt/stargazers"><img src="https://img.shields.io/github/stars/ranieshita813-debug/Kt.svg?color=f59e0b" alt="Stars"></a>
  <br><br>
  <img src="https://img.shields.io/badge/node-%3E%3D20-334155?logo=node.js" alt="Node >=20">
  <img src="https://img.shields.io/badge/TypeScript-ready-3178c6?logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/security-audited-b22222" alt="Security audited">
</p>

---

## 📖 Table of Contents

- [✨ Features](#-features)
- [📦 Packages](#-packages)
- [🚀 Installation](#-installation)
- [⚡ Quick Start](#-quick-start)
- [🛠 Core Features](#-core-features)
  - [HTTP Server (`@kt/core`)](#http-server-ktcore)
  - [ORM (`@kt/orm`)](#orm-ktorm)
  - [Authentication (`@kt/auth`)](#authentication-ktauth)
  - [CLI (`@kt/cli`)](#cli-ktcli)
- [🔐 Security](#-security)
- [☁️ Deployment](#️-deployment)
- [📚 Documentation](#-documentation)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [🙌 Support](#-support)

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Next.js-style SSR** | Server-side rendering with React, layouts, partials, and file-based routing via `@kt/view` and `@kt/compiler` (`.ktx` reactivity macros). |
| **Laravel-inspired ORM** | Active-record `Model`, fluent query builder, migrations, seeders, and parameterized queries via `@kt/orm`. |
| **Full-featured CLI** | `new`, `serve`, `build`, and `make:*` scaffolding commands (`kt` binary) via `@kt/cli`. |
| **Authentication** | JWT access + refresh tokens, opaque tokens, PBKDF2 password hashing, RBAC, password reset & email verification via `@kt/auth`. |
| **Security-first** | CSRF, CORS, rate limiting, secure headers, TOTP, signing, trusted-proxy gating, and production error masking via `@kt/security`. |
| **Sessions** | Encrypted signed cookies and server-side session stores via `@kt/session`. |
| **Caching** | In-memory store with Redis adapter and tag-based invalidation via `@kt/cache`. |
| **Validation** | Schema validation for requests and forms via `@kt/validation`. |
| **Mail** | Pluggable mail transports and `Mailable` classes via `@kt/mail`. |
| **SEO** | Meta tags, Open Graph, JSON-LD, sitemap, and `robots.txt` via `@kt/seo`. |
| **Serverless** | AWS Lambda, Vercel, Netlify, Cloudflare, and GCF adapters via `@kt/serverless`. |
| **Reactive runtime** | Fine-grained signals, effects, and a `.ktx` compiler with HMR via `@kt/runtime` and `@kt/vite-plugin`. |
| **Typed config** | Env-based typed configuration loading via `@kt/config`. |
| **Structured logging** | JSON logging with request IDs via `@kt/logger`. |
| **Isomorphic fetch** | HTTP client for Node and browser via `@kt/fetch`. |

---

## 📦 Packages

Kt is a monorepo of focused, independently-versioned packages under the `@kt` scope.

| Package | Description |
|---------|-------------|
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

---

## 🚀 Installation

### Option 1: Scaffold a new application (recommended)

```bash
# Install the CLI globally
npm install -g @kt/cli

# Create a new Kt app
kt new my-app
cd my-app

# Install dependencies and start the dev server
npm install
npx kt serve          # http://localhost:3000
```

### Option 2: Develop inside the monorepo

```bash
git clone https://github.com/ranieshita813-debug/Kt.git
cd Kt
npm install
node build.mjs           # builds all @kt/* packages

# Scaffold an app from the local CLI
node packages/cli/dist/bin/kt.js new my-app
cd my-app && npm install && npx kt serve
```

**Requirements:** Node.js `>=20`, npm or pnpm.

---

## ⚡ Quick Start

Your first route — `routes/pages/index.tsx`:

```tsx
import { renderToString } from '@kt/view';

export default async (_req, res) => {
  res.html(await renderToString(
    <h1>Welcome to Kt</h1>
  ));
};
```

File-based routing:
- `routes/pages/index.tsx` → `GET /`
- `routes/pages/about.tsx` → `GET /about`
- `routes/pages/users/[id].tsx` → `GET /users/:id`

Start the server:

```bash
npx kt serve --port 3000
```

---

## 🛠 Core Features

### HTTP Server (`@kt/core`)

```ts
import { Server } from '@kt/core';

const server = new Server({ port: 3000, hideErrorDetails: true });

server.use((req, res, next) => {
  /* custom middleware */
  next();
});

server.get('/hello', (_req, res) => res.json({ ok: true }));

await server.listen();
```

Security baseline: automatic security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), trusted-proxy gating for `req.ip`, 1 MiB body limit, malformed-body handling, and production error masking.

### ORM (`@kt/orm`)

```ts
import { Model } from '@kt/orm';

class User extends Model {
  static table = 'users';
  static fillable = ['name', 'email'];
}

const user = await User.query().where('email', '=', 'a@example.com').first();
```

Parameterized queries throughout; identifiers, operators, and order directions are validated to prevent SQL injection.

### Authentication (`@kt/auth`)

```ts
import { AuthManager } from '@kt/auth';

const auth = new AuthManager(adapter);

await auth.register({ email, password });
const tokens = await auth.login({ email, password });
```

JWT access + refresh tokens, opaque password-reset/email-verification tokens, PBKDF2-HMAC-SHA256 password hashing, RBAC, and storage-agnostic adapters. Scaffold with `kt make:auth <Controller>`.

### CLI (`@kt/cli`)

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

---

## 🔐 Security

Kt was security-audited. All findings — DoS via malformed bodies, IP spoofing, SQL injection, static symlink escape, prototype pollution, session cookie defaults, CSRF side-channel, CLI traversal, and error leakage — are remediated and verified.

See the full report: [AUDIT_REPORT.md](AUDIT_REPORT.md).

---

## ☁️ Deployment

Kt runs on Node, Docker, and serverless platforms (AWS Lambda, Vercel, Netlify, Cloudflare, GCF) via the `@kt/serverless` adapters.

See the deployment guide: [docs/deployment/overview.md](docs/deployment/overview.md).

---

## 📚 Documentation

Full docs live in the [`docs/`](docs) directory.

| Guide | Path |
|-------|------|
| Introduction | `docs/getting-started/introduction.md` |
| Installation | `docs/getting-started/installation.md` |
| Quickstart | `docs/getting-started/quickstart.md` |
| Routing | `docs/routing/overview.md` |
| Views / SSR | `docs/views/overview.md` |
| ORM | `docs/orm/overview.md` |
| Configuration | `docs/config/overview.md` |
| Validation | `docs/validation/overview.md` |
| Caching | `docs/cache/overview.md` |
| Sessions | `docs/session/overview.md` |
| Mail | `docs/mail/overview.md` |
| Security | `docs/security/overview.md` |
| CLI reference | `docs/cli/overview.md` |
| API reference | `docs/api-reference/overview.md` |
| Deployment | `docs/deployment/overview.md` |

---

## 🤝 Contributing

1. Fork the repo
2. `npm install` and `node build.mjs`
3. `npm test` (vitest suite)
4. Submit a pull request

Please read [AUDIT_REPORT.md](AUDIT_REPORT.md) and the existing package conventions before contributing security-sensitive changes.

---

## 📄 License

[MIT](LICENSE)

---

## 🙌 Support

- **Issues & bugs:** [GitHub Issues](https://github.com/ranieshita813-debug/Kt/issues)
- **Discussions:** [GitHub Discussions](https://github.com/ranieshita813-debug/Kt/discussions)
- **Repository:** [github.com/ranieshita813-debug/Kt](https://github.com/ranieshita813-debug/Kt)

<p align="center">
  Built with ❤️ by <strong>ranieshita813-debug</strong><br>
  © 2026 Kt Framework — MIT Licensed
</p>
