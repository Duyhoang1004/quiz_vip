import { useEffect, useRef, useState } from 'react'
import { useToast } from '../../components/useToast'
import { useSwipe } from '../../lib/useSwipe'

const HINT_KEY = 'qb-swipe-hint'

/**
 * Moving between questions in a practice or mock session: swipe on touch screens, a slide-in
 * of the new question, back to the top of the page, and a quieter screen on phones (the app
 * header is hidden while the session runs).
 */
export function useQuestionPager({
  index,
  count,
  goto,
  lastHint,
  active = true,
}: {
  index: number
  count: number
  goto: (index: number) => void
  /** Shown when swiping past the last question */
  lastHint: string
  /** False once the session is over (the summary keeps the normal header) */
  active?: boolean
}) {
  const [toast, showToast] = useToast()

  const swipe = useSwipe({
    canNext: index < count - 1,
    canPrev: index > 0,
    onNext: () => goto(index + 1),
    onPrev: () => goto(index - 1),
    onBlocked: (d) => showToast(d === 'next' ? lastHint : 'Đây là câu đầu tiên'),
  })

  // Which way the new question slides in
  const [shown, setShown] = useState(index)
  const [enter, setEnter] = useState<'next' | 'prev' | null>(null)
  if (shown !== index) {
    setShown(index)
    setEnter(index > shown ? 'next' : 'prev')
  }

  // A new question starts at its top, not where the last one was scrolled to
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (window.scrollY > 0) window.scrollTo({ top: 0 })
  }, [index])

  // Phones: hide the app header during the session (see .app-header in index.css)
  useEffect(() => {
    if (!active) return
    document.documentElement.dataset.focus = ''
    return () => {
      delete document.documentElement.dataset.focus
    }
  }, [active])

  // Tell touch-screen users once that they can swipe
  useEffect(() => {
    if (count < 2 || localStorage.getItem(HINT_KEY) || !matchMedia('(pointer: coarse)').matches) return
    localStorage.setItem(HINT_KEY, '1')
    showToast('👆 Vuốt trái / phải để chuyển câu', 3500)
  }, [count, showToast])

  return {
    swipe,
    toast,
    enterClass: enter === 'next' ? 'motion-safe:animate-in-next' : enter === 'prev' ? 'motion-safe:animate-in-prev' : '',
  }
}
