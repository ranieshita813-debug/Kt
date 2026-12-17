/**
 * @kt/fetch
 *
 * Dependency-free data fetching that works identically on the server (Node) and
 * in the browser. Built on the native `fetch` API with a unified typed
 * interface, automatic JSON handling, request timeouts, retries with backoff,
 * and a consistent `FetchError` shape for both client and server.
 *
 * @example
 *   import { createFetch, FetchError } from '@kt/fetch';
 *
 *   const api = createFetch({
 *     baseUrl: 'https://api.example.com',
 *     headers: { Authorization: `Bearer ${token}` },
 *     timeout: 10_000,
 *     retries: 3,
 *   });
 *
 *   const res = await api.get<{ posts: Post[] }>('/posts');
 *   if (res.ok) console.log(res.data.posts);
 */

export interface FetchOptions {
  /** Base URL prepended to relative request URLs. */
  baseUrl?: string;
  /** Default headers merged into every request (per-request headers win). */
  headers?: Record<string, string>;
  /** Request timeout in milliseconds. Aborts the request when exceeded. */
  timeout?: number;
  /** Number of retry attempts on retryable failures. Defaults to 0. */
  retries?: number;
  /** HTTP status codes that trigger a retry. Defaults to `[408, 429, 500, 502, 503, 504]`. */
  retryOn?: number[];
  /** Backoff delay in ms between retries, multiplied by the attempt index. Defaults to 300. */
  retryDelay?: number;
  /** When true (default), non-ok responses throw a `FetchError`. */
  throwOnError?: boolean;
  /** Response decoding: `'json'` | `'text'`. Defaults to auto-detect by `content-type`. */
  responseType?: 'json' | 'text';
}

/** Deserialized response from a fetch call. */
export interface FetchResponse<T = unknown> {
  /** Parsed response body. */
  data: T;
  /** HTTP status code. */
  status: number;
  /** HTTP status text. */
  statusText: string;
  /** True when the status is in the 2xx range. */
  ok: boolean;
  /** Response headers. */
  headers: Headers;
  /** Final request URL (after baseUrl resolution and redirects). */
  url: string;
}

/** Per-call init: standard RequestInit plus @kt/fetch options. */
export interface FetchInit extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string> | HeadersInit;
  baseUrl?: string;
  timeout?: number;
  retries?: number;
  retryOn?: number[];
  retryDelay?: number;
  throwOnError?: boolean;
  responseType?: 'json' | 'text';
}

/** Typed fetch function returned by `createFetch`. */
export interface FetchFn {
  <T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  GET<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  get<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  POST<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  post<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  PUT<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  put<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  PATCH<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  patch<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  HEAD<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  head<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  DELETE<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
  delete<T = unknown>(input: string | URL | Request, init?: FetchInit): Promise<FetchResponse<T>>;
}

/**
 * Consistent error thrown for failed requests (network errors or non-ok
 * responses when `throwOnError` is true).
 */
export class FetchError extends Error {
  readonly name = 'FetchError';
  /** HTTP status code (undefined for pure network errors). */
  readonly status: number | undefined;
  /** HTTP status text (undefined for pure network errors). */
  readonly statusText: string | undefined;
  /** Final request URL. */
  readonly url: string;
  /** Parsed response body, when available. */
  readonly body?: unknown;

  constructor(
    message: string,
    status: number | undefined,
    statusText: string | undefined,
    url: string,
    opts?: { body?: unknown; cause?: unknown }
  ) {
    super(message, { cause: opts?.cause });
    this.status = status;
    this.statusText = statusText;
    this.url = url;
    this.body = opts?.body;
  }
}

const DEFAULT_RETRY_ON = [408, 429, 500, 502, 503, 504];
const JSON_CONTENT_TYPE = 'application/json';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRetriableError(err: unknown): boolean {
  // Node/browser fetch rejects with a TypeError on network failure;
  // aborting rejects with an AbortError (name 'AbortError').
  if (err instanceof TypeError) return true;
  if (err instanceof Error && err.name === 'AbortError') return true;
  return false;
}

function resolveUrl(baseUrl: string | undefined, input: string): string {
  if (!baseUrl) return input;
  try {
    // new URL(relative, absolute) resolves; absolute input wins outright.
    return new URL(input, baseUrl).href;
  } catch {
    return input;
  }
}

function mergeHeaders(
  globalHeaders: Record<string, string>,
  requestHeaders: Record<string, string> | HeadersInit | undefined
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(globalHeaders)) {
    headers.set(key, value);
  }
  if (requestHeaders) {
    const source =
      requestHeaders instanceof Headers ? requestHeaders : new Headers(requestHeaders);
    for (const [key, value] of source.entries()) {
      headers.set(key, value);
    }
  }
  return headers;
}

