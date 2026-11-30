import { makeBook, type Contributor, type FoliateBook } from '../vendor/foliate-js/view.js'
import { BookRepository, type NewBook } from '../db/repositories'
import type { Book } from '../db/types'

export type ImportErrorCode = 'not-epub' | 'corrupt' | 'fixed-layout'

export class ImportError extends Error {
  code: ImportErrorCode

  constructor(code: ImportErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

export interface ImportResult {
  book: Book
  duplicate: boolean
}

/** Validates an uploaded file, extracts metadata and stores it. */
export async function importEpub(
  file: File,
  books = new BookRepository(),
): Promise<ImportResult> {
  if (!/\.epub$/i.test(file.name)) {
    throw new ImportError('not-epub', `${file.name} is not an .epub file`)
  }

  const id = await sha256Hex(file)
  const existing = await books.get(id)
  if (existing) return { book: existing, duplicate: true }

  let parsed: FoliateBook
  try {
    parsed = await makeBook(file)
  } catch {
    throw new ImportError('corrupt', `${file.name} could not be read as an EPUB`)
  }

  if (parsed.rendition?.layout === 'pre-paginated') {
    throw new ImportError(
      'fixed-layout',
      `${file.name} is fixed-layout, which Folio does not support`,
    )
  }

  const cover = (await parsed.getCover?.().catch(() => null)) ?? undefined
  const book: NewBook = {
    id,
    title: pickText(parsed.metadata?.title) || stripExtension(file.name),
    author: formatAuthors(parsed.metadata?.author),
    cover,
    file,
    addedAt: Date.now(),
    fraction: 0,
  }
  return books.add(book)
}

async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

type LanguageMap = string | Record<string, string> | undefined

/** foliate returns either a string or a language->text map. */
export function pickText(value: LanguageMap): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  return Object.values(value)[0] ?? ''
}

export function formatAuthors(author: Contributor | Contributor[] | undefined): string {
  if (!author) return ''
  const list = Array.isArray(author) ? author : [author]
  return list
    .map((a) => (typeof a === 'string' ? a : pickText(a.name)))
    .filter(Boolean)
    .join(', ')
}

function stripExtension(name: string): string {
  return name.replace(/\.epub$/i, '')
}
