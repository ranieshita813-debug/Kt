---
title: ORM & Database
description: Active-record models, query builder, migrations.
---

# ORM & Database

Kt includes an active-record ORM with models, fluent query builder, and migrations.

## Defining a Model

```typescript
import { Model } from '@kt/orm';

export class User extends Model {
  static table = 'users';
  static primaryKey = 'id';
  static fillable = ['name', 'email', 'password'];
  static driver = 'sqlite'; // 'pg', 'mysql', or 'sqlite'
}
```

## Configuring the Connection

```typescript
import { SQLiteConnection } from '@kt/orm';

const db = new SQLiteConnection('./database/app.sqlite');
await db.connect();
User.setConnection(db);
```

## Querying

### Find by ID

```typescript
const user = await User.find(1);
```

### Find First

```typescript
const user = await User.first();
```

### Get All

```typescript
const users = await User.all();
```

### Where Clause

```typescript
const users = await User.where('email', 'alice@example.com');
const admins = await User.where('role', 'admin');
```

### Query Builder (Fluent)

```typescript
import { QueryBuilder } from '@kt/orm';

const qb = new QueryBuilder({ table: 'users', driver: 'sqlite' });
const { sql, bindings } = qb
  .select('name, email')
  .where('role', 'admin')
  .orderBy('name', 'asc')
  .limit(10)
  .toSql();

// Execute manually
const rows = await db.query(sql, bindings);
```

## Creating Records

```typescript
const user = await User.create({
  name: 'Alice',
  email: 'alice@example.com',
  password: 'secret123',
});

console.log(user.id); // Auto-generated ID
console.log(user.name); // 'Alice'
```

## Updating Records

```typescript
const user = await User.find(1);
if (user) {
  await user.update({ name: 'Alice Smith' });
  // Or save changes
  user.name = 'Alice Updated';
  await user.save();
}
```

## Deleting Records

```typescript
const user = await User.find(1);
if (user) {
  await user.delete();
}
```

## Model Properties

- `static table` — Database table name
- `static primaryKey` — Primary key column (default: 'id')
- `static fillable` — Fields allowed for mass assignment
- `static driver` — Database driver ('pg', 'mysql', 'sqlite')
- `static timestamps` — Enable created_at/updated_at (default: true)
- `static connection` — Database connection instance

## Migrations

Create a migration:

```bash
npx kt make:migration create_posts
```

Edit the migration:

```typescript
import { Migration, TableBlueprint } from '@kt/orm';

export class CreatePosts extends Migration {
  async up() {
    // Define your schema here
    // For SQL databases, use raw SQL via the connection
  }

  async down() {
    // Rollback logic
  }
}
```

Run migrations:

```bash
npx kt migrate
npx kt migrate:rollback
```

## Security

All queries use **parameterized bindings** — no string interpolation:

```typescript
// Safe - parameterized
await User.where('email', userInput);

// Unsafe - NEVER do this
// await db.query(`SELECT * FROM users WHERE email = '${userInput}'`);
```
