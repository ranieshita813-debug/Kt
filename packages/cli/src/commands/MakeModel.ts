import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeModel(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:model <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid model name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Models');
  const content = `import { Model } from '@kt/orm';

export class ${name} extends Model {
  static table = '${name.toLowerCase()}s';
  static fillable = [];
}
`;

  await writeFile(join(dir, `${name}.ts`), content, 'utf-8');
  console.log(`[Kt] Created model: app/Models/${name}.ts`);
}
