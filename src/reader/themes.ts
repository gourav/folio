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
  /** Shadow tone under the top bar; light on Black, where a dark one would vanish. */
  shadow: string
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
    shadow: 'rgb(0 0 0 / 0.18)',
  },
  green: {
    label: 'Green',
    bg: '#c3e6cd',
    fg: '#2f3c37',
    link: '#0b5a3a',
    highlight: { color: '#ffd600', opacity: 0.45 },
    muted: '#51645b',
    shadow: 'rgb(20 50 30 / 0.24)',
  },
  sepia: {
    label: 'Sepia',
    bg: '#e6ddc5',
    fg: '#4f3527',
    link: '#7a3b12',
    highlight: { color: '#ffd600', opacity: 0.45 },
    muted: '#7d6a58',
    shadow: 'rgb(60 40 20 / 0.24)',
  },
  black: {
    label: 'Black',
    bg: '#000000',
    fg: '#bebebe',
    link: '#7fb2ff',
    highlight: { color: '#ffd600', opacity: 0.40 },
    muted: '#8a8a8a',
    shadow: 'rgb(255 255 255 / 0.10)',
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

/** Code font preference order, then generic fallbacks. Installed fonts only; none are bundled. */
export const MONO_FAMILY =
  "Menlo, 'Hack Nerd Font', 'Hack Nerd Font Mono', Hack, Monaco, MonoLisa, 'JetBrains Mono', ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace"

export const FONT_IDS = Object.keys(FONTS) as FontId[]

/** Body text sizes in px. `Settings.sizeStep` indexes into this. */
export const SIZE_STEPS = [14, 16, 18, 20, 22, 24, 28, 32]

export function clampSizeStep(step: number): number {
  return Math.min(SIZE_STEPS.length - 1, Math.max(0, Math.round(step)))
}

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

/* Classic book typesetting: indented paragraphs, no gap between them by default
   (both adjustable per book), and no indent after a heading, rule or block.
   Deliberately not a :first-child rule: many books wrap every paragraph in its own
   div, which would make every paragraph a first child and remove all indents. */
p { margin: ${settings.paragraphSpacing}em 0 0; text-indent: 1.5em; }
h1 + p, h2 + p, h3 + p, h4 + p, h5 + p, h6 + p, hr + p, figure + p, blockquote + p,
ul + p, ol + p, pre + p, table + p,
blockquote p, li > p, td > p, th > p, figcaption > p { text-indent: 0; }

h1, h2, h3, h4, h5, h6 {
  font-weight: 700;
  line-height: 1.25;
  text-align: left;
  text-indent: 0;
  margin: 1.8em 0 0.7em;
  break-after: avoid;
}
h1 { font-size: 1.7em; }
h2 { font-size: 1.4em; }
h3 { font-size: 1.2em; }
h4 { font-size: 1.05em; }
h5, h6 { font-size: 1em; }
h1:first-child, h2:first-child, h3:first-child { margin-top: 0; }

a { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.18em; }

/* Blockquote: no box, just a slim rule in a muted tint of the page's own text
   color (so it suits every theme), italic text and a quiet citation line. */
blockquote {
  margin: 1.4em 0;
  padding: 0.1em 0 0.1em 1.2em;
  border-left: 2px solid color-mix(in srgb, ${theme.fg} 35%, transparent);
  font-style: italic;
}
blockquote cite, blockquote footer {
  display: block;
  margin-top: 0.6em;
  font-size: 0.85em;
  font-style: normal;
  opacity: 0.75;
}

ul, ol { margin: 0.9em 0; padding-left: 1.8em; }
li { margin: 0.25em 0; text-indent: 0; }
hr { width: 3rem; margin: 2em auto; border: 0; border-top: 1px solid currentColor; opacity: 0.35; }

img, svg, video { max-width: 100%; height: auto; }
/* Only stand-alone images become blocks; inline images stay in their sentence. */
figure img, p > img:only-child, div > img:only-child { display: block; margin: 1em auto; }
figure { margin: 1.2em 0; text-align: center; }
figcaption { margin-top: 0.5em; font-size: 0.85em; opacity: 0.75; text-align: center; text-indent: 0; }

pre, code, kbd, samp, tt { font-family: ${MONO_FAMILY}; font-size: 0.85em; }
code { padding: 0.1em 0.3em; border-radius: 4px; background: color-mix(in srgb, ${theme.fg} 9%, transparent); }
pre {
  margin: 1.1em 0;
  padding: 0.8em 1em;
  border-radius: 6px;
  background: color-mix(in srgb, ${theme.fg} 7%, transparent);
  line-height: 1.5;
  text-align: left;
  text-indent: 0;
  white-space: pre-wrap;
}
pre code { padding: 0; background: none; }

table { border-collapse: collapse; max-width: 100%; margin: 1.1em 0; }
th, td { padding: 0.4em 0.7em; border-bottom: 1px solid color-mix(in srgb, ${theme.fg} 25%, transparent); text-align: left; text-indent: 0; }
th { font-weight: 700; }

/* Keep these in one piece when they fit. Code and list items may still split: a half-empty
   column reads worse than a code block continuing on the next one. */
table, figure, blockquote { break-inside: avoid; }
`
}
