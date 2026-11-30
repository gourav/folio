export const MIN_TEXT_WIDTH = 40
export const MAX_TEXT_WIDTH = 95
export const TEXT_WIDTH_STEP = 5

export function clampTextWidth(percent: number): number {
  const stepped = Math.round(percent / TEXT_WIDTH_STEP) * TEXT_WIDTH_STEP
  return Math.min(MAX_TEXT_WIDTH, Math.max(MIN_TEXT_WIDTH, stepped))
}

export interface TextLayout {
  /** Width in px of the block that holds all text columns. */
  width: number
  /** foliate's per-column size cap, chosen so the requested column count fits. */
  maxInlineSize: number
}

/**
 * Makes the text occupy `percent` of the screen. foliate shows
 * `min(columns, ceil(width / maxInlineSize))` columns, so for two columns the cap
 * is set to half the block (each column then fits exactly twice).
 */
export function textLayout(hostWidth: number, percent: number, columns: 1 | 2): TextLayout {
  const width = Math.max(1, Math.round((hostWidth * clampTextWidth(percent)) / 100))
  return { width, maxInlineSize: columns === 2 ? Math.floor(width / 2) : width }
}
