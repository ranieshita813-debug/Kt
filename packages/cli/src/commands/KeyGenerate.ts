import { writeFile, readFile } from 'node:fs/promises';

export async function keyGenerate(_args: string[]): Promise<void> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = Buffer.from(bytes).toString('base64');
  const envPath = joinEnv(process.cwd(), '.env');

  try {
    let content = '';
    try { content = await readFile(envPath, 'utf-8'); } catch { content = ''; }

    const lines = content.split(/\r?\n/);
    const keyLine = `APP_KEY=base64:${key}`;
    let replaced = false;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('APP_KEY=')) {
        lines[i] = keyLine;
        replaced = true;
        break;
      }
    }
    if (!replaced) lines.push(keyLine);

    await writeFile(envPath, lines.join('\n'), 'utf-8');
    console.log(`[Kt] Application key set: ${keyLine}`);
  } catch (err) {
    console.error('[Kt] Failed to generate key:', (err as Error).message);
    process.exit(1);
  }
}

function joinEnv(dir: string, file: string): string {
  return require('node:path').join(dir, file);
}
