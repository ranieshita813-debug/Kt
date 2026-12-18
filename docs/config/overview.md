---
title: Configuration
description: Env-based typed configuration loading.
---

# Configuration

Kt uses env-based typed configuration loaded from `config/*.ts` files.

## Configuration Files

Create `config/app.ts`:

```typescript
export default {
  name: 'My App',
  env: process.env.APP_ENV ?? 'production',
  debug: process.env.APP_DEBUG === 'true',
};
```

Create `config/db.ts`:

```typescript
export default {
  connection: process.env.DB_CONNECTION ?? 'sqlite',
  database: process.env.DB_DATABASE ?? './database/app.sqlite',
};
```

## Loading Config

```typescript
import { Config } from '@kt/config';

const config = new Config({ configDir: './config' });
await config.load();

const appName = config.getString('app.name');
const isDebug = config.getBoolean('app.debug');
const dbConn = config.getString('db.connection');
```

## Environment Variables

Use `.env` files:

```
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:your-key-here
DB_CONNECTION=sqlite
DB_DATABASE=./database/app.sqlite
```

Create `.env.example` with placeholder values (no secrets):

```
APP_ENV=production
APP_DEBUG=false
APP_KEY=
DB_CONNECTION=sqlite
DB_DATABASE=./database/app.sqlite
```

## Config Methods

| Method | Description |
|--------|-------------|
| `config.get(key, fallback?)` | Get any config value |
| `config.getString(key, fallback?)` | Get string value |
| `config.getNumber(key, fallback?)` | Get number value |
| `config.getBoolean(key, fallback?)` | Get boolean value |
| `config.all()` | Get all config |
| `env(key, fallback?)` | Get environment variable |
