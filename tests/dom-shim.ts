/**
 * Minimal DOM shim for testing KT v2 template extraction + reactive DOM updates.
 * Supports the subset needed by M4/M5: elements, text, attributes, class,
 * style, events, cloneNode, and MutationObserver (characterData + childList).
 */

export class Attr {
  constructor(public name: string, public value: string) {}
}

export class Element {
  public tagName: string
  public childNodes: Node[] = []
  public attributes: Map<string, Attr> = new Map()
  public parentNode: Node | null = null
  public firstChild: Node | null = null
  public style: Record<string, string> = {}
  public className = ''
  public _listeners: Map<string, Set<(evt: any) => void>> = new Map()

  get textContent(): string {
    return this.childNodes.map((c) => (c instanceof Text ? c.data : c.textContent ?? '')).join('')
  }
  set textContent(value: string) {
    // Clear existing children and set a single text node.
    this.childNodes = []
    this.firstChild = null
    if (value !== null && value !== undefined) {
      this.appendChild(new Text(value))
    }
  }

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase()
  }

  get firstElementChild(): Element | null {
    for (const c of this.childNodes) if (c instanceof Element) return c
    return null
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, new Attr(name, value))
    if (name === 'class') this.className = value
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name)
    if (name === 'class') this.className = ''
  }
  getAttribute(name: string): string | null {
    return this.attributes.has(name) ? this.attributes.get(name)!.value : null
  }
  appendChild(node: Node): Node {
    this.childNodes.push(node)
    node.parentNode = this
    this.firstChild = this.childNodes[0] ?? null
    return node
  }
  contains(node: Node): boolean {
    let cur: Node | null = node
    while (cur) { if (cur === this) return true; cur = cur.parentNode }
    return false
  }
  insertBefore(node: Node, ref: Node | null): Node {
    if (!ref) return this.appendChild(node)
    const i = this.childNodes.indexOf(ref)
    if (i === -1) return this.appendChild(node)
    this.childNodes.splice(i, 0, node)
    node.parentNode = this
    this.firstChild = this.childNodes[0] ?? null
    return node
  }
  removeChild(node: Node): Node {
    const i = this.childNodes.indexOf(node)
    if (i === -1) throw new Error('Not a child')
    this.childNodes.splice(i, 1)
    this.firstChild = this.childNodes[0] ?? null
    node.parentNode = null
    return node
  }
  cloneNode(deep = false): Element {
    const clone = new Element(this.tagName)
    clone.attributes = new Map(this.attributes)
    clone.className = this.className
    clone.style = { ...this.style }
    clone._listeners = new Map(this._listeners)
    if (deep) {
      for (const c of this.childNodes) clone.appendChild(c.cloneNode(true))
    }
    return clone
  }
  addEventListener(type: string, handler: (evt: any) => void): void {
    this._listeners.get(type)?.add(handler) ?? this._listeners.set(type, new Set([handler]))
  }
  removeEventListener(type: string, handler: (evt: any) => void): void {
    this._listeners.get(type)?.delete(handler)
  }
  dispatchEvent(evt: { type: string }): boolean {
    this._listeners.get(evt.type)?.forEach((h) => h(evt))
    return true
  }
  toString(depth = 0): string {
    const pad = '  '.repeat(depth)
    const attrs = [...this.attributes.entries()].map(([k, v]) => ` ${k}="${v.value}"`).join('')
    let out = `${pad}<${this.tagName}${attrs}>`
    for (const c of this.childNodes) out += '\n' + c.toString(depth + 1)
    out += `\n${pad}</${this.tagName}>`
    return out
  }
}

const TEXT_DATA = Symbol('data')

export class Text {
  public parentNode: Node | null = null
  constructor(init = '') { this[TEXT_DATA] = init }
  get data(): string { return this[TEXT_DATA] }
  set data(v: string) {
    const prev = this[TEXT_DATA]
    if (prev === v) return
    this[TEXT_DATA] = v
    ;(globalThis as any).__kt_mutations__?.forEach((ob: MutationObserver) => ob._record('characterData', this, { oldValue: prev }))
  }
  cloneNode(_deep = false): Text {
    const clone = new Text(this[TEXT_DATA])
    clone.parentNode = this.parentNode
    return clone
  }
  toString(depth = 0): string {
    return '  '.repeat(depth) + `#text ${JSON.stringify(this[TEXT_DATA])}`
  }
}

export class DocumentFragment extends Element {
  constructor() { super('#document-fragment') }
  cloneNode(deep = false): DocumentFragment {
    const clone = new DocumentFragment()
    if (deep) for (const c of this.childNodes) clone.appendChild(c.cloneNode(true))
    return clone
  }
}

