/**
 * @kt/auth — AuthManager
 *
 * Advanced authentication: registration, login, JWT access + refresh tokens,
 * password hashing (via @kt/security), role-based access control, password
 * reset and email verification flows.
 *
 * The manager is storage-agnostic: you inject a `UserAdapter` (and optionally
 * a `TokenStore`) so it works with @kt/orm, an external DB, or an in-memory
 * store for demos/tests.
 */

import { hashPassword, verifyPassword } from '@kt/security';
import {
  signJwt,
  verifyJwt,
  generateOpaqueToken,
  signOpaqueToken,
  verifyOpaqueToken,
  constantTimeEqStr,
} from './tokens.js';

export interface User {
  id: string | number;
  email: string;
  passwordHash?: string;
  role?: string;
  permissions?: string[];
  emailVerified?: boolean;
  [key: string]: any;
}

export interface RegisterData {
  email: string;
  password: string;
  [key: string]: any;
}

export interface LoginResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthOptions {
  secret: string;
  issuer?: string;
  audience?: string;
  accessTokenTtlSeconds?: number;
  refreshTokenTtlSeconds?: number;
  /** Compare a plain password against a stored hash. Defaults to @kt/security verifyPassword. */
  comparePassword?: (plain: string, hash: string) => Promise<boolean>;
}

export interface UserAdapter {
  getUserByEmail(email: string): Promise<User | null>;
  getUserById(id: string | number): Promise<User | null>;
  createUser(data: Omit<RegisterData, 'confirmPassword'> & { role?: string }): Promise<User>;
  updateUser(id: string | number, data: Partial<User>): Promise<User>;
}

export interface TokenStore {
  storeRefreshToken(token: string, userId: string | number, expiresAt: number): Promise<void>;
  getRefreshToken(token: string): Promise<{ userId: string | number; expiresAt: number } | null>;
  revokeRefreshToken(token: string): Promise<void>;
  revokeAllRefreshTokensForUser(userId: string | number): Promise<void>;
  storeResetToken(token: string, email: string, expiresAt: number): Promise<void>;
  getResetToken(token: string): Promise<{ email: string; expiresAt: number } | null>;
  revokeResetToken(token: string): Promise<void>;
  storeEmailVerificationToken(token: string, userId: string | number, expiresAt: number): Promise<void>;
  getEmailVerificationToken(token: string): Promise<{ userId: string | number; expiresAt: number } | null>;
  revokeEmailVerificationToken(token: string): Promise<void>;
}

/** In-memory token store (default; replace with Redis/DB in production). */
export class MemoryTokenStore implements TokenStore {
  private refresh = new Map<string, { userId: string | number; expiresAt: number }>();
  private reset = new Map<string, { email: string; expiresAt: number }>();
  private emailVerify = new Map<string, { userId: string | number; expiresAt: number }>();

  async storeRefreshToken(token: string, userId: string | number, expiresAt: number): Promise<void> {
    this.refresh.set(token, { userId, expiresAt });
  }
  async getRefreshToken(token: string) {
    const entry = this.refresh.get(token);
    if (!entry || entry.expiresAt < Date.now()) return null;
    return entry;
  }
  async revokeRefreshToken(token: string): Promise<void> { this.refresh.delete(token); }
  async revokeAllRefreshTokensForUser(userId: string | number): Promise<void> {
    for (const [token, entry] of this.refresh) {
      if (entry.userId === userId) this.refresh.delete(token);
    }
  }
  async storeResetToken(token: string, email: string, expiresAt: number): Promise<void> {
    this.reset.set(token, { email, expiresAt });
  }
  async getResetToken(token: string) {
    const entry = this.reset.get(token);
    if (!entry || entry.expiresAt < Date.now()) return null;
    return entry;
  }
  async revokeResetToken(token: string): Promise<void> { this.reset.delete(token); }
  async storeEmailVerificationToken(token: string, userId: string | number, expiresAt: number): Promise<void> {
    this.emailVerify.set(token, { userId, expiresAt });
  }
  async getEmailVerificationToken(token: string) {
    const entry = this.emailVerify.get(token);
    if (!entry || entry.expiresAt < Date.now()) return null;
    return entry;
  }
  async revokeEmailVerificationToken(token: string): Promise<void> { this.emailVerify.delete(token); }
}

function stripPassword(user: User): User {
  const { passwordHash, ...rest } = user;
  return rest as User;
}

