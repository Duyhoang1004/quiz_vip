import { useRef, useState, type CSSProperties, type TouchEvent } from 'react'
import { lockAxis, nearEdge, swipeDirection, type Axis, type SwipeDirection } from './swipe'

type Options = {
  canNext: boolean
  canPrev: boolean
  onNext: () => void
  onPrev: () => void
  /** Swiped past the first or last question */
  onBlocked?: (direction: SwipeDirection) => void
}

/** Pull back hard when there is no question on that side */
const RESISTANCE = 0.25

/**
 * Swipe left / right on touch screens. Spread `handlers` on the area that listens and put
 * `style` + `className` on the part that follows the finger. Touches inside an element
 * with `data-no-swipe` (dialogs, the image viewer) and form fields are left alone.
 */
export function useSwipe({ canNext, canPrev, onNext, onPrev, onBlocked }: Options) {
  const start = useRef<{ x: number; y: number; t: number; axis: Axis | null } | null>(null)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  // After a swipe that changes the question, snap back without sliding (the new one slides in)
  const [jump, setJump] = useState(false)

  const reset = () => {
    start.current = null
    setDragging(false)
    setDx(0)
  }

  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    start.current = null
    if (e.touches.length !== 1) return
    const target = e.target as HTMLElement
    // Portals (dialogs) bubble through React but are not inside this element in the page
    if (!e.currentTarget.contains(target) || target.closest('[data-no-swipe], input, textarea, select, pre')) return
    const t = e.touches[0]
    if (nearEdge(t.clientX, window.innerWidth)) return
    setJump(false)
    start.current = { x: t.clientX, y: t.clientY, t: e.timeStamp, axis: null }
  }

  const onTouchMove = (e: TouchEvent<HTMLElement>) => {
    const s = start.current
    if (!s) return
    if (e.touches.length !== 1) return reset()
    const t = e.touches[0]
    const mx = t.clientX - s.x
    s.axis ??= lockAxis(mx, t.clientY - s.y)
    if (s.axis !== 'x') return
    const blocked = mx < 0 ? !canNext : !canPrev
    setDragging(true)
    setDx(blocked ? mx * RESISTANCE : mx)
  }

  const onTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const s = start.current
    start.current = null
    if (!s || s.axis !== 'x') return
    const direction = swipeDirection(e.changedTouches[0].clientX - s.x, e.timeStamp - s.t)
    const moves = (direction === 'next' && canNext) || (direction === 'prev' && canPrev)
    setJump(moves)
    setDragging(false)
    setDx(0)
    if (direction === 'next') (canNext ? onNext : () => onBlocked?.('next'))()
    else if (direction === 'prev') (canPrev ? onPrev : () => onBlocked?.('prev'))()
  }

  // While dragging the content follows the finger; let go and it slides back (CSS transition)
  const style: CSSProperties | undefined = dx
    ? { transform: `translateX(${dx}px)`, transition: dragging ? 'none' : undefined }
    : jump
      ? { transition: 'none' }
      : undefined

  return {
    /** Spread on the listening element; its className should include `touch-pan-y touch-pinch-zoom` */
    handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: reset },
    style,
    className: 'transition-transform duration-200 ease-out',
  }
}
