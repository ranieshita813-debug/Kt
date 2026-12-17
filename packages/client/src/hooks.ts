/**
 * @kt/client — Data hooks
 *
 * React hooks for data fetching built on `@kt/fetch`. Work in the browser and
 * (with `createFetch`) on the server.
 *
 * @example
 *   import { useFetch, useQuery, useMutation } from '@kt/client';
 *
 *   function Posts() {
 *     const { data, loading, error, refetch } = useFetch<{ posts: Post[] }>('/api/posts');
 *     if (loading) return <p>Loading…</p>;
 *     if (error) return <p>Error: {error.message}</p>;
 *   }
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { createFetch, type FetchFn, FetchError, type FetchResponse } from '@kt/fetch';

/** State returned by `useFetch` / `useQuery`. */
export interface UseFetchState<T = unknown> {
  /** Fetched data (undefined until resolved). */
  data: T | undefined;
  /** True while the request is in flight. */
  loading: boolean;
  /** Error from the last failed request, if any. */
  error: Error | null;
  /** Re-run the request. */
  refetch: () => Promise<void>;
}

/** Options for `useFetch`. */
export interface UseFetchOptions {
  /** When false, disables the automatic fetch on mount. Defaults to true. */
  enabled?: boolean;
  /** When true, non-ok responses are treated as errors (set error instead of throwing). */
  throwOnError?: boolean;
}

/**
 * `useFetch` — fetch a resource once on mount (or when the input changes).
 * Returns `{ data, loading, error, refetch }`.
 *
 * @example
 *   const { data, loading, error } = useFetch<{ user: User }>('/api/me');
 */
export function useFetch<T = unknown>(
  input: string,
  init: Parameters<FetchFn>[1] = {},
  options: UseFetchOptions = {}
): UseFetchState<T> {
  const { enabled = true, throwOnError = true } = options;
  const apiRef = useRef<FetchFn>(createFetch());

  const [state, setState] = useState<UseFetchState<T>>({
    data: undefined,
    loading: enabled,
    error: null,
    refetch: async () => {},
  });

  const refetch = useCallback(async () => {
    if (!enabled) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await apiRef.current.get<T>(input, { ...init, throwOnError: false });
      setState({ data: res.data, loading: false, error: null, refetch });
    } catch (err) {
      const fetchError =
        err instanceof FetchError ? err : new FetchError(String(err), undefined, undefined, input);
      if (throwOnError) throw fetchError;
      setState({ data: undefined, loading: false, error: fetchError, refetch });
    }
  }, [enabled, input, JSON.stringify(init), throwOnError]);

  // Set the stable refetch function once mounted.
  useEffect(() => {
    setState((s) => { if (s.refetch !== refetch) s.refetch = refetch; return s; });
  }, [refetch]);

  useEffect(() => {
    if (!enabled) {
      setState((s) => ({ ...s, loading: false }));
      return;
    }
    refetch();
  }, [enabled, refetch]);

  return state;
}

/** Options for `useQuery`. */
export interface UseQueryOptions<TData = unknown> {
  /** Query function returning a promise of data. */
  queryFn: () => Promise<TData>;
  /** When false, disables the automatic fetch. Defaults to true. */
  enabled?: boolean;
}

/**
 * `useQuery` — a primitive async query hook. Useful for wrapping any async
 * data source (ORM, fetch, etc.).
 *
 * @example
 *   const { data, loading, error } = useQuery({ queryFn: () => orm.users.all() });
 */
export function useQuery<TData = unknown>(
  options: UseQueryOptions<TData>
): UseFetchState<TData> {
  const { queryFn, enabled = true } = options;

  const [state, setState] = useState<UseFetchState<TData>>({
    data: undefined,
    loading: enabled,
    error: null,
    refetch: async () => {},
  });

  const refetch = useCallback(async () => {
    if (!enabled) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await queryFn();
      setState({ data, loading: false, error: null, refetch });
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setState({ data: undefined, loading: false, error, refetch });
    }
  }, [enabled, queryFn]);

  useEffect(() => {
    if (!enabled) {
      setState((s) => ({ ...s, loading: false }));
      return;
    }
    refetch();
  }, [enabled, refetch]);

  return state;
}

/** Options for `useMutation`. */
export interface UseMutationOptions<TVariables = unknown, TData = unknown> {
  /** Mutation function: (variables) => promise of data. */
  mutationFn: (variables: TVariables) => Promise<TData>;
  /** Called on success with the returned data. */
  onSuccess?: (data: TData, variables: TVariables) => void;
  /** Called on error with the error. */
  onError?: (error: Error, variables: TVariables) => void;
}

/**
 * `useMutation` — for write/create/update/delete operations. Returns
 * `{ mutate, loading, error, data, reset }`.
 *
 * @example
 *   const { mutate, loading, error } = useMutation({
 *     mutationFn: (body) => api.post('/api/posts', { body }).then((r) => r.data),
 *   });
 */
export function useMutation<TVariables = unknown, TData = unknown>(
  options: UseMutationOptions<TVariables, TData>
) {
  const { mutationFn, onSuccess, onError } = options;

  const [state, setState] = useState<{
    data: TData | undefined;
    loading: boolean;
    error: Error | null;
  }>({ data: undefined, loading: false, error: null });

  const mutate = useCallback(
    async (variables: TVariables): Promise<TData | undefined> => {
      setState({ data: undefined, loading: true, error: null });
      try {
        const data = await mutationFn(variables);
        setState({ data, loading: false, error: null });
        onSuccess?.(data, variables);
        return data;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setState({ data: undefined, loading: false, error });
        onError?.(error, variables);
        return undefined;
      }
    },
    [mutationFn, onSuccess, onError]
  );

  const reset = useCallback(() => {
    setState({ data: undefined, loading: false, error: null });
  }, []);

  return { mutate, loading: state.loading, error: state.error, data: state.data, reset };
}

export default { useFetch, useQuery, useMutation };
