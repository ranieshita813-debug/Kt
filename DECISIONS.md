# DECISIONS — KT (replaces KT v2 brief)

Records deliberate choices per the KT v3 brief (standalone; replaces KT v1 and v2 briefs).

## Project placement
- KT is built in `/kt main` (`/data/data/com.termux/files/home/Kt`).
- The v1 `kt-framework` (`packages/*`, `@kt/*`) is left untouched.
- v3 layout follows brief section 4.1: `packages/compiler`, `packages/runtime`, `packages/server`, `packages/kt`, `tests/{fixtures,errors,runtime,browser,security}`, `bench`, `DECISIONS.md`, `README.md`.

## Dependencies
- Compiler (`@kt/compiler`): build-time deps `typescript` + `magic-string` only. Runtime has zero deps and never imports `typescript`.
- Reuses root `node_modules` (typescript, magic-string, vitest already installed).

## Rules adopted from v3 brief
- Small single-purpose files (< ~400 lines), each with a header comment stating responsibility.
- Source maps from day one (magic-string edits of original text).
- Strict TypeScript, ESM only, no `any` in public APIs.
- Deterministic compiler, no global mutable state.
- One canonical way per task (rule 12): no aliases or duplicate APIs.
- Dev-only features cost zero in production (dead-code eliminated).
- Security-sensitive code (`$server`, HTML insertion) requires explicit abuse-case tests.
- After each milestone: send the section-13 report and wait for confirmation.

## Milestone status
- C1 Parse and bind — complete (5 tests).
- C2 Core runtime — complete (17 tests: signal, computed, effect, batch, untrack, owner; glitch-free diamond; dynamic deps; disposal; cycle detection).
- C3 State rewrite — complete (5 tests compile + 1 execution; source maps map edits back to .ktx).
- C4 Templates — complete (7 DOM tests: template clone, text/attr/class/listen bindings; MutationObserver proves updates touch only the changed node).
- C5 Props and components — complete (mount with live props; JSX component transform with getters; createElement).
- C6 Control flow and lists — complete (compiler: `&&`, ternary → branch; `.map()` → keyedList + KT1005; runtime: branch + keyedList with node-identity preservation).
- C7 Lifecycle, refs, context, store, bind/use directives — complete.
  - `packages/runtime/src/core/{lifecycle,ref,store,context}.ts`: onMount/onUnmount, ref() → {current}, store() → shared object (no Proxy, pre-Phase-3), createContext() → {Provider, useContext} backed by a signal.
  - owner.ts: runs `_unmountHandlers` on dispose.
  - core/index.ts exports onMount, onUnmount, ref, store, createContext.
  - Tests: lifecycle, ref, store (track+batch+dispose), context, directives.
  - Compiler: $mount/$unmount/$ref/$store recognized as macros.
- C8 Core diagnostics KT1001–KT1010 — complete.
  - `packages/compiler/src/c8.ts`: KT1001 (macro outside function-body top level, via bind block scopes), KT1002 (assign to $derived), KT1003 (reactive copy loses reactivity), KT1004 (effect writes state it reads), KT1005 (.map() without key), KT1006 (macro imported/not called or called/not imported), KT1007 (unused $state/$derived), KT1008 (mismatched JSX tag, via TS parse), KT1009 (bind:value non-reactive target), KT1010 (in-place $state mutation like .push).
  - bind.ts: creates block scopes (if/loop bodies) marked _isBodyBlock for KT1001.
  - compile(): runs analyze once, pushes analyze + c8 diagnostics; transform takes refs param.
  - Tests: tests/compiler/c8.test.ts (22 tests, each code has failing + passing fixture with line/column + fix).
- C9 Vite plugin + HMR — complete (plugin layer + end-to-end compile verified).
  - `packages/vite-plugin/`: createKtVitePlugin() with name, enforce: 'pre', configResolved, resolveId (.ktx resolution), transform (.ktx → JS via kt compiler + ts.transpileModule, source map back to .ktx), handleHotUpdate (re-compiles changed .ktx modules).
  - Tests: tests/vite-plugin.test.ts (4 tests), tests/vite-plugin.e2e.test.ts (2 tests: plugin hooks, .ktx transform → signal/c.value + runtime imports + source map).
  - Note: full `vite build`/`vite dev` end-to-end blocked by broken esbuild native binary in this environment (`dlsym` error) — an environment limitation, not a code issue; the plugin transform itself is verified end-to-end.
- C10 SSR / hydration / async — complete (SSR layer + byte-equality verified).
  - `packages/runtime/src/ssr/{escape,create-element,render,index}.ts`: escape() (HTML-safe), SSR createElement (string-building, escapes attributes, concatenates pre-escaped children), renderToString(Component, props).
  - Compiler target 'ssr': JSX host elements → `createElement(tag, props, ...escape(child))`, static text as literals, adds `import { createElement } from '@kt/runtime/ssr'`; DOM target unchanged.
  - Tests: tests/runtime/ssr.test.ts (escape + renderToString + end-to-end compile→transpile→renderToString byte-equality `<div>Hello Ada</div>`), tests/compiler/c10.test.ts (SSR codegen: `escape(c.value)`, `@kt/runtime/ssr` import).
- C11 Performance pass — complete.
  - `packages/runtime/src/dom/mount.ts`: `liveProps` uses reactive getters; mount's effect calls `Component(liveProps)` inside `untrack()` so prop signal reads don't subscribe mount's effect (component-internal signals drive their own updates without remounting).
  - `tests/perf/bundle-size.test.ts`: core runtime under 5 KB gzipped.
  - `tests/perf/jfb.test.ts`: js-framework-benchmark operations — create 1k/10k rows, update every 10th row (single batched flush), remove 1k rows, clear + append 10k rows — all verified with single microtask flushes.
  - Combined suite: 113 passing, 0 failing (25 test files).

## Next (per v3 brief)
- Phase 2 signature features: S1 Devtools instrumentation + hook, S2 Inspector UI, S3 Safety net (KT2xxx/KT3xxx), S4 $server (typed full-stack RPC), S5 AI tooling (kt check --json/--fix, kt manifest, kt llms).
