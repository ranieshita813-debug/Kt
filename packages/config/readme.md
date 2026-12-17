# @kt/config

Kt config: env-based typed config loading.

## Install

```bash
npm install @kt/config   # workspace: packages/config
```

## Overview

Load configuration from environment variables with a typed, declarative schema:

```ts
import { Config, env, loadEnv } from '@kt/config';

const config = new Config({
  port: { type: 'number', default: 3000 },
  host: { type: 'string', default: '0.0.0.0' },
  secret: { type: 'string', required: true },
});

const port = config.get('port');
```

## API

- `Config` — loads and validates config from `process.env`.
- `env(key)` — read a single env var.
- `loadEnv()` — parse a `.env` file into `process.env`.

## Notes

- Missing required vars throw a clear error at load time.
- Optional vars fall back to declared defaults.
