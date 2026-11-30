import { describe, expect, it } from 'vitest'
import { buildActivity, heatLevel, longestStreak } from './activity'

const today = new Date(2026, 11, 1, 15, 0) // Tue, Dec 1 2026
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime()

describe('buildActivity', () => {
  it('starts on a Sunday and ends today', () => {
    const { weeks } = buildActivity([], [], today)

    expect(weeks[0]![0]!.day).toBe('2025-11-30')
    const last = weeks[weeks.length - 1]!
    expect(last.filter(Boolean).at(-1)!.day).toBe('2026-12-01')
    expect(last[3]).toBeNull() // Wednesday onward has not happened yet
  })

  it('combines page turns with highlights for the same day', () => {
    const { weeks } = buildActivity(
      [{ day: '2026-11-30', turns: 4 }],
      [{ createdAt: at(2026, 11, 30) }, { createdAt: at(2026, 11, 30) }],
      today,
    )

    const cell = weeks.flat().find((c) => c?.day === '2026-11-30')!
    expect(cell).toMatchObject({ turns: 4, highlights: 2, level: 2 })
  })

  it('counts active days and the longest streak', () => {
    const activity = buildActivity(
      [
        { day: '2026-11-10', turns: 3 },
        { day: '2026-11-11', turns: 3 },
        { day: '2026-11-12', turns: 3 },
        { day: '2026-11-20', turns: 3 },
      ],
      [],
      today,
    )

    expect(activity.activeDays).toBe(4)
    expect(activity.longestStreak).toBe(3)
  })

  it('labels a column with the month it starts', () => {
    const { months } = buildActivity([], [], today)

    expect(months.some((m) => m.label === 'Dec')).toBe(true)
  })
})

describe('heatLevel', () => {
  it('steps from empty to busy', () => {
    expect([0, 1, 11, 31, 81].map(heatLevel)).toEqual([0, 1, 2, 3, 4])
  })
})

describe('longestStreak', () => {
  it('is 0 without days and survives month boundaries', () => {
    expect(longestStreak([])).toBe(0)
    expect(longestStreak(['2026-01-31', '2026-02-01', '2026-02-02'])).toBe(3)
  })
})
