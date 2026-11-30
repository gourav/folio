/** Local calendar date of a timestamp as `YYYY-MM-DD` (the day the reader experienced). */
export function localDay(ms: number): string {
  const d = new Date(ms)
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const date = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${date}`
}
