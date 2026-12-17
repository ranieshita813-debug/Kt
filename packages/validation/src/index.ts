/*──────────────────────── @kt/validation ────────────────────────
 * Dependency-free schema validation for requests, forms, and configs.
 * Works in Node and the browser.
 *
 *   import { validate, ValidationError, createValidator } from '@kt/validation';
 *
 *   const result = validate(req.input(), {
 *     email:    { required: true, type: 'email', sanitize: ['lowercase', 'trim'] },
 *     password: { required: true, type: 'string', minLength: 8 },
 *     age:      { type: 'number', min: 18, castNumber: true },
 *     role:     { in: ['user', 'admin'] },
 *   });
 *   if (!result.valid) throw new ValidationError(result.errors);
 * ─────────────────────────────────────────────────────────────*/

export type SanitizeOp = 'trim' | 'lowercase' | 'uppercase' | 'escape' | 'castNumber';

export interface ValidationRule {
  required?: boolean;
  nullable?: boolean;
  type?: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'email' | 'url' | 'date' | 'alpha' | 'alpha-num';
  min?: number;    // numeric minimum, or minimum string/array length
  max?: number;    // numeric maximum, or maximum string/array length
  minLength?: number; // minimum string length
  maxLength?: number; // maximum string length
  in?: readonly unknown[];      // value must be one of these
  notIn?: readonly unknown[];   // value must not be one of these
  sameAs?: string;              // another field this must equal (confirmation)
  fields?: Record<string, ValidationRule>; // nested schema (type: 'object')
  custom?: (value: unknown, data: Record<string, unknown>) => string | undefined;
  sanitize?: SanitizeOp[];      // applied to the output copy, not the input
}

export interface ValidateOptions {
  stopOnFirstError?: boolean;
  sanitize?: boolean;
}

export interface ValidationResult<T = any> {
  valid: boolean;
  errors: Record<string, string>;
  data: Partial<T>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALPHA_RE = /^[A-Za-z]+$/;
const ALPHA_NUM_RE = /^[A-Za-z0-9]+$/;

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return false;
}

function typeError(field: string, value: unknown, type: string): string | undefined {
  if (type === 'string' && typeof value !== 'string') return `${field} must be a string`;
  if (type === 'number' && typeof value !== 'number') return `${field} must be a number`;
  if (type === 'boolean' && typeof value !== 'boolean') return `${field} must be a boolean`;
  if (type === 'array' && !Array.isArray(value)) return `${field} must be an array`;
  if (type === 'object' && (typeof value !== 'object' || value === null || Array.isArray(value))) {
    return `${field} must be an object`;
  }
  if (type === 'email' && typeof value === 'string' && !EMAIL_RE.test(value)) {
    return `${field} must be a valid email`;
  }
  if (type === 'url' && typeof value === 'string') {
    try {
      const url = new URL(value);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return `${field} must be a valid URL`;
    } catch {
      return `${field} must be a valid URL`;
    }
  }
  if (type === 'date' && typeof value === 'string' && Number.isNaN(Date.parse(value))) {
    return `${field} must be a valid date`;
  }
  if (type === 'alpha' && typeof value === 'string' && !ALPHA_RE.test(value)) {
    return `${field} must contain only letters`;
  }
  if (type === 'alpha-num' && typeof value === 'string' && !ALPHA_NUM_RE.test(value)) {
    return `${field} must contain only letters and numbers`;
  }
  return undefined;
}

