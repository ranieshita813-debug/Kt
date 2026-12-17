/*──────────────────────── @kt/utils ────────────────────────
 * Utility toolkit: objects, arrays, strings, async helpers, dates.
 * Dependency-free — works in Node and the browser.
 * ─────────────────────────────────────────────────────────*/

import {
  deepClone, pick, omit, get, set, deepMerge,
} from './object.js';

/* Objects */
export {
  deepClone, pick, omit, get, set, deepMerge, flatten as flattenObject,
  unflatten, isPlainObject, isEmpty,
} from './object.js';

import { chunk, unique, groupBy, partition, sample, shuffle, difference, intersection } from './array.js';

/* Arrays */
export {
  chunk, unique, flatten as flattenArray, deepFlatten, groupBy,
  partition, sample, shuffle, difference, intersection,
} from './array.js';

import {
  kebabCase, camelCase, pascalCase, snakeCase, slug, truncate,
  capitalize, escapeHtml, stripTags,
} from './string.js';

/* Strings */
export {
  kebabCase, camelCase, pascalCase, snakeCase, slug, truncate,
  capitalize, escapeHtml, stripTags, repeat, padLeft, padRight,
} from './string.js';

import { sleep, debounce, throttle, memoize, retry, pLimit, withTimeout } from './async.js';

/* Async */
export {
  sleep, debounce, throttle, memoize, retry, pLimit, withTimeout,
  type TimeoutError,
} from './async.js';

import { format, addDays, subDays, diffDays, startOfDay, endOfDay, isValid, today } from './date.js';

/* Dates */
export {
  format, addDays, subDays, diffDays, startOfDay, endOfDay, isValid, today,
} from './date.js';

export default {
  deepClone, pick, omit, get, set, deepMerge,
  chunk, unique, groupBy, partition, sample, shuffle, difference, intersection,
  kebabCase, camelCase, pascalCase, snakeCase, slug, truncate, capitalize,
  escapeHtml, stripTags,
  sleep, debounce, throttle, memoize, retry, pLimit, withTimeout,
  format, addDays, subDays, diffDays, startOfDay, endOfDay, isValid, today,
};
