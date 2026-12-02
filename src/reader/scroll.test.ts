import { describe, expect, it } from 'vitest'
import { atChapterBottom, LINE_SCROLL, scrollDistance } from './scroll'

const position = (start: number) => ({ start, end: start + 500, viewSize: 2000 })

describe('atChapterBottom', () => {
  it('is true only once the end of the chapter is in view', () => {
    expect(atChapterBottom(position(750))).toBe(false)
    expect(atChapterBottom(position(1499))).toBe(true)
  })
})

describe('scrollDistance', () => {
  it('moves a full step in the middle of a chapter', () => {
    expect(scrollDistance(position(750), 1)).toBe(LINE_SCROLL)
    expect(scrollDistance(position(750), -1)).toBe(LINE_SCROLL)
  })

  it('stops at either end of the chapter', () => {
    expect(scrollDistance(position(30), -1)).toBe(30)
    expect(scrollDistance(position(0), -1)).toBe(0)
    expect(scrollDistance(position(1480), 1)).toBe(20)
    expect(scrollDistance(position(1500), 1)).toBe(0)
  })
})
