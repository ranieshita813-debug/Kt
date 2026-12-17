import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeMiddleware(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:middleware <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid middleware name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Middleware');
  await mkdir(dir, { recursive: true });

  const className = name.endsWith('Middleware') ? name : `${name}Middleware`;
  const content = `import { KtRequest, KtResponse } from '@kt/core';

export class ${className} {
  async handle(req: KtRequest, res: KtResponse, next: () => void | Promise<void>): Promise<void> {
    // --- before ---
    await next();
    // --- after ---
  }
}
`;

  await writeFile(join(dir, `${className}.ts`), content, 'utf-8');
  console.log(`[Kt] Created middleware: app/Middleware/${className}.ts`);
  console.log(`Register it in your app bootstrap: server.use(new ${className}().handle.bind(new ${className}()));`);
}
