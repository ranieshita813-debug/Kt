/**
 * KT v3 runtime — $ref.
 *
 * ref<T>() returns { current: T | null }. Initially null. The compiler wires
 * ref={ref} on a JSX element so the runtime sets ref.current to the element
 * on mount and null on unmount.
 */

export interface Ref<T> {
  current: T | null
}

export function ref<T>(): Ref<T> {
  return { current: null }
}

export default { ref }
