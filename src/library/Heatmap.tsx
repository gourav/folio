import type { Activity } from './activity'

const LEVELS = [0, 1, 2, 3, 4] as const

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function describe(turns: number, highlights: number, day: string): string {
  const date = new Date(`${day}T00:00:00`).toLocaleDateString('en', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  if (turns === 0 && highlights === 0) return `No reading · ${date}`
  const parts = [turns > 0 && plural(turns, 'page turn'), highlights > 0 && plural(highlights, 'highlight')]
  return `${parts.filter(Boolean).join(', ')} · ${date}`
}

export function Heatmap({ activity }: { activity: Activity }) {
  const columns = { gridTemplateColumns: `repeat(${activity.weeks.length}, minmax(0, 1fr))` }
  return (
    <section className="panel" aria-labelledby="rhythm-heading">
      <div className="section-head section-head--tight">
        <h2 id="rhythm-heading">Reading rhythm</h2>
        <p className="panel__note">
          {plural(activity.activeDays, 'active day')} in the last year
          {activity.longestStreak > 1 && ` · longest streak ${activity.longestStreak} days`}
        </p>
      </div>
      <div className="heatmap__scroll">
        <div className="heatmap">
          <div className="heatmap__months" style={columns} aria-hidden="true">
            {/* The label of a month that only just began would run off the right edge. */}
            {activity.months
              .filter((m) => m.col <= activity.weeks.length - 2)
              .map((m) => (
                <span key={m.col} style={{ gridColumnStart: m.col }}>
                  {m.label}
                </span>
              ))}
          </div>
          <div className="heatmap__grid" style={columns} role="img" aria-label="Reading activity by day">
            {activity.weeks.flatMap((week, w) =>
              week.map((cell, d) =>
                cell ? (
                  <div
                    key={cell.day}
                    className={`heat heat--${cell.level}`}
                    title={describe(cell.turns, cell.highlights, cell.day)}
                  />
                ) : (
                  <div key={`${w}-${d}`} />
                ),
              ),
            )}
          </div>
        </div>
      </div>
      <div className="heatmap__legend" aria-hidden="true">
        Less
        {LEVELS.map((level) => (
          <span key={level} className={`heat heat--${level}`} />
        ))}
        More
      </div>
    </section>
  )
}
