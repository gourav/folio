import {
  makeBook,
  type DrawAnnotationDetail,
  type RelocateDetail,
  type ShowAnnotationDetail,
  type TocItem,
  type View,
} from '../vendor/foliate-js/view.js'
import { Overlayer } from '../vendor/foliate-js/overlayer.js'
import type { ReadingFlow, Settings, Typography } from '../db/types'
import { fontFaceCss } from './fonts'
import { cleanText } from './highlights'
import { textLayout } from './layout'
import { normalizeToText } from './range'
import { installSanitizer } from './sanitize'
import { atChapterBottom, scrollDistance } from './scroll'
import { buildReaderCss, THEMES } from './themes'
import { WheelGate } from './wheel'

export type ReaderSettings = Pick<
  Settings,
  'themeId' | 'fontId' | 'sizeStep' | 'columns' | 'textWidth'
> &
  Typography & { flow: ReadingFlow }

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
  /** Href of the current table-of-contents entry, '' when unknown. */
  tocHref: string
}

/** Viewport-relative box, used to place popovers next to text. */
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface TextSelection {
  cfi: string
  text: string
  box: Box
  clear: () => void
}

export interface ReaderHandlers {
  onRelocate: (location: ReaderLocation) => void
  /** Called with `null` when the selection is cleared. */
  onSelection: (selection: TextSelection | null) => void
  onHighlightClick: (click: { cfi: string; box: Box }) => void
  /** Pointer height in viewport coordinates, also reported while it is over the book text. */
  onPointerY?: (y: number) => void
  /** A press inside the book text, which the page itself would not otherwise see. */
  onPageClick?: () => void
}

/** Thin wrapper over foliate-js's <foliate-view> for Folio's needs. */
export class FoliateReader {
  #view: View
  #host: HTMLElement
  #resizeObserver: ResizeObserver
  #settings!: ReaderSettings
  #handlers: ReaderHandlers
  #highlights = new Set<string>()
  #wheel = new WheelGate()
  #destroyed = false

