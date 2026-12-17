# @kt/hooks

Typed, dependency-free hooks / event system that works identically on the server
(Node) and in the browser.

## Install

```bash
npm install @kt/hooks   # workspace: packages/hooks
```

## Overview

```ts
import { Hooks } from '@kt/hooks';

const hooks = new Hooks();

hooks.on('user:created', async (user) => {
  await sendWelcomeEmail(user);
});

await hooks.emit('user:created', { id: 1, email: 'ada@example.com' });
```

## API

| Method | Description |
|---|---|
| `on(name, handler)` | Register a handler (serial by default) |
| `once(name, handler)` | One-time handler per registration |
| `onceGlobal(name, handler)` | Fire only once across all registrations |
| `off(name, handler)` | Remove a handler |
| `removeAllListeners(name?)` | Clear handlers |
| `emit(name, ...args)` | Emit serially; returns last handler value |
| `emitParallel(name, ...args)` | Emit concurrently via `Promise.all` |
| `map(initialValue, ...handlers)` | Transform pipeline (serially) |
| `sequence(names, initialValue, ...args)` | Chain named events serially |
| `scoped(prefix)` | Namespaced `prefix:` event view |
| `hookMiddleware(handler, opts)` | Wrap with before/after hooks |
| `debounce(handler, ms)` / `throttle(handler, ms)` | Rate-limit wrappers |

## Options

- `parallel` — run handlers in parallel (`Promise.all`).
- `continueOnError` — don't abort remaining handlers when one throws.

## Lifecycle

A pre-typed instance is exported as `lifecycle` for the Kt request lifecycle
(`onBoot`, `beforeRequest`, `afterRoute`, `onError`, `onShutdown`, …).

## Dependencies

None.
