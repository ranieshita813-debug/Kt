# @kt/client

Kt client: React components and hooks for client-side apps (Auth, data fetching,
UI). Built on `@kt/fetch`.

## Install

```bash
npm install @kt/client   # workspace: packages/client
```

Peer dependencies: `react` ^19, `react-dom` ^19.

## Overview

```ts
import { AuthProvider, useAuth } from '@kt/client';
import { useQuery } from '@kt/client';

function App() {
  const { user, login, logout } = useAuth();
  // ...
}
```

## Sub-modules

- `@kt/client/auth` — `AuthClient`, `createAuthClient`, `AuthProvider`, `useAuth`
- `@kt/client/hooks` — `useFetch`, `useQuery`, `useMutation`
- `@kt/client/components` — `Button`, `Input`, `Form`, `Card`, `Container`, `Link`
- `@kt/client/debug` — `debug`, `DebugPanel`, `useDebug`
- `@kt/client/media` — `EncryptedMedia`, `encryptBlob`, `decryptPackage`

## Example: data fetching

```ts
import { useQuery } from '@kt/client';

const { data, loading, error } = useQuery('/api/posts');
```

## Example: auth

```tsx
import { AuthProvider, useAuth } from '@kt/client';

export default function App({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider baseUrl="/auth">
      {children}
    </AuthProvider>
  );
}

function Profile() {
  const { user } = useAuth();
  return <p>Signed in as {user?.email}</p>;
}
```
