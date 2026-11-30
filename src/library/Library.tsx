import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookRepository } from '../db/repositories'
import type { Book } from '../db/types'
import { importEpub, ImportError } from '../lib/importBook'
import { Library as LibraryIcon, Search, Upload } from '../ui/icons'
import { BookCard } from './BookCard'
import { BookCover } from './BookCover'
import { ConfirmDialog } from './ConfirmDialog'
import { isReading, matchesFilter, matchesQuery, progressLabel, type Filter } from './progress'
import './library.css'

const books = new BookRepository()

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'reading', label: 'Reading' },
  { id: 'finished', label: 'Finished' },
]

const TOAST_MS = 6000

export function Library() {
  const list = useLiveQuery(() => books.list())
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [toasts, setToasts] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)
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
      <nav className="rail" aria-label="Primary">
        <Link to="/" className="rail__item rail__item--active" aria-label="Library" aria-current="page">
          <LibraryIcon />
        </Link>
        <button type="button" className="rail__item" aria-label="Upload EPUB" onClick={() => input.current?.click()}>
          <Upload />
        </button>
      </nav>

      <div className="content">
      <header className="topbar">
        <h1 className="topbar__title">Library</h1>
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
        <button type="button" className="button button--primary" onClick={() => input.current?.click()}>
          <Upload width={16} height={16} />
          Upload EPUB
        </button>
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
          <button type="button" className="empty" onClick={() => input.current?.click()}>
            <span className="empty__title">Drop a Book or Click to begin.</span>
            <span className="empty__hint">
              EPUB files only. Your books, progress and highlights stay in this browser.
            </span>
          </button>
        )}

        {continueBook && (
          <section className="hero" aria-labelledby="continue-heading">
            <Link to={`/read/${continueBook.id}`} className="hero__cover" tabIndex={-1} aria-hidden="true">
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
              <Link to={`/read/${continueBook.id}`} className="button button--primary hero__cta">
                Continue reading
              </Link>
            </div>
          </section>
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
      </div>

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
