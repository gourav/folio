import { describe, expect, it } from 'vitest'
import type { Book } from '../db/types'
import { matchesFilter, matchesQuery, progressLabel } from './progress'

describe('progressLabel', () => {
  it('says New for an unopened book', () => {
    expect(progressLabel(aBook({ fraction: 0 }))).toBe('New')
  })

  it('shows a rounded percent while reading', () => {
    expect(progressLabel(aBook({ fraction: 0.426 }))).toBe('43%')
  })

  it('never shows 100% until the book is finished', () => {
    expect(progressLabel(aBook({ fraction: 0.999 }))).toBe('99%')
  })

  it('says Finished once finishedAt is set', () => {
    expect(progressLabel(aBook({ fraction: 1, finishedAt: 5 }))).toBe('Finished')
  })
})

describe('matchesFilter', () => {
  it('splits books into reading and finished', () => {
    const fresh = aBook({ fraction: 0 })
    const reading = aBook({ fraction: 0.3 })
    const done = aBook({ fraction: 1, finishedAt: 1 })

    expect([fresh, reading, done].filter((b) => matchesFilter(b, 'reading'))).toEqual([reading])
    expect([fresh, reading, done].filter((b) => matchesFilter(b, 'finished'))).toEqual([done])
    expect([fresh, reading, done].filter((b) => matchesFilter(b, 'all'))).toHaveLength(3)
  })
})

describe('matchesQuery', () => {
  it('matches title or author, ignoring case and surrounding spaces', () => {
    const book = aBook({ title: 'Trias Algorithmica', author: 'Hamilton Mann' })

    expect(matchesQuery(book, '  ALGO ')).toBe(true)
    expect(matchesQuery(book, 'hamilton')).toBe(true)
    expect(matchesQuery(book, 'kotlin')).toBe(false)
    expect(matchesQuery(book, '')).toBe(true)
  })
})

function aBook(overrides: Partial<Book>): Book {
  return {
    id: 'a',
    slug: 'title',
    title: 'Title',
    author: 'Author',
    file: new Blob(['x']),
    addedAt: 0,
    fraction: 0,
    ...overrides,
  }
}
