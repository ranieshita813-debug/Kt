/**
 * @kt/hooks
 *
 * Typed, dependency-free hooks / event system that works identically on the
 * server (Node) and in the browser.
 *
 * Hooks are invoked serially by default. A handler may return a value; if any
 * handler returns a `HookResult` with `stop: true`, propagation stops and that
 * value is returned from `emit()`.
 */

export type HookHandler = (...args: unknown[]) => unknown | Promise<unknown>;

export interface HookResult<Value = unknown> {
  value: Value;
  stop: boolean;
}

export interface HookOptions {
  /** When true, `emit` runs handlers in parallel (Promise.all). Defaults to serial. */
  parallel?: boolean;
  /** When true, a handler throwing does not abort the remaining handlers. */
  continueOnError?: boolean;
}

type ListenerEntry = {
  handler: HookHandler;
  once: boolean;
};

/** Result of a transform-style `map` handler: the value passed to the next handler. */
export type HookMapHandler<In = unknown, Out = unknown> = (value: In, ...extra: unknown[]) => Out | Promise<Out>;

export class Hooks<Events = Record<string, any>> {
  private listenersMap: Map<string, ListenerEntry[]> = new Map();
  private opts: HookOptions;
  /** Events that have already fired at least once (used by global `once`). */
  private firedOnce = new Set<string>();

  constructor(opts: HookOptions = {}) {
    this.opts = opts;
  }

  /**
   * Register a handler for an event name.
   */
  on<EventName extends keyof Events & string>(
    name: EventName,
    handler: HookHandler
  ): this {
    const list = this.listenersMap.get(name) ?? [];
    list.push({ handler: handler as HookHandler, once: false });
    this.listenersMap.set(name, list);
    return this;
  }

  /**
   * Register a one-time handler for an event name.
   *
   * Per-registration `once`: removed after its first invocation for that event.
   * Use `onceGlobal(name, handler)` to fire only once across all registrations.
   */
  once<EventName extends keyof Events & string>(
    name: EventName,
    handler: HookHandler
  ): this {
    const list = this.listenersMap.get(name) ?? [];
    list.push({ handler: handler as HookHandler, once: true });
    this.listenersMap.set(name, list);
    return this;
  }

  /**
   * Register a handler that fires only once globally: the first time `name` is
   * emitted, after which it is removed and the event is marked fired. Subsequent
   * emissions of `name` do nothing.
   */
  onceGlobal<EventName extends keyof Events & string>(
    name: EventName,
    handler: HookHandler
  ): this {
    if (this.firedOnce.has(name)) return this;
    const wrapper: HookHandler = async (...args: unknown[]) => {
      this.firedOnce.add(name);
      this.off(name, wrapper);
      return handler(...args);
    };
    return this.on(name, wrapper);
  }

  /**
   * Remove a previously registered handler.
   */
  off<EventName extends keyof Events & string>(
    name: EventName,
    handler: HookHandler
  ): this {
    const list = this.listenersMap.get(name);
    if (!list) return this;
    const idx = list.findIndex((l) => l.handler === handler);
    if (idx !== -1) list.splice(idx, 1);
    if (list.length === 0) this.listenersMap.delete(name);
    return this;
  }

  /**
   * Remove all handlers for an event name (or all events if name omitted).
   */
  removeAllListeners<EventName extends keyof Events & string>(name?: EventName): this {
    if (name) {
      this.listenersMap.delete(name);
    } else {
      this.listenersMap.clear();
      this.firedOnce.clear();
    }
    return this;
  }

  /**
   * Return the handlers registered for an event name.
   */
  getListeners<EventName extends keyof Events & string>(name: EventName): HookHandler[] {
    const list = this.listenersMap.get(name);
    if (!list) return [];
    return list.map((l) => l.handler as HookHandler);
  }

  /**
   * Check whether any handlers are registered for an event name.
   */
  has<EventName extends keyof Events & string>(name: EventName): boolean {
    const list = this.listenersMap.get(name);
    return Boolean(list && list.length > 0);
  }

