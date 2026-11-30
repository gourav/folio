import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookRepository, HighlightRepository } from '../db/repositories'
import { formatQuote } from '../reader/highlights'
import { Brand } from '../ui/Brand'
import { Copy, Search } from '../ui/icons'
import { SiteNav } from '../ui/SiteNav'
import { ThemeToggle } from '../ui/ThemeToggle'
import { useDocumentTitle } from '../ui/useDocumentTitle'
import { buildQuotes, filterQuotes, quoteHref, type Quote } from './quotes'
import '../library/library.css'
import './quotes.css'

const books = new BookRepository()
const highlights = new HighlightRepository()

const COPIED_MS = 1400

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

export function QuotesPage() {
  useDocumentTitle('Quotes')
  const bookList = useLiveQuery(() => books.list())
  const highlightList = useLiveQuery(() => highlights.all())
  const [query, setQuery] = useState('')
  const [bookId, setBookId] = useState('')
  const [copiedId, setCopiedId] = useState<string>()

  const quotes = useMemo(
    () => buildQuotes(bookList ?? [], highlightList ?? []),
    [bookList, highlightList],
  )
  const sources = useMemo(
    () => (bookList ?? []).filter((b) => quotes.some((q) => q.bookId === b.id)),
    [bookList, quotes],
  )
  const visible = filterQuotes(quotes, query, bookId)
  const loaded = bookList !== undefined && highlightList !== undefined

  async function copy(quote: Quote) {
    try {
      await navigator.clipboard.writeText(formatQuote(quote.text, quote.bookTitle, quote.author))
      setCopiedId(quote.id)
      setTimeout(() => setCopiedId((current) => (current === quote.id ? undefined : current)), COPIED_MS)
    } catch {
      // Clipboard access can be denied; there is nothing useful to show.
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <Brand label="Folio home" size="large" />
        <SiteNav />
        <span className="topbar__spacer" />
        <div className="topbar__actions">
          <ThemeToggle />
        </div>
      </header>

      <main className="shell">
        <section aria-labelledby="quotes-heading">
          <div className="section-head">
            <h2 id="quotes-heading">
              Quotes <span className="count">{quotes.length}</span>
            </h2>
          </div>

          {quotes.length > 0 && (
            <div className="quote-tools">
              <label className="search quote-tools__search">
                <Search width={16} height={16} />
                <input
                  type="search"
                  placeholder="Search quotes, titles or authors"
                  aria-label="Search quotes"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                className="quote-tools__book"
                aria-label="Filter by book"
                value={bookId}
                onChange={(e) => setBookId(e.target.value)}
              >
                <option value="">All books</option>
                {sources.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {loaded && quotes.length === 0 && (
            <div className="empty">
              <h1>No quotes yet</h1>
              <p>Select text while reading and choose Highlight. Every highlight you save appears here.</p>
              <Link to="/" className="button button--primary">
                Back to library
              </Link>
            </div>
          )}

          {quotes.length > 0 && visible.length === 0 && <p className="no-results">No quotes match.</p>}

          <ul className="quote-list">
            {visible.map((quote) => (
              <li key={quote.id}>
                <figure className="quote">
                  <Link to={quoteHref(quote)} className="quote__text" aria-label={`Open in ${quote.bookTitle}`}>
                    <blockquote>{quote.text}</blockquote>
                  </Link>
                  <figcaption className="quote__meta">
                    <span className="quote__source">
                      <strong>{quote.bookTitle}</strong>
                      {quote.author && <span>, {quote.author}</span>}
                      {quote.sectionLabel && <span> · {quote.sectionLabel}</span>}
                    </span>
                    <span className="quote__actions">
                      <time dateTime={new Date(quote.createdAt).toISOString()}>
                        {formatDate(quote.createdAt)}
                      </time>
                      <button type="button" className="quote__button" onClick={() => void copy(quote)}>
                        <Copy width={14} height={14} />
                        {copiedId === quote.id ? 'Copied' : 'Copy'}
                      </button>
                      <Link to={quoteHref(quote)} className="quote__button quote__button--go">
                        Jump to page &rarr;
                      </Link>
                    </span>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}
