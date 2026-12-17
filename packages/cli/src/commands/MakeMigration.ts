import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function makeMigration(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:migration <name>');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'database', 'migrations');
  const timestamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
  const fileName = `${timestamp}_${name}.ts`;
  const content = `import { Migration } from '@kt/orm';

export class ${name.charAt(0).toUpperCase() + name.slice(1)} extends Migration {
  async up() {
    // this.schema.createTable('${name}', (table) => {
    //   table.increments('id').primary();
    //   table.timestamps();
    // });
  }

  async down() {
    // this.schema.dropTable('${name}');
  }
}
`;

  await writeFile(join(dir, fileName), content, 'utf-8');
  console.log(`[Kt] Created migration: database/migrations/${fileName}`);
}
