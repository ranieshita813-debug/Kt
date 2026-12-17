import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeMail(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:mail <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid mail name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Mail');
  await mkdir(dir, { recursive: true });

  const className = name.endsWith('Mail') ? name : `${name}Mail`;
  const content = `import { Mailable, type MailOptions } from '@kt/mail';

export class ${className} extends Mailable {
  constructor(public data: Record<string, unknown> = {}) {
    super();
  }

  build(): MailOptions {
    return {
      from: 'App <no-reply@example.com>',
      to: String(this.data.email ?? ''),
      subject: 'Welcome to Kt',
      text: 'Hello from ${className}!\\n',
      html: '<h1>Hello!</h1><p>Welcome to your Kt application.</p>',
    };
  }
}
`;

  await writeFile(join(dir, `${className}.ts`), content, 'utf-8');
  console.log(`[Kt] Created mail: app/Mail/${className}.ts`);
  console.log(`Usage: await new ${className}({ email: 'user@example.com' }).send(mailer);`);
}
