/**
 * @kt/auth-client — Re-exports auth utilities from `@kt/client`.
 *
 * The demo now uses the built-in `@kt/client` AuthClient instead of the
 * hand-rolled fetch wrapper. Import the singleton client and types here.
 */

export {
  AuthClient,
  createAuthClient,
  type AuthUser,
  type AuthTokens,
  type AuthResult,
  type AuthEndpoints,
  type AuthClientConfig,
} from '@kt/client';

import { createAuthClient } from '@kt/client';

const apiUrl =
  process.env.KT_AUTH_API_URL ??
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5555');

/** Singleton auth client pre-configured for the demo app's API. */
export const authClient = createAuthClient({
  baseUrl: apiUrl,
});

export default authClient;