  /**
   * Emit an event serially. Each handler is awaited before the next runs.
   * Returns the value of the last handler (or undefined).
   */
  async emit<EventName extends keyof Events & string>(
    name: EventName,
    ...args: unknown[]
  ): Promise<unknown> {
    const list = this.listenersMap.get(name);
    if (!list) return undefined;

    let lastValue: unknown;
    const remaining = [...list];
    for (let i = 0; i < remaining.length; i++) {
      const entry = remaining[i];
      if (entry.once) {
        const current = this.listenersMap.get(name);
        if (current) {
          const idx = current.indexOf(entry);
          if (idx !== -1) current.splice(idx, 1);
          if (current.length === 0) this.listenersMap.delete(name);
        }
      }
      try {
        const result = await entry.handler(...args);
        lastValue = result;
        // Support short-circuit via HookResult or falsy stop signal
        if (result && typeof result === 'object' && 'stop' in result && (result as unknown as HookResult).stop === true) {
          return (result as HookResult<unknown>).value;
        }
      } catch (err) {
        if (!this.opts.continueOnError) throw err;
      }
    }
    return lastValue;
  }

  /**
   * Emit an event in parallel. All handlers run concurrently via Promise.all.
   * Resolves with an array of each handler's return value.
   */
  async emitParallel<EventName extends keyof Events & string>(
    name: EventName,
    ...args: unknown[]
  ): Promise<unknown[]> {
    const list = this.listenersMap.get(name);
    if (!list) return [];

    const results: unknown[] = [];
    const errors: unknown[] = [];
    await Promise.all(
      list.map(async (entry) => {
        if (entry.once) {
          const current = this.listenersMap.get(name);
          if (current) {
            const idx = current.indexOf(entry);
            if (idx !== -1) current.splice(idx, 1);
            if (current.length === 0) this.listenersMap.delete(name);
          }
        }
        try {
          const result = await entry.handler(...args);
          results.push(result);
        } catch (err) {
          errors.push(err);
          if (!this.opts.continueOnError) throw err;
        }
      })
    );
    if (errors.length > 0) throw errors[0];
    return results;
  }

  /**
   * Transform pipeline: pipe an initial value through each handler serially.
   * Each handler receives the value returned by the previous one (plus any
   * extra args) and returns the value for the next handler. Returns the final
   * value. Short-circuits on a `{ stop: true, value }` result.
   *
   * @example
   *   const html = await hooks.map('<h1>Hi</h1>', (v) => sanitize(v), (v) => minify(v));
   */
  async map<In = unknown, Out = unknown>(
    initialValue: In,
    ...handlers: HookMapHandler<In, Out>[]
  ): Promise<Out> {
    let value: any = initialValue;
    for (const handler of handlers) {
      const result = await handler(value);
      if (result && typeof result === 'object' && 'stop' in result && (result as unknown as HookResult).stop === true) {
        return (result as unknown as HookResult<Out>).value;
      }
      value = result;
    }
    return value;
  }

  /**
   * Emit a sequence of events in order, serially. The first event receives
   * `initialValue` as its first argument; each subsequent event receives the
   * previous event's return value as its first argument (plus any extra args).
   * Stops early if an event returns a short-circuit value.
   *
   * @example
   *   const out = await hooks.sequence(['step1', 'step2'], 'start');
   *   // step1('start') -> 'start|s1'; step2('start|s1') -> 'start|s1|s2'
   */
  async sequence<EventName extends keyof Events & string>(
    names: EventName[],
    initialValue: unknown,
    ...extraArgs: unknown[]
  ): Promise<unknown> {
    let previous: unknown = initialValue;
    for (const name of names) {
      const result = await this.emit(name, previous, ...extraArgs);
      if (result !== undefined) previous = result;
      if (result && typeof result === 'object' && 'stop' in result && (result as unknown as HookResult).stop === true) {
        return (result as HookResult<unknown>).value;
      }
    }
    return previous;
  }

