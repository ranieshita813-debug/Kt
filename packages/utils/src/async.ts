/*──────────────────────── @kt/utils — async helpers ────────────────────────*/

/** Sleep for `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Debounce: delay invoking `fn` until `ms` ms have passed since last call. */
export function debounce<T extends (...args: any[]) => any>(fn: T, ms: number): T & { cancel: () => void; flush: () => void } {
  let timer: any;
  let lastArgs: any[];
  const wrapper = ((...args: any[]) => {
    lastArgs = args;
    clearTimeout(timer);
    timer = setTimeout(() => { fn(...lastArgs); }, ms);
  }) as any;
  wrapper.cancel = () => { clearTimeout(timer); };
  wrapper.flush = () => { clearTimeout(timer); fn(...(lastArgs ?? [])); };
  return wrapper;
}

/** Throttle: invoke `fn` at most once per `ms` ms. */
export function throttle<T extends (...args: any[]) => any>(fn: T, ms: number): T & { cancel: () => void } {
  let last = 0;
  let timer: any;
  const wrapper = ((...args: any[]) => {
    const now = Date.now();
    const remaining = ms - (now - last);
    if (remaining <= 0) {
      clearTimeout(timer);
      last = now;
      fn(...args);
    } else {
      clearTimeout(timer);
      timer = setTimeout(() => { last = Date.now(); fn(...args); }, remaining);
    }
  }) as any;
  wrapper.cancel = () => { clearTimeout(timer); };
  return wrapper;
}

/** Memoize an async function by a cache key resolver. */
export function memoize<T extends (...args: any[]) => Promise<any>>(fn: T, keyResolver?: (...args: any[]) => string): T & { cache: Map<string, Promise<any>> } {
  const cache = new Map<string, Promise<any>>();
  const wrapper = ((...args: any[]) => {
    const key = keyResolver ? keyResolver(...args) : JSON.stringify(args);
    if (cache.has(key)) return cache.get(key)!;
    const p = fn(...args);
    cache.set(key, p);
    p.finally(() => cache.delete(key));
    return p;
  }) as any;
  wrapper.cache = cache;
  return wrapper;
}

/** Run `fn` with retries; throws the last error if all attempts fail. */
export async function retry<T>(fn: () => Promise<T>, opts: { retries?: number; delayMs?: number; backoff?: boolean } = {}): Promise<T> {
  const retries = opts.retries ?? 3;
  const delayMs = opts.delayMs ?? 1000;
  let lastErr: any;
  for (let i = 0; i <= retries; i++) {
    try { return await fn(); } catch (err) { lastErr = err; }
    if (i < retries) {
      const wait = opts.backoff ? delayMs * Math.pow(2, i) : delayMs;
      await sleep(wait);
    }
  }
  throw lastErr;
}

/** Limit concurrency: run `tasks` (thunk returning Promise) with at most `limit` in flight. */
export async function pLimit<T>(tasks: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let i = 0;
  const worker = async (): Promise<void> => {
    while (i < tasks.length) {
      const idx = i++;
      results[idx] = await tasks[idx]();
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }).map(() => worker()));
  return results;
}

/** Race with a timeout; rejects with a TimeoutError if `fn` takes longer than `ms`. */
export class TimeoutError extends Error {
  constructor(public ms: number) { super(`Timed out after ${ms}ms`); this.name = 'TimeoutError'; }
}

export async function withTimeout<T>(fn: () => Promise<T>, ms: number): Promise<T> {
  let timer: any;
  const p = Promise.race([
    fn(),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutError(ms)), ms);
    }),
  ]);
  p.finally(() => clearTimeout(timer));
  return p;
}
