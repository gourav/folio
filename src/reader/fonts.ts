import literata from '@fontsource-variable/literata/index.css?inline'
import literataItalic from '@fontsource-variable/literata/wght-italic.css?inline'
import openSans from '@fontsource-variable/open-sans/index.css?inline'
import openSansItalic from '@fontsource-variable/open-sans/wght-italic.css?inline'

const SOURCES = [literata, literataItalic, openSans, openSansItalic].join('\n')

/**
 * @font-face rules for the bundled reader fonts. Each section is rendered in
 * its own iframe (a blob: document), which does not inherit the app's fonts
 * and cannot resolve root-relative URLs, so URLs are made absolute.
 */
export function fontFaceCss(origin: string = location.origin): string {
  return SOURCES.replace(/url\((\/[^)]*)\)/g, (_, path: string) => `url(${origin}${path})`)
}
