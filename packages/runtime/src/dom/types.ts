/**
 * KT v2 runtime — DOM types (structural, no real-DOM dependency).
 * These describe the minimal surface the DOM helpers need.
 */

export interface Node {
  parentNode: Node | null
  childNodes: Node[]
  firstChild: Node | null
  cloneNode(deep?: boolean): Node
}

export interface ChildNode extends Node {
  data: string
}

export interface Element extends Node {
  tagName: string
  attributes: Map<string, { name: string; value: string }>
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  getAttribute(name: string): string | null
  appendChild(node: Node): Node
  insertBefore(node: Node, ref: Node | null): Node
  removeChild(node: Node): Node
  addEventListener(type: string, handler: (evt: any) => void): void
  removeEventListener(type: string, handler: (evt: any) => void): void
  className: string
  style: Record<string, string>
}

export interface DocumentFragment extends Element {}

export interface Document {
  createElement(tag: string): Element
  createTextNode(data: string): ChildNode
  createDocumentFragment(): DocumentFragment
  parseHTML(html: string): DocumentFragment
}
