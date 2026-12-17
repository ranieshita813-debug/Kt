import { Html, Head, renderToString, Layout, Container, Heading, createElement } from '@kt/view';

const posts: Record<number, any> = {
  1: {
    id: 1,
    title: 'Getting Started with Kt Framework',
    content:
      '<p>Kt Framework is designed for large-scale projects. It combines the best ideas from Next.js (SSR, file-based routing) and Laravel (Eloquent ORM, MVC structure, artisan CLI) into a single, cohesive, TypeScript-native framework.</p><p><strong>Key features:</strong></p><ul><li>⚡ SSR — React.js server-side rendering with streaming support</li><li>📁 File-based Routing — Auto-discover routes from pages/ directory</li><li>🗄️ Eloquent ORM — Active-record models, fluent query builder, migrations</li><li>🔧 Artisan CLI — kt new, kt serve, kt make:model, kt migrate, and more</li><li>🔒 Security by Default — CSRF, CORS, rate limiting, XSS prevention, SQL injection protection</li><li>🍪 Sessions — Encrypted, signed cookies with Web Crypto</li></ul>',
    date: '2026-12-10',
    author: 'Kt Team',
  },
  2: {
    id: 2,
    title: 'SSR with React and Kt',
    content:
      '<p>Kt uses React.js for server-side rendering (SSR), providing fast first-paint and streaming support. You can render React components to HTML strings or stream them directly to the response for fast first paint.</p><p>Built-in components include Layout, Container, Heading, and Head for SEO meta tags and JSON-LD structured data.</p>',
    date: '2026-12-09',
    author: 'Kt Team',
  },
  3: {
    id: 3,
    title: 'Secure by Default',
    content:
      '<p>Kt is secure-by-default. Every security feature is enabled unless explicitly disabled.</p><p>Security features include secure headers (X-Content-Type-Options, X-Frame-Options, Referrer-Policy, CSP), per-session CSRF tokens with constant-time comparison, CORS (opt-in), token-bucket rate limiting, input validation schemas, PBKDF2-HMAC-SHA256 password hashing, and encrypted/signed session cookies.</p>',
    date: '2026-12-08',
    author: 'Kt Team',
  },
};

export default async (req: any, res: any) => {
  const id = Number(req._params?.id);
  const post = posts[id];

  if (!post) {
    res.status(404).html(
      await renderToString(
        <Html lang="en" title="Post Not Found — Kt Demo" seo={{ title: 'Post Not Found — Kt Demo' }}>
          <Layout className="error-layout">
            <Container className="container">
              <Heading level={1}>Post Not Found</Heading>
              <p>The post you requested does not exist.</p>
              <p><a href="/posts" className="btn">View All Posts</a></p>
            </Container>
          </Layout>
        </Html>
      )
    );
    return;
  }

  res.html(
    await renderToString(
      <Html lang="en" title={`${post.title} — Kt Demo`} seo={{ title: `${post.title} — Kt Demo` }}>
        <Layout className="post-layout">
          <Container className="container">
            <article className="post-article">
              <Heading level={1}>{post.title}</Heading>
              <div className="post-meta">
                <span className="date">{post.date}</span>
                <span className="author">by {post.author}</span>
              </div>
              <div
                className="post-content"
                dangerouslySetInnerHTML={{ __html: post.content }}
              />
            </article>
            <p><a href="/posts" className="btn">← Back to All Posts</a></p>
          </Container>
        </Layout>
      </Html>
    )
  );
};
