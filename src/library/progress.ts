import type { Book } from '../db/types'

export type Filter = 'all' | 'reading' | 'finished'

export function isFinished(book: Book): boolean {
  return book.finishedAt !== undefined
}

export function isReading(book: Book): boolean {
  return !isFinished(book) && book.fraction > 0.005
}

/** Short status text for a book card. */
export function progressLabel(book: Book): string {
  if (isFinished(book)) return 'Finished'
  if (!isReading(book)) return 'New'
  return `${Math.min(99, Math.round(book.fraction * 100))}%`
}

export function matchesFilter(book: Book, filter: Filter): boolean {
  if (filter === 'reading') return isReading(book)
  if (filter === 'finished') return isFinished(book)
  return true
}

export function matchesQuery(book: Book, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return `${book.title} ${book.author}`.toLowerCase().includes(q)
}
