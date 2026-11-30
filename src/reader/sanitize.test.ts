import { describe, expect, it } from 'vitest'
import { installSanitizer, sanitizeMarkup } from './sanitize'

const XHTML = 'application/xhtml+xml'

describe('sanitizeMarkup', () => {
  it('empties inline <style> and drops stylesheet links', () => {
    const out = sanitizeMarkup(
      page(
        '<link rel="stylesheet" href="a.css"/><style>p{color:red}</style>',
        '<p>x</p>',
      ),
      XHTML,
    )

    expect(out).not.toContain('color:red')
    expect(out).not.toContain('a.css')
    expect(out).not.toContain('stylesheet')
  })

  it('removes style attributes and legacy presentational attributes', () => {
    const out = sanitizeMarkup(
      page(
        '',
        '<p style="color:red">a</p><font color="red" face="Arial" size="5">b</font>' +
          '<table bgcolor="#eee"><tr><td>c</td></tr></table>',
      ),
      XHTML,
    )

    expect(out).not.toMatch(/style=|color=|face=|size=|bgcolor=/)
  })

  it('keeps structural attributes such as class, id, href and image dimensions', () => {
    const out = sanitizeMarkup(
      page('', '<p class="note" id="n1">a</p><a href="b.xhtml#x">b</a><img src="i.png" width="10" alt="i"/>'),
      XHTML,
    )

    expect(out).toContain('class="note"')
    expect(out).toContain('id="n1"')
    expect(out).toContain('href="b.xhtml#x"')
    expect(out).toContain('width="10"')
  })

  it('neutralizes scripts, event handlers and javascript: URLs', () => {
    const out = sanitizeMarkup(
      page(
        '<script src="evil.js"></script>',
        '<script>alert(1)</script><p onclick="x()">a</p><a href=" javascript:alert(1)">b</a>',
      ),
      XHTML,
    )

    expect(out).not.toContain('alert(1)')
    expect(out).not.toContain('evil.js')
    expect(out).not.toContain('onclick')
    expect(out).not.toContain('javascript:')
  })

  it('removes the source of embedded frames and objects', () => {
    const out = sanitizeMarkup(
      page('', '<iframe src="http://x.test"></iframe><object data="x.swf"></object>'),
      XHTML,
    )

    expect(out).not.toContain('x.test')
    expect(out).not.toContain('x.swf')
  })

  it('keeps the element tree identical so saved locations stay valid', () => {
    const markup = page(
      '<style>p{}</style>',
      '<div style="x"><script>1</script><p>a</p><style>b{}</style><font color="red">c</font></div>',
    )

    const before = elementNames(new DOMParser().parseFromString(markup, XHTML))
    const after = elementNames(
      new DOMParser().parseFromString(sanitizeMarkup(markup, XHTML), XHTML),
    )

    expect(after).toEqual(before)
  })

  it('handles HTML (non-XHTML) sections', () => {
    const out = sanitizeMarkup(
      '<html><head><style>p{color:red}</style></head><body><p style="color:red" onclick="x()">a</p></body></html>',
      'text/html',
    )

    expect(out).not.toMatch(/color:red|onclick|style=/)
    expect(out).toContain('<p>a</p>')
  })

  it('returns malformed XHTML unchanged for foliate to handle', () => {
    const broken = '<html xmlns="http://www.w3.org/1999/xhtml"><body><p>unclosed</body>'

    expect(sanitizeMarkup(broken, XHTML)).toBe(broken)
  })
})

describe('installSanitizer', () => {
  it('blocks script and CSS resources from loading', () => {
    const target = new EventTarget()
    installSanitizer(target)

    expect(load(target, { type: 'application/javascript', isScript: true }).allow).toBe(false)
    expect(load(target, { type: 'text/css', isScript: false }).allow).toBe(false)
    expect(load(target, { type: 'image/png', isScript: false }).allow).toBe(true)
    expect(load(target, { type: XHTML, isScript: false }).allow).toBe(true)
  })

  it('sanitizes XHTML data and blanks CSS data', async () => {
    const target = new EventTarget()
    installSanitizer(target)

    const html = data(target, XHTML, page('', '<p style="color:red">a</p>'))
    const css = data(target, 'text/css', 'p{color:red}')

    expect(await html.data).not.toContain('color:red')
    expect(css.data).toBe('')
  })

  it('leaves binary data such as images untouched', async () => {
    const target = new EventTarget()
    installSanitizer(target)
    const blob = new Blob(['x'])

    expect(data(target, 'image/png', blob).data).toBe(blob)
  })
})

function page(head: string, body: string): string {
  return (
    '<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml">' +
    `<head><title>t</title>${head}</head><body>${body}</body></html>`
  )
}

function elementNames(doc: Document): string[] {
  return Array.from(doc.querySelectorAll('*'), (el) => el.localName)
}

function load(target: EventTarget, init: { type: string; isScript: boolean }) {
  const detail = { ...init, allow: true }
  target.dispatchEvent(new CustomEvent('load', { detail }))
  return detail
}

function data(target: EventTarget, type: string, payload: string | Blob) {
  const detail: { type: string; data: string | Blob | Promise<string | Blob> } = {
    type,
    data: payload,
  }
  target.dispatchEvent(new CustomEvent('data', { detail }))
  return detail
}
