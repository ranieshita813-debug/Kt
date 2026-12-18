---
title: Validation
description: Schema validation for requests and forms.
---

# Validation — `@kt/validation`

Dependency-free schema validation for requests, forms, and configs. Works in
Node and the browser.

## Install

It's part of the Kt monorepo (`packages/validation`); no external dependencies.

## Basic usage

```ts
import { validate, ValidationError } from '@kt/validation';

const result = validate(req.input(), {
  email:    { required: true, type: 'email', sanitize: ['lowercase', 'trim'] },
  password: { required: true, type: 'string', minLength: 8 },
  age:      { type: 'number', min: 18, castNumber: true },
  role:     { in: ['user', 'admin'] },
  bio:      { type: 'string', maxLength: 500 },
});

if (!result.valid) {
  throw new ValidationError(result.errors); // statusCode 422, code VALIDATION_ERROR
}
// result.data holds the sanitized, typed values
```

`validate(data, schema, opts?)` returns `{ valid, errors, data }`.

## Rules

| Rule | Meaning |
|------|---------|
| `required` | Field must be present and non-empty |
| `nullable` | Skip validation when value is `null`/`undefined` |
| `type` | `string` \| `number` \| `boolean` \| `array` \| `object` \| `email` \| `url` \| `date` \| `alpha` \| `alpha-num` |
| `min` / `max` | Numeric range, or min/max string/array length |
| `minLength` / `maxLength` | String length bounds |
| `in` / `notIn` | Value must / must not be one of the listed values |
| `sameAs` | Value must equal another field (confirmation fields) |
| `fields` | Nested object schema (errors keyed `parent.child`) |
| `custom` | `(value, data) => string \| undefined` returning an error message |
| `sanitize` | `trim` \| `lowercase` \| `uppercase` \| `escape` \| `castNumber` |

## Reusable validators

```ts
import { createValidator } from '@kt/validation';

const validateLogin = createValidator({
  email:    { required: true, type: 'email' },
  password: { required: true, minLength: 8 },
});

const result = validateLogin(req.input());
```

## Form request class (CLI)

```bash
kt make:validation LoginRequest
```

Creates `app/Validations/LoginRequestValidation.ts` with a `handle(data)`
helper that throws `ValidationError` on failure.

```ts
const data = await new LoginRequestValidation().handle(req.input());
```

## Options

- `stopOnFirstError` — stop at the first failing field.
- `sanitize: false` — run type checks without sanitizing the output copy.

The input object is never mutated; validation always returns a new `data` copy.
