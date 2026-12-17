# @kt/serverless

Serverless adapters for the Kt framework: run `@kt/core` Server on AWS Lambda,
Vercel / Netlify, Cloudflare Workers, and Google Cloud Functions.

## Install

```bash
npm install @kt/serverless   # workspace: packages/serverless
```

Dependency: `@kt/core`.

## Overview

```ts
import { createServerlessHandler } from '@kt/serverless';

export const handler = createServerlessHandler(server);
```

## Platform handlers

| Platform | Export |
|---|---|
| Generic | `createServerlessHandler(server)` |
| AWS Lambda | `awsLambdaHandler` |
| Vercel | `vercelHandler`, `vercelNodeHandler` |
| Cloudflare Workers | `cloudflareHandler` |
| Google Cloud Functions | `gcfHandler` |

## Example (Vercel)

```ts
// api/index.ts
import { createServer } from '../server.js';
import { vercelHandler } from '@kt/serverless/vercel';

const server = createServer({ port: 3000 });
// register routes on `server` …
export default vercelHandler(server);
```

## Types

- `ServerlessHandler`, `ServerlessRequest`, `ServerlessResponse`.

## Dependencies

- `@kt/core` (peer/workspace)
