import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { Server } from '@kt/core';
import { prerender } from '@kt/static-optimize';

export async function build(_args: string[]): Promise<void> {
  console.log('[Kt] Building application...');
  try {
    execSync('tsc -b', { stdio: 'inherit', cwd: process.cwd() });
    console.log('[Kt] Build complete.');
  } catch (err) {
    console.error('[Kt] Build failed:', (err as Error).message);
    process.exit(1);
  }

  // Optional SSG prerender: kt.config.ts may export a `prerender(server)` hook
  // that registers all crawlable routes on the given server. Kt then crawls
  // those routes and writes them to static HTML under ./dist.
  try {
    const config = await import(join(process.cwd(), 'kt.config.ts')).catch(() => ({}));
    const prerenderHook = config.default?.prerender ?? config.prerender;
    if (typeof prerenderHook === 'function') {
      const server = new Server();
      await prerenderHook(server);
      await prerender(server, { outDir: join(process.cwd(), 'dist') });
      console.log('[Kt] SSG prerender complete.');
    } else {
      console.log('[Kt] SSG prerender skipped (no prerender hook in kt.config.ts).');
    }
  } catch (err) {
    // SSG is optional — never fail the build because of it.
    console.log('[Kt] SSG prerender skipped:', (err as Error).message);
  }
}
