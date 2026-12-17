# @kt/jsx

Kt JSX compiler — SWC-based JSX/TSX compilation to `React.createElement` /
automatic runtime.

## Install

```bash
npm install @kt/jsx   # workspace: packages/jsx
```

Dependency: `@swc/wasm` ^1.10.

## Overview

```ts
import { compileSync, compileDir } from '@kt/jsx';

const { code } = compileSync('<div>Hello {name}</div>', {
  syntax: 'ts',
  runtime: 'automatic',
  importSource: 'react/jsx-runtime',
});

// Compile every .ts/.tsx under a directory to .js alongside it
await compileDir('./routes/pages', {
  syntax: 'ts',
  runtime: 'automatic',
  importSource: 'react/jsx-runtime',
});
```

## API

- `compileSync(source, options?)` — compile a single source string.
- `compileDir(dir, options?)` — recursively compile every `.ts`/`.tsx` under
  `dir` to a `.js` file alongside it.

## Options (`JsxCompileOptions`)

| Option | Description | Default |
|---|---|---|
| `syntax` | `'js'` or `'ts'` | `'js'` |
| `runtime` | `'automatic'` or `'classic'` | `'automatic'` |
| `importSource` | module for JSX factory (automatic) | — |
| `pragma` | factory function name (classic) | `React.createElement` |
| `pragmaFrag` | fragment component (classic) | `React.Fragment` |
| `target` | ECMAScript target | `'es2022'` |
| `sourceMaps` | generate a source map | `false` |

## Usage in Kt

The Kt server (`server.useWeb`) and `kt serve` pre-compile `routes/pages/` and
`routes/errors/` via `@kt/jsx` so Node ESM can import them without a TSX loader.
