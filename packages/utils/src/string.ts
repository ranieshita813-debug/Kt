/*──────────────────────── @kt/utils — string helpers ────────────────────────*/

/** Convert to kebab-case. */
export function kebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase()
    .replace(/^-+|-+$/g, '');
}

/** Convert to camelCase. */
export function camelCase(str: string): string {
  return str
    .replace(/[-_\s]+(.)/g, (_, c) => c.toUpperCase())
    .replace(/[-_\s]/g, '')
    .replace(/^(.)/, (c) => c.toLowerCase());
}

/** Convert to PascalCase. */
export function pascalCase(str: string): string {
  return str
    .replace(/[-_\s]+(.)/g, (_, c) => c.toUpperCase())
    .replace(/[-_\s]/g, '')
    .replace(/^(.)/, (c) => c.toUpperCase());
}

/** Convert to snake_case. */
export function snakeCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase();
}

/** Create a URL-friendly slug. */
export function slug(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Truncate a string to `len`, appending `suffix` when cut. */
export function truncate(str: string, len: number, suffix = '…'): string {
  if (str.length <= len) return str;
  return str.slice(0, len > suffix.length ? len - suffix.length : 0) + suffix;
}

/** Capitalize the first character. */
export function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/** Escape HTML special characters. */
export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Strip HTML tags. */
export function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, '');
}

/** Repeat a string n times. */
export function repeat(str: string, n: number): string {
  return str.repeat(Math.max(0, n));
}

/** Pad left. */
export function padLeft(str: string, len: number, char = ' '): string {
  return str.padStart(len, char);
}

/** Pad right. */
export function padRight(str: string, len: number, char = ' '): string {
  return str.padEnd(len, char);
}
