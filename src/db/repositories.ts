import Dexie from 'dexie'
import { slugify, uniqueSlug } from '../lib/slug'
import { db as defaultDb, type FolioDb } from './db'
import { localDay } from '../lib/day'
import type { Book, Highlight, ReadingDay, ReadingFlow, Settings, Typography } from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  themeId: 'white',
  fontId: 'bitter',
  sizeStep: 3,
  columns: 2,
  textWidth: 80,
}

/** A book is "finished" once progress reaches the last page. */
const FINISHED_FRACTION = 1

/** A book to store; the repository assigns the slug. */
export type NewBook = Omit<Book, 'slug'>

export class BookRepository {
  #db: FolioDb

  constructor(db: FolioDb = defaultDb) {
    this.#db = db
  }

  /** Adds the book unless one with the same id exists. Returns the stored book. */
  async add(input: NewBook): Promise<{ book: Book; duplicate: boolean }> {
    return this.#db.transaction('rw', this.#db.books, async () => {
      const existing = await this.#db.books.get(input.id)
      if (existing) return { book: existing, duplicate: true }
      const base = slugify(input.title)
      const similar = await this.#db.books.where('slug').startsWith(base).primaryKeys()
      const taken = new Set(
        (await this.#db.books.bulkGet(similar)).flatMap((b) => (b ? [b.slug] : [])),
      )
      const book: Book = { ...input, slug: uniqueSlug(base, taken) }
      await this.#db.books.add(book)
      return { book, duplicate: false }
    })
  }

  get(id: string): Promise<Book | undefined> {
    return this.#db.books.get(id)
  }

  getBySlug(slug: string): Promise<Book | undefined> {
    return this.#db.books.where('slug').equals(slug).first()
  }

  /** Most recently opened first; never-opened books by date added. */
  async list(): Promise<Book[]> {
    const books = await this.#db.books.toArray()
    return books.sort(
      (a, b) =>
        (b.lastOpenedAt ?? b.addedAt) - (a.lastOpenedAt ?? a.addedAt),
    )
  }

  async markOpened(id: string, now = Date.now()): Promise<void> {
    await this.#db.books.update(id, { lastOpenedAt: now })
  }

  /** Saves position; sets finishedAt the first time progress reaches the end. */
  async saveProgress(
    id: string,
    cfi: string,
    fraction: number,
    now = Date.now(),
    countTurn = true,
  ): Promise<void> {
    await this.#db.transaction('rw', this.#db.books, this.#db.readingDays, async () => {
      const book = await this.#db.books.get(id)
      if (!book) return
      if (countTurn && book.lastCfi !== undefined && book.lastCfi !== cfi) {
        // A real page turn (not just reopening the book) counts as reading that day.
        const day = localDay(now)
        const row = await this.#db.readingDays.get(day)
        await this.#db.readingDays.put({ day, turns: (row?.turns ?? 0) + 1 })
      }
      const changes: Partial<Book> = { lastCfi: cfi, fraction }
      if (fraction >= FINISHED_FRACTION && book.finishedAt === undefined) {
        changes.finishedAt = now
      }
      await this.#db.books.update(id, changes)
    })
  }

  /** Saves this book's typography overrides; `undefined` resets to the defaults. */
  async saveTypography(id: string, typography: Partial<Typography> | undefined): Promise<void> {
    await this.#db.books.update(id, { typography })
  }

  async saveFlow(id: string, flow: ReadingFlow): Promise<void> {
    await this.#db.books.update(id, { flow })
  }

  /** Deletes the book and all of its highlights. */
  async remove(id: string): Promise<void> {
    await this.#db.transaction('rw', this.#db.books, this.#db.highlights, async () => {
      await this.#db.highlights.where('bookId').equals(id).delete()
      await this.#db.books.delete(id)
    })
  }
}

export class HighlightRepository {
  #db: FolioDb

  constructor(db: FolioDb = defaultDb) {
    this.#db = db
  }

  async add(highlight: Highlight): Promise<void> {
    await this.#db.highlights.add(highlight)
  }

  all(): Promise<Highlight[]> {
    return this.#db.highlights.toArray()
  }

  /** Oldest first. */
  listByBook(bookId: string): Promise<Highlight[]> {
    return this.#db.highlights
      .where('[bookId+createdAt]')
      .between([bookId, Dexie.minKey], [bookId, Dexie.maxKey])
      .toArray()
  }

  async remove(id: string): Promise<void> {
    await this.#db.highlights.delete(id)
  }

  /** Atomically stores `highlight` and deletes the highlights it supersedes. */
  async replace(removeIds: string[], highlight: Highlight): Promise<void> {
    await this.#db.transaction('rw', this.#db.highlights, async () => {
      await this.#db.highlights.bulkDelete(removeIds)
      await this.#db.highlights.add(highlight)
    })
  }
}

export class ReadingDayRepository {
  #db: FolioDb

  constructor(db: FolioDb = defaultDb) {
    this.#db = db
  }

  all(): Promise<ReadingDay[]> {
    return this.#db.readingDays.toArray()
  }
}

export class SettingsRepository {
  #db: FolioDb

  constructor(db: FolioDb = defaultDb) {
    this.#db = db
  }

  async get(): Promise<Settings> {
    const stored = await this.#db.settings.get('app')
    return { ...DEFAULT_SETTINGS, ...stored }
  }

  async update(changes: Partial<Omit<Settings, 'id'>>): Promise<Settings> {
    const next = { ...(await this.get()), ...changes }
    await this.#db.settings.put(next)
    return next
  }
}
