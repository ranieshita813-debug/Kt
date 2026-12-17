import { Html, Head, renderToString, Layout, Container, Heading, createElement } from '@kt/view';

export default async (req: any, res: any) => {
  // Require authentication
  const user = req.user;
  if (!user) {
    res.redirect('/login?error=Please+sign+in+first', 302);
    return;
  }

  const csrfToken = req.csrfToken ?? '';

  res.html(
    await renderToString(
      <Html lang="en" title="Profile — Kt Demo" seo={{ title: 'Profile — Kt Demo' }}>
        <Layout className="auth-layout">
          <Container className="auth-container">
            <Heading level={1}>Profile</Heading>
            <p className="subtitle">Manage your account</p>

            <div className="card">
              <div className="card-body">
                <p><strong>Name:</strong> {user.name ?? '—'}</p>
                <p><strong>Email:</strong> {user.email}</p>
                <p><strong>Role:</strong> {user.role ?? 'user'}</p>
                <p><strong>Email verified:</strong> {user.emailVerified ? 'Yes' : 'No'}</p>
              </div>
            </div>

            <form method="POST" action="/auth/logout" className="auth-form mt-4">
              <input type="hidden" name="_token" value={csrfToken} />
              <button type="submit" className="btn btn-outline">Sign out</button>
            </form>

            <p className="footer mt-4">
              <a href="/" className="link">← Back to home</a>
            </p>
          </Container>
        </Layout>
      </Html>
    )
  );
};
