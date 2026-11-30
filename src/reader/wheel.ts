export type WheelAction = 'next' | 'prev' | null

const MIN_DELTA = 2

/**
 * Decides when mouse-wheel input should turn a page. Scrolling down is the next
 * page, scrolling up the previous one.
 *
 * Trackpads and free-spinning wheels send a long stream of decaying events for one
 * flick, so a page turns once per gesture: events that arrive in quick succession
 * with a shrinking size are treated as momentum and ignored, and there is a short
 * cooldown after each turn.
 */
export class WheelGate {
  #lastEventAt = -Infinity
  #lastMagnitude = 0
  #lastTurnAt = -Infinity
  #cooldownMs: number
  #momentumGapMs: number

  constructor(cooldownMs = 350, momentumGapMs = 100) {
    this.#cooldownMs = cooldownMs
    this.#momentumGapMs = momentumGapMs
  }

  /** `now` is a millisecond timestamp, e.g. `performance.now()`. */
  decide(deltaX: number, deltaY: number, now: number): WheelAction {
    const magnitude = Math.abs(deltaY)
    // Ignore horizontal swipes and sensor noise.
    if (magnitude < MIN_DELTA || magnitude < Math.abs(deltaX)) return null

    const momentum = now - this.#lastEventAt < this.#momentumGapMs && magnitude <= this.#lastMagnitude
    this.#lastEventAt = now
    this.#lastMagnitude = magnitude
    if (momentum) return null
    if (now - this.#lastTurnAt < this.#cooldownMs) return null

    this.#lastTurnAt = now
    return deltaY > 0 ? 'next' : 'prev'
  }
}
