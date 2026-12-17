import { createServerFromEnv } from '../bootstrap.js';
import { join } from 'node:path';
import { compileDir } from '@kt/jsx';

export async function serveCmd(args: string[]): Promise<void> {
  let port = 3000;
  let host = '0.0.0.0';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]);
    if (args[i] === '--host' && args[i + 1]) host = args[++i];
  }

  const server = createServerFromEnv({ port, host });
  const routesDir = join(process.cwd(), 'routes');

  // Pre-compile TSX pages + error pages so Node ESM can import them.
  await compileDir(join(routesDir, 'pages'), {
    syntax: 'ts',
    runtime: 'automatic',
    importSource: 'react/jsx-runtime',
  }).catch(() => { /* no pages dir */ });
  await compileDir(join(routesDir, 'errors'), {
    syntax: 'ts',
    runtime: 'automatic',
    importSource: 'react/jsx-runtime',
  }).catch(() => { /* no errors dir */ });

  try {
    await server.useWeb(routesDir);
    console.log('[Kt] Mounted /routes convention (routes/pages + routes/errors)');
  } catch {
    // No /routes dir — server runs with no file-based routes.
    console.log('[Kt] No /routes directory found; serving with programmatic routes only.');
  }

  await server.listen(port, host);
}

export { serveCmd as serve };
