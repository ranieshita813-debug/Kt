/**
 * KT v2 compiler — diagnostics.
 *
 * Builds Diagnostic values with source ranges and 3-line code frames.
 * Every diagnostic carries a stable code, message, optional fix hint, and a
 * frame showing surrounding source with a caret under the offending span.
 */

import ts from 'typescript'

export interface Diagnostic {
  severity: 'error' | 'warning' | 'hint'
  code: string
  message: string
  fix?: string
  file: string
  line: number        // 1-based
  column: number      // 1-based
  endLine: number     // 1-based
  endColumn: number   // 1-based
  frame: string
}

export interface DiagnosticOpts {
  severity?: Diagnostic['severity']
  code: string
  message: string
  file: string
  node?: ts.Node
  start?: number      // absolute pos in source
  end?: number
  fix?: string
}

/** Convert a TS Diagnostic (syntax error) into our Diagnostic shape. */
export function fromTsDiagnostic(
  d: ts.Diagnostic,
  sourceText: string,
  file = '<input>'
): Diagnostic {
  const start = d.start ?? 0
  const end = (d.start ?? 0) + (d.length ?? 0)
  const { line, column } = posToLineCol(sourceText, start)
  const { line: endLine, column: endColumn } = posToLineCol(sourceText, end)
  return {
    severity: 'error',
    code: `KT${d.code}`,
    message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
    file,
    line,
    column,
    endLine,
    endColumn,
    frame: codeFrame(sourceText, start, end),
  }
}

/** Build a Diagnostic from a source range. */
export function make(opts: DiagnosticOpts, sourceText: string): Diagnostic {
  const start = opts.node ? opts.node.getStart() : opts.start ?? 0
  const end = opts.end ?? start
  const { line, column } = posToLineCol(sourceText, start)
  const { line: endLine, column: endColumn } = posToLineCol(sourceText, end)
  return {
    severity: opts.severity ?? 'error',
    code: opts.code,
    message: opts.message,
    fix: opts.fix,
    file: opts.file,
    line,
    column,
    endLine,
    endColumn,
    frame: codeFrame(sourceText, start, end),
  }
}

function posToLineCol(text: string, pos: number): { line: number; column: number } {
  const line = text.slice(0, pos).split('\n').length
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1
  const column = pos - lineStart + 1
  return { line, column }
}

/** 3-line context frame with a caret under [start, end). */
export function codeFrame(text: string, start: number, end: number): string {
  const lines = text.split('\n')
  const startLine = text.slice(0, start).split('\n').length - 1
  const endLine = text.slice(0, end).split('\n').length - 1
  const from = Math.max(0, startLine - 1)
  const to = Math.min(lines.length - 1, endLine + 1)
  const frameLines: string[] = []
  const pad = String(to + 1).length
  for (let i = from; i <= to; i++) {
    frameLines.push(`${String(i + 1).padStart(pad)} | ${lines[i]}`)
  }
  // caret under the span on the start line
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const spaces = ' '.repeat((start - lineStart) + (String(startLine + 1).length) + 3)
  const caretLen = Math.max(1, end - start)
  frameLines.push(`${' '.repeat(pad)} | ${spaces}${'^'.repeat(caretLen)}`)
  return frameLines.join('\n')
}
