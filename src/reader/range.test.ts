import { describe, expect, it } from 'vitest'
import { normalizeToText } from './range'

describe('normalizeToText', () => {
  it('turns a whole-element selection into text boundaries', () => {
    const doc = html('<p id="a">Hello world</p>')
    const range = doc.createRange()
    range.selectNodeContents(doc.getElementById('a')!)

    const result = normalizeToText(range)

    expect(result.startContainer.nodeType).toBe(Node.TEXT_NODE)
    expect(result.startOffset).toBe(0)
    expect(result.endContainer).toBe(result.startContainer)
    expect(result.endOffset).toBe('Hello world'.length)
    expect(result.toString()).toBe('Hello world')
  })

  it('pulls a triple-click style end (start of the next paragraph) back to the end of the text', () => {
    const doc = html('<p id="a">First</p><p id="b">Second</p>')
    const range = doc.createRange()
    range.setStart(doc.getElementById('a')!.firstChild!, 0)
    range.setEnd(doc.getElementById('b')!, 0)

    expect(normalizeToText(range).toString()).toBe('First')
  })

  it('keeps precise offsets inside text nodes', () => {
    const doc = html('<p id="a">Hello world</p>')
    const text = doc.getElementById('a')!.firstChild!
    const range = doc.createRange()
    range.setStart(text, 2)
    range.setEnd(text, 7)

    const result = normalizeToText(range)

    expect(result.startOffset).toBe(2)
    expect(result.endOffset).toBe(7)
  })

  it('keeps partial offsets at both ends of a multi-paragraph selection', () => {
    const doc = html('<p id="a">First one</p>\n  <p id="b">Second two</p>')
    const range = doc.createRange()
    range.setStart(doc.getElementById('a')!.firstChild!, 6)
    range.setEnd(doc.getElementById('b')!.firstChild!, 6)

    expect(normalizeToText(range).toString()).toBe('one\n  Second')
  })

  it('ignores whitespace-only text between elements', () => {
    const doc = html('<div id="d">\n  <p>One</p>\n  <p>Two</p>\n</div>')
    const range = doc.createRange()
    range.selectNodeContents(doc.getElementById('d')!)

    const result = normalizeToText(range)

    expect(result.startContainer.textContent).toBe('One')
    expect(result.endContainer.textContent).toBe('Two')
  })

  it('returns the original range when there is no text', () => {
    const doc = html('<div id="d"><img alt="" /></div>')
    const range = doc.createRange()
    range.selectNodeContents(doc.getElementById('d')!)

    expect(normalizeToText(range)).toBe(range)
  })
})

function html(body: string): Document {
  return new DOMParser().parseFromString(`<html><body>${body}</body></html>`, 'text/html')
}
