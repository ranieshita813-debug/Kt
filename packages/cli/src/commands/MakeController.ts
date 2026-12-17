import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeController(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:controller <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid controller name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Http', 'Controllers');
  const content = `export class ${name} {
  index(req: any, res: any) {
    return res.json({ message: '${name} index' });
  }
}
`;

  await writeFile(join(dir, `${name}.ts`), content, 'utf-8');
  console.log(`[Kt] Created controller: app/Http/Controllers/${name}.ts`);
}
