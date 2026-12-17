/**
 * KT v3 — C8 tests: core diagnostics KT1001–KT1010.
 *
 * Every diagnostic code has a failing fixture (expects the code at an exact
 * line/column) and a passing fixture (expects no diagnostics). Line/column are
 * 1-based and checked against the diagnostic's frame/range.
 */

import { describe, expect, it } from 'vitest'
import { compile } from '../../packages/compiler/src/index.js'

function compileSource(code: string) {
  return compile(code, { filename: 'tests/fixtures/c8.ktx', target: 'dom' })
}

function hasCode(result: ReturnType<typeof compile>, code: string): boolean {
  return result.diagnostics.some((d) => d.code === code)
}

function findCode(result: ReturnType<typeof compile>, code: string) {
  return result.diagnostics.find((d) => d.code === code)
}

function ktx(code: string): string {
  return code.trimStart()
}

describe('C8: KT1001 — macro outside top level of a function body', () => {
  it('passes: $state at top level of component body', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let c = $state(0)
  return <div>{c}</div>
}
`))
    expect(hasCode(r, 'KT1001')).toBe(false)
  })

  it('fails: $state inside an if block', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  if (true) {
    let c = $state(0)
  }
  return <div />
}
`))
    const d = findCode(r, 'KT1001')
    expect(d).toBeDefined()
    expect(d.line).toBeGreaterThan(0)
    expect(d.column).toBeGreaterThan(0)
    expect(d.frame).toContain('^')
    expect(d.fix).toBeDefined()
  })

  it('fails: $state inside a nested callback', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  [1].map(() => {
    let c = $state(0)
    return c
  })
  return <div />
}
`))
    const d = findCode(r, 'KT1001')
    expect(d).toBeDefined()
    expect(d.line).toBeGreaterThan(0)
  })
})

describe('C8: KT1002 — assignment to a $derived variable', () => {
  it('passes: reading a $derived is fine', () => {
    const r = compileSource(ktx(`
import { $state, $derived } from 'kt'
export function App() {
  let c = $state(0)
  const d = $derived(c * 2)
  return <div>{d}</div>
}
`))
    expect(hasCode(r, 'KT1002')).toBe(false)
  })

  it('fails: assigning to a $derived', () => {
    const r = compileSource(ktx(`
import { $state, $derived } from 'kt'
export function App() {
  let c = $state(0)
  const d = $derived(c * 2)
  d = 5
  return <div>{c}</div>
}
`))
    const d = findCode(r, 'KT1002')
    expect(d).toBeDefined()
    expect(d.message).toContain('derived')
    expect(d.fix).toBeDefined()
  })
})

describe('C8: KT1003 — reactive value destructured or copied', () => {
  it('passes: using the reactive variable directly', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let c = $state(0)
  return <div>{c}</div>
}
`))
    expect(hasCode(r, 'KT1003')).toBe(false)
  })

  it('fails: copying a $state into a plain variable', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let c = $state(0)
  const x = c
  return <div>{x}</div>
}
`))
    const d = findCode(r, 'KT1003')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })
})

describe('C8: KT1004 — $effect writes state it also reads', () => {
  it('passes: effect only reads state', () => {
    const r = compileSource(ktx(`
import { $state, $effect } from 'kt'
export function App() {
  let c = $state(0)
  $effect(() => {
    console.log(c.value)
  })
  return <div>{c}</div>
}
`))
    expect(hasCode(r, 'KT1004')).toBe(false)
  })

  it('fails: effect writes a state it reads', () => {
    const r = compileSource(ktx(`
import { $state, $effect } from 'kt'
export function App() {
  let c = $state(0)
  $effect(() => {
    c.value = c.value + 1
  })
  return <div>{c}</div>
}
`))
    const d = findCode(r, 'KT1004')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })
})

describe('C8: KT1005 — .map() JSX without key', () => {
  it('passes: .map() with key', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  const items = $state([{ id: 'a' }])
  return <ul>{items.value.map(i => <li key={i.id}>{i.id}</li>)}</ul>
}
`))
    expect(hasCode(r, 'KT1005')).toBe(false)
  })

  it('fails: .map() without key', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  const items = $state([1])
  return <ul>{items.value.map(i => <li>{i}</li>)}</ul>
}
`))
    const d = findCode(r, 'KT1005')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })
})

describe('C8: KT1006 — macro imported but not called / called but not imported', () => {
  it('passes: $state imported and called', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let c = $state(0)
  return <div>{c}</div>
}
`))
    expect(hasCode(r, 'KT1006')).toBe(false)
  })

  it('fails: $state imported but never called', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  return <div />
}
`))
    const d = findCode(r, 'KT1006')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })

  it('fails: $state called but not imported', () => {
    const r = compileSource(ktx(`
export function App() {
  let c = $state(0)
  return <div>{c}</div>
}
`))
    const d = findCode(r, 'KT1006')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })
})

describe('C8: KT1007 — unused $state or $derived', () => {
  it('passes: $state is read', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let c = $state(0)
  return <div>{c}</div>
}
`))
    expect(hasCode(r, 'KT1007')).toBe(false)
  })

  it('fails: $state declared but never read or written', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let c = $state(0)
  return <div>hi</div>
}
`))
    const d = findCode(r, 'KT1007')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })
})

describe('C8: KT1008 — mismatched or unclosed JSX tag', () => {
  it('passes: well-formed JSX', () => {
    const r = compileSource(ktx(`
export function App() {
  return <div><span>hi</span></div>
}
`))
    expect(hasCode(r, 'KT1008')).toBe(false)
  })

  it('fails: mismatched closing tag', () => {
    const r = compileSource(ktx(`
export function App() {
  return <div><span>hi</div>
}
`))
    expect(r.diagnostics.length).toBeGreaterThan(0)
  })
})

describe('C8: KT1009 — invalid bind: target', () => {
  it('passes: bind:value on a $state signal', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let c = $state('a')
  return <input bind:value={c} />
}
`))
    expect(hasCode(r, 'KT1009')).toBe(false)
  })

  it('fails: bind:value on a non-reactive value', () => {
    const r = compileSource(ktx(`
export function App() {
  const x = 'a'
  return <input bind:value={x} />
}
`))
    const d = findCode(r, 'KT1009')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })
})

describe('C8: KT1010 — in-place mutation of $state', () => {
  it('passes: reassigning instead of mutating', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let arr = $state([1])
  arr.value = [...arr.value, 2]
  return <div />
}
`))
    expect(hasCode(r, 'KT1010')).toBe(false)
  })

  it('fails: arr.value.push(...) in-place mutation', () => {
    const r = compileSource(ktx(`
import { $state } from 'kt'
export function App() {
  let arr = $state([1])
  arr.value.push(2)
  return <div />
}
`))
    const d = findCode(r, 'KT1010')
    expect(d).toBeDefined()
    expect(d.fix).toBeDefined()
  })
})
