import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeHook(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:hook <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid hook name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Hooks');
  await mkdir(dir, { recursive: true });

  const className = name.endsWith('Hook') ? name : `${name}Hook`;
  const content = `import { Hooks } from '@kt/hooks';

/**
 * ${className}: reusable hook group.
 *
 * Register lifecycle listeners in your app bootstrap:
 *
 *   import { lifecycle } from '@kt/hooks';
 *   import { ${className} } from './app/Hooks/${className}';
 *
 *   const hooks = new ${className}();
 *   hooks.install(lifecycle);
 */

export class ${className} {
  install(hooks: Hooks): void {
    hooks.on('beforeRequest', async (ctx) => {
      // runs before every request
    });

    hooks.on('afterRequest', async (ctx, info) => {
      // runs after every request
    });

    hooks.on('onError', async (err, ctx) => {
      // runs when a request throws
    });
  }
}
`;

  await writeFile(join(dir, `${className}.ts`), content, 'utf-8');
  console.log(`[Kt] Created hook: app/Hooks/${className}.ts`);
}
