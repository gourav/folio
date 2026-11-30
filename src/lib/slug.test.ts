import { describe, expect, it } from 'vitest'
import { slugify, uniqueSlug } from './slug'

describe('slugify', () => {
  it('lowercases and joins words with hyphens', () => {
    expect(slugify('Trias Algorithmica')).toBe('trias-algorithmica')
  })

  it('drops punctuation and collapses separators', () => {
    expect(slugify('Fabulous Adventures: in Data Structures & Algorithms!')).toBe(
      'fabulous-adventures-in-data-structures-algorithms',
    )
  })

  it('removes accents and apostrophes', () => {
    expect(slugify('Café Society’s Don’t')).toBe('cafe-societys-dont')
  })

  it('keeps digits', () => {
    expect(slugify('Creative DSLs in Kotlin 2nd Edition')).toBe('creative-dsls-in-kotlin-2nd-edition')
  })

  it('falls back to "book" when nothing usable is left', () => {
    expect(slugify('こんにちは')).toBe('book')
    expect(slugify('   ')).toBe('book')
  })

  it('shortens very long titles at a word boundary', () => {
    const slug = slugify('word '.repeat(40))

    expect(slug.length).toBeLessThanOrEqual(80)
    expect(slug.endsWith('-')).toBe(false)
    expect(slug.split('-').every((part) => part === 'word')).toBe(true)
  })
})

describe('uniqueSlug', () => {
  it('returns the base when it is free', () => {
    expect(uniqueSlug('a-book', new Set())).toBe('a-book')
  })

  it('appends the first free number when taken', () => {
    expect(uniqueSlug('a-book', new Set(['a-book']))).toBe('a-book-2')
    expect(uniqueSlug('a-book', new Set(['a-book', 'a-book-2']))).toBe('a-book-3')
  })
})
