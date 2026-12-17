import { newApp } from './commands/New.js';
import { serve } from './commands/Serve.js';
import { build } from './commands/Build.js';
import { makeModel } from './commands/MakeModel.js';
import { makeController } from './commands/MakeController.js';
import { makeMigration } from './commands/MakeMigration.js';
import { makeAuth } from './commands/MakeAuth.js';
import { makeMiddleware } from './commands/MakeMiddleware.js';
import { makeHook } from './commands/MakeHook.js';
import { makePolicy } from './commands/MakePolicy.js';
import { makeRequest } from './commands/MakeRequest.js';
import { makeValidation } from './commands/MakeValidation.js';
import { makeSeeder } from './commands/MakeSeeder.js';
import { makeMail } from './commands/MakeMail.js';
import { migrate } from './commands/Migrate.js';
import { keyGenerate } from './commands/KeyGenerate.js';
import { createServer, createServerFromEnv, type BootstrapOptions } from './bootstrap.js';

export interface Command {
  name: string;
  description: string;
  handler(args: string[]): Promise<void>;
}

const commands: Record<string, Command> = {
  new: { name: 'new', description: 'Create a new Kt application', handler: newApp },
  serve: { name: 'serve', description: 'Start the Kt development server', handler: serve },
  build: { name: 'build', description: 'Build the Kt application for production', handler: build },
  'make:model': { name: 'make:model', description: 'Create a new model', handler: makeModel },
  'make:controller': { name: 'make:controller', description: 'Create a new controller', handler: makeController },
  'make:migration': { name: 'make:migration', description: 'Create a new migration', handler: makeMigration },
  'make:auth': { name: 'make:auth', description: 'Scaffold authentication (controller, routes, middleware)', handler: makeAuth },
  'make:middleware': { name: 'make:middleware', description: 'Create a new middleware class', handler: makeMiddleware },
  'make:hook': { name: 'make:hook', description: 'Create a reusable hook group', handler: makeHook },
  'make:policy': { name: 'make:policy', description: 'Create a new authorization policy', handler: makePolicy },
  'make:request': { name: 'make:request', description: 'Create a form request validator', handler: makeRequest },
  'make:validation': { name: 'make:validation', description: 'Create a form request validation class', handler: makeValidation },
  'make:seeder': { name: 'make:seeder', description: 'Create a database seeder class', handler: makeSeeder },
  'make:mail': { name: 'make:mail', description: 'Create a mailable email class', handler: makeMail },
  migrate: { name: 'migrate', description: 'Run database migrations', handler: migrate },
  'key:generate': { name: 'key:generate', description: 'Generate an application encryption key', handler: keyGenerate },
};

export async function cli(args: string[]): Promise<void> {
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  const [name, ...cmdArgs] = args;
  const command = commands[name];
  if (!command) {
    console.error(`[Kt] Unknown command: ${name}`);
    console.log(`Run 'kt --help' for available commands.`);
    process.exit(1);
  }

  await command.handler(cmdArgs);
}

function printHelp(): void {
  console.log('Kt Framework CLI v1.0.0');
  console.log('Usage: kt <command> [args]');
  console.log('');
  console.log('Available commands:');
  for (const [name, cmd] of Object.entries(commands)) {
    console.log(`  ${name.padEnd(20)} ${cmd.description}`);
  }
  console.log('');
  console.log('Examples:');
  console.log('  kt new my-app');
  console.log('  kt serve --port 3000');
  console.log('  kt make:model User');
  console.log('  kt make:migration create_users');
}

export { createServer, createServerFromEnv };
export type { BootstrapOptions };

