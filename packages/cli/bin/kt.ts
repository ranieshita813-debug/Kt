#!/usr/bin/env node
import { cli } from '../src/index.js';

cli(process.argv.slice(2)).catch((err: Error) => {
  console.error('[Kt CLI] Error:', err.message);
  process.exit(1);
});