  /**
   * Create a scoped view of this hooks instance where all event names are
   * namespaced under `prefix:`. Useful for plugins/modules to avoid clashing
   * with the application's event names.
   *
   * @example
   *   const auth = hooks.scoped('auth');
   *   auth.on('login', handler);        // listens to 'auth:login'
   *   await auth.emit('login', user);   // emits 'auth:login'
   */
  scoped<Prefix extends string>(prefix: Prefix): ScopedHooks<Prefix> {
    return new ScopedHooks(this, prefix);
  }

  /**
   * Wrap a handler function with before/after hooks. `before` receives the
   * original args and may short-circuit (return `{ stop: true, value }`);
   * `after` receives the result and may transform it.
   */
  hookMiddleware<Args extends unknown[], Result>(
    handler: (...args: Args) => Result | Promise<Result>,
    opts: {
      before?: (...args: Args) => unknown | Promise<unknown>;
      after?: (result: Result, ...args: Args) => unknown | Promise<unknown>;
      event?: string;
    } = {}
  ) {
    const { before, after, event } = opts;
    return async (...args: Args): Promise<Result> => {
      if (before) {
        const beforeResult = await before(...args);
        if (beforeResult && typeof beforeResult === 'object' && 'stop' in beforeResult && (beforeResult as HookResult).stop === true) {
          return (beforeResult as HookResult<Result>).value;
        }
      }
      let result: Result;
      try {
        result = await handler(...args);
      } catch (err) {
        if (event) await this.emit(event as any, err, ...args);
        throw err;
      }
      if (after) result = (await after(result, ...args)) as Result;
      if (event) await this.emit(event as any, result, ...args);
      return result;
    };
  }

  /**
   * Return a debounced wrapper around `handler`: invocations within `ms` of each
   * other collapse into a single call at the end of the quiet period. All
   * pending promises resolve with the single result.
   */
  debounce<Args extends unknown[]>(handler: (...args: Args) => unknown, ms: number) {
    let timer: ReturnType<typeof setTimeout> | null = null;
    type Settler = { resolve: (v: unknown) => void; reject: (e: unknown) => void };
    const pending = new Array<Settler>();
    const wrapper = (...args: Args): Promise<unknown> => {
      return new Promise((resolve, reject) => {
        pending.push({ resolve, reject });
        if (timer) clearTimeout(timer);
        timer = setTimeout(async () => {
          timer = null;
          try {
            const value = await handler(...args);
            for (const { resolve } of pending) resolve(value);
          } catch (err) {
            for (const { reject } of pending) reject(err);
          } finally {
            pending.length = 0;
          }
        }, ms);
      });
    };
    return wrapper as (...args: Args) => Promise<unknown>;
  }

  /**
   * Return a throttled wrapper around `handler`: at most one invocation per `ms`.
   * Calls that arrive while throttled resolve immediately without re-invoking
   * the handler; the next real invocation happens after the quiet period.
   */
  throttle<Args extends unknown[]>(handler: (...args: Args) => unknown, ms: number) {
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const wrapper = (...args: Args): Promise<unknown> => {
      return new Promise((resolve, reject) => {
        const now = Date.now();
        if (now - last >= ms) {
          last = now;
          if (timer) { clearTimeout(timer); timer = null; }
          try { resolve(handler(...args)); } catch (err) { reject(err); }
          return;
        }
        // Throttled: drop this call (resolve without invoking), and schedule a
        // reset of the window so a later call can go through.
        if (!timer) {
          timer = setTimeout(() => {
            timer = null;
            last = 0;
          }, ms - (now - last));
        }
        resolve(undefined);
      });
    };
    return wrapper as (...args: Args) => Promise<unknown>;
  }
}

/**
 * Scoped hooks: event names are namespaced under `prefix:`.
 */
