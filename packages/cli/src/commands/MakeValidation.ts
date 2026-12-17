import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function makeValidation(args: string[]): Promise<void> {
  const name = args[0];
  if (!name) {
    console.error('[Kt] Usage: kt make:validation <Name>');
    process.exit(1);
  }
  if (!IDENT_RE.test(name)) {
    console.error('[Kt] Invalid validation name: use a valid identifier.');
    process.exit(1);
  }

  const dir = join(process.cwd(), 'app', 'Validations');
  await mkdir(dir, { recursive: true });

  const className = name.endsWith('Validation') ? name : `${name}Validation`;
  const content = `import { validate, ValidationError, rules } from '@kt/validation';

export class ${className} {
  /**
   * Validation rules applied to the request input.
   */
  rules(): Record<string, Parameters<typeof validate>[1]> {
    return {
      // email: rules.required().email().sanitize('lowercase', 'trim'),
      // password: { required: true, type: 'string', minLength: 8 },
      // password_confirmation: { required: true, sameAs: 'password' },
      // role: { in: ['user', 'admin'] },
    };
  }

  /**
   * Authorize the request. Return false to throw a 403.
   */
  authorize(_req: unknown): boolean {
    return true;
  }

  /**
   * Validate the input. Returns sanitized data or throws a 422 ValidationError.
   */
  async handle(data: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!(await this.authorize(data))) {
      const err: any = new Error('Unauthorized');
      err.statusCode = 403;
      err.code = 'UNAUTHORIZED';
      throw err;
    }
    const result = validate(data, this.rules());
    if (!result.valid) {
      throw new ValidationError(result.errors);
    }
    return result.data as Record<string, unknown>;
  }
}
`;

  await writeFile(join(dir, `${className}.ts`), content, 'utf-8');
  console.log(`[Kt] Created validation: app/Validations/${className}.ts`);
  console.log(`Usage: const data = await new ${className}().handle(req.input());`);
}