  constructor(host: HTMLElement, handlers: ReaderHandlers) {
    this.#view = document.createElement('foliate-view') as View
    this.#view.style.cssText = 'display:block;width:100%;height:100%'
    host.append(this.#view)
    this.#host = host
    this.#handlers = handlers
    this.#resizeObserver = new ResizeObserver(() => this.#applyLayout())
    this.#resizeObserver.observe(host)
    // Not passive: turning a page must stop the wheel from scrolling anything else.
    host.addEventListener('wheel', this.#onWheel, { passive: false })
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
      const { doc, index } = (event as CustomEvent<{ doc: Document; index: number }>).detail
      this.#watchSection(doc, index)
    })
    view.addEventListener('create-overlay', () => {
      for (const cfi of this.#highlights) void view.addAnnotation({ value: cfi })
    })
    view.addEventListener('draw-annotation', (event) => {
      const { draw } = (event as CustomEvent<DrawAnnotationDetail>).detail
      draw(Overlayer.highlight, { color: THEMES[this.#settings.themeId].highlight.color })
    })
    view.addEventListener('show-annotation', (event) => {
      const { value, range } = (event as CustomEvent<ShowAnnotationDetail>).detail
      this.#handlers.onHighlightClick({ cfi: value, box: boxOf(range) })
    })

    await view.open(book)
    if (this.#destroyed) return
    const renderer = view.renderer
    renderer.setAttribute('gap', '6%')
    renderer.setAttribute('max-block-size', '1600px')
    this.applySettings(settings)

    document.addEventListener('keydown', this.#onKeyDown)
    await view.init({ lastLocation: lastCfi, showTextStart: true })
  }

  applySettings(settings: ReaderSettings) {
    this.#settings = settings
    const view = this.#view
    const columns = this.#scrolled ? 1 : settings.columns
    view.renderer.setAttribute('max-column-count', String(columns))
    // Before the layout: changing the flow re-renders the section in place.
    if (view.renderer.getAttribute('flow') !== settings.flow) {
      view.renderer.setAttribute('flow', settings.flow)
    }
    this.#applyLayout()
    view.renderer.setStyles(fontFaceCss() + buildReaderCss(settings))
    // Highlight opacity is per theme; foliate reads it from this custom property.
    view.style.setProperty(
      '--overlayer-highlight-opacity',
      String(THEMES[settings.themeId].highlight.opacity),
    )
  }

  /** Sizes the text block to the share of the screen the reader asked for. */
  #applyLayout() {
    const renderer = this.#view.renderer
    if (!this.#settings || !renderer) return
    const { width, maxInlineSize } = textLayout(
      this.#host.clientWidth,
      this.#settings.textWidth,
      this.#scrolled ? 1 : this.#settings.columns,
    )
    // Scrolling keeps the view full width so the scrollbar sits at the screen edge;
    // `max-inline-size` alone limits the text.
    this.#view.style.width = this.#scrolled ? '100%' : `${width}px`
    this.#view.style.marginInline = 'auto'
    renderer.setAttribute('max-inline-size', `${maxInlineSize}px`)
  }

  get settings(): ReaderSettings {
    return this.#settings
  }

  /** Makes the drawn highlights match `cfis`, adding and removing as needed. */
  syncHighlights(cfis: string[]) {
    const next = new Set(cfis)
    for (const cfi of this.#highlights) {
      if (!next.has(cfi)) void this.#view.deleteAnnotation({ value: cfi })
    }
    for (const cfi of next) {
      if (!this.#highlights.has(cfi)) void this.#view.addAnnotation({ value: cfi })
    }
    this.#highlights = next
  }

  /** The book's table of contents (empty when it has none). */
  get toc(): TocItem[] {
    return this.#view.book?.toc ?? []
  }

  goToHref(href: string) {
    return this.#view.goTo(href)
  }

  goToCfi(cfi: string) {
    return this.#view.goTo(cfi)
  }

  /** The next page, or the next chapter when scrolling. */
  next() {
    return this.#scrolled ? this.#view.renderer.nextSection() : this.#view.next()
  }

  /** The previous page, or the previous chapter when scrolling. */
  prev() {
    return this.#scrolled ? this.#view.renderer.prevSection() : this.#view.prev()
  }

  get #scrolled() {
    return this.#settings?.flow === 'scrolled'
  }

  /** Scrolls within the chapter; never crosses into another one. */
  #scrollLine(direction: 1 | -1) {
    const renderer = this.#view.renderer
    const distance = scrollDistance(renderer, direction)
    if (!distance) return
    void (direction === 1 ? renderer.next(distance) : renderer.prev(distance))
  }

  /** The currently displayed section document (used by tests and debugging). */
  currentDocument(): Document | undefined {
    return this.#view.renderer.getContents()[0]?.doc
  }

  /** How far the current chapter is scrolled, in px (used by tests). */
  get scrollOffset(): number {
    return this.#view.renderer.start
  }

  goToFraction(fraction: number) {
    return this.#view.goTo({ fraction })
  }

  /** Label of the chapter being read, for tagging new highlights. */
  get chapter(): string {
    return this.#view.lastLocation?.tocItem?.label ?? ''
  }

  destroy() {
    this.#destroyed = true
    this.#resizeObserver.disconnect()
    this.#host.removeEventListener('wheel', this.#onWheel)
    document.removeEventListener('keydown', this.#onKeyDown)
    try {
      this.#view.close()
    } catch {
      // foliate throws if closed before the first section finished loading.
    }
    this.#view.remove()
  }

  #watchSection(doc: Document, index: number) {
    // Events inside a section iframe never reach the parent document.
    doc.addEventListener('keydown', this.#onKeyDown)
    doc.addEventListener('wheel', this.#onWheel, { passive: false })
    doc.addEventListener('mousemove', (event) => {
      const top = doc.defaultView?.frameElement?.getBoundingClientRect().top ?? 0
      this.#handlers.onPointerY?.(event.clientY + top)
    })
    doc.addEventListener('mousedown', () => {
      this.#handlers.onSelection(null)
      this.#handlers.onPageClick?.()
    })
    // Read-aloud engines (e.g. Edge) move the selection along as they speak. When it
    // leaves the visible page, turn the page so the spoken text stays in view.
    let pressing = false
    doc.addEventListener('pointerdown', () => (pressing = true))
    doc.addEventListener('pointerup', () => (pressing = false))
    doc.addEventListener('selectionchange', () => {
      if (pressing) return
      const selection = doc.getSelection()
      if (!selection || selection.rangeCount === 0) return
      const range = selection.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return
      if (this.#isOnScreen(doc, rect)) return
      void this.#view.renderer.scrollToAnchor(range)
    })
    const check = () => this.#reportSelection(doc, index)
    doc.addEventListener('mouseup', check)
    doc.addEventListener('keyup', (event) => {
      if (event.shiftKey) check()
    })
  }

  /** Whether a rect inside the section document is currently visible. */
  #isOnScreen(doc: Document, rect: DOMRect) {
    if (!this.#scrolled) return rect.left >= 0 && rect.left < (doc.defaultView?.innerWidth ?? 0)
    // The section iframe is as tall as the chapter, so compare in page coordinates.
    const top = rect.top + (doc.defaultView?.frameElement?.getBoundingClientRect().top ?? 0)
    const host = this.#host.getBoundingClientRect()
    return top >= host.top && top < host.bottom
  }

  #reportSelection(doc: Document, index: number) {
    const selection = doc.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      this.#handlers.onSelection(null)
      return
    }
    const range = normalizeToText(selection.getRangeAt(0))
    const text = cleanText(range.toString())
    if (!text) {
      this.#handlers.onSelection(null)
      return
    }
    this.#handlers.onSelection({
      cfi: this.#view.getCFI(index, range),
      text,
      box: boxOf(range),
      clear: () => selection.removeAllRanges(),
    })
  }

  /** Wheel down turns to the next page, wheel up to the previous one. Scrolling is native. */
  #onWheel = (event: WheelEvent) => {
    if (event.ctrlKey) return // pinch-zoom gesture
    if (this.#scrolled) return
    const action = this.#wheel.decide(event.deltaX, event.deltaY, performance.now())
    if (Math.abs(event.deltaY) >= Math.abs(event.deltaX)) event.preventDefault()
    if (action === 'next') void this.next()
    else if (action === 'prev') void this.prev()
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as HTMLElement | null
    if (target?.closest?.('input, textarea, select, [contenteditable]')) return
    if (event.shiftKey) return // shift+arrows extend a text selection
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      void this.next()
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      void this.prev()
    } else if (this.#scrolled && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      // Panels outside the book keep their own arrow-key scrolling.
      const inBook = target?.ownerDocument !== document || target === document.body
      if (!inBook && !this.#host.parentElement?.contains(target)) return
      event.preventDefault()
      this.#scrollLine(event.key === 'ArrowDown' ? 1 : -1)
    }
  }

  /** foliate's `atEnd` counts pages, so a scrolled chapter needs its own check. */
  #isAtEnd(index: number) {
    const renderer = this.#view.renderer
    if (!this.#scrolled) return renderer.atEnd
    const later = this.#view.book.sections.slice(index + 1)
    return later.every((section) => section.linear === 'no') && atChapterBottom(renderer)
  }

  #emitLocation(detail: RelocateDetail) {
    const { location, fraction, cfi, tocItem } = detail
    // A scrolled section that has no height yet reports NaN; never save that.
    if (!Number.isFinite(fraction)) return
    const atEnd = this.#isAtEnd(detail.section.current)
    this.#handlers.onRelocate({
      // The end of the book is exactly 1, regardless of rounding.
      fraction: atEnd ? 1 : fraction,
      percent: atEnd ? 100 : Math.min(99, Math.round(fraction * 100)),
      page: atEnd ? location.total : Math.min(location.current + 1, location.total),
      pages: location.total,
      cfi,
      atEnd,
      chapter: tocItem?.label ?? '',
      tocHref: tocItem?.href ?? '',
    })
  }
}

/** A range's box in page (viewport) coordinates, accounting for the section iframe's position. */
function boxOf(range: Range): Box {
  const rect = range.getBoundingClientRect()
  const frame = range.startContainer.ownerDocument?.defaultView?.frameElement
  const offset = frame?.getBoundingClientRect() ?? { left: 0, top: 0 }
  return {
    left: rect.left + offset.left,
    top: rect.top + offset.top,
    right: rect.right + offset.left,
    bottom: rect.bottom + offset.top,
  }
}
