import type { ReactNode } from 'react'
import type { Box } from './FoliateReader'

interface Props {
  box: Box
  label: string
  children: ReactNode
}

const WIDTH_ESTIMATE = 200
const HEIGHT = 44
const GAP = 8

/** A small toolbar anchored above (or below, near the top edge) a text box. */
export function Popover({ box, label, children }: Props) {
  const center = (box.left + box.right) / 2
  const left = Math.min(
    window.innerWidth - WIDTH_ESTIMATE / 2 - GAP,
    Math.max(WIDTH_ESTIMATE / 2 + GAP, center),
  )
  const above = box.top - HEIGHT - GAP
  const top = above > GAP ? above : box.bottom + GAP
  return (
    <div className="popover" role="toolbar" aria-label={label} style={{ left, top }}>
      {children}
    </div>
  )
}
