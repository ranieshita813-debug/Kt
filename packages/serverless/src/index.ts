/**
 * @kt/serverless
 *
 * Serverless adapters for the Kt framework: run @kt/core Server on AWS Lambda,
 * Vercel / Netlify, Cloudflare Workers and Google Cloud Functions.
 *
 * Generic:
 *   import { createServerlessHandler } from '@kt/serverless';
 *   export const handler = createServerlessHandler(server);
 *
 * Platforms:
 *   import { awsLambdaHandler } from '@kt/serverless/aws-lambda';
 *   import { vercelHandler } from '@kt/serverless/vercel';
 *   import { cloudflareHandler } from '@kt/serverless/cloudflare';
 *   import { gcfHandler } from '@kt/serverless/gcf';
 */

export { createServerlessHandler } from './handler.js';
export type { ServerlessHandler, ServerlessRequest, ServerlessResponse } from './handler.js';

export { awsLambdaHandler } from './aws-lambda.js';
export { vercelHandler, vercelNodeHandler } from './vercel.js';
export { cloudflareHandler } from './cloudflare.js';
export { gcfHandler } from './gcf.js';
