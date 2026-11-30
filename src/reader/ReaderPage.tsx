import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookRepository, DEFAULT_SETTINGS, SettingsRepository } from '../db/repositories'
import type { Book, Settings } from '../db/types'
import { ChevronLeft, ChevronRight, Library, TextSize } from '../ui/icons'
import { FoliateReader, type ReaderLocation } from './FoliateReader'
import { ReaderSettings } from './ReaderSettings'
import { THEMES } from './themes'
import './reader.css'

const books = new BookRepository()
const settingsRepo = new SettingsRepository()

const SAVE_DELAY_MS = 500
const SLIDER_STEPS = 1000

export function ReaderPage() {
  const { bookId = '' } = useParams()
  const [book, setBook] = useState<Book | null | undefined>(undefined)
  const [settings, setSettings] = useState<Settings>()
  /** Settings at load time; later changes are applied live without reopening. */
  const [startSettings, setStartSettings] = useState<Settings>()
  const [location, setLocation] = useState<ReaderLocation>()
  const [error, setError] = useState<string>()
  const [panelOpen, setPanelOpen] = useState(false)

  const host = useRef<HTMLDivElement>(null)
  const reader = useRef<FoliateReader>(null)
  const pendingSave = useRef<{ cfi: string; fraction: number }>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let cancelled = false
    void Promise.all([books.get(bookId), settingsRepo.get()]).then(([found, stored]) => {
      if (cancelled) return
      setBook(found ?? null)
      setSettings(stored)
      setStartSettings(stored)
    })
    return () => {
      cancelled = true
    }
  }, [bookId])

  const flushSave = useCallback(() => {
    clearTimeout(saveTimer.current)
    const pending = pendingSave.current
    pendingSave.current = null
    if (pending) void books.saveProgress(bookId, pending.cfi, pending.fraction)
  }, [bookId])

  useEffect(() => {
    const target = host.current
    const start = startSettings
    if (!book || !start || !target) return

    const instance = new FoliateReader(target, (next) => {
      setLocation(next)
      pendingSave.current = { cfi: next.cfi, fraction: next.fraction }
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(flushSave, SAVE_DELAY_MS)
    })
    reader.current = instance
    if (import.meta.env.DEV) (window as unknown as { __folio?: FoliateReader }).__folio = instance
    void books.markOpened(book.id)
    instance.open(book.file, book.lastCfi, start).catch((cause: unknown) => {
      console.error(cause)
      setError('This book could not be opened.')
    })

    return () => {
      flushSave()
      instance.destroy()
      reader.current = null
    }
  }, [book, startSettings, flushSave])

  function changeSettings(changes: Partial<Omit<Settings, 'id'>>) {
    const next = { ...(settings ?? DEFAULT_SETTINGS), ...changes }
    setSettings(next)
    reader.current?.applySettings(next)
    void settingsRepo.update(changes)
  }

  if (book === null) {
    return (
      <main className="reader-message">
        <p>This book is no longer in your library.</p>
        <Link to="/">Back to library</Link>
      </main>
    )
  }

  const theme = THEMES[(settings ?? DEFAULT_SETTINGS).themeId]
  const style = {
    '--reader-bg': theme.bg,
    '--reader-fg': theme.fg,
    '--reader-muted': theme.muted,
  } as CSSProperties

  return (
    <div className="reader" style={style}>
      <header className="reader__header">
        <Link to="/" className="reader__back" aria-label="Back to library">
          <Library />
          <span>Library</span>
        </Link>
        <h1 className="reader__title">{book?.title}</h1>
        <div className="reader__actions">
          <button
            type="button"
            className="icon-button"
            aria-label="Reader settings"
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((open) => !open)}
          >
            <TextSize />
          </button>
          {panelOpen && settings && (
            <ReaderSettings settings={settings} onChange={changeSettings} />
          )}
        </div>
      </header>

      <div className="reader__stage">
        <button
          type="button"
          className="page-arrow page-arrow--prev"
          aria-label="Previous page"
          onClick={() => void reader.current?.prev()}
        >
          <ChevronLeft />
        </button>
        <div ref={host} className="reader__host" data-testid="reader-host" />
        <button
          type="button"
          className="page-arrow page-arrow--next"
          aria-label="Next page"
          onClick={() => void reader.current?.next()}
        >
          <ChevronRight />
        </button>
        {error && <p className="reader__error">{error}</p>}
      </div>

      <footer className="reader__footer">
        <input
          type="range"
          className="reader__slider"
          aria-label="Position in book"
          min={0}
          max={SLIDER_STEPS}
          value={Math.round((location?.fraction ?? book?.fraction ?? 0) * SLIDER_STEPS)}
          onChange={(e) => void reader.current?.goToFraction(Number(e.target.value) / SLIDER_STEPS)}
        />
        <div className="reader__status">
          <span className="reader__chapter">{location?.chapter}</span>
          <span data-testid="page-status">
            {location
              ? `Page ${location.page} of ${location.pages} • ${location.percent}%`
              : ' '}
          </span>
          <span />
        </div>
      </footer>
    </div>
  )
}
