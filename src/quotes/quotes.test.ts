import { describe, expect, it } from 'vitest'
import type { Book, Highlight } from '../db/types'
import { buildQuotes, filterQuotes, quoteHref } from './quotes'

const book = (id: string, title: string, author = 'Ann Author'): Book => ({
  id,
  slug: title.toLowerCase().replace(/\s+/g, '-'),
  title,
  author,
  file: new Blob(),
  addedAt: 0,
  fraction: 0,
})

const highlight = (id: string, bookId: string, text: string, createdAt: number): Highlight => ({
  id,
  bookId,
  cfi: `epubcfi(/6/4!/4/${id})`,
  text,
  sectionLabel: 'One',
  createdAt,
})

const books = [book('a', 'Alpha Book'), book('b', 'Beta Book', 'Bob Writer')]

describe('buildQuotes', () => {
  it('lists the newest highlight first and tidies whitespace', () => {
    const quotes = buildQuotes(books, [
      highlight('1', 'a', 'old  quote', 100),
      highlight('2', 'b', 'new\nquote', 200),
    ])

    expect(quotes.map((q) => q.id)).toEqual(['2', '1'])
    expect(quotes[0]).toMatchObject({ text: 'new quote', bookTitle: 'Beta Book', author: 'Bob Writer' })
  })

  it('skips highlights whose book is gone', () => {
    expect(buildQuotes(books, [highlight('1', 'gone', 'orphan', 1)])).toEqual([])
  })
})

describe('filterQuotes', () => {
  const quotes = buildQuotes(books, [
    highlight('1', 'a', 'Deep work matters', 1),
    highlight('2', 'b', 'Shallow things', 2),
  ])

  it('matches text, title and author case-insensitively', () => {
    expect(filterQuotes(quotes, 'DEEP', '').map((q) => q.id)).toEqual(['1'])
    expect(filterQuotes(quotes, 'beta', '').map((q) => q.id)).toEqual(['2'])
    expect(filterQuotes(quotes, 'writer', '').map((q) => q.id)).toEqual(['2'])
  })

  it('narrows to one book and combines with the query', () => {
    expect(filterQuotes(quotes, '', 'a').map((q) => q.id)).toEqual(['1'])
    expect(filterQuotes(quotes, 'shallow', 'a')).toEqual([])
  })
})

describe('quoteHref', () => {
  it('encodes the position so it survives the URL', () => {
    const href = quoteHref({ bookSlug: 'alpha-book', cfi: 'epubcfi(/6/4!/4/2,/1:0,/1:5)' })

    expect(href).toBe('/read/alpha-book?cfi=epubcfi(%2F6%2F4!%2F4%2F2%2C%2F1%3A0%2C%2F1%3A5)')
    expect(new URL(href, 'http://x').searchParams.get('cfi')).toBe('epubcfi(/6/4!/4/2,/1:0,/1:5)')
  })
})
