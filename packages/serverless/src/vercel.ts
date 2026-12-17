/**
 * @kt/serverless — Vercel / Netlify adapter
 *
 * Vercel and Netlify both use the same request/response shape for their
 * serverless functions: a Node-like `req`/`res` pair or a Request/Response
 * pair. This adapter supports the Request-based (Edge / modern) format and
 * falls back to reading a Node-style req.
 *
 * @example
 *   // api/hello.ts (Vercel Edge)
 *   import { Server } from '@kt/core';
 *   import { vercelHandler } from '@kt/serverless/vercel';
 *   const server = new Server();
 *   export const handler = vercelHandler(server);
 */

import { Server } from '@kt/core';
import { createServerlessHandler, ServerlessRequest, ServerlessResponse } from './handler.js';

function toRequest(req: any): ServerlessRequest {
  const method = req.method ?? 'GET';
  const url = req.url ?? req.rawUrl ?? '/';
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
    String(rawHeaders['x-forwarded-for'] ?? '') ||
    String(req.ip ?? '') ||
    String(req.socket?.remoteAddress ?? '') ||
    '127.0.0.1';
  return { method, url, headers, body, clientIp };
}

function toResponse(response: ServerlessResponse): Response {
  const headers = new Headers();
  for (const [k, v] of Object.entries(response.headers)) headers.set(k, v);
  return new Response(response.body, {
    status: response.statusCode,
    headers,
  });
}

/**
 * Vercel / Netlify Edge handler factory (Request/Response).
 *
 * @example
 *   export const handler = vercelHandler(server);
 */
export function vercelHandler(server: Server) {
  const handle = createServerlessHandler(server);
  return async (req: any): Promise<Response> => {
    const request = toRequest(req);
    const response = await handle(request);
    return toResponse(response);
  };
}

/**
 * Vercel / Netlify Node.js runtime handler (req/res).
 *
 * @example
 *   export default vercelNodeHandler(server);
 */
export function vercelNodeHandler(server: Server) {
  const handle = createServerlessHandler(server);
  return async (req: any, res: any): Promise<void> => {
    const request = toRequest(req);
    const response = await handle(request);
    res.statusCode = response.statusCode;
    for (const [k, v] of Object.entries(response.headers)) {
      res.setHeader(k, v);
    }
    res.end(response.body);
  };
}
