---
title: Views & SSR
description: Server-side rendering with React in Kt.
---

# Views & SSR

Kt uses **React.js** for server-side rendering (SSR), providing fast first-paint and streaming support.

## Basic SSR

Render a React component to HTML:

```typescript
import { renderToString, Layout, Container, Heading, createElement } from '@kt/view';

const page = createElement(
  Layout,
  { title: 'My Page' },
  createElement(
    Container,
    { className: 'max-w-4xl mx-auto py-8' },
    createElement(Heading, { level: 1 }, 'Welcome'),
    createElement('p', null, 'This is server-rendered HTML.')
  )
);

const html = await renderToString(page);
res.html(`<!DOCTYPE html>${html}`);
```

## Streaming SSR

Stream HTML to the response for fast first paint:

```typescript
import { renderToStream } from '@kt/view';

router.get('/stream', (req, res) => {
  const page = createElement(
    Layout,
    { title: 'Streaming' },
    createElement('p', null, 'Rendered via streaming SSR.')
  );
  renderToStream(page, res.stream(), req);
});
```

## Built-in Components

### Layout

Wraps content in a full HTML document:

```typescript
createElement(Layout, { title: 'Page Title' },
  createElement('h1', null, 'Content')
)
```

### Container

A centered content wrapper:

```typescript
createElement(Container, { className: 'my-class' },
  createElement('p', null, 'Content')
)
```

### Heading

Renders h1-h6 based on the `level` prop:

```typescript
createElement(Heading, { level: 1 }, 'Main Title')
createElement(Heading, { level: 2 }, 'Subtitle')
```

## Custom Components

Create your own React components:

```typescript
import { createElement } from 'react';

const Card = ({ title, children }: { title: string; children: any }) => {
  return createElement('div', { className: 'card' },
    createElement('h3', null, title),
    createElement('div', null, children)
  );
};

// Usage
createElement(Card, { title: 'Features' },
  createElement('p', null, 'Fast and secure.')
);
```

## XSS Protection

React automatically escapes text content:

```typescript
// This is safe - React escapes the HTML
createElement('div', null, '<script>alert("xss")</script>')
// Renders: <div>&lt;script&gt;alert("xss")&lt;/script&gt;</div>
```

Use `dangerouslySetInnerHTML` only for trusted content:

```typescript
createElement('div', { dangerouslySetInnerHTML: { __html: trustedHtml } })
```

## Layouts & Partials

Create reusable layout components:

```typescript
const AppLayout = ({ children }: { children: any }) => {
  return createElement(Layout, { title: 'Kt App' },
    createElement('header', null, createElement('h1', null, 'Kt')),
    createElement('main', null, children),
    createElement('footer', null, createElement('p', null, '© 2026 Kt'))
  );
};
```