export class AuthManager {
  private secret: string;
  private issuer?: string;
  private audience?: string;
  private accessTokenTtlSeconds: number;
  private refreshTokenTtlSeconds: number;
  private comparePassword: (plain: string, hash: string) => Promise<boolean>;
  private adapter: UserAdapter;
  private store: TokenStore;

  constructor(options: AuthOptions, adapter: UserAdapter, store?: TokenStore) {
    if (!options.secret) throw new Error('AuthManager requires a non-empty `secret`');
    this.secret = options.secret;
    this.issuer = options.issuer;
    this.audience = options.audience;
    this.accessTokenTtlSeconds = options.accessTokenTtlSeconds ?? 15 * 60;
    this.refreshTokenTtlSeconds = options.refreshTokenTtlSeconds ?? 7 * 24 * 60 * 60;
    this.comparePassword = options.comparePassword ?? verifyPassword;
    this.adapter = adapter;
    this.store = store ?? new MemoryTokenStore();
  }

  /*───────────────────────── registration ─────────────────────────*/

  async register(data: RegisterData): Promise<{ user: User }> {
    const existing = await this.adapter.getUserByEmail(data.email);
    if (existing) throw new Error('EMAIL_ALREADY_REGISTERED');

    const passwordHash = await hashPassword(data.password);
    const user = await this.adapter.createUser({
      email: data.email,
      passwordHash,
      role: data.role ?? 'user',
      permissions: data.permissions,
      emailVerified: false,
      ...Object.fromEntries(
        Object.entries(data).filter(([k]) => k !== 'password' && k !== 'email' && k !== 'role' && k !== 'permissions')
      ),
    });
    return { user: stripPassword(user) };
  }

  /*───────────────────────── login / tokens ─────────────────────────*/

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.adapter.getUserByEmail(email);
    if (!user || !user.passwordHash) throw new Error('INVALID_CREDENTIALS');

    const valid = await this.comparePassword(password, user.passwordHash);
    if (!valid) throw new Error('INVALID_CREDENTIALS');

