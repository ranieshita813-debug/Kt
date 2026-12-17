/**
 * KT v3 runtime — SSR render.
 *
 * renderToString(Component, props) calls the component and returns the HTML
 * string it produces. Components for SSR should use the SSR createElement
 * (imported from '@kt/runtime/ssr') so dynamic values are escaped and static
 * markup is emitted verbatim.
 */

export function renderToString(Component: (props: Record<string, unknown>) => string, props: Record<string, unknown>): string {
  return Component(props)
}

export default { renderToString }
