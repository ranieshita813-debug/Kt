export type HttpMethod =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE'
  | 'HEAD'
  | 'OPTIONS'
  | 'ANY';

export interface RouteHandler {
  (req: import('../http/Request').KtRequest, res: import('../http/Response').KtResponse): void | Promise<void>;
}

export interface Route {
  method: HttpMethod;
  path: string;
  handler: RouteHandler;
  middleware: Middleware[];
  name?: string;
  params: Record<string, string>;
}

export type Middleware = (
  req: import('../http/Request').KtRequest,
  res: import('../http/Response').KtResponse,
  next: () => void | Promise<void>
) => void | Promise<void>;

interface RouteMatch {
  route: Route;
  params: Record<string, string>;
}

/**
 * Convert a route path like /users/:id to a RegExp.
 * Supports :param and *splat.
 */
function pathToRegex(path: string): { regex: RegExp; paramNames: string[] } {
  const paramNames: string[] = [];
  const parts = path.split('/').filter(Boolean);

  if (parts.length === 0) {
    return { regex: new RegExp('^/?$'), paramNames };
  }

  let regex = '^';
  for (const part of parts) {
    if (part.startsWith(':')) {
      const name = part.slice(1);
      paramNames.push(name);
      regex += '/([^/]+)';
    } else if (part.startsWith('*')) {
      const name = part.slice(1) || 'splat';
      paramNames.push(name);
      regex += '/(.*)';
    } else {
      regex += '/' + part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  regex += '(/?)$';
  return { regex: new RegExp(regex), paramNames };
}

/**
 * A route registry supporting method-based routing, route params,
 * named routes, and middleware groups.
 */
export class Router {
  private routes: Route[] = [];
  private namedRoutes: Map<string, Route> = new Map();

  /**
   * Register a GET route.
   */
  get(path: string, handler: RouteHandler, middleware?: Middleware[]): Route {
    return this.add('GET', path, handler, middleware);
  }

  /**
   * Register a POST route.
   */
  post(path: string, handler: RouteHandler, middleware?: Middleware[]): Route {
    return this.add('POST', path, handler, middleware);
  }

  /**
   * Register a PUT route.
   */
  put(path: string, handler: RouteHandler, middleware?: Middleware[]): Route {
    return this.add('PUT', path, handler, middleware);
  }

  /**
   * Register a PATCH route.
   */
  patch(path: string, handler: RouteHandler, middleware?: Middleware[]): Route {
    return this.add('PATCH', path, handler, middleware);
  }

  /**
   * Register a DELETE route.
   */
  delete(path: string, handler: RouteHandler, middleware?: Middleware[]): Route {
    return this.add('DELETE', path, handler, middleware);
  }

  /**
   * Register a route that matches any HTTP method.
   */
  any(path: string, handler: RouteHandler, middleware?: Middleware[]): Route {
    return this.add('ANY', path, handler, middleware);
  }

  private add(
    method: HttpMethod,
    path: string,
    handler: RouteHandler,
    middleware: Middleware | Middleware[] = []
  ): Route {
    const mw = Array.isArray(middleware) ? middleware : middleware ? [middleware] : [];
    const route: Route = {
      method,
      path,
      handler,
      middleware: mw,
      params: {},
    };
    this.routes.push(route);
    return route;
  }

  /**
   * Name a route for URL generation. Must be called after a registration method
   * (e.g. router.get('/path', handler).name('profile')).
   */
  name(route: Route, routeName: string): Router {
    route.name = routeName;
    this.namedRoutes.set(routeName, route);
    return this;
  }

  /**
   * Generate a URL for a named route with params.
   */
  urlFor(routeName: string, params: Record<string, string> = {}): string | null {
    const route = this.namedRoutes.get(routeName);
    if (!route) return null;
    let url = route.path;
    for (const [key, value] of Object.entries(params)) {
      url = url.replace(`:${key}`, value);
    }
    return url;
  }

  /**
   * Get all registered routes.
   */
  getRoutes(): Route[] {
    return this.routes;
  }

  /**
   * Match an incoming request against registered routes.
   */
  match(method: string, pathname: string): RouteMatch | null {
    for (const route of this.routes) {
      if (route.method !== 'ANY' && route.method !== method) continue;
      const { regex, paramNames } = pathToRegex(route.path);
      const match = pathname.match(regex);
      if (!match) continue;
      const params: Record<string, string> = {};
      for (let i = 0; i < paramNames.length; i++) {
        params[paramNames[i]] = match[i + 1] ?? '';
      }
      return { route, params };
    }
    return null;
  }
}

export { pathToRegex };
