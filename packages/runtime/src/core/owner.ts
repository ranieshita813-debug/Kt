/**
 * KT v2 runtime — owner tree.
 *
 * `createRoot(fn)` establishes a scope. Every computation created inside is
 * registered to the root and disposed together when the returned dispose
 * function is called. `onCleanup(fn)` registers a callback run on disposal.
 * Nested roots are disposed when their parent is disposed.
 */

import type { Computation } from './computation.js'

export interface Owner {
  computations: Set<Computation>
  cleanups: (() => void)[]
  children: Set<Owner>
  parent: Owner | null
  disposed: boolean
}

let currentOwner: Owner | null = null

/** The owner scope computations are currently registered to. */
export function getCurrentOwner(): Owner | null {
  return currentOwner
}

/** Create a root scope. Returns a dispose function that disposes all
 *  computations and cleanups registered in this scope (and nested roots). */
export function createRoot<T>(fn: () => T): () => void {
  const owner: Owner = {
    computations: new Set(),
    cleanups: [],
    children: new Set(),
    parent: currentOwner,
    disposed: false,
  }
  if (currentOwner) {
    currentOwner.children.add(owner)
  }
  const prev = currentOwner
  currentOwner = owner
  try {
    fn()
  } finally {
    currentOwner = prev
  }
  return () => disposeOwner(owner)
}

function disposeOwner(owner: Owner): void {
  if (owner.disposed) return
  owner.disposed = true
  // Dispose nested child scopes first.
  for (const child of owner.children) {
    disposeOwner(child)
  }
  owner.children.clear()
  // Dispose every computation created in this scope.
  for (const comp of owner.computations) {
    comp.dispose()
  }
  owner.computations.clear()
  // Run unmount handlers registered via onUnmount.
  const unmountHandlers = (owner as any)._unmountHandlers
  if (unmountHandlers) {
    for (const fn of unmountHandlers) {
      try { fn() } catch { /* one unmount failure must not stop the rest */ }
    }
    owner._unmountHandlers = []
  }
  // Run cleanup callbacks.
  for (const cleanup of owner.cleanups) {
    cleanup()
  }
  owner.cleanups.length = 0
  // Detach from parent.
  if (owner.parent) {
    owner.parent.children.delete(owner)
    owner.parent = null
  }
}

/** Register a cleanup callback in the current owner scope. */
export function onCleanup(fn: () => void): void {
  const owner = currentOwner
  if (!owner) {
    throw new Error('onCleanup must be called within a createRoot scope')
  }
  owner.cleanups.push(fn)
}

/** Register a computation with the current owner scope. */
export function registerComputation(owner: Owner, comp: Computation): void {
  owner.computations.add(comp)
}
