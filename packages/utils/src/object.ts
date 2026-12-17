/*──────────────────────── @kt/utils — object helpers ────────────────────────*/

/** Deep clone a JSON-serializable value. */
export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/** Pick only the given keys from an object. */
export function pick<T extends Record<string, any>, K extends keyof T>(obj: T, keys: K[]): Partial<T> {
  const out: Partial<T> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out;
}

/** Omit the given keys from an object. */
export function omit<T extends Record<string, any>, K extends keyof T>(obj: T, keys: K[]): Omit<T, K> {
  const out: any = { ...obj };
  for (const k of keys) delete out[k];
  return out;
}

/** Get a nested value by path, returning default if missing. */
export function get<T>(obj: any, path: string, defaultValue?: T): T | undefined {
  const parts = path.split(/[\.[\]']/).filter(Boolean);
  let cur: any = obj;
  for (const p of parts) {
    if (cur == null || !(p in cur)) return defaultValue;
    cur = cur[p];
  }
  return cur === undefined ? defaultValue : cur;
}

/** Set a nested value by path, creating intermediate objects. */
export function set(obj: any, path: string, value: any): void {
  const parts = path.split(/[\.[\]']/).filter(Boolean);
  let cur: any = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = {};
    cur = cur[p];
  }
  if (parts.length) cur[parts[parts.length - 1]] = value;
}

/** Merge objects deeply (later sources win; arrays replace). */
export function deepMerge<T extends Record<string, any>>(target: T, ...sources: Partial<T>[]): T {
  const out = { ...target };
  for (const src of sources) {
    for (const [k, v] of Object.entries(src ?? {})) {
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        (out[k] as any) = deepMerge(out[k] as Record<string, any>, v as Record<string, any>);
      } else {
        (out[k] as any) = v;
      }
    }
  }
  return out;
}

/** Flatten an object one level: { a: { b: 1 } } -> { 'a.b': 1 }. */
export function flatten(obj: Record<string, any>, prefix = ''): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v, key));
    else out[key] = v;
  }
  return out;
}

/** Unflatten: { 'a.b': 1 } -> { a: { b: 1 } }. */
export function unflatten(obj: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const parts = key.split('.');
    let cur = out;
    for (let i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] == null || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }
  return out;
}

/** Check if a value is a plain object. */
export function isPlainObject(value: any): boolean {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

/** Check if a value is empty (null/undefined/empty string/array/object). */
export function isEmpty(value: any): boolean {
  if (value == null) return true;
  if (typeof value === 'string' || Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return false;
}
