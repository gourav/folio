import { localDay } from '../lib/day'
import type { Highlight, ReadingDay } from '../db/types'

/** A highlight takes effort, so it weighs more than one page turn. */
const HIGHLIGHT_WEIGHT = 5

export interface HeatCell {
  day: string
  turns: number
  highlights: number
  level: 0 | 1 | 2 | 3 | 4
}

export interface Activity {
  /** Columns are weeks (Sunday first); `null` pads days after today. */
  weeks: (HeatCell | null)[][]
  months: { col: number; label: string }[]
  activeDays: number
  longestStreak: number
}

export function heatLevel(score: number): HeatCell['level'] {
  if (score <= 0) return 0
  if (score <= 10) return 1
  if (score <= 30) return 2
  if (score <= 80) return 3
  return 4
}

function addDays(date: Date, n: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + n)
  return next
}

/** Merges page turns and highlights (which also backfills days before turns were tracked). */
export function buildActivity(
  readingDays: ReadingDay[],
  highlights: Pick<Highlight, 'createdAt'>[],
  today: Date,
): Activity {
  const turns = new Map(readingDays.map((r) => [r.day, r.turns]))
  const marks = new Map<string, number>()
  for (const h of highlights) {
    const day = localDay(h.createdAt)
    marks.set(day, (marks.get(day) ?? 0) + 1)
  }

  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let day = addDays(start, -52 * 7)
  day = addDays(day, -day.getDay()) // back up to Sunday

  const weeks: Activity['weeks'] = []
  const months: Activity['months'] = []
  const activeKeys: string[] = []
  while (day <= start) {
    const cells: (HeatCell | null)[] = []
    for (let i = 0; i < 7; i++) {
      if (day > start) {
        cells.push(null)
      } else {
        const key = localDay(day.getTime())
        const t = turns.get(key) ?? 0
        const h = marks.get(key) ?? 0
        const level = heatLevel(t + h * HIGHLIGHT_WEIGHT)
        if (level > 0) activeKeys.push(key)
        cells.push({ day: key, turns: t, highlights: h, level })
      }
      day = addDays(day, 1)
    }
    const first = cells.find((c) => c?.day.endsWith('-01'))
    if (first || months.length === 0) {
      const label = new Date(`${(first ?? cells[0])!.day}T00:00:00`)
      months.push({ col: weeks.length + 1, label: label.toLocaleString('en', { month: 'short' }) })
    }
    weeks.push(cells)
  }
  return { weeks, months, activeDays: activeKeys.length, longestStreak: longestStreak(activeKeys) }
}

/** Longest run of consecutive calendar days in a sorted list of `YYYY-MM-DD` keys. */
export function longestStreak(sortedDays: string[]): number {
  let best = 0
  let run = 0
  let previous: Date | undefined
  for (const key of sortedDays) {
    const d = new Date(`${key}T00:00:00`)
    run = previous && addDays(previous, 1).getTime() === d.getTime() ? run + 1 : 1
    best = Math.max(best, run)
    previous = d
  }
  return best
}
