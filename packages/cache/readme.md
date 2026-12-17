# @kt/cache

Kt cache: an in-memory store with a tag-based invalidation layer and a swappable
`CacheStore` interface (Redis adapter ready).

## Install

```bash
npm install @kt/cache   # workspace: packages/cache
```

## Overview

```ts
import { CacheManager, MemoryStore } from '@kt/cache';

const store = new MemoryStore();
const cache = new CacheManager(store, { defaultTtl: 300 }); // 5 minutes

await cache.set('user:1', { name: 'Ada' }, 60);
const user = await cache.get('user:1');

// remember: compute once, cache the result
const value = await cache.remember('expensive:key', 300, () => computeExpensive());
```

## API

- `CacheStore` — interface: `get`, `set`, `forget`, `flush`.
- `MemoryStore` — in-process `Map`-based implementation with TTL expiry.
- `CacheManager(store, options)` — wraps a store:
  - `get(key)` → value or null
  - `set(key, value, ttl?)` → void
  - `forget(key)` → void
  - `flush()` → void
  - `remember(key, ttl, fn)` → value (run `fn` only on a miss)

## Notes

- Default TTL is 3600 seconds (1 hour) when not specified.
- Expired entries are lazily evicted on read.
- For production, implement `CacheStore` against Redis and pass it to
  `CacheManager`.
