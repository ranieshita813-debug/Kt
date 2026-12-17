/**
 * @kt/serverless — Cloudflare Workers adapter
 *
 * Adapts a Cloudflare Workers `Request` to a Kt ServerlessRequest and returns
 * a `Response`.
 *
 * @example
 *   import { Server } from '@kt/core';
 *   import { cloudflareHandler } from '@kt/serverless/cloudflare';
 *   const server = new Server();
 *   export default { fetch: cloudflareHandler(server) };
 */

import { Server } from '@kt/core';
import { createServerlessHandler, ServerlessRequest, ServerlessResponse } from './handler.js';

async function toRequest(request: Request): Promise<ServerlessRequest> {
  const url = request.url;
  const headers: Record<string, string | string[] | undefined> = {};
  for (const [k, v] of request.headers.entries()) {
    const existing = headers[k];
    if (existing === undefined) {
      headers[k] = v;
    } else if (Array.isArray(existing)) {
      existing.push(v);
    } else {
      headers[k] = [existing, v];
    }
  }
  let body: Uint8Array | undefined;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const bytes = new Uint8Array(await request.arrayBuffer());
    body = bytes;
  }
  const clientIp =
    request.headers.get('x-forwarded-for') ??
    request.headers.get('cf-connecting-ip') ??
    '127.0.0.1';
  return { method: request.method, url, headers, body, clientIp };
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
 * Cloudflare Workers handler factory.
 *
 * @example
 *   export default { fetch: cloudflareHandler(server) };
 */
export function cloudflareHandler(server: Server) {
  const handle = createServerlessHandler(server);
  return async (request: Request): Promise<Response> => {
    const req = await toRequest(request);
    const response = await handle(req);
    return toResponse(response);
  };
}
