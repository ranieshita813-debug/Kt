/**
 * @kt/auth-store — React auth state management using `@kt/client`.
 *
 * Re-exports `AuthProvider` and `useAuth` from `@kt/client` so the demo app
 * uses the built-in client auth instead of the hand-rolled context.
 */

export { AuthProvider, useAuth, type AuthUser, type AuthResult } from '@kt/client';
