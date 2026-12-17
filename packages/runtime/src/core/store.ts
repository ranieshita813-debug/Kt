/**
 * KT v3 runtime — $store.
 *
 * $store(obj) returns a shared reactive object. Because Proxy is not used
 * (pre-Phase-3 constraint), reactivity is provided by storing signals as
 * property values: store.count.value. The object reference is shared, so all
 * consumers see the same signals and effects re-run when they change.
 */

export function store<T extends Record<string, unknown>>(obj: T): T {
  return obj
}

export default { store }
