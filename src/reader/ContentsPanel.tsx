import type { TocItem } from '../vendor/foliate-js/view.js'
import { Close } from '../ui/icons'

interface Props {
  toc: TocItem[]
  /** Href of the chapter being read, highlighted in the list. */
  currentHref: string
  onGo: (href: string) => void
  onClose: () => void
}

export function ContentsPanel({ toc, currentHref, onGo, onClose }: Props) {
  return (
    <aside className="side-panel" aria-label="Contents">
      <header className="side-panel__head">
        <h2>Contents</h2>
        <button type="button" className="icon-button" aria-label="Close contents" onClick={onClose}>
          <Close />
        </button>
      </header>

      {toc.length === 0 ? (
        <p className="side-panel__empty">This book has no table of contents.</p>
      ) : (
        <nav className="toc">
          <TocList items={toc} depth={0} currentHref={currentHref} onGo={onGo} />
        </nav>
      )}
    </aside>
  )
}

interface ListProps {
  items: TocItem[]
  depth: number
  currentHref: string
  onGo: (href: string) => void
}

function TocList({ items, depth, currentHref, onGo }: ListProps) {
  return (
    <ul className="toc__list">
      {items.map((item, index) => (
        <li key={`${item.href}-${index}`}>
          <button
            type="button"
            className="toc__item"
            style={{ paddingLeft: 22 + depth * 18 }}
            aria-current={item.href === currentHref ? 'true' : undefined}
            onClick={() => onGo(item.href)}
          >
            {item.label.trim() || 'Untitled'}
          </button>
          {item.subitems && item.subitems.length > 0 && (
            <TocList items={item.subitems} depth={depth + 1} currentHref={currentHref} onGo={onGo} />
          )}
        </li>
      ))}
    </ul>
  )
}
