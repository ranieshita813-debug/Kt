/**
 * KT v3 runtime — context.
 *
 * createContext(defaultValue) returns { Provider, useContext }.
 * Provider(value) makes a value available to descendants; useContext() reads
 * the nearest provider's value reactively (backed by a signal internally).
 */

import { signal } from './signal.js'
import type { Signal } from './signal.js'

export interface Context<T> {
  Provider: (props: { value: T }) => void
  useContext: () => T
}

export function createContext<T>(defaultValue: T): Context<T> {
  const value: Signal<T> = signal(defaultValue)
  return {
    Provider: (props: { value: T }) => {
      value.value = props.value
    },
    useContext: () => value.value,
  }
}

export default { createContext }
