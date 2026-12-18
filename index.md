---
layout: default
title: Kt
description: Fast, secure, full-stack Node.js web framework with SSR, ORM, CLI, and security tooling.
---

# Kt

A fast, secure, full-stack Node.js web framework — SSR, routing, ORM, CLI, authentication, and security tooling, shipped as a set of focused `@kt/*` packages.

<div class="hero">
  <div class="hero-content">
    <h1>Build fast. Ship secure.</h1>
    <p class="lead">
      Kt brings together React server-side rendering, file-based routing, an
      active-record ORM, and a productive CLI into a single, cohesive,
      TypeScript-native framework — no glue code required.
    </p>

    <div class="hero-actions">
      <a href="{{ '/docs/getting-started/introduction/' | relative_url }}" class="btn" style="background:var(--kt-accent);color:#fff;border:none;">
        Get Started
      </a>
      <a href="{{ '/docs/getting-started/installation/' | relative_url }}" class="btn btn-outline">
        Installation
      </a>
    </div>

    <div class="hero-install" style="margin-top:1.5rem;">
      <div class="callout" style="background:var(--kt-surface);border-color:var(--kt-border);">
        <code style="font-size:0.9rem;">npm install -g @kt/cli<br>kt new my-app<br>npx kt serve</code>
      </div>
    </div>
  </div>
  <div class="hero-visual">
    <img src="{{ '/assets/logo.svg' | relative_url }}" alt="Kt logo" width="260" height="260" style="filter:drop-shadow(0 20px 25px rgba(0,0,0,0.4));">
  </div>
</div>

## What's inside

| Package | What it does |
|---------|-------------|
| `@kt/core` | HTTP server, router, middleware pipeline, request/response |
| `@kt/view` | React SSR rendering, layouts, partials, error pages |
| `@kt/orm` | Active-record Model, fluent query builder, migrations, seeders |
| `@kt/auth` | JWT sessions, RBAC, password reset, email verification |
| `@kt/security` | CSRF, CORS, rate limiting, secure headers, TOTP, signing |
| `@kt/cli` | `new`, `serve`, `build`, and `make:*` scaffolding commands |
| `@kt/cache` | Memory store with Redis adapter, tag invalidation |
| `@kt/session` | Encrypted signed cookies and server-side stores |
| `@kt/config` | Env-based typed config loading |
| `@kt/validation` | Schema validation for requests and forms |
| `@kt/mail` | Pluggable mail transports and Mailable classes |
| `@kt/seo` | Meta tags, Open Graph, JSON-LD, sitemap |
| `@kt/serverless` | AWS Lambda, Vercel, Netlify, Cloudflare, GCF adapters |
| `@kt/runtime` | Fine-grained reactive runtime (signals, effects) |

## Quick start

Create a new application:

```bash
npm install -g @kt/cli
kt new my-app
cd my-app
npm install
npx kt serve          # http://localhost:3000
```

Your first route — `routes/pages/index.tsx`:

```tsx
import { renderToString } from '@kt/view';

export default async (_req, res) => {
  res.html(await renderToString(
    <h1>Welcome to Kt</h1>
  ));
};
```

File-based routing: `routes/pages/about.tsx` → `GET /about`.

---

<footer style="margin-top:3rem;padding-top:2rem;border-top:1px solid var(--kt-border);color:var(--kt-text-muted);font-size:0.9rem;text-align:center;">
  &copy; 2026 ranieshita813-debug &middot; <a href="https://github.com/ranieshita813-debug/Kt" style="color:var(--kt-text);">View on GitHub</a> &middot; MIT Licensed
</footer>
