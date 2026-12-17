# @kt/fetch

Kt data fetch: a dependency-free HTTP client that works identically on the server
(Node) and in the browser. Built on the native `fetch` API.

## Install

```bash
npm install @kt/fetch   # workspace: packages/fetch
```

## Overview

```ts
import { createFetch } from '@kt/fetch';

const api = createFetch({
  baseUrl: 'https://api.example.com',
  headers: { Authorization: `Bearer ${token}` },
  timeout: 10_000,
  retries: 3,
});

const res = await api.get<{ posts: Post[] }>('/posts');
if (res.ok) console.log(res.data.posts);
```

## Features

- Unified typed interface for `GET`/`POST`/`PUT`/`PATCH`/`DELETE`/`HEAD`.
- Automatic JSON serialization and response parsing.
- Request timeouts (abort on expiry).
- Retries with backoff on retryable statuses (`408`, `429`, `500`, `502`, `503`, `504`).
- Consistent `FetchError` shape for network and HTTP errors.
- Works on Node (native `fetch`) and in the browser with no changes.

## API

- `createFetch(options?)` — create a configured fetch function.
- `fetch` — default convenience instance (`createFetch()`).
- `FetchError` — error class with `status`, `statusText`, `url`, `body`.
- `FetchOptions` — `baseUrl`, `headers`, `timeout`, `retries`, `retryOn`,
  `retryDelay`, `throwOnError`, `responseType`.

## Options

| Option | Default |
|---|---|
| `throwOnError` | `true` |
| `retries` | `0` |
| `retryDelay` | `300` ms |
| `retryOn` | `[408, 429, 500, 502, 503, 504]` |
| `responseType` | auto-detect by content-type |

## Dependencies

None.