export class ScopedHooks<Prefix extends string> {
  constructor(private hooks: Hooks, private prefix: Prefix) {}

  private ns<EventName extends string>(name: EventName): `${Prefix}:${EventName}` {
    return `${this.prefix}:${name}` as `${Prefix}:${EventName}`;
  }

  on<EventName extends string>(name: EventName, handler: HookHandler): this {
    this.hooks.on(this.ns(name), handler);
    return this;
  }

  once<EventName extends string>(name: EventName, handler: HookHandler): this {
    this.hooks.once(this.ns(name), handler);
    return this;
  }

  onceGlobal<EventName extends string>(name: EventName, handler: HookHandler): this {
    this.hooks.onceGlobal(this.ns(name), handler);
    return this;
  }

  off<EventName extends string>(name: EventName, handler: HookHandler): this {
    this.hooks.off(this.ns(name), handler);
    return this;
  }

  removeAllListeners<EventName extends string>(name?: EventName): this {
    this.hooks.removeAllListeners(name ? this.ns(name) : undefined);
    return this;
  }

  getListeners<EventName extends string>(name: EventName): HookHandler[] {
    return this.hooks.getListeners(this.ns(name));
  }

  has<EventName extends string>(name: EventName): boolean {
    return this.hooks.has(this.ns(name));
  }

  async emit<EventName extends string>(name: EventName, ...args: unknown[]): Promise<unknown> {
    return this.hooks.emit(this.ns(name), ...args);
  }

  async emitParallel<EventName extends string>(name: EventName, ...args: unknown[]): Promise<unknown[]> {
    return this.hooks.emitParallel(this.ns(name), ...args);
  }

  async map<In = unknown, Out = unknown>(initialValue: In, ...handlers: HookMapHandler<In, Out>[]): Promise<Out> {
    return this.hooks.map(initialValue, ...handlers);
  }

  async sequence(names: string[], initialValue: unknown, ...extraArgs: unknown[]): Promise<unknown> {
    return this.hooks.sequence(
      (names.map((n) => this.ns(n)) as unknown) as any[],
      initialValue,
      ...extraArgs
    );
  }

  hookMiddleware<Args extends unknown[], Result>(
    handler: (...args: Args) => Result | Promise<Result>,
    opts: { before?: (...args: Args) => unknown | Promise<unknown>; after?: (result: Result, ...args: Args) => unknown | Promise<unknown>; event?: string } = {}
  ) {
    return this.hooks.hookMiddleware(handler, {
      before: opts.before,
      after: opts.after,
      event: opts.event ? this.ns(opts.event) : undefined,
    });
  }

  debounce<Args extends unknown[]>(handler: (...args: Args) => unknown, ms: number) {
    return this.hooks.debounce(handler, ms);
  }

  throttle<Args extends unknown[]>(handler: (...args: Args) => unknown, ms: number) {
    return this.hooks.throttle(handler, ms);
  }
}

/**
 * Convenience: a pre-typed hooks instance for the Kt request lifecycle.
 * Extend this interface in your application to add custom events.
 */
export interface KtLifecycleEvents {
  'beforeRequest': [RequestContext];
  'afterRequest': [RequestContext, ResponseInfo];
  'beforeRoute': [RouteMatchInfo];
  'afterRoute': [RouteMatchInfo, ResponseInfo];
  'onError': [Error, RequestContext];
  'onResponse': [ResponseInfo];
  'onBoot': [];
  'onShutdown': [];
}

export interface RequestContext {
  requestId: string;
  ip: string;
  method: string;
  path: string;
  userId?: string | null;
}

export interface ResponseInfo {
  statusCode: number;
  body?: unknown;
  headers: Record<string, string>;
}

export interface RouteMatchInfo {
  routeName: string | null;
  path: string;
  params: Record<string, string>;
}

export const lifecycle = new Hooks<KtLifecycleEvents>({ continueOnError: false });

export default Hooks;
