/** Distance one press of the up or down arrow scrolls, in px. */
export const LINE_SCROLL = 80

/** Sub-pixel leftovers that still count as being at an edge. */
const EDGE_SLACK = 2

/** Where a scrolled chapter is: its viewport's top and bottom, and the chapter's height. */
export interface ScrollPosition {
  start: number
  end: number
  viewSize: number
}

export function atChapterBottom({ end, viewSize }: ScrollPosition): boolean {
  return viewSize - end <= EDGE_SLACK
}

/** How far an arrow press may move without leaving the chapter; 0 at the edge. */
export function scrollDistance(position: ScrollPosition, direction: 1 | -1, step = LINE_SCROLL): number {
  const room = direction === 1 ? position.viewSize - position.end : position.start
  return room <= EDGE_SLACK ? 0 : Math.min(step, room)
}
