import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeRequest(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:request <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid request name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Requests');
  await mkdir(dir, { recursive: true });

  const className = name.endsWith('Request') ? name : `${name}Request`;
  const content = `import { KtRequest } from '@kt/core';
import { validate } from '@kt/security';

export class ${className} {
  /**
   * Validation rules applied to req.input().
   */
  rules() {
    return {
      // email: { required: true, type: 'email' as const },
      // password: { required: true, type: 'string' as const, min: 8 },
    };
  }

  /**
   * Authorize the request. Return false to throw a 403.
   */
  authorize(req: KtRequest): boolean {
    return true;
  }

  /**
   * Validate the request input. Returns { valid, errors, data } or throws a
   * 422 ValidationError when validation fails.
   */
  async validate(req: KtRequest) {
    if (!(await this.authorize(req))) {
      throw new Error('UNAUTHORIZED'); // wrap in ForbiddenError in your controller
    }
    const result = validate(req.input(), this.rules());
    if (!result.valid) {
      const err: any = new Error('Validation failed');
      err.statusCode = 422;
      err.code = 'VALIDATION_ERROR';
      err.details = result.errors;
      throw err;
    }
    return result.data;
  }
}
`;

  await writeFile(join(dir, `${className}.ts`), content, 'utf-8');
  console.log(`[Kt] Created form request: app/Requests/${className}.ts`);
}
