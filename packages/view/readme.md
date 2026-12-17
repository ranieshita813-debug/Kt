# @kt/view

Kt view: React.js SSR rendering with layouts, partials, and streaming.

## Install

```bash
npm install @kt/view   # workspace: packages/view
```

Dependencies: `react` ^18, `react-dom` ^18, `@kt/seo`.

## Overview

```tsx
import { renderToString, renderToStream, Html, Head, Layout, Container } from '@kt/view';

const html = await renderToString(
  <Html lang="en" title="Home" seo={{ title: 'Home — Kt' }}>
    <Layout className="page">
      <Container>Welcome to Kt</Container>
    </Layout>
  </Html>
);
```

## Exports

- `renderToString(element)` — render to a complete HTML string (non-streaming SSR).
- `renderToStream(element, res, req)` — stream SSR to a Node `ServerResponse`.
- `Html` — root document component (`<html>`, `<head>`, `<body>`).
- `Head` — SEO meta tags, Open Graph, Twitter cards, JSON-LD.
- `Layout`, `Container`, `Heading` — layout primitives.
- `jsx`, `jsxs`, `Fragment` — React JSX runtime re-exports.
- `defaultErrorPageHandler` — default error-page handler for `routes/errors/*`.
- `DefaultErrorPage` — built-in 404/500 UI component.

## Streaming

Use `renderToStream` for fast first paint: the shell is flushed immediately and
the rest of the HTML streams as it renders.

## Error pages

Place custom pages in `routes/errors/`:
- `routes/errors/404.tsx` — rendered on 404
- `routes/errors/500.tsx` — rendered on 500
- `routes/errors/[code].tsx` — catch-all for any status

Or use `defaultErrorPageHandler` in a custom error page.

## Dependencies

- `react`, `react-dom`, `@kt/seo`
