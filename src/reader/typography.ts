import type { Book, Typography } from '../db/types'

/** Defaults come from the user's Mahesh reader: leading-8 on 1rem text, mt-2 paragraphs. */
export const DEFAULT_TYPOGRAPHY: Typography = { lineHeight: 2, paragraphSpacing: 0.5 }

export const LINE_HEIGHT_STEPS = [1.2, 1.4, 1.5, 1.6, 1.8, 2, 2.2, 2.4]
export const PARAGRAPH_SPACING_STEPS = [0, 0.25, 0.5, 0.75, 1, 1.5, 2]

/** A book's own typography, falling back to the defaults field by field. */
export function resolveTypography(book: Pick<Book, 'typography'> | null | undefined): Typography {
  return { ...DEFAULT_TYPOGRAPHY, ...book?.typography }
}

/** True when the book overrides at least one default. */
export function hasTypographyOverrides(book: Pick<Book, 'typography'> | null | undefined): boolean {
  const own = book?.typography
  if (!own) return false
  return (Object.keys(own) as (keyof Typography)[]).some(
    (key) => own[key] !== undefined && own[key] !== DEFAULT_TYPOGRAPHY[key],
  )
}

/**
 * Moves `delta` steps from the step nearest to `current`, staying in range.
 * Works for values that are not exactly on a step.
 */
export function stepFrom(steps: number[], current: number, delta: number): number {
  let nearest = 0
  steps.forEach((value, index) => {
    if (Math.abs(value - current) < Math.abs(steps[nearest] - current)) nearest = index
  })
  const next = Math.min(steps.length - 1, Math.max(0, nearest + delta))
  return steps[next]
}
