/**
 * Neutralises everything in an (X)HTML section that could override Folio's
 * theme or run code. It runs on the markup string BEFORE foliate loads it
 * into the iframe, so publisher styles never render (no flash) and publisher
 * scripts never execute.
 *
 * Design rule: never add or remove elements. Elements are emptied or have
 * attributes dropped instead. Saved highlight/position locations (CFIs) are
 * computed from the rendered DOM, so keeping the element tree identical makes
 * them independent of this function's details.
 */

const PRESENTATIONAL_ATTRIBUTES = [
  'style',
  'color',
  'face',
  'bgcolor',
  'background',
  'text',
  'link',
  'vlink',
  'alink',
]

/** Elements that load or run foreign content. */
const EMBEDDING_ELEMENTS = 'iframe, object, embed, applet'

export function neutralizeDocument(doc: Document): void {
  // Publisher CSS: stylesheets, inline <style>, and xml-stylesheet instructions.
  for (const link of doc.querySelectorAll('link')) {
    link.removeAttribute('href')
    link.removeAttribute('rel')
  }
  for (const style of doc.querySelectorAll('style')) style.textContent = ''
  for (const node of Array.from(doc.childNodes)) {
    if (node.nodeType === Node.PROCESSING_INSTRUCTION_NODE) {
      node.parentNode?.removeChild(node)
    }
  }

  // Scripts and anything that can carry one.
  for (const script of doc.querySelectorAll('script')) {
    script.textContent = ''
    script.removeAttribute('src')
    script.removeAttribute('type')
  }
  for (const el of doc.querySelectorAll(EMBEDDING_ELEMENTS)) {
    for (const attr of ['src', 'data', 'srcdoc', 'code', 'archive']) {
      el.removeAttribute(attr)
    }
  }

  for (const el of doc.querySelectorAll('*')) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (name.startsWith('on')) el.removeAttribute(attr.name)
      else if (PRESENTATIONAL_ATTRIBUTES.includes(name)) el.removeAttribute(attr.name)
      else if (name === 'size' && /^(font|basefont|hr)$/i.test(el.localName)) {
        el.removeAttribute(attr.name)
      } else if (/^(href|xlink:href|src|action)$/.test(name) && isScriptUrl(attr.value)) {
        el.removeAttribute(attr.name)
      }
    }
  }
}

/** Parses, neutralizes and re-serializes a section. */
export function sanitizeMarkup(markup: string, mediaType: string): string {
  const isXml = /xml/.test(mediaType)
  const type = isXml ? 'application/xhtml+xml' : 'text/html'
  const doc = new DOMParser().parseFromString(markup, type)
  // Leave malformed XHTML to foliate's own fallback handling.
  if (isXml && doc.querySelector('parsererror')) return markup
  neutralizeDocument(doc)
  return isXml
    ? new XMLSerializer().serializeToString(doc)
    : `<!DOCTYPE html>${doc.documentElement.outerHTML}`
}

function isScriptUrl(value: string): boolean {
  // Browsers ignore leading whitespace and control characters in URL schemes.
  // eslint-disable-next-line no-control-regex
  return /^[\u0000- ]*javascript:/i.test(value)
}

interface LoadDetail {
  type: string
  isScript: boolean
  allow: boolean
}

interface DataDetail {
  type: string
  data: string | Blob | Promise<string | Blob>
}

/** Subset of foliate's EPUB `transformTarget` that we hook into. */
export function installSanitizer(target: EventTarget): void {
  target.addEventListener('load', (event) => {
    const detail = (event as CustomEvent<LoadDetail>).detail
    if (detail.isScript || /css/i.test(detail.type)) detail.allow = false
  })

  target.addEventListener('data', (event) => {
    const detail = (event as CustomEvent<DataDetail>).detail
    if (/css/i.test(detail.type)) {
      detail.data = ''
    } else if (/^(application\/xhtml\+xml|text\/html)$/i.test(detail.type)) {
      const original = detail.data
      detail.data = Promise.resolve(original).then((data) =>
        typeof data === 'string' ? sanitizeMarkup(data, detail.type) : data,
      )
    }
  })
}
