import { beforeEach, describe, expect, it } from 'vitest'
import { createDb, type FolioDb } from './db'
import {
  BookRepository,
  DEFAULT_SETTINGS,
  HighlightRepository,
  SettingsRepository,
} from './repositories'
import type { Book, Highlight } from './types'

let db: FolioDb
let books: BookRepository
let highlights: HighlightRepository
let settings: SettingsRepository

beforeEach(async () => {
  db = createDb(`folio-test-${crypto.randomUUID()}`)
  books = new BookRepository(db)
  highlights = new HighlightRepository(db)
  settings = new SettingsRepository(db)
})

describe('BookRepository', () => {
  it('stores a new book', async () => {
    const result = await books.add(aBook({ id: 'a' }))

    expect(result.duplicate).toBe(false)
    expect((await books.get('a'))?.title).toBe('Title a')
  })

  it('reports a duplicate and keeps the original when the id already exists', async () => {
    await books.add(aBook({ id: 'a', title: 'Original' }))

    const result = await books.add(aBook({ id: 'a', title: 'Second upload' }))

    expect(result.duplicate).toBe(true)
    expect(result.book.title).toBe('Original')
    expect(await db.books.count()).toBe(1)
  })

  it('lists most recently opened first, falling back to date added', async () => {
    await books.add(aBook({ id: 'old', addedAt: 1 }))
    await books.add(aBook({ id: 'new', addedAt: 2 }))
    await books.add(aBook({ id: 'opened', addedAt: 0 }))
    await books.markOpened('opened', 10)

    const ids = (await books.list()).map((b) => b.id)

    expect(ids).toEqual(['opened', 'new', 'old'])
  })

  describe('saveProgress', () => {
    it('saves position and fraction', async () => {
      await books.add(aBook({ id: 'a' }))

      await books.saveProgress('a', 'epubcfi(/6/4)', 0.4)

      const book = await books.get('a')
      expect(book?.lastCfi).toBe('epubcfi(/6/4)')
      expect(book?.fraction).toBe(0.4)
      expect(book?.finishedAt).toBeUndefined()
    })

    it('sets finishedAt when progress reaches the end', async () => {
      await books.add(aBook({ id: 'a' }))

      await books.saveProgress('a', 'epubcfi(/6/99)', 1, 1234)

      expect((await books.get('a'))?.finishedAt).toBe(1234)
    })

    it('keeps the first finishedAt when the end is reached again', async () => {
      await books.add(aBook({ id: 'a' }))
      await books.saveProgress('a', 'epubcfi(/6/99)', 1, 1000)

      await books.saveProgress('a', 'epubcfi(/6/99)', 1, 2000)

      expect((await books.get('a'))?.finishedAt).toBe(1000)
    })

    it('ignores an unknown book', async () => {
      await books.saveProgress('missing', 'epubcfi(/6/4)', 0.5)

      expect(await db.books.count()).toBe(0)
    })
  })

  it('removes a book together with its highlights only', async () => {
    await books.add(aBook({ id: 'a' }))
    await books.add(aBook({ id: 'b' }))
    await highlights.add(aHighlight({ id: 'h1', bookId: 'a' }))
    await highlights.add(aHighlight({ id: 'h2', bookId: 'b' }))

    await books.remove('a')

    expect(await books.get('a')).toBeUndefined()
    expect((await db.highlights.toArray()).map((h) => h.id)).toEqual(['h2'])
  })
})

describe('HighlightRepository', () => {
  it('lists highlights of one book, oldest first', async () => {
    await highlights.add(aHighlight({ id: 'late', bookId: 'a', createdAt: 20 }))
    await highlights.add(aHighlight({ id: 'early', bookId: 'a', createdAt: 10 }))
    await highlights.add(aHighlight({ id: 'other', bookId: 'b', createdAt: 5 }))

    const ids = (await highlights.listByBook('a')).map((h) => h.id)

    expect(ids).toEqual(['early', 'late'])
  })

  it('removes a highlight', async () => {
    await highlights.add(aHighlight({ id: 'h1', bookId: 'a' }))

    await highlights.remove('h1')

    expect(await highlights.listByBook('a')).toEqual([])
  })
})

describe('SettingsRepository', () => {
  it('returns defaults before anything is saved', async () => {
    expect(await settings.get()).toEqual(DEFAULT_SETTINGS)
  })

  it('persists partial updates over the defaults', async () => {
    await settings.update({ themeId: 'sepia' })
    await settings.update({ columns: 1 })

    expect(await settings.get()).toEqual({
      ...DEFAULT_SETTINGS,
      themeId: 'sepia',
      columns: 1,
    })
  })
})

function aBook(overrides: Partial<Book> & { id: string }): Book {
  return {
    title: `Title ${overrides.id}`,
    author: 'Author',
    file: new Blob(['x']),
    addedAt: 0,
    fraction: 0,
    ...overrides,
  }
}

function aHighlight(overrides: Partial<Highlight> & { id: string }): Highlight {
  return {
    bookId: 'a',
    cfi: 'epubcfi(/6/4)',
    text: 'text',
    sectionLabel: 'Chapter 1',
    createdAt: 0,
    ...overrides,
  }
}
