/**
 * @kt/client — Auth
 *
 * Client-side authentication state management for Kt applications, built on
 * `@kt/fetch`. Provides an `AuthClient` (endpoint calls) and React `AuthProvider`
 * / `useAuth` for sharing session state across components.
 *
 * All auth endpoints are configurable because route paths vary per app.
 *
 * @example
 *   import { AuthProvider, useAuth, createAuthClient } from '@kt/client';
 *
 *   const auth = createAuthClient({ baseUrl: '/api' });
 *
 *   <AuthProvider client={auth}>
 *     <App />
 *   </AuthProvider>
 */

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { createFetch, type FetchFn, FetchError } from '@kt/fetch';

/** Shape of a user returned by the auth API. */
export interface AuthUser {
  id: string | number;
  email: string;
  name?: string;
  role?: string;
  permissions?: string[];
  emailVerified?: boolean;
}

/** Tokens returned by login / refresh. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

/** Result of login / register. */
export interface AuthResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

/** Configurable auth endpoint paths. */
export interface AuthEndpoints {
  register?: string;
  login?: string;
  logout?: string;
  refresh?: string;
  me?: string;
  changePassword?: string;
}

/** Configuration for `AuthClient`. */
export interface AuthClientConfig {
  /** Base URL prepended to endpoint paths. Defaults to `''` (relative). */
  baseUrl?: string;
  /** Auth endpoint paths. Defaults to `/auth/*`. */
  endpoints?: AuthEndpoints;
  /** Extra `@kt/fetch` options (timeout, retries, headers, …). */
  fetch?: Parameters<typeof createFetch>[0];
}

/** Default auth endpoint paths. */
const DEFAULT_ENDPOINTS: Required<AuthEndpoints> = {
  register: '/auth/register',
  login: '/auth/login',
  logout: '/auth/logout',
  refresh: '/auth/refresh',
  me: '/auth/me',
  changePassword: '/auth/change-password',
};

/**
 * Client-side auth client. Calls the Kt auth API endpoints and manages tokens
 * in memory (caller persists them, e.g. in localStorage, if desired).
 */
export class AuthClient {
  private readonly endpoints: Required<AuthEndpoints>;
  private readonly api: FetchFn;

  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor(config: AuthClientConfig = {}) {
    const { baseUrl = '', endpoints, fetch: fetchOpts } = config;
    this.endpoints = { ...DEFAULT_ENDPOINTS, ...(endpoints ?? {}) };
    this.api = createFetch({
      baseUrl,
      headers: { 'Content-Type': 'application/json' },
      throwOnError: true,
      ...fetchOpts,
    });
  }

  /** Current access token (null if none). */
  getAccessToken(): string | null {
    return this.accessToken;
  }

  /** Current refresh token (null if none). */
  getRefreshToken(): string | null {
    return this.refreshToken;
  }

  /** Store tokens in memory. */
  setTokens(accessToken: string, refreshToken: string): void {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }

  /** Clear tokens in memory. */
  clearTokens(): void {
    this.accessToken = null;
    this.refreshToken = null;
  }

  private headersWithAuth(): Record<string, string> {
    return this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {};
  }

  /** Register a new account. */
  async register(data: {
    email: string;
    password: string;
    name?: string;
  }): Promise<AuthResult> {
    const res = await this.api.post<AuthResult>(this.endpoints.register, {
      body: JSON.stringify(data),
    });
    const result = res.data as AuthResult;
    this.setTokens(result.accessToken, result.refreshToken);
    return result;
  }

  /** Log in and store tokens. */
  async login(data: { email: string; password: string }): Promise<AuthResult> {
    const res = await this.api.post<AuthResult>(this.endpoints.login, {
      body: JSON.stringify(data),
    });
    const result = res.data as AuthResult;
    this.setTokens(result.accessToken, result.refreshToken);
    return result;
  }

  /** Log out: call logout endpoint and clear local tokens. */
  async logout(): Promise<void> {
    try {
      await this.api.post(this.endpoints.logout, {
        body: JSON.stringify({ refreshToken: this.refreshToken }),
        headers: this.headersWithAuth(),
      });
    } catch {
      // Ignore errors — we still clear local tokens.
    }
    this.clearTokens();
  }

  /** Refresh the access token using the stored refresh token. */
  async refresh(): Promise<{ accessToken: string; refreshToken: string }> {
    if (!this.refreshToken) {
      throw new FetchError('No refresh token', 401, 'Unauthorized', '', {});
    }
    const res = await this.api.post<AuthTokens>(this.endpoints.refresh, {
      body: JSON.stringify({ refreshToken: this.refreshToken }),
    });
    const result = res.data as AuthTokens;
    this.setTokens(result.accessToken, result.refreshToken);
    return result;
  }

