import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makePolicy(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:policy <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid policy name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Policies');
  await mkdir(dir, { recursive: true });

  const className = name.endsWith('Policy') ? name : `${name}Policy`;
  const content = `import { Policy } from '@kt/policy';
import type { PolicyUser } from '@kt/policy';

export class ${className} extends Policy {
  /**
   * Determine whether the user can view the resource.
   */
  view(user: PolicyUser, resource: any): boolean {
    return true;
  }

  /**
   * Determine whether the user can create the resource.
   */
  create(user: PolicyUser): boolean {
    return true;
  }

  /**
   * Determine whether the user can update the resource.
   */
  update(user: PolicyUser, resource: any): boolean {
    return this.owns(user, resource);
  }

  /**
   * Determine whether the user can delete the resource.
   */
  delete(user: PolicyUser, resource: any): boolean {
    return this.owns(user, resource);
  }

  private owns(user: PolicyUser, resource: any): boolean {
    return resource && (resource.userId === user.id || resource.user_id === user.id);
  }
}
`;

  await writeFile(join(dir, `${className}.ts`), content, 'utf-8');
  console.log(`[Kt] Created policy: app/Policies/${className}.ts`);
  console.log(`Register it with the Gate in your app bootstrap: gate.define('${className}', ${className});`);
}
