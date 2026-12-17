import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Load a .env file into process.env without overwriting existing vars.
 */
export function loadEnv(envPath: string): void {
  try {
    // sync read is fine for bootstrap
    const fs = require('node:fs');
    if (!fs.existsSync(envPath)) return;
    const content = fs.readFileSync(envPath, 'utf-8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      // Strip surrounding quotes
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // ignore missing .env
  }
}

/**
 * Read an environment variable with an optional fallback.
 */
export function env(key: string, fallback?: string): string | undefined {
  return process.env[key] ?? fallback;
}

/**
 * Typed config loader. Reads config/*.ts files and returns typed objects.
 * Values are resolved through env() so config can reference environment variables.
 */
export interface ConfigOptions {
  configDir: string;
}

export class Config {
  private config: Record<string, unknown> = {};
  private loaded = false;

  constructor(private options: ConfigOptions) {}

  async load(): Promise<void> {
    if (this.loaded) return;
    const fs = require('node:fs');
    const path = require('node:path');
    if (!fs.existsSync(this.options.configDir)) {
      this.loaded = true;
      return;
    }
    const files = fs.readdirSync(this.options.configDir).filter((f: string) => f.endsWith('.ts') || f.endsWith('.js'));
    for (const file of files) {
      const name = file.replace(/\.(ts|js)$/, '');
      // For .ts files we require the user to have compiled them, or use dynamic import for .js
      const fullPath = path.join(this.options.configDir, file);
      try {
        if (fs.existsSync(fullPath)) {
          const mod = await import(fullPath);
          this.config[name] = mod.default ?? mod;
        }
      } catch (err) {
        console.warn(`[Kt Config] Failed to load ${file}: ${err}`);
      }
    }
    this.loaded = true;
  }

  get(key: string, fallback?: unknown): unknown {
    const parts = key.split('.');
    let cur: unknown = this.config;
    for (const part of parts) {
      if (cur === null || cur === undefined || typeof cur !== 'object') return fallback;
      cur = (cur as Record<string, unknown>)[part];
    }
    return cur === undefined ? fallback : cur;
  }

  getString(key: string, fallback?: string): string | undefined {
    const val = this.get(key, fallback);
    return typeof val === 'string' ? val : fallback;
  }

  getNumber(key: string, fallback?: number): number | undefined {
    const val = this.get(key, fallback);
    return typeof val === 'number' ? val : fallback;
  }

  getBoolean(key: string, fallback?: boolean): boolean | undefined {
    const val = this.get(key, fallback);
    return typeof val === 'boolean' ? val : fallback;
  }

  all(): Record<string, unknown> {
    return this.config;
  }
}
