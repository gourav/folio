import { Link } from 'react-router-dom'

interface Props {
  /** Accessible name of the link, e.g. "Folio home" or "Back to library". */
  label: string
  size: 'large' | 'compact'
}

/** The logo and name; always links back to the library. */
export function Brand({ label, size }: Props) {
  return (
    <Link to="/" className={`brand brand--${size}`} aria-label={label}>
      <span className="logo-mark" aria-hidden="true" />
      <span className="brand__name">Folio</span>
    </Link>
  )
}
