import type { Book, Highlight } from '../db/types'
import { cleanText } from '../reader/highlights'

/** A highlight together with the book it came from, ready to list. */
export interface Quote {
  id: string
  bookId: string
  bookSlug: string
  bookTitle: string
  author: string
  text: string
  cfi: string
  sectionLabel: string
  createdAt: number
}

/** Newest first. Highlights whose book has been removed are left out. */
export function buildQuotes(books: Book[], highlights: Highlight[]): Quote[] {
  const byId = new Map(books.map((b) => [b.id, b]))
  return highlights
    .flatMap((h) => {
      const book = byId.get(h.bookId)
      if (!book) return []
      return [
        {
          id: h.id,
          bookId: book.id,
          bookSlug: book.slug,
          bookTitle: book.title,
          author: book.author,
          text: cleanText(h.text),
          cfi: h.cfi,
          sectionLabel: h.sectionLabel,
          createdAt: h.createdAt,
        },
      ]
    })
    .sort((a, b) => b.createdAt - a.createdAt)
}

/** Matches the query against text, title and author; `bookId` of '' means every book. */
export function filterQuotes(quotes: Quote[], query: string, bookId: string): Quote[] {
  const q = query.trim().toLowerCase()
  return quotes.filter(
    (quote) =>
      (!bookId || quote.bookId === bookId) &&
      (!q || `${quote.text} ${quote.bookTitle} ${quote.author}`.toLowerCase().includes(q)),
  )
}

/** The reader route that opens the book at this highlight. */
export function quoteHref(quote: Pick<Quote, 'bookSlug' | 'cfi'>): string {
  return `/read/${quote.bookSlug}?cfi=${encodeURIComponent(quote.cfi)}`
}
