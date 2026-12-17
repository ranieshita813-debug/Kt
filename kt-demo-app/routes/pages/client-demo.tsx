import { renderToString } from 'react-dom/server';
import {
  Button,
  Input,
  Form,
  Card,
  Container,
  Link,
  DebugPanel,
  debug,
} from '@kt/client';

/**
 * Client-demo page — demonstrates `@kt/client` components.
 *
 * Server-rendered preview of `@kt/client` components (Button, Input, Form,
 * Card, Container, Link). In the browser, these components hydrate and
 * `useFetch`/`useQuery`/`useMutation` from `@kt/client` handle data loading.
 */

const previewPosts = [
  { id: 1, title: 'Getting Started with Kt', excerpt: 'Full-stack Node.js framework.' },
  { id: 2, title: 'Client components with @kt/client', excerpt: 'Buttons, inputs, forms, data hooks.' },
];

export default async (_req: any, res: any) => {
  const postsHtml = previewPosts.map((post) => (
    <article key={post.id} className="post-card">
      <h3><Link href={`/posts/${post.id}`}>{post.title}</Link></h3>
      <p className="excerpt">{post.excerpt}</p>
    </article>
  ));

  // Enable debug for this demo page so the panel is active in the browser.
  debug.enabled = true;
  debug.log('client-demo page rendered');

  const html = (
    <Card className="client-demo-card">
      <h2>Client Components Demo (@kt/client)</h2>
      <p>
        The form below uses `@kt/client` components. In the browser,
        <code>useFetch</code>, <code>useQuery</code>, and
        <code>useMutation</code> handle data loading, and
        <code>AuthProvider</code>/<code>useAuth</code> manage session state.
      </p>
      <Form className="auth-form" onSubmit={(e) => { e.preventDefault(); }}>
        <Input name="email" label="Email address" type="email" placeholder="you@example.com" required />
        <Input name="password" label="Password" type="password" placeholder="••••••••" required />
        <Button type="submit" variant="primary">Sign in</Button>{' '}
        <Button type="button" variant="outline">Cancel</Button>
      </Form>
      <p>
        <Link href="/">← Back to home</Link>
      </p>
      <div className="post-list" style={{ marginTop: 16 }}>
        {postsHtml}
      </div>

      {/* Debug panel — test @kt/client debugger live in the browser */}
      <DebugPanel title="Kt Debug" autoOpen={false} />
    </Card>
  );

  const htmlString = await renderToString(html as any);

  res.html(`
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Client Demo — Kt</title></head>
<body><div id="root">${htmlString}</div></body></html>
  `);
};