export class Document {
  createElement(tag: string): Element { return new Element(tag) }
  createTextNode(data: string): Text { return new Text(data) }
  createDocumentFragment(): DocumentFragment { return new DocumentFragment() }
  parseHTML(html: string): DocumentFragment {
    // Minimal parser: handles <tag>...</tag> and bare text, no attributes parsing beyond class=.
    const frag = new DocumentFragment()
    let stack: Element[] = [frag]
    let i = 0
    const textBuf: string[] = []
    const flush = () => {
      const t = textBuf.join('')
      if (t) { stack[stack.length - 1].appendChild(new Text(t)); textBuf.length = 0 }
    }
    while (i < html.length) {
      if (html[i] === '<') {
        flush()
        const close = html.indexOf('>', i)
        if (close === -1) { textBuf.push(html.slice(i)); break }
        const tagContent = html.slice(i + 1, close).trim()
        if (tagContent.startsWith('/')) {
          stack.pop()
        } else {
          const m = tagContent.match(/^(\w+)(\s+class="([^"]*)")?\s*$/)
          if (m) {
            const el = new Element(m[1])
            if (m[3]) el.setAttribute('class', m[3])
            stack[stack.length - 1].appendChild(el)
            if (!tagContent.endsWith('/')) stack.push(el)
          }
        }
        i = close + 1
      } else {
        textBuf.push(html[i])
        i++
      }
    }
    flush()
    return frag
  }
}

export const document = new Document()

/** Mount a node into a container element. */
export function mount(container: Element, node: Node): void {
  container.appendChild(node)
}

/** Minimal MutationObserver: observes characterData and childList on target + subtree. */
export class MutationObserver {
  public callback: (mutations: MutationRecord[]) => void
  public targets = new Map<Node, { childList: boolean; subtree: boolean; characterData: boolean }>()
  private pending: MutationRecord[] = []
  private scheduled = false
  constructor(cb: (m: MutationRecord[]) => void) { this.callback = cb }
  observe(target: Node, opts: { childList?: boolean; subtree?: boolean; characterData?: boolean } = {}): void {
    this.targets.set(target, { childList: !!opts.childList, subtree: !!opts.subtree, characterData: !!opts.characterData })
  }
  disconnect(): void { this.targets.clear() }
  /** Called by Text/Element setters to record a mutation and flush asynchronously. */
  _record(type: string, target: Node, detail: any): void {
    let shouldNotify = false
    for (const [t, opts] of this.targets) {
      const isSelf = t === target
      const inSubtree = opts.subtree && this._isDescendantOf(target, t)
      if ((isSelf || inSubtree) && ((type === 'childList' && opts.childList) || (type === 'characterData' && opts.characterData))) {
        shouldNotify = true
        break
      }
    }
    if (!shouldNotify) return
    this.pending.push({ type, target, ...detail })
    if (!this.scheduled) {
      this.scheduled = true
      queueMicrotask(() => {
        this.scheduled = false
        const m = this.pending
        this.pending = []
        this.callback(m)
      })
    }
  }
  private _isDescendantOf(node: Node, ancestor: Node): boolean {
    let cur: Node | null = node.parentNode
    while (cur) { if (cur === ancestor) return true; cur = cur.parentNode }
    return false
  }
}

export interface MutationRecord {
  type: string
  target: Node
  [k: string]: any
}

// Hook Text.data setter to record characterData mutations.
const _textProto = Text.prototype
const _origDataDesc = Object.getOwnPropertyDescriptor(_textProto, 'data')
Object.defineProperty(_textProto, 'data', {
  get() { return (_origDataDesc!.get as () => string).call(this) },
  set(v: string) {
    const prev = (_origDataDesc!.get as () => string).call(this)
    if (prev === v) return
    ;(_origDataDesc!.set as (v: string) => void).call(this, v)
    const ownerDoc = (this.parentNode && 'ownerDocument' in this.parentNode ? (this.parentNode as any).ownerDocument : undefined) || globalThis
    // record via a shared observer registry
    ;(globalThis as any).__kt_mutations__?.forEach((ob: MutationObserver) => ob._record('characterData', this, { oldValue: prev }))
  },
})

export function registerObserver(ob: MutationObserver): void {
  ;(globalThis as any).__kt_mutations__ = (globalThis as any).__kt_mutations__ || new Set()
  ;(globalThis as any).__kt_mutations__.add(ob)
}
export function unregisterObserver(ob: MutationObserver): void {
  ;(globalThis as any).__kt_mutations__?.delete(ob)
}

export type { Node }
export { Element as El, Text as Txt }
