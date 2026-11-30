import { Link } from 'react-router-dom'
import type { Book } from '../db/types'
import { Check, Trash } from '../ui/icons'
import { BookCover } from './BookCover'
import { progressLabel } from './progress'

interface Props {
  book: Book
  onRemove: (book: Book) => void
}

export function BookCard({ book, onRemove }: Props) {
  const finished = book.finishedAt !== undefined
  return (
    <li className="card">
      <div className="card__cover">
        <Link to={`/read/${book.slug}`} className="card__open" aria-label={`Read ${book.title}`}>
          <BookCover cover={book.cover} title={book.title} />
        </Link>
        <button
          type="button"
          className="card__remove"
          aria-label={`Remove ${book.title}`}
          onClick={() => onRemove(book)}
        >
          <Trash width={16} height={16} />
        </button>
      </div>
      <Link to={`/read/${book.slug}`} className="card__text">
        <strong className="card__title" title={book.title}>
          {book.title}
        </strong>
        <span className="card__author">{book.author || 'Unknown author'}</span>
      </Link>
      <div className="card__progress">
        <progress value={finished ? 1 : book.fraction} max={1} aria-label="Reading progress" />
        <span className={finished ? 'badge badge--done' : 'badge'}>
          {finished && <Check width={12} height={12} />}
          {progressLabel(book)}
        </span>
      </div>
    </li>
  )
}
