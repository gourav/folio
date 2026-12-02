import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  BookRepository,
  DEFAULT_SETTINGS,
  HighlightRepository,
  SettingsRepository,
} from '../db/repositories'
import type { Book, Highlight, ReadingFlow, Settings, Typography } from '../db/types'
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Expand,
  Highlighter,
  List,
  Shrink,
  TextSize,
  Trash,
} from '../ui/icons'
import type { TocItem } from '../vendor/foliate-js/view.js'
import { Brand } from '../ui/Brand'
import { useDocumentTitle } from '../ui/useDocumentTitle'
import { FoliateReader, type Box, type ReaderLocation, type TextSelection } from './FoliateReader'
import { ContentsPanel } from './ContentsPanel'
import { formatQuote, resolveOverlap } from './highlights'
import { HighlightsPanel } from './HighlightsPanel'
import { chromeZone, type ChromeZone } from './immersive'
import { Popover } from './Popover'
import { ReaderSettings } from './ReaderSettings'
import { THEMES } from './themes'
import { DEFAULT_TYPOGRAPHY, resolveTypography } from './typography'
import './reader.css'

const books = new BookRepository()
const highlightsRepo = new HighlightRepository()
const settingsRepo = new SettingsRepository()

const SAVE_DELAY_MS = 500
const SLIDER_STEPS = 1000
const NOTICE_MS = 2200
/** Grace period before a bar slides away, so it does not flicker at the edge of its zone. */
const HIDE_DELAY_MS = 250

type Panel = 'settings' | 'highlights' | 'contents' | null

interface Start {
  settings: Settings
  typography: Typography
  flow: ReadingFlow
}

