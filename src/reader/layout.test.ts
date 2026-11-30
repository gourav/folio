import { describe, expect, it } from 'vitest'
import { clampTextWidth, MAX_TEXT_WIDTH, MIN_TEXT_WIDTH, textLayout } from './layout'

describe('textLayout', () => {
  it('makes the text block the requested share of the screen', () => {
    expect(textLayout(1600, 80, 1).width).toBe(1280)
    expect(textLayout(1000, 50, 2).width).toBe(500)
  })

  it('caps each column at half the block for two columns, the whole block for one', () => {
    expect(textLayout(1000, 80, 2).maxInlineSize).toBe(400)
    expect(textLayout(1000, 80, 1).maxInlineSize).toBe(800)
  })

  it('treats an out-of-range percentage as the nearest allowed one', () => {
    expect(textLayout(1000, 5, 1).width).toBe(MIN_TEXT_WIDTH * 10)
    expect(textLayout(1000, 100, 1).width).toBe(MAX_TEXT_WIDTH * 10)
  })
})

describe('clampTextWidth', () => {
  it('snaps to steps and stays in range', () => {
    expect(clampTextWidth(62)).toBe(60)
    expect(clampTextWidth(63)).toBe(65)
    expect(clampTextWidth(0)).toBe(MIN_TEXT_WIDTH)
    expect(clampTextWidth(500)).toBe(MAX_TEXT_WIDTH)
  })
})
