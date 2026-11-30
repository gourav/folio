import { makeBook, type RelocateDetail, type View } from '../vendor/foliate-js/view.js'
import type { Settings } from '../db/types'
import { fontFaceCss } from './fonts'
import { installSanitizer } from './sanitize'
import { buildReaderCss } from './themes'

export type ReaderSettings = Pick<Settings, 'themeId' | 'fontId' | 'sizeStep' | 'columns'>

export interface ReaderLocation {
  /** Whole-book progress, 0..1. */
  fraction: number
  /** Whole percent for display; 100 only on the very last page. */
  percent: number
  /** Kindle-style 1-based "page" (location) and the total. */
  page: number
  pages: number
  cfi: string
  atEnd: boolean
  chapter: string
}

/** Thin wrapper over foliate-js's <foliate-view> for Folio's needs. */
export class FoliateReader {
  #view: View
  #settings!: ReaderSettings
  #onRelocate: (location: ReaderLocation) => void
  #destroyed = false

  constructor(host: HTMLElement, onRelocate: (location: ReaderLocation) => void) {
    this.#view = document.createElement('foliate-view') as View
    this.#view.style.cssText = 'display:block;width:100%;height:100%'
    host.append(this.#view)
    this.#onRelocate = onRelocate
  }

  async open(file: Blob, lastCfi: string | undefined, settings: ReaderSettings) {
    const book = await makeBook(file)
    if (this.#destroyed) return
    if (book.transformTarget) installSanitizer(book.transformTarget)

    this.#settings = settings
    const view = this.#view
    view.addEventListener('relocate', (event) => {
      this.#emitLocation((event as CustomEvent<RelocateDetail>).detail)
    })
    view.addEventListener('load', (event) => {
      // Key events inside a section iframe never reach the parent document.
      const { doc } = (event as CustomEvent<{ doc: Document }>).detail
      doc.addEventListener('keydown', this.#onKeyDown)
    })

    await view.open(book)
    if (this.#destroyed) return
    const renderer = view.renderer
    renderer.setAttribute('flow', 'paginated')
    renderer.setAttribute('gap', '6%')
    renderer.setAttribute('max-inline-size', '660px')
    renderer.setAttribute('max-block-size', '1600px')
    this.applySettings(settings)

    document.addEventListener('keydown', this.#onKeyDown)
    await view.init({ lastLocation: lastCfi, showTextStart: true })
  }

  applySettings(settings: ReaderSettings) {
    this.#settings = settings
    const renderer = this.#view.renderer
    renderer.setAttribute('max-column-count', String(settings.columns))
    renderer.setStyles(fontFaceCss() + buildReaderCss(settings))
  }

  get settings(): ReaderSettings {
    return this.#settings
  }

  next() {
    return this.#view.next()
  }

  prev() {
    return this.#view.prev()
  }

  /** The currently displayed section document (used by tests and debugging). */
  currentDocument(): Document | undefined {
    return this.#view.renderer.getContents()[0]?.doc
  }

  goToFraction(fraction: number) {
    return this.#view.goTo({ fraction })
  }

  destroy() {
    this.#destroyed = true
    document.removeEventListener('keydown', this.#onKeyDown)
    try {
      this.#view.close()
    } catch {
      // foliate throws if closed before the first section finished loading.
    }
    this.#view.remove()
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as HTMLElement | null
    if (target?.closest?.('input, textarea, select, [contenteditable]')) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      void this.next()
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      void this.prev()
    }
  }

  #emitLocation(detail: RelocateDetail) {
    const { location, fraction, cfi, tocItem } = detail
    const atEnd = this.#view.renderer.atEnd
    this.#onRelocate({
      // The end of the book is exactly 1, regardless of rounding.
      fraction: atEnd ? 1 : fraction,
      percent: atEnd ? 100 : Math.min(99, Math.round(fraction * 100)),
      page: atEnd ? location.total : Math.min(location.current + 1, location.total),
      pages: location.total,
      cfi,
      atEnd,
      chapter: tocItem?.label ?? '',
    })
  }
}
