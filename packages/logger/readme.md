# @kt/logger

Kt logger: structured JSON logging with request IDs.

## Install

```bash
npm install @kt/logger   # workspace: packages/logger
```

## Overview

```ts
import { Logger } from '@kt/logger';

const log = new Logger({ service: 'api' }, 'debug');

log.info('Request started', { path: '/posts', method: 'GET' });
log.warn('Slow query', { query: 'SELECT ...', ms: 420 });
log.error('Failed to save', { error: err.message });

const child = log.child({ userId: 123 });
child.info('User action');
```

Each log entry is a single JSON line written to `process.stdout`:

```json
{"level":"info","message":"Request started","timestamp":"2026-12-13T…","service":"api","path":"/posts","method":"GET"}
```

## API

- `new Logger(context?, level?)` — create a logger with default context and level.
- `child(context)` — derive a logger with merged context.
- `debug / info / warn / error(message, extra?)` — log at a level.

## Levels

`debug < info < warn < error`. Only entries at or above the configured level are
emitted.

## Dependencies

None.
