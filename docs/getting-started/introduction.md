# Introduction to Kt

**Kt** is a fast, secure, full-stack Node.js web framework built for large-scale projects. It combines the best ideas from Next.js (SSR, file-based routing) and Laravel (Eloquent ORM, MVC structure, artisan CLI) into a single, cohesive, TypeScript-native framework.

## Philosophy

- **Fastest**: Minimal runtime overhead, dependency-light core, streaming SSR
- **Secure-by-default**: Auto-escaped output, parameterized queries, CSRF protection, secure headers
- **Enterprise-scale**: Designed for large codebases with MVC architecture, dependency injection, and modular packages
- **Developer-friendly**: Artisan-like CLI, intuitive APIs, excellent TypeScript support

## Core Features

| Feature | Description |
|---------|-------------|
| ⚡ **SSR** | React.js server-side rendering with streaming support |
| 📁 **File-based Routing** | Auto-discover routes from `pages/` directory |
| 🗄️ **Eloquent ORM** | Active-record models, fluent query builder, migrations |
| 🔧 **Artisan CLI** | `kt new`, `kt serve`, `kt make:model`, `kt migrate`, and more |
| 🔒 **Security by Default** | CSRF, CORS, rate limiting, XSS prevention, SQL injection protection |
| 🍪 **Sessions** | Encrypted, signed cookies with Web Crypto |
| ⚙️ **Config** | Env-based typed configuration |
| ⚡ **Caching** | Memory store with Redis adapter support, fragment caching |

## Installation

Kt is distributed as an npm workspace monorepo. Clone and install:

```bash
git clone https://github.com/kt-framework/kt.git
cd kt
npm install
node build.mjs
```

## Quick Start

Create your first Kt application:

```bash
# Using the CLI
node packages/cli/dist/bin/kt.js new my-app
cd my-app
npm install

# Start the development server
node dist/server.js
# or via CLI
npx kt serve
```

Visit `http://localhost:3000` to see your app running.

## Project Structure

A Kt application looks like this:

```
my-app/
├── app/
│   ├── Http/Controllers/
│   ├── Models/
│   ├── Middleware/
│   └── Providers/
├── config/
│   ├── app.ts
│   ├── db.ts
│   └── security.ts
├── database/
│   ├── migrations/
│   ├── seeders/
│   └── factories/
├── pages/                 # File-based routes
│   ├── index.ts
│   └── users/[id].ts
├── public/
│   └── assets/
├── routes/
│   ├── web.ts
│   └── api.ts
├── views/
├── .env
├── .env.example
├── kt.config.ts
└── tsconfig.json
```

## Next Steps

- [Installation & Setup](./installation.md)
- [Routing Guide](./../routing/overview.md)
- [Views & SSR](./../views/overview.md)
- [ORM & Database](./../orm/overview.md)
- [CLI Commands](./../cli/overview.md)
- [Security](./../security/overview.md)
- [Sessions](./../session/overview.md)
- [Caching](./../cache/overview.md)
- [Configuration](./../config/overview.md)
- [API Reference](./../api-reference/overview.md)
