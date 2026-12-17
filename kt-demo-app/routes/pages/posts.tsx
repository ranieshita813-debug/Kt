import { Html, Head, renderToString, Layout, Container, Heading, createElement } from '@kt/view';

const posts = [
  {
    id: 1,
    title: 'Getting Started with Kt Framework',
    excerpt:
      'Learn how to build fast, secure full-stack applications with Kt — combining Next.js SSR and Laravel-inspired ORM/CLI.',
    content:
      '<p>Kt Framework is designed for large-scale projects. It combines the best ideas from Next.js (SSR, file-based routing) and Laravel (Eloquent ORM, MVC structure, artisan CLI) into a single, cohesive, TypeScript-native framework.</p><p>Key features include server-side rendering with React, file-based routing, an Eloquent-inspired ORM with fluent query builder, and an artisan-like CLI for scaffolding.</p>',
    date: '2026-12-10',
    author: 'Kt Team',
  },
  {
    id: 2,
    title: 'SSR with React and Kt',
    excerpt: 'Server-side rendering made simple with streaming support for fast first paint.',
    content:
      '<p>Kt uses React.js for server-side rendering (SSR), providing fast first-paint and streaming support. You can render React components to HTML strings or stream them directly to the response.</p><p>Built-in components include Layout, Container, Heading, and Head for SEO meta tags.</p>',
    date: '2026-12-09',
    author: 'Kt Team',
  },
  {
    id: 3,
    title: 'Secure by Default',
    excerpt: 'How Kt protects your app from common web vulnerabilities out of the box.',
    content:
      '<p>Kt is secure-by-default. Every security feature is enabled unless explicitly disabled, including secure headers, CSRF protection, CORS (opt-in), rate limiting, input validation, password hashing (PBKDF2), and SQL injection protection via parameterized queries.</p><p>All security findings from an independent audit have been remediated — 42/42 verification checks pass.</p>',
    date: '2026-12-08',
    author: 'Kt Team',
  },
];

export default async (_req: any, res: any) => {
  const postsHtml = posts.map((post) =>
    createElement('article', { key: post.id, className: 'post-card' }, [
      createElement('h2', {}, createElement('a', { href: `/posts/${post.id}` }, post.title)),
      createElement('p', { className: 'excerpt' }, post.excerpt),
      createElement('div', { className: 'post-meta' }, [
        createElement('span', { className: 'date' }, post.date),
        createElement('span', { className: 'author' }, `by ${post.author}`),
      ]),
    ])
  );

  res.html(
    await renderToString(
      <Html lang="en" title="Posts — Kt Demo" seo={{ title: 'Posts — Kt Demo' }}>
        <Layout className="posts-layout">
          <Container className="container">
            <Heading level={1}>Blog Posts</Heading>
            <p className="lead">Explore articles about Kt Framework.</p>
            <div className="post-list">{postsHtml}</div>
            <p><a href="/" className="btn">Back to Home</a></p>
          </Container>
        </Layout>
      </Html>
    )
  );
};
