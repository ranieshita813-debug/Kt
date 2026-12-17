import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function makeSeeder(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:seeder <name>');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'database', 'seeders');
  await mkdir(dir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
  const baseName = name.endsWith('Seeder') ? name : `${name}Seeder`;
  const fileName = `${timestamp}_${baseName}.ts`;
  const content = `export default class ${baseName} {
  /**
   * Run the seeder. Insert seed data using your database connection.
   *
   *   import { db } from '../database.js';
   *   await db.query('INSERT INTO users (name, email) VALUES (?, ?)', [
   *     'Demo User', 'demo@example.com',
   *   ]);
   */
  async run() {
    // ${baseName} seed data
  }
}
`;

  await writeFile(join(dir, fileName), content, 'utf-8');
  console.log(`[Kt] Created seeder: database/seeders/${fileName}`);
}
