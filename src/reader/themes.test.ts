import { describe, expect, it } from 'vitest'
import { buildReaderCss, clampSizeStep, FONTS, SIZE_STEPS, THEMES } from './themes'

describe('buildReaderCss', () => {
  it('enforces theme colors, font family and size with !important', () => {
    const css = buildReaderCss({ themeId: 'sepia', fontId: 'sans', sizeStep: 2 })

    expect(css).toContain(`background: ${THEMES.sepia.bg} !important`)
    expect(css).toContain(`color: ${THEMES.sepia.fg} !important`)
    expect(css).toContain(`font-family: ${FONTS.sans.family} !important`)
    expect(css).toContain(`font-size: ${SIZE_STEPS[2]}px !important`)
  })

  it('clamps an out-of-range size step', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'serif', sizeStep: 99 })

    expect(css).toContain(`font-size: ${SIZE_STEPS.at(-1)}px !important`)
  })
})

describe('clampSizeStep', () => {
  it('keeps steps within range', () => {
    expect(clampSizeStep(-3)).toBe(0)
    expect(clampSizeStep(2)).toBe(2)
    expect(clampSizeStep(100)).toBe(SIZE_STEPS.length - 1)
  })
})
