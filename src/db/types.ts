/** Reading typography that each book remembers for itself. */
export interface Typography {
  /** Unitless multiple of the font size. */
  lineHeight: number
  /** Gap between paragraphs, in em. */
  paragraphSpacing: number
}

/** Turn pages sideways, or scroll each chapter vertically. */
export type ReadingFlow = 'paginated' | 'scrolled'

export interface Book {
  /** SHA-256 hex of the epub file; identical uploads share an id. */
  id: string
  /** URL-friendly name derived from the title, unique per book: /read/<slug>. */
  slug: string
  title: string
  author: string
  cover?: Blob
  file: Blob
  addedAt: number
  lastOpenedAt?: number
  lastCfi?: string
  /** Reading progress, 0..1. */
  fraction: number
  finishedAt?: number
  /** Per-book overrides; unset fields use DEFAULT_TYPOGRAPHY. */
  typography?: Partial<Typography>
  /** Unset means paginated. */
  flow?: ReadingFlow
}

export interface Highlight {
  id: string
  bookId: string
  cfi: string
  text: string
  sectionLabel: string
  createdAt: number
}

/** One day of reading on this device; `day` is the local date, `YYYY-MM-DD`. */
export interface ReadingDay {
  day: string
  /** Page turns recorded that day (progress saves that moved the position). */
  turns: number
}

export type ThemeId = 'white' | 'green' | 'sepia' | 'black'
export type FontId = 'bitter' | 'serif' | 'sans'

export interface Settings {
  /** Always 'app': there is a single settings record. */
  id: 'app'
  themeId: ThemeId
  fontId: FontId
  sizeStep: number
  columns: 1 | 2
  /** Share of the screen width the text occupies, in percent (like Kindle's margins). */
  textWidth: number
}
