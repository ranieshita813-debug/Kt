/**
 * @kt/serverless — Google Cloud Functions adapter
 *
 * Adapts a Google Cloud Functions (HTTP) `Request` to a Kt ServerlessRequest
 * and returns a `Response`.
 *
 * @example
 *   import { Server } from '@kt/core';
 *   import { gcfHandler } from '@kt/serverless/gcf';
 *   const server = new Server();
 *   export const handler = gcfHandler(server);
 */

import { Server } from '@kt/core';
import { createServerlessHandler, ServerlessRequest, ServerlessResponse } from './handler.js';

function toRequest(req: any): ServerlessRequest {
  const method = req.method ?? 'GET';
  const url = req.originalUrl ?? req.url ?? '/';
  const headers: Record<string, string | string[] | undefined> = {};
  const rawHeaders: Record<string, any> = req.headers ?? {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    if (v !== undefined) headers[k] = v;
  }
  let body: Uint8Array | undefined;
  if (req.body) {
    body = typeof req.body === 'string' ? Buffer.from(req.body) : Buffer.from(req.body);
  }
  const clientIp =
    String(req.ip ?? '') ||
    String(rawHeaders['x-forwarded-for'] ?? '') ||
    '127.0.0.1';
  return { method, url, headers, body, clientIp };
}

function toResponse(response: ServerlessResponse): any {
  const res: any = {
    status: response.statusCode,
    headers: response.headers,
    send: (_data: any) => {},
    json: (_data: any) => {},
  };
  return res;
}

/**
 * Google Cloud Functions handler factory.
 *
 * @example
 *   export const handler = gcfHandler(server);
 */
export function gcfHandler(server: Server) {
  const handle = createServerlessHandler(server);
  return async (req: any, res: any): Promise<void> => {
    const request = toRequest(req);
    const response = await handle(request);
    res.status(response.statusCode);
    for (const [k, v] of Object.entries(response.headers)) {
      res.set(k, v);
    }
    res.send(response.body);
  };
}
