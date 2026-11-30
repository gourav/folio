import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDb, type FolioDb } from './db'
import {
  BookRepository,
  type NewBook,
  DEFAULT_SETTINGS,
  HighlightRepository,
  SettingsRepository,
} from './repositories'
import type { Highlight } from './types'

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
    it('records a reading day for each page turn but not for the first save or a repeat', async () => {
      await books.add(aBook({ id: 'a' }))
      const noon = new Date(2026, 10, 30, 12).getTime()

      await books.saveProgress('a', 'cfi-1', 0.1, noon)
      await books.saveProgress('a', 'cfi-1', 0.1, noon)
      await books.saveProgress('a', 'cfi-2', 0.2, noon)
      await books.saveProgress('a', 'cfi-3', 0.3, noon)

      expect(await db.readingDays.toArray()).toEqual([{ day: '2026-11-30', turns: 2 }])
    })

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

  describe('slugs', () => {
    it('derives the slug from the title', async () => {
      const { book } = await books.add(aBook({ id: 'a', title: 'Fabulous Adventures: in Data Structures' }))

      expect(book.slug).toBe('fabulous-adventures-in-data-structures')
    })

    it('gives a second book with the same title a numbered slug', async () => {
      await books.add(aBook({ id: 'a', title: 'Same Title' }))

      const { book } = await books.add(aBook({ id: 'b', title: 'Same Title' }))

      expect(book.slug).toBe('same-title-2')
    })

    it('does not mistake a longer title for a collision', async () => {
      await books.add(aBook({ id: 'a', title: 'Algorithms' }))

      const { book } = await books.add(aBook({ id: 'b', title: 'Algorithms Unlocked' }))

      expect(book.slug).toBe('algorithms-unlocked')
    })

    it('finds a book by its slug', async () => {
      await books.add(aBook({ id: 'a', title: 'Trias Algorithmica' }))

      expect((await books.getBySlug('trias-algorithmica'))?.id).toBe('a')
      expect(await books.getBySlug('nope')).toBeUndefined()
    })

    it('keeps the stored slug when the same file is uploaded again', async () => {
      await books.add(aBook({ id: 'a', title: 'Same Title' }))

      const again = await books.add(aBook({ id: 'a', title: 'Same Title' }))

      expect(again.duplicate).toBe(true)
      expect(again.book.slug).toBe('same-title')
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

describe('database migration to v2 (slugs)', () => {
  it('gives existing books slugs, oldest first, resolving collisions', async () => {
    const name = `folio-migration-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(1).stores({
      books: 'id, lastOpenedAt, addedAt',
      highlights: 'id, bookId, [bookId+createdAt]',
      settings: 'id',
    })
    await old.table('books').bulkAdd([
      { id: 'newer', title: 'Same Title', addedAt: 2 },
      { id: 'older', title: 'Same Title', addedAt: 1 },
      { id: 'other', title: 'Another Book', addedAt: 3 },
    ])
    old.close()

    const migrated = createDb(name)
    const slugs = Object.fromEntries((await migrated.books.toArray()).map((b) => [b.id, b.slug]))

    expect(slugs).toEqual({ older: 'same-title', newer: 'same-title-2', other: 'another-book' })
  })
})

function aBook(overrides: Partial<NewBook> & { id: string }): NewBook {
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
