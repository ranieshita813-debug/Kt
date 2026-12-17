# @kt/orm

Kt ORM: active-record `Model`, fluent query builder, migrations, and seeders.

## Install

```bash
npm install @kt/orm   # workspace: packages/orm
```

## Overview

```ts
import { Model, QueryBuilder, MemoryConnection, SQLiteConnection } from '@kt/orm';

class User extends Model {
  static table = 'users';
  static fillable = ['name', 'email', 'password'];
}

const user = await User.query().where('email', 'ada@example.com').first();
await user.update({ name: 'Ada Lovelace' });
await user.delete();
```

## Exports

- `Model` — active-record base class (`query`, `find`, `create`, `update`, `delete`,
  `save`, `fillable`, `table`).
- `QueryBuilder` — fluent builder (`where`, `orWhere`, `whereIn`, `orderBy`,
  `limit`, `offset`, `first`, `get`, `count`, `insert`, `update`, `delete`).
- `Connection`, `MemoryConnection`, `SQLiteConnection` — database connections.
- `Migration`, `SchemaBuilder`, `TableBlueprint` — migrations and schema definitions.

## Connections

Use `MemoryConnection` for tests and `SQLiteConnection` (via `sql.js`) for a
file-backed local database.

## Dependencies

None.
