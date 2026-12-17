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
      <Html lang="en" title="Register — Kt Demo" seo={{ title: 'Register — Kt Demo' }}>
        <Layout className="auth-layout">
          <Container className="auth-container">
            <Heading level={1}>Create an account</Heading>
            <p className="subtitle">Join the Kt Demo community</p>
            {errorHtml}
            <form method="POST" action="/auth/register" className="auth-form">
              <div className="field">
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  placeholder="Jane Doe"
                  autoComplete="name"
                />
              </div>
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
                  autoComplete="new-password"
                />
              </div>
              <div className="field">
                <label htmlFor="password_confirm">Confirm password</label>
                <input
                  id="password_confirm"
                  name="password_confirm"
                  type="password"
                  required
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </div>
              <input type="hidden" name="_token" value={csrfToken} />
              <button type="submit" className="btn btn-primary">Create account</button>
            </form>
            <p className="footer">
              Already have an account?{' '}
              <a href="/login" className="link">Sign in</a>
            </p>
          </Container>
        </Layout>
      </Html>
    )
  );
};
