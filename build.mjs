import ts from 'typescript';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const packagesDir = join(process.cwd(), 'packages');

const compilerOptionsBase = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Node10,
  strict: true,
  esModuleInterop: true,
  resolveJsonModule: true,
  declaration: true,
  sourceMap: true,
  noEmitOnError: false,
  skipLibCheck: true,
  baseUrl: process.cwd(),
};

const buildOrder = [
  'hooks',
  'fetch',
  'client',
  'core',
  'seo',
  'orm',
  'view',
  'jsx',
  'config',
  'cache',
  'logger',
  'security',
  'session',
  'validation',
  'mail',
  'utils',
  'auth',
  'policy',
  'static',
  'serverless',
  'static-optimize',
  'cli',
];

let totalDiagnostics = 0;

for (const pkg of buildOrder) {
  const pkgDir = join(packagesDir, pkg);
  const outDir = join(pkgDir, 'dist');

  const paths = {
    '@kt/core': [join(packagesDir, 'core', 'dist', 'src', 'index.d.ts')],
    '@kt/orm': [join(packagesDir, 'orm', 'dist', 'src', 'index.d.ts')],
    '@kt/view': [join(packagesDir, 'view', 'dist', 'src', 'index.d.ts')],
    '@kt/jsx': [join(packagesDir, 'jsx', 'dist', 'src', 'index.d.ts')],
    '@kt/config': [join(packagesDir, 'config', 'dist', 'src', 'index.d.ts')],
    '@kt/security': [join(packagesDir, 'security', 'dist', 'src', 'index.d.ts')],
    '@kt/cache': [join(packagesDir, 'cache', 'dist', 'src', 'index.d.ts')],
    '@kt/session': [join(packagesDir, 'session', 'dist', 'src', 'index.d.ts')],
    '@kt/validation': [join(packagesDir, 'validation', 'dist', 'src', 'index.d.ts')],
    '@kt/mail': [join(packagesDir, 'mail', 'dist', 'src', 'index.d.ts')],
    '@kt/utils': [join(packagesDir, 'utils', 'dist', 'src', 'index.d.ts')],
    '@kt/static': [join(packagesDir, 'static', 'dist', 'src', 'index.d.ts')],
    '@kt/logger': [join(packagesDir, 'logger', 'dist', 'src', 'index.d.ts')],
    '@kt/hooks': [join(packagesDir, 'hooks', 'dist', 'src', 'index.d.ts')],
    '@kt/fetch': [join(packagesDir, 'fetch', 'dist', 'src', 'index.d.ts')],
    '@kt/client': [join(packagesDir, 'client', 'dist', 'src', 'index.d.ts')],
    '@kt/seo': [join(packagesDir, 'seo', 'dist', 'src', 'index.d.ts')],
    '@kt/auth': [join(packagesDir, 'auth', 'dist', 'src', 'index.d.ts')],
    '@kt/policy': [join(packagesDir, 'policy', 'dist', 'src', 'index.d.ts')],
    '@kt/serverless': [join(packagesDir, 'serverless', 'dist', 'src', 'index.d.ts')],
    '@kt/static-optimize': [join(packagesDir, 'static-optimize', 'dist', 'src', 'index.d.ts')],
    '@kt/cli': [join(packagesDir, 'cli', 'dist', 'src', 'index.d.ts')],
  };

  const entries = [];
  const srcDir = join(pkgDir, 'src');
  const binDir = join(pkgDir, 'bin');

  const allowedExts = ['.ts', '.d.ts'];
  if (existsSync(srcDir)) {
    for (const f of readdirSync(srcDir)) {
      if (allowedExts.some(ext => f.endsWith(ext))) entries.push(join(srcDir, f));
    }
  }
  if (existsSync(binDir)) {
    for (const f of readdirSync(binDir)) {
      if (allowedExts.some(ext => f.endsWith(ext))) entries.push(join(binDir, f));
    }
  }
  if (entries.length === 0) {
    console.log(`[build] ${pkg}: no entrypoints, skipping`);
    continue;
  }

  const program = ts.createProgram(entries, {
    ...compilerOptionsBase,
    outDir,
    rootDir: pkgDir,
    paths,
  });

  const emitResult = program.emit();
  const diagnostics = ts.getPreEmitDiagnostics(program).concat(emitResult.diagnostics);

  let count = 0;
  for (const d of diagnostics) {
    if (d.file && d.file.fileName.includes('node_modules/@types/node')) continue;
    const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    if (d.file) {
      const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
      console.error(`${d.file.fileName}(${line + 1},${character + 1}): ${msg}`);
    } else {
      console.error(msg);
    }
    count++;
  }
  totalDiagnostics += count;
  console.log(`[build] ${pkg}: ${count} diagnostics`);
}

console.log(`\n${totalDiagnostics} total diagnostics`);
process.exit(totalDiagnostics > 0 ? 1 : 0);
