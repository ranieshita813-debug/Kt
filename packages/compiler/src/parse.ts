/**
 * KT v2 compiler — parse.
 *
 * Parses a .ktx source file with the TypeScript compiler API (TSX mode) and
 * reports syntax errors as KT diagnostics. The full AST (with positions) is
 * returned so later stages can bind symbols and transform.
 */

import ts from 'typescript'
import { fromTsDiagnostic, Diagnostic } from './diagnostics.js'

export interface ParseResult {
  sourceFile: ts.SourceFile
  diagnostics: Diagnostic[]
}

export function parse(sourceText: string, file = '<input>.ktx'): ParseResult {
  const sourceFile = ts.createSourceFile(
    file,
    sourceText,
    ts.ScriptTarget.Latest,
    true,   // setParentNodes
    ts.ScriptKind.TSX
  )

  const diagnostics: Diagnostic[] = []
  for (const d of sourceFile.parseDiagnostics) {
    diagnostics.push(fromTsDiagnostic(d, sourceText, file))
  }

  return { sourceFile, diagnostics }
}
