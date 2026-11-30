import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookRepository, HighlightRepository, ReadingDayRepository } from '../db/repositories'
import type { Book } from '../db/types'
import { importEpub, ImportError } from '../lib/importBook'
import { Brand } from '../ui/Brand'
import { Search, Upload } from '../ui/icons'
import { SiteNav } from '../ui/SiteNav'
import { ThemeToggle } from '../ui/ThemeToggle'
import { useDocumentTitle } from '../ui/useDocumentTitle'
import { buildActivity } from './activity'
import { BookCard } from './BookCard'
import { BookCover } from './BookCover'
import { ConfirmDialog } from './ConfirmDialog'
import { Heatmap } from './Heatmap'
import {
  isFinished,
  isReading,
  matchesFilter,
  matchesQuery,
  progressLabel,
  type Filter,
} from './progress'
import { StatTile } from './StatTile'
import './library.css'

const books = new BookRepository()
const highlights = new HighlightRepository()
const readingDays = new ReadingDayRepository()

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'reading', label: 'Reading' },
  { id: 'finished', label: 'Finished' },
]

const TOAST_MS = 6000

export function Library() {
  useDocumentTitle()
  const list = useLiveQuery(() => books.list())
  const allHighlights = useLiveQuery(() => highlights.all())
  const days = useLiveQuery(() => readingDays.all())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [toasts, setToasts] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)
  const [today] = useState(() => new Date())
  const [pendingRemoval, setPendingRemoval] = useState<Book>()
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (toasts.length === 0) return
    const timer = setTimeout(() => setToasts([]), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toasts])

  async function upload(files: FileList | File[]) {
    const notes: string[] = []
    for (const file of Array.from(files)) {
      try {
        const { book, duplicate } = await importEpub(file, books)
        if (duplicate) notes.push(`"${book.title}" is already in your library.`)
      } catch (error) {
        notes.push(
          error instanceof ImportError ? error.message : `Could not import ${file.name}.`,
        )
      }
    }
    setToasts(notes)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    void upload(event.dataTransfer.files)
  }

  async function confirmRemoval() {
    if (pendingRemoval) await books.remove(pendingRemoval.id)
    setPendingRemoval(undefined)
  }

  const all = list ?? []
  const continueBook = all.find(isReading)
  const visible = all.filter((b) => matchesFilter(b, filter) && matchesQuery(b, query))
  const loaded = list !== undefined
  const activity = useMemo(
    () => buildActivity(days ?? [], allHighlights ?? [], today),
    [days, allHighlights, today],
  )

  return (
    <div
      className="app"
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false)
      }}
      onDrop={onDrop}
    >
      <header className="topbar">
        <Brand label="Folio home" size="large" />
        <SiteNav />
        <span className="topbar__spacer" />
        <div className="topbar__actions">
          <label className="search">
            <Search width={16} height={16} />
            <input
              type="search"
              placeholder="Search title or author"
              aria-label="Search library"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <ThemeToggle />
          <button
            type="button"
            className="icon-action icon-action--primary"
            aria-label="Upload EPUB"
            title="Upload EPUB"
            onClick={() => input.current?.click()}
          >
            <Upload width={22} height={22} />
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".epub,application/epub+zip"
          multiple
          hidden
          data-testid="upload-input"
          onChange={(e) => {
            if (e.target.files) void upload(e.target.files)
            e.target.value = ''
          }}
        />
      </header>

      <main className="shell">
        {loaded && all.length === 0 && (
          <section className="empty">
            <div className="empty__mark" aria-hidden="true">
              <span className="logo-mark" />
            </div>
            <p className="eyebrow">Welcome to Folio</p>
            <h1>Your shelf is empty</h1>
            <p>
              Add an EPUB to start reading. Your books, reading progress and highlights stay
              privately in this browser.
            </p>
            <button type="button" className="button button--primary" onClick={() => input.current?.click()}>
              <Upload width={16} height={16} />
              Upload EPUB
            </button>
            <span className="empty__hint">or drop files anywhere on this page</span>
          </section>
        )}

        {continueBook && (
          <section className="hero" aria-labelledby="continue-heading">
            <Link to={`/read/${continueBook.slug}`} className="hero__cover" tabIndex={-1} aria-hidden="true">
              <BookCover cover={continueBook.cover} title={continueBook.title} />
            </Link>
            <div className="hero__body">
              <h2 id="continue-heading" className="eyebrow">Continue reading</h2>
              <p className="hero__title">{continueBook.title}</p>
              <p className="hero__author">{continueBook.author || 'Unknown author'}</p>
              <div className="hero__progress">
                <progress value={continueBook.fraction} max={1} aria-label="Reading progress" />
                <span>{progressLabel(continueBook)} complete</span>
              </div>
              <Link to={`/read/${continueBook.slug}`} className="button button--primary">
                Continue reading
              </Link>
            </div>
          </section>
        )}

        {all.length > 0 && (
          <>
            <section className="stats" aria-label="Your reading at a glance">
              <StatTile value={all.length} label="Books" />
              <StatTile value={all.filter(isReading).length} label="Reading now" />
              <StatTile value={all.filter(isFinished).length} label="Finished" />
              <StatTile
                value={allHighlights?.length ?? 0}
                label="Highlights"
                hint="see them all"
                to="/quotes"
              />
            </section>
            <Heatmap activity={activity} />
          </>
        )}

        {all.length > 0 && (
          <section aria-labelledby="library-heading">
            <div className="section-head">
              <h2 id="library-heading">
                Your library <span className="count">{all.length}</span>
              </h2>
              <div className="chips" role="group" aria-label="Filter books">
                {FILTERS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className="chip"
                    aria-pressed={filter === id}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {visible.length === 0 ? (
              <p className="no-results">No books match.</p>
            ) : (
              <ul className="grid">
                {visible.map((book) => (
                  <BookCard key={book.id} book={book} onRemove={setPendingRemoval} />
                ))}
              </ul>
            )}
          </section>
        )}
      </main>

      {toasts.length > 0 && (
        <ul className="toasts" role="alert">
          {toasts.map((message) => (
            <li key={message} className="toast">
              {message}
              <button type="button" aria-label="Dismiss" onClick={() => setToasts([])}>
                &times;
              </button>
            </li>
          ))}
        </ul>
      )}

      {dragging && <div className="drop-overlay">Drop EPUB files to add them to your library</div>}

      <ConfirmDialog
        open={pendingRemoval !== undefined}
        title="Delete this book?"
        confirmLabel="Delete"
        onConfirm={() => void confirmRemoval()}
        onCancel={() => setPendingRemoval(undefined)}
      >
        <p>
          <strong>{pendingRemoval?.title}</strong> and all of its highlights will be removed from
          this browser. This cannot be undone.
        </p>
      </ConfirmDialog>
    </div>
  )
}
