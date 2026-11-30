import { Link } from 'react-router-dom'

interface Props {
  value: number
  label: string
  hint?: string
  /** Makes the whole tile a link. */
  to?: string
}

export function StatTile({ value, label, hint, to }: Props) {
  const body = (
    <>
      <div className="stat__value">{value}</div>
      <div className="stat__label">{label}</div>
      {hint && <div className="stat__hint">{hint}</div>}
    </>
  )
  return to ? (
    <Link to={to} className="stat">
      {body}
    </Link>
  ) : (
    <div className="stat">{body}</div>
  )
}
