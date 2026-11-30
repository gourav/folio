import type { FontId, Settings, ThemeId, Typography } from '../db/types'

export interface Theme {
  label: string
  bg: string
  fg: string
  link: string
  /** Highlight fill; opacity is per theme so it stays readable. */
  highlight: { color: string; opacity: number }
  /** Muted text for UI chrome (header, footer). */
  muted: string
}

/** Colors sampled from the Kindle web reader. */
export const THEMES: Record<ThemeId, Theme> = {
  white: {
    label: 'White',
    bg: '#ffffff',
    fg: '#000000',
    link: '#0b5cad',
    highlight: { color: '#ffd600', opacity: 0.35 },
    muted: '#5f6368',
  },
  green: {
    label: 'Green',
    bg: '#c3e6cd',
    fg: '#2f3c37',
    link: '#0b5a3a',
    highlight: { color: '#ffd600', opacity: 0.45 },
    muted: '#51645b',
  },
  sepia: {
    label: 'Sepia',
    bg: '#e6ddc5',
    fg: '#4f3527',
    link: '#7a3b12',
    highlight: { color: '#ffd600', opacity: 0.45 },
    muted: '#7d6a58',
  },
  black: {
    label: 'Black',
    bg: '#000000',
    fg: '#bebebe',
    link: '#7fb2ff',
    highlight: { color: '#ffd600', opacity: 0.40 },
    muted: '#8a8a8a',
  },
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[]

export const FONTS: Record<FontId, { label: string; family: string }> = {
  bitter: {
    label: 'Bitter',
    family: "'Bitter', Georgia, 'Times New Roman', serif",
  },
  serif: {
    label: 'Literata',
    family: "'Literata Variable', Georgia, 'Times New Roman', serif",
  },
  sans: {
    label: 'Sans',
    family: "'Open Sans Variable', 'Helvetica Neue', Arial, sans-serif",
  },
}

export const FONT_IDS = Object.keys(FONTS) as FontId[]

/** Body text sizes in px. `Settings.sizeStep` indexes into this. */
export const SIZE_STEPS = [14, 16, 18, 20, 22, 24, 28, 32]

export function clampSizeStep(step: number): number {
  return Math.min(SIZE_STEPS.length - 1, Math.max(0, Math.round(step)))
}

/** Tailwind green-400 and the quote-mark green from the user's Mahesh reader. */
const BLOCKQUOTE_ACCENT = '#4ade80'
const QUOTE_MARK = '#78c0a8'

/**
 * The one stylesheet injected into every section. Publisher CSS is removed
 * before this applies (see sanitize.ts), so these rules only have to supply
 * Kindle-like defaults and enforce theme, font family and size.
 */
export function buildReaderCss(
  settings: Pick<Settings, 'themeId' | 'fontId' | 'sizeStep'> & Typography,
): string {
  const theme = THEMES[settings.themeId]
  const font = FONTS[settings.fontId].family
  const size = SIZE_STEPS[clampSizeStep(settings.sizeStep)]

  return `
html {
  background: ${theme.bg} !important;
  color: ${theme.fg} !important;
}
body {
  background: ${theme.bg} !important;
  color: ${theme.fg} !important;
  font-family: ${font} !important;
  font-size: ${size}px !important;
  line-height: ${settings.lineHeight} !important;
  text-align: justify;
  hyphens: auto;
  -webkit-hyphens: auto;
  overflow-wrap: break-word;
}
body, body * { color: inherit; }
body :not(pre):not(code):not(kbd):not(samp):not(tt) { font-family: inherit; }
a, a * { color: ${theme.link} !important; }
::selection { background: color-mix(in srgb, ${theme.highlight.color} ${Math.round(theme.highlight.opacity * 100)}%, transparent); }

/* Prose preset from the user's Mahesh reader: indented paragraphs with a small top gap. */
p { margin: ${settings.paragraphSpacing}em 0 0; text-indent: 2em; }
h1 + p, h2 + p, h3 + p, h4 + p, h5 + p, h6 + p,
blockquote > p:first-child, li > p, td > p, th > p, figcaption > p { text-indent: 0; }

h1, h2, h3, h4, h5, h6 {
  font-size: 1em;
  font-weight: 700;
  line-height: 1.3;
  text-align: left;
  text-indent: 0;
  text-transform: capitalize;
  margin: 1.4em 0 0.6em;
  break-after: avoid;
}
h1 { font-size: 1.5em; }
h2 { font-size: 1.25em; }

a, a * { font-weight: 700; }

/* Blockquote as in the user's Mahesh reader: padded box, 8px green left border,
   and a large quote mark floating in the top-left corner (it takes no space). */
blockquote {
  position: relative;
  margin: 1.2em 0;
  padding: 1rem;
  border-left: 8px solid ${BLOCKQUOTE_ACCENT};
  border-radius: 0.5rem;
  background: color-mix(in srgb, ${theme.fg} 7%, ${theme.bg});
}
blockquote::before {
  content: '\\201C';
  position: absolute;
  top: -10px;
  left: 10px;
  color: ${QUOTE_MARK};
  font-family: Arial, 'Liberation Sans', sans-serif;
  font-size: 4em;
  line-height: 1;
  text-indent: 0;
}
ul, ol { margin: 0.8em 0; padding-left: 2em; }
li { text-indent: 0; }
hr { border: 0; border-top: 1px solid currentColor; opacity: 0.3; margin: 1.5em 0; }

img, svg, video { max-width: 100%; height: auto; }
img { display: block; margin: 1em auto; filter: drop-shadow(0 4px 3px rgb(0 0 0 / 0.2)); }
figure { margin: 1em 0; text-align: center; }
figcaption { font-size: 0.875em; opacity: 0.7; text-align: center; text-indent: 0; }

pre, code, kbd, samp, tt { font-family: ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace; font-size: 0.85em; }
pre { white-space: pre-wrap; text-align: left; margin: 1em 0; line-height: 1.5; text-indent: 0; }

table { border-collapse: collapse; max-width: 100%; margin: 1em 0; }
th, td { border: 1px solid currentColor; padding: 0.3em 0.6em; text-align: left; text-indent: 0; }
`
}