export function ReaderPage() {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  /** Where the Quotes page asked to open; read once so later page turns are not overridden. */
  const [jumpCfi] = useState(() => params.get('cfi') ?? undefined)
  const [book, setBook] = useState<Book | null | undefined>(undefined)
  const [settings, setSettings] = useState<Settings>()
  const [typography, setTypography] = useState<Typography>(DEFAULT_TYPOGRAPHY)
  const [flow, setFlow] = useState<ReadingFlow>('paginated')
  /** What the reader opens with; later changes are applied live without reopening. */
  const [start, setStart] = useState<Start>()
  const [location, setLocation] = useState<ReaderLocation>()
  const [error, setError] = useState<string>()
  const [panel, setPanel] = useState<Panel>(null)
  const [ready, setReady] = useState(false)
  const [toc, setToc] = useState<TocItem[]>([])
  const [selection, setSelection] = useState<TextSelection | null>(null)
  const [clicked, setClicked] = useState<{ cfi: string; box: Box } | null>(null)
  const [notice, setNotice] = useState<string>()
  /** Full-screen reading: the top and bottom bars hide until the pointer asks for them. */
  const [immersive, setImmersive] = useState(false)
  const [peek, setPeek] = useState<ChromeZone>(null)
  const bookId = book?.id ?? ''
  useDocumentTitle(book === null ? 'Book not found' : book?.title)

  const host = useRef<HTMLDivElement>(null)
  const reader = useRef<FoliateReader>(null)
  const pendingSave = useRef<{ cfi: string; fraction: number; page: number }>(null)
  const flowRef = useRef<ReadingFlow>('paginated')
  /** Location last counted as reading, so small scrolls are not each a page turn. */
  const countedPage = useRef<number>(undefined)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const immersiveRef = useRef(false)
  const peekTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const highlights = useLiveQuery(
    () => (bookId ? highlightsRepo.listByBook(bookId) : Promise.resolve([])),
    [bookId],
  )

  useEffect(() => {
    let cancelled = false
    void Promise.all([books.getBySlug(slug), settingsRepo.get()]).then(([found, stored]) => {
      if (cancelled) return
      const own = resolveTypography(found)
      setBook(found ?? null)
      setSettings(stored)
      setTypography(own)
      const ownFlow = found?.flow ?? 'paginated'
      setFlow(ownFlow)
      flowRef.current = ownFlow
      setStart({ settings: stored, typography: own, flow: ownFlow })
    })
    return () => {
      cancelled = true
    }
  }, [slug])

  const flushSave = useCallback(() => {
    clearTimeout(saveTimer.current)
    const pending = pendingSave.current
    pendingSave.current = null
    if (!pending) return
    const countTurn = flowRef.current === 'paginated' || pending.page !== countedPage.current
    countedPage.current = pending.page
    void books.saveProgress(bookId, pending.cfi, pending.fraction, Date.now(), countTurn)
  }, [bookId])

  /** Brings the top or bottom bar back while the pointer is near that edge. */
  const movePointer = useCallback((y: number) => {
    if (!immersiveRef.current) return
    const zone = chromeZone(y, window.innerHeight)
    clearTimeout(peekTimer.current)
    if (zone) setPeek(zone)
    else peekTimer.current = setTimeout(() => setPeek(null), HIDE_DELAY_MS)
  }, [])

  useEffect(() => {
    const target = host.current
    if (!book || !start || !target) return

    const instance = new FoliateReader(target, {
      onRelocate: (next) => {
        setLocation(next)
        countedPage.current ??= next.page
        pendingSave.current = { cfi: next.cfi, fraction: next.fraction, page: next.page }
        clearTimeout(saveTimer.current)
        saveTimer.current = setTimeout(flushSave, SAVE_DELAY_MS)
      },
      onSelection: (next) => {
        setSelection(next)
        if (next) setClicked(null)
      },
      onHighlightClick: setClicked,
      onPointerY: movePointer,
      // The settings popup closes when the book text is pressed; side panels stay open.
      onPageClick: () => {
        setClicked(null)
        setPanel((current) => (current === 'settings' ? null : current))
      },
    })
    reader.current = instance
    if (import.meta.env.DEV) (window as unknown as { __folio?: FoliateReader }).__folio = instance
    void books.markOpened(book.id)
    instance
      .open(book.file, jumpCfi ?? book.lastCfi, {
        ...start.settings,
        ...start.typography,
        flow: flowRef.current,
      })
      .then(() => {
        setToc(instance.toc)
        setReady(true)
      })
      .catch((cause: unknown) => {
        console.error(cause)
        setError('This book could not be opened.')
      })

    return () => {
      flushSave()
      instance.destroy()
      reader.current = null
      setReady(false)
    }
  }, [book, start, jumpCfi, flushSave, movePointer])

  // Drop the one-time jump from the address so a reload resumes where you left off.
  useEffect(() => {
    if (ready && params.has('cfi')) setParams({}, { replace: true })
  }, [ready, params, setParams])

  // Keep the drawn highlights in step with the database.
  useEffect(() => {
    if (ready && highlights) reader.current?.syncHighlights(highlights.map((h) => h.cfi))
  }, [ready, highlights])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(undefined), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    immersiveRef.current = immersive
  }, [immersive])

  function enterImmersive() {
    setPanel(null)
    setImmersive(true)
    // Best effort: the bars hide even if the browser refuses real full screen.
    void document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const exitImmersive = useCallback(() => {
    clearTimeout(peekTimer.current)
    setImmersive(false)
    setPeek(null)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [])

  useEffect(() => {
    const onMove = (event: MouseEvent) => movePointer(event.clientY)
    // The browser leaving real full screen (Esc) also ends full-screen reading.
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) exitImmersive()
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      clearTimeout(peekTimer.current)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }, [movePointer, exitImmersive])

  // The settings popup closes on any press outside it (the toggle button handles itself).
  useEffect(() => {
    if (panel !== 'settings') return
    const onPointerDown = (event: PointerEvent) => {
      if ((event.target as Element).closest('.settings, [data-settings-toggle]')) return
      setPanel(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [panel])

  // The selection and highlight popovers close on any press outside them. Presses inside
  // the book are handled by the reader; this covers the rest of the page.
  const popoverOpen = selection !== null || clicked !== null
  useEffect(() => {
    if (!popoverOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if ((event.target as Element).closest('.popover')) return
      selection?.clear()
      setSelection(null)
      setClicked(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [popoverOpen, selection])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (panel === null && clicked === null && immersive) exitImmersive()
      setPanel(null)
      setClicked(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [panel, clicked, immersive, exitImmersive])

  function changeSettings(changes: Partial<Omit<Settings, 'id'>>) {
    const next = { ...(settings ?? DEFAULT_SETTINGS), ...changes }
    setSettings(next)
    reader.current?.applySettings({ ...next, ...typography, flow })
    void settingsRepo.update(changes)
  }

  function changeTypography(changes: Partial<Typography>) {
    const next = { ...typography, ...changes }
    setTypography(next)
    reader.current?.applySettings({ ...(settings ?? DEFAULT_SETTINGS), ...next, flow })
    void books.saveTypography(bookId, next)
  }

  function resetTypography() {
    setTypography(DEFAULT_TYPOGRAPHY)
    reader.current?.applySettings({
      ...(settings ?? DEFAULT_SETTINGS),
      ...DEFAULT_TYPOGRAPHY,
      flow,
    })
    void books.saveTypography(bookId, undefined)
  }

  function changeFlow(next: ReadingFlow) {
    setFlow(next)
    flowRef.current = next
    reader.current?.applySettings({ ...(settings ?? DEFAULT_SETTINGS), ...typography, flow: next })
    void books.saveFlow(bookId, next)
  }

  async function createHighlight(chosen: TextSelection) {
    const result = resolveOverlap(highlights ?? [], chosen.cfi)
    chosen.clear()
    setSelection(null)
    if (result.action === 'skip') {
      setNotice('Already highlighted')
      return
    }
    await highlightsRepo.replace(
      result.replace.map((h) => h.id),
      {
        id: crypto.randomUUID(),
        bookId,
        cfi: chosen.cfi,
        text: chosen.text,
        sectionLabel: reader.current?.chapter ?? '',
        createdAt: Date.now(),
      },
    )
  }

  async function copyQuote(highlight: Pick<Highlight, 'text'>) {
    if (!book) return
    try {
      await navigator.clipboard.writeText(formatQuote(highlight.text, book.title, book.author))
      setNotice('Quote copied')
    } catch {
      setNotice('Could not copy to the clipboard')
    }
  }

  async function copySelection(chosen: TextSelection) {
    await copyQuote(chosen)
    chosen.clear()
    setSelection(null)
  }

  function deleteHighlight(highlight: Highlight) {
    setClicked(null)
    void highlightsRepo.remove(highlight.id)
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
    '--reader-shadow': theme.shadow,
    '--reader-text-width': (settings ?? DEFAULT_SETTINGS).textWidth,
  } as CSSProperties
  const step = flow === 'scrolled' ? 'chapter' : 'page'
  const sliderValue = Math.round((location?.fraction ?? book?.fraction ?? 0) * SLIDER_STEPS)
  const clickedHighlight = clicked ? highlights?.find((h) => h.cfi === clicked.cfi) : undefined
  // In full screen the bars slide away; the settings popover keeps the top bar up.
  const headerHidden = immersive && peek !== 'top' && panel !== 'settings'
  const footerHidden = immersive && peek !== 'bottom'

  return (
    <div className={`reader${immersive ? ' reader--immersive' : ''}`} style={style}>
      <header className={`reader__header${headerHidden ? ' is-hidden' : ''}`} inert={headerHidden}>
        <Brand label="Back to library" size="compact" />
        <h1 className="reader__title">{book?.title}</h1>
        <div className="reader__actions">
          <button
            type="button"
            className="icon-button"
            aria-label="Contents"
            aria-expanded={panel === 'contents'}
            onClick={() => setPanel(panel === 'contents' ? null : 'contents')}
          >
            <List />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Highlights"
            aria-expanded={panel === 'highlights'}
            onClick={() => setPanel(panel === 'highlights' ? null : 'highlights')}
          >
            <Highlighter />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Reader settings"
            data-settings-toggle=""
            aria-expanded={panel === 'settings'}
            onClick={() => setPanel(panel === 'settings' ? null : 'settings')}
          >
            <TextSize />
          </button>
          {panel === 'settings' && settings && (
            <ReaderSettings
              settings={settings}
              typography={typography}
              flow={flow}
              onFlowChange={changeFlow}
              onChange={changeSettings}
              onTypographyChange={changeTypography}
              onTypographyReset={resetTypography}
            />
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={immersive ? 'Exit full screen' : 'Full screen'}
            aria-pressed={immersive}
            onClick={() => (immersive ? exitImmersive() : enterImmersive())}
          >
            {immersive ? <Shrink /> : <Expand />}
          </button>
        </div>
      </header>

      <div className="reader__stage">
        <button
          type="button"
          className="page-arrow page-arrow--prev"
          aria-label={`Previous ${step}`}
          onClick={() => void reader.current?.prev()}
        >
          <ChevronLeft />
        </button>
        <div ref={host} className="reader__host" data-testid="reader-host" />
        <button
          type="button"
          className="page-arrow page-arrow--next"
          aria-label={`Next ${step}`}
          onClick={() => void reader.current?.next()}
        >
          <ChevronRight />
        </button>
        {error && <p className="reader__error">{error}</p>}
      </div>

      <footer className={`reader__footer${footerHidden ? ' is-hidden' : ''}`} inert={footerHidden}>
        <input
          type="range"
          className="reader__slider"
          aria-label="Position in book"
          min={0}
          max={SLIDER_STEPS}
          value={sliderValue}
          style={{ '--progress': `${(sliderValue / SLIDER_STEPS) * 100}%` } as CSSProperties}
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

      {panel === 'contents' && (
        <ContentsPanel
          toc={toc}
          currentHref={location?.tocHref ?? ''}
          onGo={(href) => {
            void reader.current?.goToHref(href)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      )}

      {panel === 'highlights' && (
        <HighlightsPanel
          highlights={highlights ?? []}
          onJump={(h) => void reader.current?.goToCfi(h.cfi)}
          onCopy={(h) => void copyQuote(h)}
          onDelete={deleteHighlight}
          onClose={() => setPanel(null)}
        />
      )}

      {selection && (
        <Popover box={selection.box} label="Selection actions">
          <button type="button" onClick={() => void createHighlight(selection)}>
            <Highlighter width={16} height={16} />
            Highlight
          </button>
          <button type="button" onClick={() => void copySelection(selection)}>
            <Copy width={16} height={16} />
            Copy
          </button>
        </Popover>
      )}

      {clicked && clickedHighlight && (
        <Popover box={clicked.box} label="Highlight actions">
          <button type="button" onClick={() => void copyQuote(clickedHighlight)}>
            <Copy width={16} height={16} />
            Copy
          </button>
          <button type="button" onClick={() => deleteHighlight(clickedHighlight)}>
            <Trash width={16} height={16} />
            Remove
          </button>
        </Popover>
      )}

      {notice && (
        <p className="reader__notice" role="status">
          {notice}
        </p>
      )}
    </div>
  )
}
