/**
 * KT v2 runtime — public API.
 *
 * Fine-grained reactive primitives with zero dependencies.
 *
 *   import { signal, computed, effect, batch, untrack, createRoot, onCleanup } from '@kt/runtime'
 */

import { signal, type Signal } from './signal.js'
import { computed, type Computed } from './computed.js'
import { effect, type Effect } from './effect.js'
import { batch, untrack, scheduleFlush, flush, type Computation, type Dep } from './scheduler.js'
import { createRoot, onCleanup, type Owner, getCurrentOwner, registerComputation } from './owner.js'
import { onMount, onUnmount } from './lifecycle.js'
import { ref, type Ref } from './ref.js'
import { store } from './store.js'
import { createContext, type Context } from './context.js'

export { signal, type Signal, computed, type Computed, effect, type Effect }
export { batch, untrack, scheduleFlush, flush, type Computation, type Dep }
export { createRoot, onCleanup, type Owner, getCurrentOwner, registerComputation }
export { onMount, onUnmount }
export { ref, type Ref }
export { store }
export { createContext, type Context }

export default {
  signal, computed, effect,
  batch, untrack, scheduleFlush, flush,
  createRoot, onCleanup, onMount, onUnmount,
  ref, store, createContext,
}
