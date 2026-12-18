---
title: Caching
description: Memory store with Redis adapter support.
---

# Caching

Kt includes a cache manager with memory store (default) and Redis adapter support.

## Setup

```typescript
import { CacheManager, MemoryStore } from '@kt/cache';

const cache = new CacheManager(new MemoryStore(), {
  defaultTtl: 3600, // 1 hour
});
```

## Basic Usage

```typescript
// Set
await cache.set('key', 'value', 60); // 60 second TTL

// Get
const value = await cache.get('key');

// Delete
await cache.forget('key');

// Clear all
await cache.flush();
```

## Remember Pattern

Get from cache, or compute and store:

```typescript
const data = await cache.remember('expensive-query', 300, async () => {
  // This runs only if cache is empty/expired
  return await db.query('SELECT * FROM large_table');
});
```

## Tags (Coming Soon)

Tag-based invalidation will allow grouping cached items:

```typescript
// await cache.tags(['users', 'posts']).forget();
```

## Redis Adapter (Production)

```typescript
import { CacheManager, RedisStore } from '@kt/cache';

const cache = new CacheManager(new RedisStore({ url: 'redis://localhost:6379' }));
```
