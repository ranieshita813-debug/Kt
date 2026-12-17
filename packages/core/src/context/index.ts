import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  requestId: string;
  traceId: string;
  userId?: string;
  ip?: string;
  startTime: number;
}

const contextStore = new AsyncLocalStorage<Map<string, unknown>>();

/**
 * Generate a unique request id (nanoid-style, base36).
 */
export function generateRequestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let id = '';
  for (const b of bytes) {
    id += '0123456789abcdefghijklmnopqrstuvwxyz'[b % 36];
  }
  return id;
}

/**
 * Run a function within a request context.
 */
export function runWithContext<T>(
  ctx: RequestContext,
  fn: () => T
): T {
  const map = new Map<string, unknown>([['ctx', ctx]]);
  return contextStore.run(map, fn);
}

/**
 * Get the current request context. Returns null if outside a request.
 */
export function getContext(): RequestContext | null {
  const store = contextStore.getStore();
  if (!store) return null;
  const ctx = store.get('ctx');
  return (ctx as RequestContext) ?? null;
}

/**
 * Get a typed value from the current context.
 */
export function getContextValue<T>(key: string): T | undefined {
  const store = contextStore.getStore();
  if (!store) return undefined;
  return store.get(key) as T | undefined;
}

/**
 * Set a value in the current context.
 */
export function setContextValue(key: string, value: unknown): void {
  const store = contextStore.getStore();
  if (!store) return;
  store.set(key, value);
}
