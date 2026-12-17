/**
 * KT v2 runtime — DOM helpers (index).
 */

import { template, setDocument } from './template.js'
import { text } from './text.js'
import { attr } from './attr.js'
import { classBind } from './class.js'
import { listen } from './listen.js'
import { mount } from './mount.js'
import { branch } from './branch.js'
import { keyedList } from './list.js'
import { createElement } from './create-element.js'

export { template, setDocument, text, attr, classBind, listen, mount, branch, keyedList, createElement }
export type { Document, DocumentFragment, Element, Node, ChildNode } from './types.js'

export default { template, setDocument, text, attr, classBind, listen, mount, branch, keyedList, createElement }