function normalizeInput(input: string | URL | Request): {
  url: string;
  init: Pick<RequestInit, 'method' | 'headers' | 'body'>;
} {
  if (input instanceof Request) {
    return {
      url: input.url,
      init: {
        method: input.method,
        headers: input.headers,
        body: input.body,
      },
    };
  }
  return {
    url: typeof input === 'string' ? input : input.href,
    init: {},
  };
}

function shouldParseJson(responseType: FetchInit['responseType'], contentType: string): boolean {
  if (responseType === 'json') return true;
  if (responseType === 'text') return false;
  // auto: parse JSON when the server says so.
  return contentType.includes(JSON_CONTENT_TYPE);
}

/**
 * Create a configured fetch function. All options are defaults that can be
 * overridden per call via `FetchInit`. Works on Node (native `fetch`) and in
 * the browser with no changes.
 */
export function createFetch(globalOptions: FetchOptions = {}): FetchFn {
  const {
    baseUrl: globalBaseUrl,
    headers: globalHeaders = {},
    timeout: globalTimeout,
    retries: globalRetries = 0,
    retryOn: globalRetryOn = DEFAULT_RETRY_ON,
    retryDelay: globalRetryDelay = 300,
    throwOnError: globalThrowOnError = true,
    responseType: globalResponseType,
  } = globalOptions;

  async function request<T = unknown>(
    input: string | URL | Request,
    init: FetchInit = {}
  ): Promise<FetchResponse<T>> {
    const {
      baseUrl = globalBaseUrl,
      headers: requestHeaders = {},
      timeout = globalTimeout,
      retries = globalRetries,
      retryOn = globalRetryOn,
      retryDelay = globalRetryDelay,
      throwOnError = globalThrowOnError,
      responseType = globalResponseType,
      body: initBody,
      ...rest
    } = init;

    const { url: rawUrl, init: baseInit } = normalizeInput(input);
    const url = resolveUrl(baseUrl, rawUrl);

    const headers = mergeHeaders(globalHeaders, requestHeaders);

    let body = initBody ?? baseInit.body;
    // Auto-serialize plain-object bodies to JSON when no content-type is set.
    if (
      body !== undefined &&
      typeof body !== 'string' &&
      !(body instanceof Blob) &&
      !(body instanceof FormData) &&
      !(body instanceof URLSearchParams) &&
      !(body instanceof ReadableStream) &&
      !headers.has('Content-Type') &&
      !headers.has('content-type')
    ) {
      headers.set('Content-Type', JSON_CONTENT_TYPE);
      body = JSON.stringify(body);
    }

    const method = (baseInit.method || 'GET') as string;

    const run = async (attempt: number): Promise<FetchResponse<T>> => {
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | null = null;
      if (timeout) {
        timer = setTimeout(() => controller.abort(), timeout);
      }
      let res: Response;
      try {
        res = await globalThis.fetch(url, {
          method,
          headers,
          body,
          signal: controller.signal,
          ...rest,
        } as unknown as RequestInit);
      } catch (err) {
        if (timer) clearTimeout(timer);
        if (attempt < retries && isRetriableError(err)) {
          await sleep(retryDelay * (attempt + 1));
          return run(attempt + 1);
        }
        throw err;
      }
      if (timer) clearTimeout(timer);

      const ok = res.ok;
      const contentType = res.headers.get('content-type') ?? '';
      let data: T;
      if (shouldParseJson(responseType, contentType)) {
        data = (await res.json()) as T;
      } else {
        data = (await res.text()) as unknown as T;
      }

      if (!ok && retryOn.includes(res.status) && attempt < retries) {
        await sleep(retryDelay * (attempt + 1));
        return run(attempt + 1);
      }

      if (!ok && throwOnError) {
        throw new FetchError(
          `Request failed: ${res.status} ${res.statusText}`,
          res.status,
          res.statusText,
          res.url,
          { body: data }
        );
      }

      return {
        data,
        status: res.status,
        statusText: res.statusText,
        ok,
        headers: res.headers,
        url: res.url,
      };
    };

    return run(0);
  }

  // Attach HTTP method helpers to the function for a nicer API.
  const bound = request as FetchFn;
  const methodOf = (method: string) => {
    return <T = unknown>(input: string | URL | Request, init?: FetchInit) =>
      request<T>(input, { ...(init ?? {}), method });
  };
  bound.GET = methodOf('GET');
  bound.get = methodOf('GET');
  bound.POST = methodOf('POST');
  bound.post = methodOf('POST');
  bound.PUT = methodOf('PUT');
  bound.put = methodOf('PUT');
  bound.PATCH = methodOf('PATCH');
  bound.patch = methodOf('PATCH');
  bound.HEAD = methodOf('HEAD');
  bound.head = methodOf('HEAD');
  bound.DELETE = methodOf('DELETE');
  bound.delete = methodOf('DELETE');

  return bound;
}

/**
 * Convenience default instance (`createFetch()`). Use `createFetch()` directly
 * when you need custom defaults (baseUrl, auth headers, timeout, retries…).
 */
export const fetch: FetchFn = createFetch();

export default { createFetch, fetch, FetchError };
