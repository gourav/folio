import Dexie, { type EntityTable } from 'dexie'
import { slugify, uniqueSlug } from '../lib/slug'
import type { Book, Highlight, Settings } from './types'

export type FolioDb = Dexie & {
  books: EntityTable<Book, 'id'>
  highlights: EntityTable<Highlight, 'id'>
  settings: EntityTable<Settings, 'id'>
}

export function createDb(name = 'folio'): FolioDb {
  const db = new Dexie(name) as FolioDb
  db.version(1).stores({
    books: 'id, lastOpenedAt, addedAt',
    highlights: 'id, bookId, [bookId+createdAt]',
    settings: 'id',
  })
  // v2: readable URLs. Books get a title-based slug; existing books are migrated
  // oldest first so the earliest upload keeps the plain slug.
  db.version(2)
    .stores({
      books: 'id, &slug, lastOpenedAt, addedAt',
      highlights: 'id, bookId, [bookId+createdAt]',
      settings: 'id',
    })
    .upgrade(async (tx) => {
      const books = await tx.table<Book>('books').orderBy('addedAt').toArray()
      const taken = new Set<string>()
      for (const book of books) {
        const slug = uniqueSlug(slugify(book.title), taken)
        taken.add(slug)
        await tx.table('books').update(book.id, { slug })
      }
    })
  return db
}

export const db = createDb()
