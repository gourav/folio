import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TYPOGRAPHY,
  LINE_HEIGHT_STEPS,
  PARAGRAPH_SPACING_STEPS,
  hasTypographyOverrides,
  resolveTypography,
  stepFrom,
} from './typography'

describe('DEFAULT_TYPOGRAPHY', () => {
  it('is a comfortable reading default that the per-book steps can reach', () => {
    expect(LINE_HEIGHT_STEPS).toContain(DEFAULT_TYPOGRAPHY.lineHeight)
    expect(PARAGRAPH_SPACING_STEPS).toContain(DEFAULT_TYPOGRAPHY.paragraphSpacing)
    expect(DEFAULT_TYPOGRAPHY.lineHeight).toBeGreaterThanOrEqual(1.4)
    expect(DEFAULT_TYPOGRAPHY.lineHeight).toBeLessThanOrEqual(1.8)
  })
})

describe('resolveTypography', () => {
  it('uses the defaults for a book without overrides', () => {
    expect(resolveTypography({})).toEqual(DEFAULT_TYPOGRAPHY)
    expect(resolveTypography(undefined)).toEqual(DEFAULT_TYPOGRAPHY)
  })

  it('overrides only the fields the book sets', () => {
    expect(resolveTypography({ typography: { lineHeight: 1.5 } })).toEqual({
      lineHeight: 1.5,
      paragraphSpacing: DEFAULT_TYPOGRAPHY.paragraphSpacing,
    })
  })
})

describe('hasTypographyOverrides', () => {
  it('is false when nothing differs from the defaults', () => {
    expect(hasTypographyOverrides({})).toBe(false)
    expect(hasTypographyOverrides({ typography: { lineHeight: DEFAULT_TYPOGRAPHY.lineHeight } })).toBe(false)
  })

  it('is true when a field differs', () => {
    expect(hasTypographyOverrides({ typography: { paragraphSpacing: 1 } })).toBe(true)
  })
})

describe('stepFrom', () => {
  it('moves one step up or down', () => {
    expect(stepFrom(LINE_HEIGHT_STEPS, 1.6, 1)).toBe(1.8)
    expect(stepFrom(LINE_HEIGHT_STEPS, 1.6, -1)).toBe(1.5)
  })

  it('stays within the range', () => {
    expect(stepFrom(PARAGRAPH_SPACING_STEPS, 0, -1)).toBe(0)
    expect(stepFrom(PARAGRAPH_SPACING_STEPS, 2, 1)).toBe(2)
  })

  it('starts from the nearest step when the value is off-grid', () => {
    expect(stepFrom(LINE_HEIGHT_STEPS, 1.75, 1)).toBe(2)
  })
})
