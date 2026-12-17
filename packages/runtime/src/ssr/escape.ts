/**
 * KT v3 runtime — SSR escape.
 *
 * Escape HTML special characters so dynamic values are safe to insert into
 * rendered HTML strings.
 */

export function escape(value: unknown): string {
  if (value == null) return ''
  const s = String(value)
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export default { escape }
