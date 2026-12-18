---
title: Installation
description: Install and set up a Kt application.
---

# Installation & Setup

## System Requirements

- Node.js v20+
- npm v9+
- TypeScript v5+ (installed as dev dependency)

## Step 1: Clone the Repository

```bash
git clone https://github.com/kt-framework/kt.git
cd kt
```

## Step 2: Install Dependencies

```bash
npm install
```

This installs all workspace packages and dev dependencies.

## Step 3: Build the Framework

Kt uses a custom TypeScript compiler build script:

```bash
node build.mjs
```

This compiles all packages (`@kt/core`, `@kt/view`, `@kt/orm`, etc.) to their `dist/` directories.

## Step 4: Create Your First App

```bash
node packages/cli/dist/bin/kt.js new my-app
cd my-app
npm install
```

## Step 5: Start the Server

```bash
# Option 1: Direct
node dist/server.js

# Option 2: Via CLI
npx kt serve

# Option 3: With custom port
npx kt serve --port 8080
```

Visit `http://localhost:3000` to see your application.

## Development Workflow

```bash
# Watch mode (auto-restart on file changes)
node --watch dist/server.js

# Build for production
npx tsc -b

# Run tests
npm test
```

## Troubleshooting

### "tsc: not found"

The TypeScript CLI binary may not work on all platforms. Use the build script instead:

```bash
node build.mjs
```

### Module not found errors

Make sure you've run `npm install` and `node build.mjs` before starting the server. All `@kt/*` packages must be compiled first.
