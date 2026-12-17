import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Router, RouteHandler } from './Router.js';

export interface PageRoute {
  routePath: string;
  absolutePath: string;
  paramNames: string[];
}

/**
 * Convert a file path like pages/users/[id].ts to a route path /users/:id.
 */
function fileToRoutePath(relPath: string): string {
  let route = relPath
    .replace(/\.(ts|js|tsx|jsx)$/, '')
    .replace(/^pages\//, '')
    .replace(/^index$/, '')
    .replace(/\\/g, '/');
  if (route === '' || route === '/') route = '/';
  else if (!route.startsWith('/')) route = '/' + route;

  // Convert [param] or [[...param]] to :param or *splat
  route = route
    .replace(/\[\[\.\.\.(.+)\]\]/g, '/*$1')       // [[...slug]] -> /*slug
    .replace(/\[(.+)\]/g, ':$1')                  // [id] -> :id
    .replace(/\/$/, '');                          // trailing slash

  return route === '' ? '/' : route;
}

/**
 * Recursively scan a directory for page files and register them on the router.
 * Returns the discovered page routes.
 */
export class FileRouter {
  constructor(private router: Router, private pagesDir: string) {}

  /**
   * Scan pagesDir and register all page files as GET routes.
   * loadPage should be an async function that loads the page handler given a file path.
   * It should return a Kt route handler function (req, res) => void | Promise<void>.
   */
  async scan(
    loadPage: (absolutePath: string) => Promise<RouteHandler>
  ): Promise<PageRoute[]> {
    const pages: PageRoute[] = [];
    await this.walk(this.pagesDir, '', pages, loadPage);
    return pages;
  }

  private async walk(
    dir: string,
    relDir: string,
    pages: PageRoute[],
    loadPage: (absolutePath: string) => Promise<RouteHandler>
  ): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        await this.walk(fullPath, relPath, pages, loadPage);
      } else if (entry.isFile() && /\.(tsx|ts|jsx|js)$/.test(entry.name)) {
        const routePath = fileToRoutePath(`pages/${relPath}`);
        const handler = await loadPage(fullPath);
        this.router.get(routePath, handler);
        pages.push({
          routePath,
          absolutePath: fullPath,
          paramNames: this.extractParams(routePath),
        });
      }
    }
  }

  private extractParams(routePath: string): string[] {
    const params: string[] = [];
    const matches = routePath.match(/:([^/]+)/g);
    if (matches) {
      for (const m of matches) params.push(m.slice(1));
    }
    return params;
  }
}

export { fileToRoutePath };