    const pair = await this.issueTokens(user);
    return { user: stripPassword(user), ...pair };
  }

  async refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const entry = await this.store.getRefreshToken(refreshToken);
    if (!entry) throw new Error('INVALID_OR_EXPIRED_REFRESH_TOKEN');
    const user = await this.adapter.getUserById(entry.userId);
    if (!user) throw new Error('USER_NOT_FOUND');

    await this.store.revokeRefreshToken(refreshToken);
    const pair = await this.issueTokens(user);
    return pair;
  }

  async logout(refreshToken: string): Promise<void> {
    await this.store.revokeRefreshToken(refreshToken);
  }

  async logoutAll(userId: string | number): Promise<void> {
    await this.store.revokeAllRefreshTokensForUser(userId);
  }

  private async issueTokens(user: User): Promise<TokenPair> {
    const now = Math.floor(Date.now() / 1000);
    const accessPayload: Record<string, unknown> = {
      sub: String(user.id),
      email: user.email,
      role: user.role,
      permissions: user.permissions ?? [],
      iss: this.issuer,
      aud: this.audience,
      iat: now,
      exp: now + this.accessTokenTtlSeconds,
      type: 'access',
    };
    const refreshPayload: Record<string, unknown> = {
      sub: String(user.id),
      iat: now,
      exp: now + this.refreshTokenTtlSeconds,
      type: 'refresh',
    };

    const accessToken = await signJwt(accessPayload, this.secret, {
      expiresInSeconds: this.accessTokenTtlSeconds,
    });
    const refreshToken = await signJwt(refreshPayload, this.secret, {
      expiresInSeconds: this.refreshTokenTtlSeconds,
    });

    await this.store.storeRefreshToken(refreshToken, user.id, now + this.refreshTokenTtlSeconds * 1000);
    return { accessToken, refreshToken };
  }

  /*───────────────────────── authentication ─────────────────────────*/

  async authenticate(accessToken: string): Promise<User | null> {
    const payload = await verifyJwt<Record<string, unknown>>(accessToken, this.secret);
    if (!payload || payload.type !== 'access') return null;
    const sub = payload.sub;
    if (typeof sub !== 'string' && typeof sub !== 'number') return null;
    const user = await this.adapter.getUserById(sub);
    if (!user) return null;
    return stripPassword(user);
  }

  /**
   * Extract and authenticate the current user from a Kt request.
   * Looks for: Authorization: Bearer <token>, then session.user.
   */
  async currentUser(req: { headers: Record<string, string | string[] | undefined>; session?: any }): Promise<User | null> {
    const authHeader = req.headers['authorization'];
    const auth = Array.isArray(authHeader) ? authHeader[0] : authHeader;
    if (auth && auth.startsWith('Bearer ')) {
      const token = auth.slice(7);
      return this.authenticate(token);
    }
    if (req.session?.get) {
      const userId = req.session.get('userId');
      if (userId !== undefined) {
        const user = await this.adapter.getUserById(userId);
        return user ? stripPassword(user) : null;
      }
    }
    return null;
  }

  /*───────────────────────── password management ─────────────────────────*/

  async changePassword(
    userId: string | number,
    oldPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await this.adapter.getUserById(userId);
    if (!user || !user.passwordHash) throw new Error('USER_NOT_FOUND');
    const valid = await this.comparePassword(oldPassword, user.passwordHash);
    if (!valid) throw new Error('INVALID_PASSWORD');
    const passwordHash = await hashPassword(newPassword);
    await this.adapter.updateUser(userId, { passwordHash });
    await this.logoutAll(userId);
  }

  async setPassword(userId: string | number, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    await this.adapter.updateUser(userId, { passwordHash });
    await this.logoutAll(userId);
  }

  /*───────────────────────── password reset ─────────────────────────*/

  async requestPasswordReset(email: string): Promise<{ token: string }> {
    const user = await this.adapter.getUserByEmail(email);
    if (!user) throw new Error('USER_NOT_FOUND');
    const token = generateOpaqueToken();
    const signed = await signOpaqueToken(token, this.secret);
    const expiresAt = Date.now() + 60 * 60 * 1000; // 1 hour
    await this.store.storeResetToken(signed, email, expiresAt);
    // The app is responsible for delivering `token` (or `signed`) to the user,
    // e.g. by email. We return the signed token so it can be verified later.
    return { token: signed };
  }

  async resetPassword(signedToken: string, newPassword: string): Promise<void> {
    const token = await verifyOpaqueToken(signedToken, this.secret);
    if (!token) throw new Error('INVALID_OR_EXPIRED_RESET_TOKEN');
    const entry = await this.store.getResetToken(signedToken);
    if (!entry) throw new Error('INVALID_OR_EXPIRED_RESET_TOKEN');
    const user = await this.adapter.getUserByEmail(entry.email);
    if (!user) throw new Error('USER_NOT_FOUND');
    await this.setPassword(user.id, newPassword);
    await this.store.revokeResetToken(signedToken);
  }

  /*───────────────────────── email verification ─────────────────────────*/

  async requestEmailVerification(userId: string | number): Promise<{ token: string }> {
    const user = await this.adapter.getUserById(userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    const token = generateOpaqueToken();
    const signed = await signOpaqueToken(token, this.secret);
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
    await this.store.storeEmailVerificationToken(signed, user.id, expiresAt);
    return { token: signed };
  }

  async verifyEmail(signedToken: string): Promise<User> {
    const token = await verifyOpaqueToken(signedToken, this.secret);
    if (!token) throw new Error('INVALID_OR_EXPIRED_EMAIL_VERIFICATION_TOKEN');
    const entry = await this.store.getEmailVerificationToken(signedToken);
    if (!entry) throw new Error('INVALID_OR_EXPIRED_EMAIL_VERIFICATION_TOKEN');
    const user = await this.adapter.getUserById(entry.userId);
    if (!user) throw new Error('USER_NOT_FOUND');
    await this.adapter.updateUser(user.id, { emailVerified: true });
    await this.store.revokeEmailVerificationToken(signedToken);
    return stripPassword(user);
  }

  /*───────────────────────── roles / permissions ─────────────────────────*/

  hasRole(user: User | null, ...roles: string[]): boolean {
    if (!user) return false;
    return roles.includes(user.role ?? '');
  }

  hasPermission(user: User | null, ...permissions: string[]): boolean {
    if (!user) return false;
    const userPerms = user.permissions ?? [];
    return permissions.some((p) => userPerms.includes(p));
  }

  async setRole(userId: string | number, role: string): Promise<void> {
    await this.adapter.updateUser(userId, { role });
    await this.logoutAll(userId);
  }

  async setPermissions(userId: string | number, permissions: string[]): Promise<void> {
    await this.adapter.updateUser(userId, { permissions });
    await this.logoutAll(userId);
  }

  async isEmailVerified(user: User | null): Promise<boolean> {
    return Boolean(user?.emailVerified);
  }
}
