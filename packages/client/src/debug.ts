/**
 * @kt/client — Debugger
 *
 * A client-side debug panel / overlay for Kt applications. Captures console
 * output, unhandled errors, and custom debug events, and renders them in a
 * collapsible in-browser panel so you can inspect issues without opening
 * DevTools.
 *
 * ⚠️ Only enable this in development/local builds. Do not ship
 * `debug.enabled = true` to production — it exposes logs, errors, and
 * potentially sensitive request/response data to the client.
 *
 * @example
 *   import { DebugPanel, useDebug, debug } from '@kt/client';
 *
 *   // Enable the panel (gate this behind __DEV__ in real builds).
 *   debug.enabled = true;
 *
 *   function App() {
 *     const log = useDebug('App');
 *     log('rendering', { count });
 *     return (
 *       <>
 *         <DebugPanel />
 *         <Button onClick={() => log('clicked')}>Click me</Button>
 *       </>
 *     );
 *   }
 */

import { createElement, useState, useEffect, useCallback, type ReactNode } from 'react';

/** A single debug log entry. */
export interface DebugEntry {
  id: number;
  time: string;
  level: 'log' | 'info' | 'warn' | 'error' | 'debug';
  label: string;
  args: unknown[];
}

/** Mutable global debug state shared across the app. */
export interface DebugState {
  enabled: boolean;
  entries: DebugEntry[];
  maxEntries: number;
  collapsed: boolean;
  captureConsole: boolean;
  captureErrors: boolean;
}

/** Default debug state. */
export const debugState: DebugState = {
  enabled: false,
  entries: [],
  maxEntries: 500,
  collapsed: true,
  captureConsole: true,
  captureErrors: true,
};

let nextId = 0;

/**
 * `debug` — global debug controller. Mutate `debug.enabled` etc. to control
 * capture and display. Call `debug.log(...)`, `.info(...)`, `.warn(...)`,
 * `.error(...)` directly to record entries.
 */
export const debug = (() => {
  const proxy = {
    log: (label: string, ...args: unknown[]) => addEntry('log', label, args),
    info: (label: string, ...args: unknown[]) => addEntry('info', label, args),
    warn: (label: string, ...args: unknown[]) => addEntry('warn', label, args),
    error: (label: string, ...args: unknown[]) => addEntry('error', label, args),
    clear: () => {
      debugState.entries.length = 0;
    },
    /** Add a custom entry. */
    add: (level: DebugEntry['level'], label: string, ...args: unknown[]) =>
      addEntry(level, label, args),
  };

  // Keep debug.* in sync with debugState.* so DebugPanel always reflects current state.
  Object.defineProperty(proxy, 'enabled', {
    get: () => debugState.enabled,
    set: (v) => { debugState.enabled = !!v; },
    configurable: true,
  });
  Object.defineProperty(proxy, 'captureConsole', {
    get: () => debugState.captureConsole,
    set: (v) => { debugState.captureConsole = !!v; },
    configurable: true,
  });
  Object.defineProperty(proxy, 'captureErrors', {
    get: () => debugState.captureErrors,
    set: (v) => { debugState.captureErrors = !!v; },
    configurable: true,
  });
  Object.defineProperty(proxy, 'maxEntries', {
    get: () => debugState.maxEntries,
    set: (v) => { debugState.maxEntries = Number(v); },
    configurable: true,
  });
  Object.defineProperty(proxy, 'collapsed', {
    get: () => debugState.collapsed,
    set: (v) => { debugState.collapsed = !!v; },
    configurable: true,
  });

  return proxy as DebugState & {
    log: typeof addEntry;
    info: typeof addEntry;
    warn: typeof addEntry;
    error: typeof addEntry;
    clear: () => void;
    add: (level: DebugEntry['level'], label: string, ...args: unknown[]) => DebugEntry;
  };
})();

function addEntry(level: DebugEntry['level'], label: string, args: unknown[]): DebugEntry {
  const entry: DebugEntry = {
    id: nextId++,
    time: new Date().toISOString(),
    level,
    label,
    args,
  };
  debugState.entries.push(entry);
  if (debugState.entries.length > debugState.maxEntries) {
    debugState.entries.shift();
  }
  return entry;
}

/** Install global console + error capture (call once in dev). */
export function enableDebug(opts?: Partial<DebugState>) {
  Object.assign(debugState, opts, { enabled: true });

  if (debugState.captureConsole) {
    const orig = { log: console.log, info: console.info, warn: console.warn, error: console.error };
    (console as any).log = (...args: unknown[]) => {
      addEntry('log', 'console', args);
      return orig.log.apply(console, args);
    };
    (console as any).info = (...args: unknown[]) => {
      addEntry('info', 'console', args);
      return orig.info.apply(console, args);
    };
    (console as any).warn = (...args: unknown[]) => {
      addEntry('warn', 'console', args);
      return orig.warn.apply(console, args);
    };
    (console as any).error = (...args: unknown[]) => {
      addEntry('error', 'console', args);
      return orig.error.apply(console, args);
    };
  }

  if (debugState.captureErrors) {
    const handler = (event: ErrorEvent | PromiseRejectionEvent) => {
      let err: unknown;
      if ('error' in event && event.error) {
        err = (event as ErrorEvent).error;
      } else if ('reason' in event && event.reason) {
        err = (event as PromiseRejectionEvent).reason;
      } else {
        err = new Error(String((event as ErrorEvent).message));
      }
      addEntry('error', 'uncaught', [err]);
    };
    window.addEventListener('error', handler as any);
    window.addEventListener('unhandledrejection', handler as any);
    (debug as any)._removeHandlers = () => {
      window.removeEventListener('error', handler as any);
      window.removeEventListener('unhandledrejection', handler as any);
    };
  }
}

