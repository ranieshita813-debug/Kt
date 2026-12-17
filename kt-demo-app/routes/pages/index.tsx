import { Html, Head, renderToString, Layout, Container, Heading, createElement } from '@kt/view';

const recentPosts = [
  { id: 1, title: 'Getting Started with Kt Framework', excerpt: 'Learn how to build fast, secure full-stack apps with Kt.', date: '2026-12-10' },
  { id: 2, title: 'SSR with React and Kt', excerpt: 'Server-side rendering made simple with streaming support.', date: '2026-12-09' },
  { id: 3, title: 'Secure by Default', excerpt: 'How Kt protects your app from common web vulnerabilities.', date: '2026-12-08' },
];

export default async (_req: any, res: any) => {
  const postsHtml = recentPosts.map((post) =>
    createElement('article', { key: post.id, className: 'post-card' }, [
      createElement('h3', {}, createElement('a', { href: `/posts/${post.id}` }, post.title)),
      createElement('p', {}, post.excerpt),
      createElement('span', { className: 'date' }, post.date),
    ])
  );

  res.html(
    await renderToString(
      <Html lang="en" title="Kt Demo" seo={{ title: 'Kt Demo — Full-Stack Node.js Framework' }}>
        <Layout className="home-layout">
          <Container className="container">
            <Heading level={1}>Welcome to Kt Framework</Heading>
            <p className="lead">
              Fast, secure, full-stack Node.js — Next.js SSR + Laravel ORM/CLI.
            </p>

            <div className="post-grid">{postsHtml}</div>

            <div className="cta">
              <a href="/posts" className="btn">View All Posts</a>
              <a href="/about" className="btn btn-outline">About</a>
            </div>
          </Container>
        </Layout>
      </Html>
    )
  );
};
