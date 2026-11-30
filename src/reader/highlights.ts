import { collapse, compare } from '../vendor/foliate-js/epubcfi.js'
import type { Highlight } from '../db/types'

/** Whitespace-collapsed text used for display and copying. */
export function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * The quote format from the user's marginalia exporter:
 * curly double quotes, an em dash with spaces, the title, then ", Author".
 */
export function formatQuote(text: string, title: string, author: string): string {
  const source = author ? `${title}, ${author}` : title
  return `“${cleanText(text)}” — ${source}`
}

export type OverlapResult =
  /** An existing highlight already covers the candidate. */
  | { action: 'skip'; existing: Highlight }
  /** Store the candidate; `replace` are existing highlights it fully covers. */
  | { action: 'add'; replace: Highlight[] }

/**
 * Applies marginalia's dedupe rule to CFI ranges: a candidate inside an
 * existing highlight is skipped; one that contains existing highlights
 * replaces them. Highlights that only partly overlap are kept side by side.
 */
export function resolveOverlap(existing: Highlight[], candidateCfi: string): OverlapResult {
  const replace: Highlight[] = []
  for (const highlight of existing) {
    if (covers(highlight.cfi, candidateCfi)) return { action: 'skip', existing: highlight }
    if (covers(candidateCfi, highlight.cfi)) replace.push(highlight)
  }
  return { action: 'add', replace }
}

/** True when range `outer` fully contains range `inner`. */
function covers(outer: string, inner: string): boolean {
  return (
    compare(collapse(outer), collapse(inner)) <= 0 &&
    compare(collapse(outer, true), collapse(inner, true)) >= 0
  )
}
