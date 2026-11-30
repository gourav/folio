import { describe, expect, it } from 'vitest'
import type { Highlight } from '../db/types'
import { cleanText, formatQuote, resolveOverlap } from './highlights'

describe('formatQuote', () => {
  it('uses curly quotes, an em dash, the title and the author', () => {
    expect(formatQuote('Simple is better than complex.', 'The Zen of Code', 'Ada Example')).toBe(
      '“Simple is better than complex.” — The Zen of Code, Ada Example',
    )
  })

  it('omits the author separator when there is no author', () => {
    expect(formatQuote('A line.', 'Untitled', '')).toBe('“A line.” — Untitled')
  })

  it('collapses whitespace and line breaks inside the selection', () => {
    expect(formatQuote('  two\n  lines \t here ', 'T', 'A')).toBe(
      '“two lines here” — T, A',
    )
  })

  it('keeps an em dash inside the quoted text as-is', () => {
    expect(formatQuote('Wait — what?', 'T', 'A')).toBe(
      '“Wait — what?” — T, A',
    )
  })
})

describe('cleanText', () => {
  it('trims and collapses runs of whitespace', () => {
    expect(cleanText('  a \n b  ')).toBe('a b')
  })
})

describe('resolveOverlap', () => {
  const existing = [aHighlight('h1', range('/6/4!/4/2', '/1:10', '/1:30'))]

  it('skips a candidate that lies inside an existing highlight', () => {
    const result = resolveOverlap(existing, range('/6/4!/4/2', '/1:12', '/1:20'))

    expect(result).toEqual({ action: 'skip', existing: existing[0] })
  })

  it('skips an identical candidate', () => {
    const result = resolveOverlap(existing, range('/6/4!/4/2', '/1:10', '/1:30'))

    expect(result.action).toBe('skip')
  })

  it('replaces existing highlights that the candidate fully covers', () => {
    const result = resolveOverlap(existing, range('/6/4!/4/2', '/1:5', '/1:40'))

    expect(result).toEqual({ action: 'add', replace: existing })
  })

  it('keeps partly overlapping highlights side by side', () => {
    const result = resolveOverlap(existing, range('/6/4!/4/2', '/1:20', '/1:50'))

    expect(result).toEqual({ action: 'add', replace: [] })
  })

  it('does not confuse the same offsets in a different paragraph or chapter', () => {
    expect(resolveOverlap(existing, range('/6/4!/4/4', '/1:12', '/1:20'))).toEqual({
      action: 'add',
      replace: [],
    })
    expect(resolveOverlap(existing, range('/6/6!/4/2', '/1:12', '/1:20'))).toEqual({
      action: 'add',
      replace: [],
    })
  })
})

function range(parent: string, start: string, end: string): string {
  return `epubcfi(${parent},${start},${end})`
}

function aHighlight(id: string, cfi: string): Highlight {
  return { id, bookId: 'b', cfi, text: 't', sectionLabel: 's', createdAt: 0 }
}
