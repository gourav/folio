import { describe, expect, it } from 'vitest'
import { WheelGate } from './wheel'

describe('WheelGate', () => {
  it('scrolling down turns to the next page, up to the previous', () => {
    const gate = new WheelGate()

    expect(gate.decide(0, 100, 1000)).toBe('next')
    expect(gate.decide(0, -100, 2000)).toBe('prev')
  })

  it('turns one page per gesture: a quick second notch inside the cooldown is ignored', () => {
    const gate = new WheelGate()

    expect(gate.decide(0, 100, 1000)).toBe('next')
    expect(gate.decide(0, 100, 1200)).toBe(null)
  })

  it('turns again once the cooldown has passed', () => {
    const gate = new WheelGate()

    expect(gate.decide(0, 100, 1000)).toBe('next')
    expect(gate.decide(0, 100, 1400)).toBe('next')
  })

  it('ignores the decaying tail of a trackpad flick', () => {
    const gate = new WheelGate()

    expect(gate.decide(0, 120, 1000)).toBe('next')
    const tail = [90, 70, 50, 35, 20, 10, 5].map((delta, i) => gate.decide(0, delta, 1000 + 16 * (i + 1)))
    // Every event is under 100 ms from the last and smaller than it, so all are momentum.
    expect(tail.every((action) => action === null)).toBe(true)
  })

  it('keeps ignoring a long momentum stream even after the cooldown has passed', () => {
    const gate = new WheelGate()
    gate.decide(0, 120, 0)

    let turns = 0
    for (let t = 16, delta = 100; t < 2000; t += 16, delta = Math.max(3, delta - 1)) {
      if (gate.decide(0, delta, t) !== null) turns++
    }

    expect(turns).toBe(0)
  })

  it('ignores horizontal swipes and tiny noise', () => {
    const gate = new WheelGate()

    expect(gate.decide(80, 20, 1000)).toBe(null)
    expect(gate.decide(0, 1, 2000)).toBe(null)
  })
})
