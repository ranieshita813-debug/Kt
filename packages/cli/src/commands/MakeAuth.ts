import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeAuth(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:auth <ControllerName>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid name: use a valid identifier.');
    process.exit(1);
  }

  const base = process.cwd();
  const controllerDir = join(base, 'app', 'Http', 'Auth');
  const middlewareDir = join(base, 'app', 'Middleware');
  const configDir = join(base, 'config');
  const routesDir = join(base, 'routes');

  await mkdir(controllerDir, { recursive: true });
  await mkdir(middlewareDir, { recursive: true });
  await mkdir(configDir, { recursive: true });
  await mkdir(routesDir, { recursive: true });

  const controllerPath = join(controllerDir, `${name}.ts`);
  const middlewarePath = join(middlewareDir, 'Auth.ts');
  const configPath = join(configDir, 'auth.ts');
  const routesPath = join(routesDir, 'auth.ts');

  const controllerContent = `import { AuthManager } from '@kt/auth';
import { MemoryTokenStore } from '@kt/auth';
import { KtRequest, KtResponse } from '@kt/core';
import { hashPassword } from '@kt/security';

export class ${name} {
  constructor(private auth: AuthManager) {}

  async register(req: KtRequest, res: KtResponse) {
    const { email, password, role } = req.input();
    if (!email || !password) {
      return res.status(422).json({ error: 'email and password are required' });
    }
    const user = await this.auth.register({ email, password: String(password), role: String(role ?? 'user') });
    return res.status(201).json({ user });
  }

  async login(req: KtRequest, res: KtResponse) {
    const { email, password } = req.input();
    if (!email || !password) {
      return res.status(422).json({ error: 'email and password are required' });
    }
    const result = await this.auth.login(String(email), String(password));
    res.cookie('access_token', result.accessToken, { httpOnly: true, sameSite: 'strict', secure: false });
    return res.json({ user: result.user, accessToken: result.accessToken, refreshToken: result.refreshToken });
  }

  async me(req: KtRequest, res: KtResponse) {
    const user = req.user;
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    return res.json({ user });
  }

  async logout(req: KtRequest, res: KtResponse) {
    const token = req.input().refreshToken;
    if (token) await this.auth.logout(String(token));
    res.removeHeader('Set-Cookie');
    return res.json({ ok: true });
  }

  async requestPasswordReset(req: KtRequest, res: KtResponse) {
    const { email } = req.input();
    if (!email) return res.status(422).json({ error: 'email is required' });
    const { token } = await this.auth.requestPasswordReset(String(email));
    // TODO: send token to the user by email
    return res.json({ ok: true, token }); // remove token in production
  }

  async resetPassword(req: KtRequest, res: KtResponse) {
    const { token, password } = req.input();
    if (!token || !password) return res.status(422).json({ error: 'token and password are required' });
    await this.auth.resetPassword(String(token), String(password));
    return res.json({ ok: true });
  }
}
`;

  const middlewareContent = `import { authMiddleware, roleMiddleware, permissionMiddleware, initAuthMiddleware } from '@kt/auth';
import { AuthManager } from '@kt/auth';

// export this from your app bootstrap and register it as global middleware:
export function authInit(auth: AuthManager) {
  return initAuthMiddleware(auth);
}

export const requireAuth = authMiddleware({ json: true });
export const requireRole = (roles: string[]) => roleMiddleware(roles, { json: true });
export const requirePermission = (perms: string[]) => permissionMiddleware(perms, { json: true });
`;

  const configContent = `export default {
  secret: process.env.AUTH_SECRET ?? 'change-me-in-production',
  issuer: 'kt-app',
  audience: 'kt-app',
  accessTokenTtlSeconds: 15 * 60,        // 15 minutes
  refreshTokenTtlSeconds: 7 * 24 * 60 * 60, // 7 days
};
`;

  const routesContent = `import { Router } from '@kt/core';
import { ${name} } from '../app/Http/Auth/${name}';
import { requireAuth, requireRole, requirePermission } from '../app/Middleware/Auth';

export const authRoutes = (router: Router, auth: any, controller: ${name}) => {
  router.post('/register', controller.register.bind(controller));
  router.post('/login', controller.login.bind(controller));
  router.post('/logout', controller.logout.bind(controller));
  router.get('/me', requireAuth, controller.me.bind(controller));

  // Password reset
  router.post('/password/reset', controller.requestPasswordReset.bind(controller));
  router.post('/password/reset/confirm', controller.resetPassword.bind(controller));

  // Role / permission guarded examples
  router.get('/admin', requireAuth, requireRole(['admin']), (_req, res) => {
    res.json({ ok: true, area: 'admin' });
  });
  router.get('/posts', requireAuth, requirePermission(['posts:read']), (_req, res) => {
    res.json({ ok: true, area: 'posts' });
  });
};
`;

  await writeFile(controllerPath, controllerContent, 'utf-8');
  await writeFile(middlewarePath, middlewareContent, 'utf-8');
  await writeFile(configPath, configContent, 'utf-8');
  await writeFile(routesPath, routesContent, 'utf-8');

  console.log(`[Kt] Auth scaffold created:`);
  console.log(`  app/Http/Auth/${name}.ts`);
  console.log(`  app/Middleware/Auth.ts`);
  console.log(`  config/auth.ts`);
  console.log(`  routes/auth.ts`);
  console.log(`\nNext steps:`);
  console.log(`  1. Set AUTH_SECRET in .env`);
  console.log(`  2. Create an AuthManager with a UserAdapter and register it as global middleware`);
  console.log(`  3. Mount routes/auth.ts in your router`);
}
