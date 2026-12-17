/**
 * KT v3 runtime — lifecycle ($mount / $unmount).
 *
 * onMount(fn) runs fn once when the current owner scope mounts.
 * onUnmount(fn) registers a cleanup that runs when the owner scope disposes.
 * Both must be called within a createRoot scope (component top level).
 *
 * Components run once synchronously inside createRoot, so "mount" is now:
 * onMount invokes its callback immediately. onUnmount is stored on the owner
 * and executed by owner.dispose().
 */

import { getCurrentOwner } from './owner.js'

/** Register a mount callback. Runs once when the current owner scope mounts. */
export function onMount(fn: () => void): void {
  const owner = getCurrentOwner()
  if (!owner) {
    throw new Error('onMount must be called within a createRoot scope')
  }
  fn()
}

/** Register an unmount cleanup. Runs when the current owner scope disposes. */
export function onUnmount(fn: () => void): void {
  const owner = getCurrentOwner()
  if (!owner) {
    throw new Error('onUnmount must be called within a createRoot scope')
  }
  ;(owner as any)._unmountHandlers = (owner as any)._unmountHandlers || []
  ;(owner as any)._unmountHandlers.push(fn)
}

export default { onMount, onUnmount }
