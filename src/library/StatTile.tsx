interface Props {
  value: number
  label: string
  hint?: string
}

export function StatTile({ value, label, hint }: Props) {
  return (
    <div className="stat">
      <div className="stat__value">{value}</div>
      <div className="stat__label">{label}</div>
      {hint && <div className="stat__hint">{hint}</div>}
    </div>
  )
}
