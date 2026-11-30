export type ChromeZone = 'top' | 'bottom' | null

/** How close to a screen edge the pointer must be to bring that bar back, in px. */
export const HOT_ZONE = 80

/**
 * Which bar the pointer is asking for in full-screen mode: the top bar when it is
 * near the top edge, the bottom bar near the bottom edge, nothing in between.
 */
export function chromeZone(pointerY: number, viewportHeight: number, hot = HOT_ZONE): ChromeZone {
  if (pointerY <= hot) return 'top'
  if (pointerY >= viewportHeight - hot) return 'bottom'
  return null
}
