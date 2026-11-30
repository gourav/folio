import { describe, expect, it } from 'vitest'
import { chromeZone, HOT_ZONE } from './immersive'

describe('chromeZone', () => {
  it('shows the top bar near the top edge', () => {
    expect(chromeZone(0, 800)).toBe('top')
    expect(chromeZone(HOT_ZONE, 800)).toBe('top')
  })

  it('shows the bottom bar near the bottom edge', () => {
    expect(chromeZone(799, 800)).toBe('bottom')
    expect(chromeZone(800 - HOT_ZONE, 800)).toBe('bottom')
  })

  it('shows neither bar in the middle', () => {
    expect(chromeZone(HOT_ZONE + 1, 800)).toBe(null)
    expect(chromeZone(400, 800)).toBe(null)
  })

  it('moving to one edge never brings back the other bar', () => {
    expect(chromeZone(10, 800)).not.toBe('bottom')
    expect(chromeZone(790, 800)).not.toBe('top')
  })
})
