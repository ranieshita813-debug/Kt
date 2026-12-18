---
title: CLI Commands
description: Kt CLI reference for scaffolding and managing apps.
---

# CLI Commands

Kt includes a command-line interface for scaffolding and managing your application.

## Available Commands

| Command | Description |
|---------|-------------|
| `kt new <app>` | Create a new Kt application |
| `kt serve [port]` | Start the development server |
| `kt build` | Build the application for production |
| `kt make:model <Name>` | Create a new model |
| `kt make:controller <Name>` | Create a new controller |
| `kt make:migration <name>` | Create a new migration |
| `kt migrate` | Run database migrations |
| `kt key:generate` | Generate an application encryption key |

## Examples

### Create a new app

```bash
node packages/cli/dist/bin/kt.js new my-app
cd my-app
npm install
```

### Start the server

```bash
kt serve
kt serve --port 8080
kt serve --host 0.0.0.0
```

### Create a model

```bash
npx kt make:model Post
```

Creates `app/Models/Post.ts`:

```typescript
import { Model } from '@kt/orm';

export class Post extends Model {
  static table = 'posts';
  static fillable = [];
}
```

### Create a controller

```bash
npx kt make:controller PostsController
```

Creates `app/Http/Controllers/PostsController.ts`:

```typescript
export class PostsController {
  index(req: any, res: any) {
    return res.json({ message: 'PostsController index' });
  }
}
```

### Create a migration

```bash
npx kt make:migration create_posts
```

Creates `database/migrations/20261209_create_posts.ts`.

### Run migrations

```bash
npx kt migrate
npx kt migrate:rollback
```

### Generate application key

```bash
npx kt key:generate
```

This sets `APP_KEY` in your `.env` file.

## Help

```bash
npx kt --help
# or
npx kt -h
```
