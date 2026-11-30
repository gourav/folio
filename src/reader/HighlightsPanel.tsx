import type { Highlight } from '../db/types'
import { Close, Copy, Trash } from '../ui/icons'

interface Props {
  highlights: Highlight[]
  onJump: (highlight: Highlight) => void
  onCopy: (highlight: Highlight) => void
  onDelete: (highlight: Highlight) => void
  onClose: () => void
}

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

export function HighlightsPanel({ highlights, onJump, onCopy, onDelete, onClose }: Props) {
  return (
    <aside className="side-panel" aria-label="Highlights">
      <header className="side-panel__head">
        <h2>
          Highlights <span className="count">{highlights.length}</span>
        </h2>
        <button type="button" className="icon-button" aria-label="Close highlights" onClick={onClose}>
          <Close />
        </button>
      </header>

      {highlights.length === 0 ? (
        <p className="side-panel__empty">Select text in the book to highlight it.</p>
      ) : (
        <ul className="highlight-list">
          {highlights.map((highlight) => (
            <li key={highlight.id} className="highlight-item">
              <button type="button" className="highlight-item__quote" onClick={() => onJump(highlight)}>
                {highlight.text}
              </button>
              <div className="highlight-item__meta">
                <span>
                  {[highlight.sectionLabel, formatDate(highlight.createdAt)].filter(Boolean).join(' · ')}
                </span>
                <span className="highlight-item__actions">
                  <button
                    type="button"
                    className="icon-button icon-button--small"
                    aria-label="Copy quote"
                    onClick={() => onCopy(highlight)}
                  >
                    <Copy width={16} height={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button--small"
                    aria-label="Delete highlight"
                    onClick={() => onDelete(highlight)}
                  >
                    <Trash width={16} height={16} />
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
