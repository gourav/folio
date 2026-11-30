import { describe, expect, it } from 'vitest'
import { buildReaderCss, clampSizeStep, FONTS, MONO_FAMILY, SIZE_STEPS, THEMES } from './themes'

describe('buildReaderCss', () => {
  it('enforces theme colors, font family and size with !important', () => {
    const css = buildReaderCss({ themeId: 'sepia', fontId: 'sans', sizeStep: 2, ...TYPOGRAPHY })

    expect(css).toContain(`background: ${THEMES.sepia.bg} !important`)
    expect(css).toContain(`color: ${THEMES.sepia.fg} !important`)
    expect(css).toContain(`font-family: ${FONTS.sans.family} !important`)
    expect(css).toContain(`font-size: ${SIZE_STEPS[2]}px !important`)
  })

  it('applies the line height and paragraph spacing it is given', () => {
    const css = buildReaderCss({
      themeId: 'white',
      fontId: 'serif',
      sizeStep: 3,
      lineHeight: 1.4,
      paragraphSpacing: 1.25,
    })

    expect(css).toContain('line-height: 1.4 !important')
    expect(css).toContain('p { margin: 1.25em 0 0;')
  })

  it('styles blockquotes as an italic passage with a slim rule in a tint of the text color', () => {
    const css = buildReaderCss({ themeId: 'sepia', fontId: 'bitter', sizeStep: 3, ...TYPOGRAPHY })

    expect(css).toContain(`border-left: 2px solid color-mix(in srgb, ${THEMES.sepia.fg} 35%, transparent)`)
    expect(css).toMatch(/blockquote \{[^}]*font-style: italic/s)
  })

  it('draws blockquotes without a box, colored border or quote-mark decoration', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'bitter', sizeStep: 3, ...TYPOGRAPHY })

    expect(css).not.toContain('blockquote::before')
    expect(css).not.toContain('#4ade80')
    expect(css).not.toMatch(/blockquote \{[^}]*background/s)
  })

  it('keeps the book\'s own heading capitalization, link weight and image look', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'bitter', sizeStep: 3, ...TYPOGRAPHY })

    expect(css).not.toContain('text-transform')
    expect(css).not.toContain('drop-shadow')
    expect(css).not.toMatch(/\ba(, a \*)? \{[^}]*font-weight/)
  })

  it('only turns stand-alone images into blocks, so inline images stay in their sentence', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'bitter', sizeStep: 3, ...TYPOGRAPHY })

    expect(css).not.toMatch(/\nimg \{[^}]*display: block/)
    expect(css).toContain('figure img, p > img:only-child, div > img:only-child { display: block;')
  })

  it('keeps tables, figures and quotes whole, but lets long code and lists flow', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'bitter', sizeStep: 3, ...TYPOGRAPHY })

    expect(css).toContain('table, figure, blockquote { break-inside: avoid; }')
    expect(css).not.toMatch(/\b(pre|li)\b[^{}]*\{[^}]*break-inside/)
  })

  it('sets code in Menlo, Hack (Nerd Font), Monaco, MonoLisa, JetBrains Mono, then the generic defaults', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'bitter', sizeStep: 3, ...TYPOGRAPHY })

    expect(css).toContain(`pre, code, kbd, samp, tt { font-family: ${MONO_FAMILY};`)
    const order = ['Menlo', "'Hack Nerd Font'", 'Hack,', 'Monaco', 'MonoLisa', "'JetBrains Mono'", 'ui-monospace', 'monospace']
    const positions = order.map((name) => MONO_FAMILY.indexOf(name))
    expect(positions.every((p) => p >= 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  })

  it('does not drop paragraph indents based on :first-child (books wrap each paragraph in a div)', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'bitter', sizeStep: 3, ...TYPOGRAPHY })

    expect(css).not.toMatch(/p:first-child[^{]*\{[^}]*text-indent/)
  })

  it('clamps an out-of-range size step', () => {
    const css = buildReaderCss({ themeId: 'white', fontId: 'serif', sizeStep: 99, ...TYPOGRAPHY })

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

const TYPOGRAPHY = { lineHeight: 2, paragraphSpacing: 0.5 }
