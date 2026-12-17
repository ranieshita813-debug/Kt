/**
 * @kt/serverless — AWS Lambda adapter
 *
 * Adapts an AWS Lambda API Gateway (v1 or v2 HTTP API) / ALB event to a Kt
 * ServerlessRequest, runs the generic handler, and converts the response back
 * to the API Gateway response format.
 *
 * @example
 *   import { Server } from '@kt/core';
 *   import { awsLambdaHandler } from '@kt/serverless/aws-lambda';
 *   const server = new Server();
 *   // ... routes ...
 *   export const handler = awsLambdaHandler(server);
 */

import { Server } from '@kt/core';
import { createServerlessHandler, ServerlessRequest, ServerlessResponse } from './handler.js';

/** Normalize an API Gateway event into a ServerlessRequest. */
function toRequest(event: any): ServerlessRequest {
  const method = event.httpMethod ?? event.requestContext?.http?.method ?? 'GET';
  const rawPath = event.rawPath ?? event.path ?? '/';
  const queryString = event.queryStringParameters ?? {};
  const qs = Object.entries(queryString)
    .map(([k, v]) => `${encodeURIComponent(String(k))}=${encodeURIComponent(String(v ?? ''))}`)
    .join('&');
  const url = qs ? `${rawPath}?${qs}` : rawPath;

  const headers: Record<string, string | string[] | undefined> = {};
  const rawHeaders: Record<string, any> = event.headers ?? {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    if (v !== undefined) headers[k] = v;
  }

  let body: Uint8Array | undefined;
  if (event.body) {
    body = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64')
      : Buffer.from(event.body);
  }

  const clientIp =
    String(event.requestContext?.identity?.sourceIp ?? '') ||
    String(rawHeaders['x-forwarded-for'] ?? '') ||
    '127.0.0.1';

  return { method, url, headers, body, clientIp };
}

/** Convert a ServerlessResponse into an API Gateway response. */
function toApiGatewayResponse(response: ServerlessResponse): any {
  const isBase64 = false;
  return {
    statusCode: response.statusCode,
    headers: response.headers,
    body: response.body.length ? Buffer.from(response.body).toString('utf8') : '',
    isBase64Encoded: isBase64,
  };
}

/**
 * AWS Lambda handler factory.
 *
 * @example
 *   export const handler = awsLambdaHandler(server);
 */
export function awsLambdaHandler(server: Server) {
  const handle = createServerlessHandler(server);
  return async (event: any, _context: any): Promise<any> => {
    const request = toRequest(event);
    const response = await handle(request);
    return toApiGatewayResponse(response);
  };
}
