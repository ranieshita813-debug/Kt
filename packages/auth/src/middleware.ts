/**
 * @kt/auth — middleware
 *
 * Kt middleware factories: auth, guest, role, permission, emailVerified.
 * Each sets `req.user` and `req.auth` on the request.
 */

import { KtRequest, KtResponse, UnauthorizedError, ForbiddenError } from '@kt/core';
import { AuthManager, User, type LoginResult, type TokenPair } from './AuthManager.js';

export interface AuthMiddlewareOptions {
  /** When true, unauthenticated requests get 401 instead of being redirected. Default true. */
  json?: boolean;
  /** Redirect path for unauthenticated requests (ignored when json is true). */
  redirectTo?: string;
}

export interface RoleOptions {
  roles?: string[];
  json?: boolean;
  redirectTo?: string;
}

export interface PermissionOptions {
  permissions?: string[];
  json?: boolean;
  redirectTo?: string;
}

function getAuthManager(req: KtRequest): AuthManager | undefined {
  return (req as any).authManager;
}

function setUser(req: KtRequest, user: User | null): void {
  (req as any).user = user;
  (req as any).auth = user ? { authenticated: true, user } : { authenticated: false, user: null };
}

/**
 * Require authentication. Sets req.user / req.auth.
 * Unauthenticated -> 401 (json) or redirect.
 */
export function authMiddleware(opts: AuthMiddlewareOptions = {}) {
  const json = opts.json ?? true;
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const auth = getAuthManager(req);
    if (!auth) throw new Error('AuthManager not attached to request (use auth.initMiddleware)');
    const user = await auth.currentUser(req);
    setUser(req, user);
    if (!user) {
      if (json) {
        throw new UnauthorizedError('Authentication required');
      }
      res.redirect(opts.redirectTo ?? '/login', 302);
      return;
    }
    await next();
  };
}

/**
 * Guest-only: redirects/authenticated users away.
 * Authenticated -> 403 (json) or redirect.
 */
export function guestMiddleware(opts: { json?: boolean; redirectTo?: string } = {}) {
  const json = opts.json ?? true;
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const auth = getAuthManager(req);
    if (!auth) throw new Error('AuthManager not attached to request');
    const user = await auth.currentUser(req);
    setUser(req, user);
    if (user) {
      if (json) {
        throw new ForbiddenError('Already authenticated');
      }
      res.redirect(opts.redirectTo ?? '/', 302);
      return;
    }
    await next();
  };
}

/**
 * Require one of the given roles.
 */
export function roleMiddleware(roles: string[] | RoleOptions, opts?: RoleOptions) {
  const roleList = Array.isArray(roles) ? roles : roles.roles;
  const options: RoleOptions = Array.isArray(roles) ? (opts ?? {}) : roles;
  const json = options.json ?? true;
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const user = (req as any).user;
    if (!user) {
      if (json) throw new UnauthorizedError('Authentication required');
      res.redirect(options.redirectTo ?? '/login', 302);
      return;
    }
    const auth = getAuthManager(req);
    if (!auth || !auth.hasRole(user, ...(roleList ?? []))) {
      if (json) throw new ForbiddenError('Insufficient role');
      res.redirect(options.redirectTo ?? '/', 302);
      return;
    }
    await next();
  };
}

/**
 * Require one of the given permissions.
 */
export function permissionMiddleware(permissions: string[] | PermissionOptions, opts?: PermissionOptions) {
  const permList = Array.isArray(permissions) ? permissions : permissions.permissions;
  const options: PermissionOptions = Array.isArray(permissions) ? (opts ?? {}) : permissions;
  const json = options.json ?? true;
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const user = (req as any).user;
    if (!user) {
      if (json) throw new UnauthorizedError('Authentication required');
      res.redirect(options.redirectTo ?? '/login', 302);
      return;
    }
    const auth = getAuthManager(req);
    if (!auth || !auth.hasPermission(user, ...(permList ?? []))) {
      if (json) throw new ForbiddenError('Insufficient permission');
      res.redirect(options.redirectTo ?? '/', 302);
      return;
    }
    await next();
  };
}

/**
 * Require email to be verified.
 */
export function emailVerifiedMiddleware(opts: { json?: boolean; redirectTo?: string } = {}) {
  const json = opts.json ?? true;
  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    const user = (req as any).user;
    if (!user) {
      if (json) throw new UnauthorizedError('Authentication required');
      res.redirect(opts.redirectTo ?? '/login', 302);
      return;
    }
    const auth = getAuthManager(req);
    if (!auth || !(await auth.isEmailVerified(user))) {
      if (json) throw new ForbiddenError('Email not verified');
      res.redirect(opts.redirectTo ?? '/verify-email', 302);
      return;
    }
    await next();
  };
}

/**
 * Attach an AuthManager to every request so middleware can use it.
 * Register this as global middleware AFTER session middleware (if used).
 */
export function initAuthMiddleware(auth: AuthManager) {
  return async (req: KtRequest, _res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    (req as any).authManager = auth;
    await next();
  };
}

export type { User, LoginResult, TokenPair };
export { AuthManager };