  /** Get the current authenticated user (Bearer token or session cookie). */
  async me(): Promise<AuthUser | null> {
    try {
      const res = await this.api.get<{ user: AuthUser }>(this.endpoints.me, {
        headers: this.headersWithAuth(),
      });
      return (res.data as { user?: AuthUser }).user ?? null;
    } catch (err: any) {
      if (err instanceof FetchError && err.status === 401) return null;
      throw err;
    }
  }

  /** Change the current user's password. */
  async changePassword(data: {
    oldPassword: string;
    newPassword: string;
  }): Promise<void> {
    if (!this.accessToken) {
      throw new FetchError('Not authenticated', 401, 'Unauthorized', '', {});
    }
    await this.api.post(this.endpoints.changePassword, {
      body: JSON.stringify(data),
      headers: this.headersWithAuth(),
    });
  }

  /** Make an authenticated request with Bearer token. */
  async authenticatedRequest<T = unknown>(
    input: string,
    init: Parameters<FetchFn>[1] = {}
  ) {
    return this.api<T>(input, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        ...(init.headers as Record<string, string>),
      },
    });
  }
}

/** Create an `AuthClient` with the given config. */
export function createAuthClient(config: AuthClientConfig = {}): AuthClient {
  return new AuthClient(config);
}

/** React context value for auth state + actions. */
export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authenticated: boolean;
  login: (data: { email: string; password: string }) => Promise<AuthResult>;
  register: (
    data: { email: string; password: string; name?: string }
  ) => Promise<AuthResult>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  changePassword: (data: {
    oldPassword: string;
    newPassword: string;
  }) => Promise<void>;
  setTokens: (accessToken: string, refreshToken: string) => void;
  clearTokens: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * `AuthProvider` — wraps your app and supplies auth context to all children.
 * Checks for an existing session on mount via `/auth/me`.
 *
 * @example
 *   import { AuthProvider } from '@kt/client';
 *   <AuthProvider client={auth} checkSessionOnMount={true}>
 *     <App />
 *   </AuthProvider>
 */
export function AuthProvider({
  children,
  client,
  checkSessionOnMount = true,
}: {
  children: ReactNode;
  client?: AuthClient;
  checkSessionOnMount?: boolean;
}) {
  const auth = client ?? createAuthClient();

  const [state, setState] = useState<{
    user: AuthUser | null;
    loading: boolean;
    authenticated: boolean;
  }>({ user: null, loading: true, authenticated: false });

  // Check for an existing session on mount.
  useEffect(() => {
    if (!checkSessionOnMount) {
      setState((prev) => ({ ...prev, loading: false }));
      return;
    }
    let mounted = true;
    auth
      .me()
      .then((user) => {
        if (!mounted) return;
        setState({ user, loading: false, authenticated: !!user });
      })
      .catch(() => {
        if (!mounted) return;
        setState({ user: null, loading: false, authenticated: false });
      });
    return () => {
      mounted = false;
    };
  }, [auth, checkSessionOnMount]);

  const login = useCallback(
    async (data: { email: string; password: string }) => {
      const result = await auth.login(data);
      setState({ user: result.user, loading: false, authenticated: true });
      return result;
    },
    [auth]
  );

  const register = useCallback(
    async (data: { email: string; password: string; name?: string }) => {
      const result = await auth.register(data);
      setState({ user: result.user, loading: false, authenticated: true });
      return result;
    },
    [auth]
  );

  const logout = useCallback(async () => {
    await auth.logout();
    setState({ user: null, loading: false, authenticated: false });
  }, [auth]);

  const refresh = useCallback(async () => {
    await auth.refresh();
    try {
      const user = await auth.me();
      setState((prev) => ({ ...prev, user, authenticated: !!user }));
    } catch {
      setState({ user: null, loading: false, authenticated: false });
    }
  }, [auth]);

  const changePassword = useCallback(
    async (data: { oldPassword: string; newPassword: string }) => {
      await auth.changePassword(data);
    },
    [auth]
  );

  const value: AuthContextValue = {
    user: state.user,
    loading: state.loading,
    authenticated: state.authenticated,
    login,
    register,
    logout,
    refresh,
    changePassword,
    setTokens: (accessToken, refreshToken) => auth.setTokens(accessToken, refreshToken),
    clearTokens: () => auth.clearTokens(),
  };

  return createElement(AuthContext.Provider, { value }, children);
}

/** `useAuth` — read auth state and actions in any component. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export default { AuthClient, createAuthClient, AuthProvider, useAuth };
