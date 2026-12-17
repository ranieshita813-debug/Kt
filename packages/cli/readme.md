# @kt/cli

Kt CLI — `new`, `serve`, `build`, and `make:*` commands for scaffolding and
running Kt applications.

## Install

```bash
npm install @kt/cli   # workspace: packages/cli
```

The CLI entry point is the `kt` binary (`bin/kt.js`).

## Commands

| Command | Description |
|---|---|
| `kt new <app>` | Create a new Kt application |
| `kt serve [--port] [--host]` | Start the development server |
| `kt build` | Build the application for production |
| `kt make:model <Name>` | Generate an ORM model |
| `kt make:controller <Name>` | Generate an HTTP controller |
| `kt make:migration <Name>` | Generate a database migration |
| `kt make:auth` | Scaffold authentication (controller, routes, middleware) |
| `kt make:middleware <Name>` | Generate a middleware class |
| `kt make:hook <Name>` | Generate a reusable hook group |
| `kt make:policy <Name>` | Generate an authorization policy |
| `kt make:request <Name>` | Generate a form request validator |
| `kt make:validation <Name>` | Generate a validation class (`@kt/validation`) |
| `kt make:seeder <name>` | Generate a database seeder class |
| `kt make:mail <Name>` | Generate a mailable email class (`@kt/mail`) |
| `kt migrate` | Run database migrations |
| `kt key:generate` | Generate an application encryption key |

## Example

```bash
kt new my-app
cd my-app
npm install
npx kt serve
```

`kt new` scaffolds `routes/`, `routes/pages/`, `routes/errors/`, `app/`,
`config/`, `database/`, `models/`, `public/assets/`, and `views/`.

## Dependencies

- `@kt/jsx` — JSX/TSX compilation
- `@kt/static-optimize` — static prerendering
