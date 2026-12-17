import { Html, Head, renderToString, Layout, Container, Heading, createElement } from '@kt/view';

export default async (_req: any, res: any) => {
  res.html(
    await renderToString(
      <Html lang="en" title="About — Kt Demo" seo={{ title: 'About — Kt Demo' }}>
        <Layout className="about-layout">
          <Container className="container">
            <Heading level={1}>About This Demo</Heading>
            <p>
              This is a demonstration application built with{' '}
              <a href="https://github.com/kt-framework/kt">Kt Framework</a> — a fast, secure,
              full-stack Node.js web framework.
            </p>
            <h3>Features demonstrated:</h3>
            <ul>
              <li>React SSR with streaming support</li>
              <li>File-based routing</li>
              <li>Eloquent-inspired ORM</li>
              <li>Secure-by-default headers, CSRF, and sessions</li>
              <li>Artisan-like CLI</li>
              <li>Custom error pages with the default error UI</li>
            </ul>
            <p>
              <a href="/" className="btn">Back to Home</a>
            </p>
          </Container>
        </Layout>
      </Html>
    )
  );
};
