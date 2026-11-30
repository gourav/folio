// Minimal typings for the parts of foliate-js that Folio uses.

type LanguageMap = string | Record<string, string>
export type Contributor = string | { name: LanguageMap }

export interface FoliateBook {
  metadata?: {
    title?: LanguageMap
    author?: Contributor | Contributor[]
  }
  rendition?: { layout?: string }
  sections: unknown[]
  getCover?: () => Promise<Blob | null>
}

export function makeBook(file: File | Blob): Promise<FoliateBook>

export class ResponseError extends Error {}
export class NotFoundError extends Error {}
export class UnsupportedTypeError extends Error {}
