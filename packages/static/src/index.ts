import { KtRequest } from '@kt/core';
import { KtResponse } from '@kt/core';
import { stat } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { realpathSync } from 'node:fs';

export function staticMiddleware(opts: { publicDir: string; urlPrefix?: string; maxAge?: number; followSymlinks?: boolean }) {
  const publicDir = opts.publicDir;
  const urlPrefix = opts.urlPrefix ?? '/';
  const maxAge = opts.maxAge ?? 0;
  const followSymlinks = opts.followSymlinks ?? false;

  // Resolve the canonical public dir once so symlinked files inside it can be
  // checked for containment regardless of symlink hops.
  let publicReal: string;
  try {
    publicReal = realpathSync(publicDir);
  } catch {
    publicReal = publicDir;
  }

  const isContained = (filePath: string): boolean => {
    // When symlinks are not followed, resolve the canonical path so a symlink
    // inside publicDir that points outside is rejected.
    if (followSymlinks) return true;
    try {
      const real = realpathSync(filePath);
      const base = publicReal.endsWith(sep) ? publicReal : publicReal + sep;
      return real === publicReal || real.startsWith(base);
    } catch {
      return false;
    }
  };

  return async (req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> => {
    if (!req.pathname.startsWith(urlPrefix)) { await next(); return; }

    const relPath = req.pathname.slice(urlPrefix.length);
    if (relPath.includes('..') || relPath.includes('\\')) { res.status(403).end(); return; }

    const filePath = join(publicDir, relPath || 'index.html');
    if (!isContained(filePath)) { res.status(403).end(); return; }

    try {
      const fileStat = await stat(filePath);
      if (fileStat.isDirectory()) {
        const indexPath = join(filePath, 'index.html');
        if (!isContained(indexPath)) { res.status(403).end(); return; }
        try {
          await stat(indexPath);
          serveFile(res, indexPath, maxAge);
          return;
        } catch {
          // no index
        }
        res.status(404).end();
        return;
      }
      serveFile(res, filePath, maxAge);
    } catch {
      res.status(404).end();
    }
  };
}

async function serveFile(res: KtResponse, filePath: string, maxAge: number): Promise<void> {
  const fs = await import('node:fs');
  const ext = filePath.slice(filePath.lastIndexOf('.'));
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
  };
  res.setHeader('Content-Type', mime[ext] ?? 'application/octet-stream');
  if (maxAge > 0) res.setHeader('Cache-Control', `public, max-age=${maxAge}`);
  const stream = fs.createReadStream(filePath);
  stream.pipe(res.stream());
}

