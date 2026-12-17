# @kt/policy

Authorization policies and gate for Kt (Laravel-style).

## Install

```bash
npm install @kt/policy   # workspace: packages/policy
```

Dependencies: `@kt/auth`, `@kt/core`.

## Overview

```ts
import { Gate, Policy, can, gateMiddleware } from '@kt/policy';

class PostPolicy implements Policy {
  view(user, post) { return user.id === post.userId || post.public; }
  edit(user, post) { return user.id === post.userId; }
}

const gate = new Gate();
gate.define('post', PostPolicy);

const allowed = await gate.can('view', user, post);
// or via middleware:
router.get('/posts/:id', gateMiddleware('post:view'), (req, res) => { ... });
```

## Exports

- `Gate` / `GateImpl` — the authorization gate.
- `Policy` / `PolicyClass` — policy class base.
- `can`, `canAny`, `cannot` — ability helpers.
- `gateMiddleware` — route middleware that checks an ability.
- Types: `PolicyUser`, `AbilityResult`, `GateInstance`, `PolicyOptions`,
  `CanMiddlewareOptions`.

## Usage

Policies receive the authenticated user and the target model, and return a
boolean. Register policies on the gate, then check abilities with `gate.can()`
or protect routes with `gateMiddleware`.
