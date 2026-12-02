// Minimal typings for the parts of foliate-js that Folio uses.

type LanguageMap = string | Record<string, string>
export type Contributor = string | { name: LanguageMap }

export interface TocItem {
  label: string
  href: string
  subitems?: TocItem[]
}

export interface FoliateBook {
  toc?: TocItem[]
  metadata?: {
    title?: LanguageMap
    author?: Contributor | Contributor[]
  }
  rendition?: { layout?: string }
  sections: { linear?: string }[]
  /** Events fired by the resource loader ('load' and 'data'); EPUB only. */
  transformTarget?: EventTarget
  getCover?: () => Promise<Blob | null>
}

export interface RelocateDetail {
  /** Whole-book progress, 0..1. */
  fraction: number
  section: { current: number; total: number }
  /** Kindle-style locations (1500 characters each). */
  location: { current: number; next: number; total: number }
  tocItem?: { label?: string; href?: string }
  cfi: string
  range?: Range
}

export interface SectionContents {
  index: number
  doc: Document
  overlayer?: unknown
}

export interface FoliateRenderer extends HTMLElement {
  setStyles(css: string | string[]): void
  readonly atStart: boolean
  readonly atEnd: boolean
  prev(distance?: number): Promise<void>
  next(distance?: number): Promise<void>
  prevSection(): Promise<void> | undefined
  nextSection(): Promise<void> | undefined
  /** Visible span and total length of the current section, in px. */
  readonly start: number
  readonly end: number
  readonly viewSize: number
  getContents(): SectionContents[]
  scrollToAnchor(anchor: Range | Element, select?: boolean): Promise<void>
}

export interface DrawAnnotationDetail {
  draw: (func: import('./overlayer.js').DrawFunction, options?: import('./overlayer.js').DrawOptions) => void
  annotation: { value: string }
  doc: Document
  range: Range
}

export interface ShowAnnotationDetail {
  value: string
  index: number
  range: Range
}

export class View extends HTMLElement {
  book: FoliateBook
  renderer: FoliateRenderer
  lastLocation?: RelocateDetail
  open(book: FoliateBook): Promise<void>
  init(options: { lastLocation?: string; showTextStart?: boolean }): Promise<void>
  goTo(target: string | number | { fraction: number }): Promise<unknown>
  next(): Promise<void>
  prev(): Promise<void>
  close(): void
  /** CFI for a range inside section `index`. */
  getCFI(index: number, range?: Range): string
  addAnnotation(annotation: { value: string }, remove?: boolean): Promise<unknown>
  deleteAnnotation(annotation: { value: string }): Promise<unknown>
}

export function makeBook(file: File | Blob): Promise<FoliateBook>

export class ResponseError extends Error {}
export class NotFoundError extends Error {}
export class UnsupportedTypeError extends Error {}
