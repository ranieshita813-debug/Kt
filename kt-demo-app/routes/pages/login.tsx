import { Html, Head, renderToString, Layout, Container, Heading, createElement } from '@kt/view';

export default async (req: any, res: any) => {
  // Redirect to profile if already authenticated
  const user = req.user;
  if (user) {
    res.redirect('/profile', 302);
    return;
  }

  const error = req.query?.get('error') ?? undefined;
  const csrfToken = req.csrfToken ?? '';

  const errorHtml = error
    ? createElement('div', { className: 'error', style: { color: '#E11D2E' } }, error)
    : null;

  res.html(
    await renderToString(
      <Html lang="en" title="Login — Kt Demo" seo={{ title: 'Login — Kt Demo' }}>
        <Layout className="auth-layout">
          <Container className="auth-container">
            <Heading level={1}>Welcome back</Heading>
            <p className="subtitle">Sign in to your Kt Demo account</p>
            {errorHtml}
            <form method="POST" action="/auth/login" className="auth-form">
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
              <input type="hidden" name="_token" value={csrfToken} />
              <button type="submit" className="btn btn-primary">Sign in</button>
            </form>
            <p className="footer">
              Don't have an account?{' '}
              <a href="/register" className="link">Create an account</a>
            </p>
          </Container>
        </Layout>
      </Html>
    )
  );
};
