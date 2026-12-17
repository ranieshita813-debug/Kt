import { renderToPipeableStream } from 'react-dom/server';
import { createElement, type ReactElement, type ReactNode } from 'react';
import { jsx, jsxs, Fragment } from 'react/jsx-runtime';
import { IncomingMessage, ServerResponse } from 'node:http';
import { PassThrough } from 'node:stream';
import { seoMeta, jsonLd, type SeoOptions } from '@kt/seo';
import { DefaultErrorPage } from './DefaultErrorPage.js';

/**
 * React component type accepted by render functions.
 */
export type KtComponent = ReactElement | string | number | boolean | null | undefined;

/**
 * JSX runtime utilities re-exported from `react/jsx-runtime` so view files can
 * use JSX (`<div>...</div>`) by default instead of calling `createElement()`.
 *
 * @example
 *   import { jsx, Fragment } from '@kt/view';
 *   const el = jsx('div', { children: 'Hello' });
 */
export { jsx, jsxs, Fragment };

/**
 * Render a React element to a complete HTML string (SSR, non-streaming).
 * Resolves to the full HTML string.
 */
export function renderToString(element: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const { pipe } = renderToPipeableStream(element as any, {
      onShellReady() {
        const buffer = new PassThrough();
        const readable: any = pipe(buffer);
        let html = '';
        readable.on('data', (chunk: string | Buffer) => {
          html += chunk.toString();
        });
        readable.on('end', () => resolve(html));
        readable.on('error', reject);
      },
      onShellError(err: unknown) {
        reject(err as Error);
      },
    });
  });
}

/**
 * Stream a React element directly to a Node ServerResponse (streaming SSR).
 * Pipes rendered HTML to the response for fast first paint.
 */
export function renderToStream(
  element: ReactNode,
  res: ServerResponse,
  req: IncomingMessage
): void {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  const result: any = renderToPipeableStream(element as any, {
    onShellReady() {
      res.statusCode = 200;
      result.pipe(res);
    },
    onShellError(err: unknown) {
      res.statusCode = 500;
      res.end('Internal Server Error');
    },
    onError(err: unknown) {
      console.error('[Kt View] SSR error:', err);
    },
  });

  req.on('close', () => {
    result.abort?.();
  });
}

/**
 * Escape text for safe placement inside an HTML attribute value.
 */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Head component: renders SEO meta tags, canonical links, Open Graph,
 * Twitter cards and JSON-LD structured data inside `<head>`.
 *
 * @example
 *   <Head seo={{
 *     title: 'Getting Started',
 *     description: 'Learn how to install Kt.',
 *     canonical: 'https://example.com/getting-started',
 *     openGraph: { type: 'article', siteName: 'Kt' },
 *   }} />
 */
export function Head(props: { seo?: SeoOptions; jsonLd?: unknown[] }): ReactElement {
  const tags = props.seo ? seoMeta(props.seo) : '';
  const structured = (props.jsonLd ?? [])
    .map((data) => jsonLd(data))
    .join('\n  ');
  const inner = tags + (structured ? '\n  ' + structured : '');
  if (!inner) return createElement('div', { key: 'head-empty' });
  return createElement('div', { key: 'head-tags', dangerouslySetInnerHTML: { __html: inner } });
}

/**
 * Html component: the root document component. Renders a full `<html>` document
 * with `<head>` (charset, title, SEO via Head) and `<body>`.
 *
 * Use this instead of writing raw `<html>...</html>` in a Layout.
 *
 * @example
 *   <Html lang="en" title="Home">
 *     <h1>Welcome</h1>
 *   </Html>
 */
export function Html(props: {
  children?: ReactNode;
  lang?: string;
  title?: string;
  seo?: SeoOptions;
}): ReactElement {
  const headChildren: ReactNode[] = [
    createElement('meta', { charSet: 'utf-8', key: 'charset' }),
  ];
  if (props.title) {
    headChildren.push(createElement('title', { key: 'title' }, props.title));
  }
  if (props.seo) {
    headChildren.push(createElement(Head, { key: 'seo', seo: props.seo }));
  }
  return createElement('html', { lang: props.lang ?? 'en' }, [
    createElement('head', { key: 'head' }, headChildren),
    createElement('body', { key: 'body' }, props.children),
  ]);
}

/**
 * Layout component: a semantic content wrapper (renders `<main>`).
 *
 * Layout no longer renders the `<html>` document — use the built-in `Html`
 * component for the document root and `Head` for SEO. Layout is for wrapping
 * page content inside `<body>`.
 *
 * @example
 *   <Html>
 *     <Layout className="page">
 *       <h1>Welcome</h1>
 *     </Layout>
 *   </Html>
 */
export function Layout(props: { children?: ReactNode; className?: string }): ReactElement {
  return createElement('main', { className: props.className }, props.children);
}

/**
 * Container component: a div wrapper.
 */
export function Container(props: { children?: ReactNode; className?: string }): ReactElement {
  return createElement('div', { className: props.className }, props.children);
}

/**
 * Heading component: renders h1-h6 based on level prop.
 */
export function Heading(props: { children?: ReactNode; level?: 1 | 2 | 3 | 4 | 5 | 6 }): ReactElement {
  const Tag = `h${props.level ?? 1}` as any;
  return createElement(Tag, {}, props.children);
}

/**
 * Default error page handler. Renders the built-in `DefaultErrorPage` UI for a
 * given status code and message. Intended to be used as a `routes/errors/*` page
 * handler (compiled by `@kt/jsx`) or as a fallback when no custom error page
 * is registered.
 *
 * @example
 *   // routes/errors/404.tsx
 *   import { defaultErrorPageHandler } from '@kt/view';
 *   export default async (req: any, res: any) => {
 *     await defaultErrorPageHandler(req, res, req._errorStatus ?? 404, req._errorMessage ?? 'Not Found');
 *   };
 */
export async function defaultErrorPageHandler(
  req: any,
  res: any,
  statusCode: number,
  message: string
): Promise<void> {
  const title =
    statusCode === 404 ? 'Not Found' : statusCode === 500 ? 'Internal Server Error' : 'Error';
  const html = await renderToString(
    createElement(DefaultErrorPage, { statusCode, title, message })
  );
  res.status(statusCode).html(html);
}

export { createElement };
export { DefaultErrorPage };
export { seoMeta, jsonLd };
export type { SeoOptions };