/** `useDebug` — create a scoped debug logger for a component/module. */
export function useDebug(label: string) {
  const log = useCallback(
    (...args: unknown[]) => addEntry('log', label, args),
    [label]
  );
  return {
    log,
    info: (...args: unknown[]) => addEntry('info', label, args),
    warn: (...args: unknown[]) => addEntry('warn', label, args),
    error: (...args: unknown[]) => addEntry('error', label, args),
  };
}

/** `DebugPanel` — collapsible in-browser debug overlay. */
export function DebugPanel(props: {
  className?: string;
  style?: Record<string, string | number>;
  title?: string;
  autoOpen?: boolean;
}) {
  const { className, style, title = 'Kt Debug', autoOpen = false } = props;
  const [collapsed, setCollapsed] = useState(!autoOpen);

  const entries = debugState.entries;

  const clear = useCallback(() => {
    debugState.entries.length = 0;
  }, []);

  const entryRows = entries.map((e) => {
    const color = levelColor(e.level);
    const preview = e.args
      .map((a) => (typeof a === 'string' ? a : JSON.stringify(a)))
      .join(' ')
      .slice(0, 120);
    return createElement(
      'tr',
      { key: e.id },
      createElement('td', { style: { fontSize: '11px', color: '#666' } }, e.time.slice(11, 19)),
      createElement('td', { style: { fontSize: '11px', color: color, fontWeight: '600' } }, e.level),
      createElement('td', { style: { fontSize: '11px' } }, e.label),
      createElement('td', { style: { fontSize: '11px', color: '#333' } }, preview)
    );
  });

  const panelStyle: Record<string, string | number> = {
    position: 'fixed',
    top: '10px',
    right: '10px',
    width: '420px',
    maxHeight: '70vh',
    background: '#1e293b',
    color: '#e2e8f0',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: '12px',
    borderRadius: '8px',
    boxShadow: '0 20px 40px -10px rgba(0,0,0,0.5)',
    zIndex: 2147483647,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    ...style,
  };

  return createElement(
    'div',
    { className, style: panelStyle },
    // Header / toggle
    createElement(
      'div',
      {
        style: {
          background: '#0f172a',
          borderBottom: '1px solid #334155',
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
        },
        onClick: () => setCollapsed((c) => !c),
      },
      createElement(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
        createElement('span', { style: { fontWeight: '700' } }, title),
        createElement(
          'span',
          {
            style: {
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: debugState.enabled ? '#22c55e' : '#ef4444',
            },
          }
        )
      ),
      createElement(
        'button',
        {
          onClick: (ev: Event) => { ev.stopPropagation(); setCollapsed((c) => !c); },
          style: { background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' },
        },
        collapsed ? '▾' : '▴'
      )
    ),
    createElement(
      'div',
      {
        style: {
          display: collapsed ? 'none' : 'flex',
          flexDirection: 'column',
          height: collapsed ? 0 : undefined,
          overflowY: 'auto',
        },
      },
      createElement(
        'div',
        {
          style: {
            display: 'flex',
            padding: '6px 10px',
            borderBottom: '1px solid #334155',
            fontSize: '10px',
            color: '#94a3b8',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          },
        },
        createElement('div', { style: { width: '56px' } }, 'time'),
        createElement('div', { style: { width: '60px' } }, 'level'),
        createElement('div', null, 'label'),
        createElement('div', null, 'message')
      ),
      createElement(
        'div',
        { style: { flex: 1, overflowY: 'auto' } },
        createElement(
          'table',
          { style: { width: '100%', borderCollapse: 'collapse' } },
          createElement('tbody', null, entryRows.length ? entryRows : createElement('tr', null, createElement('td', { colSpan: 4, style: { color: '#64748b', padding: '10px' } }, 'No debug entries yet.')))
        )
      ),
      createElement(
        'div',
        {
          style: {
            padding: '6px 10px',
            borderTop: '1px solid #334155',
            display: 'flex',
            gap: '8px',
            justifyContent: 'flex-end',
          },
        },
        createElement(
          'button',
          {
            onClick: clear,
            style: {
              background: 'transparent',
              border: '1px solid #334155',
              color: '#94a3b8',
              padding: '4px 8px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
            },
          },
          'Clear'
        ),
        createElement(
          'button',
          {
            onClick: () => {
              debugState.enabled = !debugState.enabled;
            },
            style: {
              background: debugState.enabled ? '#22c55e' : '#ef4444',
              border: 'none',
              color: '#fff',
              padding: '4px 8px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '11px',
            },
          },
          debugState.enabled ? 'Enabled' : 'Disabled'
        )
      )
    )
  );
}

function levelColor(level: DebugEntry['level']): string {
  switch (level) {
    case 'error':
      return '#ef4444';
    case 'warn':
      return '#f59e0b';
    case 'info':
      return '#38bdf8';
    case 'debug':
      return '#a78bfa';
    default:
      return '#e2e8f0';
  }
}

export default { debug, enableDebug, useDebug, DebugPanel };
