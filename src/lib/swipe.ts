// Swipe gestures as plain numbers, so the rules can be tested without a touch screen.

/** A finger has to move this far before we decide whether it scrolls or swipes. */
export const SLOP_PX = 10
/** A swipe this long always changes the question... */
export const SWIPE_MIN_PX = 60
/** ...and a short flick does too when it is quick. */
export const FLICK_MIN_PX = 30
export const FLICK_MAX_MS = 250
/** Touches that start this close to the screen edge belong to the phone's own back gesture. */
export const EDGE_PX = 24

export type Axis = 'x' | 'y'
export type SwipeDirection = 'next' | 'prev'

/**
 * Which way the finger is going, once it has moved far enough to tell (null before that).
 * Sideways only when clearly sideways, so scrolling a long question never turns the page.
 */
export function lockAxis(dx: number, dy: number): Axis | null {
  if (Math.abs(dx) < SLOP_PX && Math.abs(dy) < SLOP_PX) return null
  return Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y'
}

/** A finished sideways swipe: to the left = next question, to the right = previous; null if too short. */
export function swipeDirection(dx: number, ms: number): SwipeDirection | null {
  const far = Math.abs(dx) >= SWIPE_MIN_PX || (Math.abs(dx) >= FLICK_MIN_PX && ms <= FLICK_MAX_MS)
  if (!far) return null
  return dx < 0 ? 'next' : 'prev'
}

export const nearEdge = (x: number, width: number) => x < EDGE_PX || x > width - EDGE_PX
