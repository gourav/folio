import literata from '@fontsource-variable/literata/index.css?inline'
import literataItalic from '@fontsource-variable/literata/wght-italic.css?inline'
import openSans from '@fontsource-variable/open-sans/index.css?inline'
import openSansItalic from '@fontsource-variable/open-sans/wght-italic.css?inline'
import bitterBold from '../assets/fonts/Bitter-Bold.otf?url'
import bitterBoldItalic from '../assets/fonts/Bitter-BoldItalic.otf?url'
import bitterItalic from '../assets/fonts/Bitter-Italic.otf?url'
import bitterRegular from '../assets/fonts/Bitter-Regular.otf?url'

const FONTSOURCE = [literata, literataItalic, openSans, openSansItalic].join('\n')

const BITTER_FACES = [
  { url: bitterRegular, weight: 400, style: 'normal' },
  { url: bitterItalic, weight: 400, style: 'italic' },
  { url: bitterBold, weight: 700, style: 'normal' },
  { url: bitterBoldItalic, weight: 700, style: 'italic' },
]

/**
 * @font-face rules for the bundled reader fonts. Each section is rendered in
 * its own iframe (a blob: document), which does not inherit the app's fonts
 * and cannot resolve root-relative URLs, so URLs are made absolute.
 */
export function fontFaceCss(origin: string = location.origin): string {
  const absolute = (path: string) => (path.startsWith('/') ? `${origin}${path}` : path)
  const bitter = BITTER_FACES.map(
    ({ url, weight, style }) =>
      `@font-face { font-family: 'Bitter'; font-style: ${style}; font-weight: ${weight}; ` +
      `font-display: swap; src: url(${absolute(url)}) format('opentype'); }`,
  ).join('\n')
  const fontsource = FONTSOURCE.replace(
    /url\((\/[^)]*)\)/g,
    (_, path: string) => `url(${origin}${path})`,
  )
  return `${fontsource}\n${bitter}\n`
}
