/**
 * @kt/client — React client package for Kt applications.
 *
 * Client-side building blocks that work in the browser (and, where noted, on
 * the server via `@kt/fetch`).
 *
 * Sub-modules:
 *   - @kt/client/auth   — AuthClient, AuthProvider, useAuth
 *   - @kt/client/hooks  — useFetch, useQuery, useMutation
 *   - @kt/client/components — Button, Input, Form, Card, Container, Link
 *
 * @example
 *   import { AuthProvider, useAuth } from '@kt/client';
 */

// Auth — imported as values (for the default export) and re-exported as types/values.
import {
  AuthClient,
  createAuthClient,
  AuthProvider,
  useAuth,
  type AuthUser,
  type AuthTokens,
  type AuthResult,
  type AuthEndpoints,
  type AuthClientConfig,
  type AuthContextValue,
} from './auth.js';

import { FetchError } from '@kt/fetch';
export { FetchError };

export {
  AuthClient,
  createAuthClient,
  AuthProvider,
  useAuth,
  type AuthUser,
  type AuthTokens,
  type AuthResult,
  type AuthEndpoints,
  type AuthClientConfig,
  type AuthContextValue,
};

// Data hooks
import {
  useFetch,
  useQuery,
  useMutation,
  type UseFetchState,
  type UseFetchOptions,
  type UseQueryOptions,
} from './hooks.js';

export {
  useFetch,
  useQuery,
  useMutation,
  type UseFetchState,
  type UseFetchOptions,
  type UseQueryOptions,
};

// Debugger
import {
  debug,
  debugState,
  enableDebug,
  useDebug,
  DebugPanel,
  type DebugState,
} from './debug.js';

export { debug, debugState, enableDebug, useDebug, DebugPanel, type DebugState };

// Media
import {
  EncryptedMedia,
  encryptBlob,
  decryptPackage,
  generateMediaKey,
} from './media.js';

export {
  EncryptedMedia,
  encryptBlob,
  decryptPackage,
  generateMediaKey,
};

// UI components
import {
  Button,
  Input,
  Form,
  Card,
  Container,
  Link,
  type BaseProps,
} from './components.js';

export {
  Button,
  Input,
  Form,
  Card,
  Container,
  Link,
  type BaseProps,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
} from './components.js';

export default {
  auth: { AuthClient, createAuthClient, AuthProvider, useAuth },
  hooks: { useFetch, useQuery, useMutation },
  media: { EncryptedMedia, encryptBlob, decryptPackage, generateMediaKey },
  debug: { debug, debugState, enableDebug, useDebug, DebugPanel },
  components: { Button, Input, Form, Card, Container, Link },
};
