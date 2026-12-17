/*──────────────────────── @kt/utils — array helpers ────────────────────────*/

/** Split an array into chunks of `size`. */
export function chunk<T>(arr: T[], size: number): T[][] {
  if (size <= 0) throw new Error('chunk size must be positive');
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** Unique values, optionally by a key function. */
export function unique<T>(arr: T[], key?: (item: T) => any): T[] {
  const seen = new Set<any>();
  const out: T[] = [];
  for (const item of arr) {
    const k = key ? key(item) : item;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

/** Flatten one level. */
export function flatten<T>(arr: T[]): T[] {
  return ([] as T[]).concat(...arr);
}

/** Deeply flatten. */
export function deepFlatten<T>(arr: any[]): any[] {
  let out: any[] = [];
  for (const item of arr) {
    if (Array.isArray(item)) out = out.concat(deepFlatten(item));
    else out.push(item);
  }
  return out;
}

/** Group items by a key function. */
export function groupBy<T>(arr: T[], key: (item: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const item of arr) {
    const k = key(item);
    (out[k] ??= []).push(item);
  }
  return out;
}

/** Partition into two arrays by a predicate. */
export function partition<T>(arr: T[], pred: (item: T) => boolean): [T[], T[]] {
  const pass: T[] = []; const fail: T[] = [];
  for (const item of arr) (pred(item) ? pass : fail).push(item);
  return [pass, fail];
}

/** Sample `n` random elements (without replacement). */
export function sample<T>(arr: T[], n: number): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(n, copy.length));
}

/** Shuffle an array (Fisher-Yates). */
export function shuffle<T>(arr: T[]): T[] {
  return sample(arr, arr.length);
}

/** Difference: items in a not in b. */
export function difference<T>(a: T[], b: T[]): T[] {
  const set = new Set(b);
  return a.filter((x) => !set.has(x));
}

/** Intersection of two arrays. */
export function intersection<T>(a: T[], b: T[]): T[] {
  const set = new Set(b);
  return a.filter((x) => set.has(x));
}
