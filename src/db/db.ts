import Dexie, { type EntityTable } from 'dexie'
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
  return db
}

export const db = createDb()
