import { mkdir, writeFile, readdir, copyFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
// packages/cli/src/commands/New.ts  ->  monorepo root (4 levels up)
const MONOREPO_ROOT = join(__filename, '..', '..', '..', '..');
const SCAFFOLD_DIR = join(MONOREPO_ROOT, 'scaffold', 'app');

const APP_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;

function escapeJsString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
}

function isWithin(base: string, target: string): boolean {
  const baseResolved = resolve(base).endsWith(sep) ? resolve(base) : resolve(base) + sep;
  const targetResolved = resolve(target);
  return targetResolved === baseResolved || targetResolved.startsWith(baseResolved);
}

const FILES_TO_COPY: Record<string, string> = {
  'kt.config.ts': 'kt.config.ts',
  '.env.example': '.env.example',
  'tsconfig.json': 'tsconfig.json',
  'package.json': 'package.json',
};

const FILES_TO_GENERATE: Record<string, (appName: string) => string> = {
  'routes/pages/index.tsx': (appName) => `import { Html, Head, renderToString } from '@kt/view';

export default async (_req: any, res: any) => {
  res.html(
    await renderToString(
      <Html lang="en" title="${escapeJsString(appName)}" seo={{ title: '${escapeJsString(appName)}' }}>
        <h1>Welcome to ${escapeJsString(appName)}</h1>
        <p>This page is server-rendered from <code>routes/pages/index.tsx</code>.</p>
      </Html>
    )
  );
};
`,
  'routes/errors/404.tsx': () => `import { defaultErrorPageHandler } from '@kt/view';

export default async (_req: any, res: any) => {
  await defaultErrorPageHandler(_req, res, _req._errorStatus ?? 404, _req._errorMessage ?? 'Not Found');
};
`,
  'routes/errors/500.tsx': () => `import { defaultErrorPageHandler } from '@kt/view';

export default async (_req: any, res: any) => {
  await defaultErrorPageHandler(_req, res, _req._errorStatus ?? 500, _req._errorMessage ?? 'Internal Server Error');
};
`,
  'routes/errors/[code].tsx': () => `import { defaultErrorPageHandler } from '@kt/view';

export default async (_req: any, res: any) => {
  const code = _req._params?.code ?? '500';
  await defaultErrorPageHandler(_req, res, Number(code) || 500, _req._errorMessage ?? 'Error');
};
`,
  'app/Http/Controllers/HomeController.ts': () => `export class HomeController {
  index(req: any, res: any) {
    return res.json({ message: 'Hello from Kt' });
  }
}
`,
  'config/app.ts': (appName: string) => `export default {
  name: '${escapeJsString(appName)}',
  env: process.env.APP_ENV ?? 'production',
  debug: process.env.APP_DEBUG === 'true',
};
`,
  'config/db.ts': () => `export default {
  connection: process.env.DB_CONNECTION ?? 'pg',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.DB_DATABASE ?? 'kt_app',
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? '',
};
`,
  'models/User.ts': () => `import { Model } from '@kt/orm';

export class User extends Model {
  static table = 'users';
  static fillable = ['name', 'email', 'password'];
}
`,
};

const DIRS_TO_CREATE = [
  'app/Http/Controllers',
  'app/Models',
  'models',
  'app/Middleware',
  'app/Providers',
  'config',
  'database/migrations',
  'database/seeders',
  'database/factories',
  'routes/pages',
  'routes/errors',
  'public/assets',
  'views',
];

export async function newApp(args: string[]): Promise<void> {
  const appName = args[0];
  if (!appName) {
    console.error('[Kt] Usage: kt new <app-name>');
    process.exit(1);
  }
  if (!APP_NAME_RE.test(appName)) {
    console.error('[Kt] Invalid app name: use only letters, digits, hyphens and underscores.');
    process.exit(1);
  }

  const targetDir = join(process.cwd(), appName);
  if (!isWithin(process.cwd(), targetDir)) {
    console.error('[Kt] App target directory escapes the current working directory.');
    process.exit(1);
  }
  console.log(`[Kt] Creating new application: ${appName}`);

  try {
    // Create directories
    for (const dir of DIRS_TO_CREATE) {
      await mkdir(join(targetDir, dir), { recursive: true });
    }

    // Generate files from templates
    for (const [relPath, generator] of Object.entries(FILES_TO_GENERATE)) {
      const content = generator(appName);
      await writeFile(join(targetDir, relPath), content, 'utf-8');
    }

    // Copy scaffold files if they exist
    try {
      const entries = await readdir(SCAFFOLD_DIR);
      for (const entry of entries) {
        const src = join(SCAFFOLD_DIR, entry);
        const dest = join(targetDir, entry);
        try {
          const stat = await import('node:fs').then((fs) => fs.promises.stat(src));
          if (stat.isDirectory()) continue; // handled by DIRS
          await copyFile(src, dest);
        } catch {
          // skip
        }
      }
    } catch {
      // scaffold dir may not exist yet; that's fine
    }

    // .env from .env.example
    const fs = await import('node:fs');
    const envExample = join(targetDir, '.env.example');
    if (fs.existsSync(envExample)) {
      const content = await fs.promises.readFile(envExample, 'utf-8');
      await fs.promises.writeFile(join(targetDir, '.env'), content, 'utf-8');
    }

    console.log(`[Kt] Application created at ./${appName}`);
    console.log(`[Kt] Next steps:`);
    console.log(`  cd ${appName}`);
    console.log(`  npm install`);
    console.log(`  npx kt serve`);
  } catch (err) {
    console.error('[Kt] Failed to create application:', (err as Error).message);
    process.exit(1);
  }
}