export function validate<T extends Record<string, unknown> = any>(
  data: Record<string, unknown>,
  schema: Record<string, ValidationRule>,
  opts: ValidateOptions = {}
): ValidationResult<T> {
  const errors: Record<string, string> = {};
  const sanitize = opts.sanitize !== false;
  const out: Record<string, unknown> = {};

  for (const [field, rule] of Object.entries(schema)) {
    let value = data[field];

    if (rule.required && isEmpty(value)) {
      errors[field] = `${field} is required`;
      if (opts.stopOnFirstError) break;
      continue;
    }
    if (rule.nullable && (value === null || value === undefined)) continue;
    if (!rule.required && isEmpty(value)) continue;

    // --- nested object schema ---
    if (rule.type === 'object' && rule.fields && typeof value === 'object' && value !== null && !Array.isArray(value)) {
      const nested = validate(value as Record<string, unknown>, rule.fields, opts);
      if (!nested.valid) {
        for (const [key, msg] of Object.entries(nested.errors)) {
          errors[`${field}.${key}`] = msg;
        }
      }
      out[field] = nested.data;
      if (opts.stopOnFirstError && Object.keys(errors).length > 0) break;
      continue;
    }

    // --- sanitization (operates on a copy) ---
    if (sanitize && rule.sanitize) {
      for (const op of rule.sanitize) {
        if (op === 'trim' && typeof value === 'string') value = value.trim();
        else if (op === 'lowercase' && typeof value === 'string') value = value.toLowerCase();
        else if (op === 'uppercase' && typeof value === 'string') value = value.toUpperCase();
        else if (op === 'escape' && typeof value === 'string') value = escapeHtml(value);
        else if (op === 'castNumber' && typeof value === 'string') {
          const n = Number(value);
          if (!Number.isNaN(n)) value = n;
        }
      }
    }

    const tErr = typeError(field, value, rule.type ?? '');
    if (tErr) {
      errors[field] = tErr;
      if (opts.stopOnFirstError) break;
      continue;
    }

    // --- numeric range ---
    if (typeof value === 'number') {
      if (rule.min !== undefined && value < rule.min) errors[field] = `${field} must be at least ${rule.min}`;
      if (rule.max !== undefined && value > rule.max) errors[field] = `${field} must be at most ${rule.max}`;
    }

    // --- string / array length ---
    if (typeof value === 'string' || Array.isArray(value)) {
      const len = value.length;
      if (rule.min !== undefined && len < rule.min) errors[field] = `${field} is too short (minimum ${rule.min})`;
      if (rule.max !== undefined && len > rule.max) errors[field] = `${field} is too long (maximum ${rule.max})`;
      if (rule.minLength !== undefined && typeof value === 'string' && len < rule.minLength) {
        errors[field] = `${field} is too short (minimum ${rule.minLength})`;
      }
      if (rule.maxLength !== undefined && typeof value === 'string' && len > rule.maxLength) {
        errors[field] = `${field} is too long (maximum ${rule.maxLength})`;
      }
    }

    // --- allowed / disallowed values ---
    if (rule.in && !rule.in.includes(value)) {
      errors[field] = `${field} must be one of [${Array.from(rule.in).join(', ')}]`;
    }
    if (rule.notIn && rule.notIn.includes(value)) {
      errors[field] = `${field} must not be one of [${Array.from(rule.notIn).join(', ')}]`;
    }

    // --- confirmation (password confirmation, etc.) ---
    if (rule.sameAs !== undefined && value !== data[rule.sameAs]) {
      errors[field] = `${field} must match ${rule.sameAs}`;
    }

    // --- custom rule ---
    if (rule.custom) {
      const msg = rule.custom(value, data);
      if (msg) errors[field] = msg;
    }

    if (!(field in errors)) out[field] = value;
    if (opts.stopOnFirstError && Object.keys(errors).length > 0) break;
  }

  return { valid: Object.keys(errors).length === 0, errors, data: out as Partial<T> };
}

/** Reusable validator bound to a schema. */
export function createValidator(schema: Record<string, ValidationRule>, opts?: ValidateOptions) {
  return (data: Record<string, unknown>) => validate(data, schema, opts);
}

/** Common rule factories for concise schema definitions. */
export const rules = {
  required: (): ValidationRule => ({ required: true }),
  nullable: (): ValidationRule => ({ nullable: true }),
  string: (): ValidationRule => ({ type: 'string' }),
  number: (): ValidationRule => ({ type: 'number' }),
  boolean: (): ValidationRule => ({ type: 'boolean' }),
  array: (): ValidationRule => ({ type: 'array' }),
  object: (fields: Record<string, ValidationRule>): ValidationRule => ({ type: 'object', fields }),
  email: (): ValidationRule => ({ type: 'email' }),
  url: (): ValidationRule => ({ type: 'url' }),
  date: (): ValidationRule => ({ type: 'date' }),
  alpha: (): ValidationRule => ({ type: 'alpha' }),
  alphaNum: (): ValidationRule => ({ type: 'alpha-num' }),
  min: (value: number): ValidationRule => ({ min: value }),
  max: (value: number): ValidationRule => ({ max: value }),
  minLength: (value: number): ValidationRule => ({ minLength: value }),
  maxLength: (value: number): ValidationRule => ({ maxLength: value }),
  in: (values: readonly unknown[]): ValidationRule => ({ in: values }),
  notIn: (values: readonly unknown[]): ValidationRule => ({ notIn: values }),
  sameAs: (field: string): ValidationRule => ({ sameAs: field }),
  custom: (fn: (value: unknown, data: Record<string, unknown>) => string | undefined): ValidationRule => ({ custom: fn }),
  sanitize: (...ops: SanitizeOp[]): ValidationRule => ({ sanitize: ops }),
};

/**
 * Thrown when validation fails. Carries the field-keyed error map and a 422
 * status code so controllers can map it straight to an HTTP response.
 */
export class ValidationError extends Error {
  readonly statusCode = 422;
  readonly code = 'VALIDATION_ERROR';
  readonly errors: Record<string, string>;

  constructor(errors: Record<string, string>, message = 'Validation failed') {
    super(message);
    this.name = 'ValidationError';
    this.errors = errors;
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

export default { validate, createValidator, rules, ValidationError };
