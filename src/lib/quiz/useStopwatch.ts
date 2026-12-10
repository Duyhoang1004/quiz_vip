import { useCallback, useEffect, useRef, useState } from 'react'
import { elapsedMs, newStopwatch, pause, resume, type Stopwatch } from './stopwatch'

/**
 * Study timer for one session: starts at 0 on mount, pauses while the tab is hidden,
 * re-renders once a second so the clock on screen moves.
 */
export function useStopwatch() {
  const [sw, setSw] = useState<Stopwatch>(() => newStopwatch(Date.now()))
  const [now, setNow] = useState(() => Date.now())
  const [stopped, setStopped] = useState(false)
  // Latest value for read() from event handlers / timers
  const latest = useRef(sw)
  useEffect(() => {
    latest.current = sw
  }, [sw])

  useEffect(() => {
    if (stopped) return
    const onVisibility = () => {
      const t = Date.now()
      setSw((s) => (document.hidden ? pause(s, t) : resume(s, t)))
      setNow(t)
    }
    document.addEventListener('visibilitychange', onVisibility)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      clearInterval(tick)
    }
  }, [stopped])

  /** Exact elapsed time right now (for saving), independent of the last render */
  const read = useCallback(() => elapsedMs(latest.current, Date.now()), [])

  const stop = useCallback(() => {
    const t = Date.now()
    const paused = pause(latest.current, t)
    latest.current = paused
    setSw(paused)
    setNow(t)
    setStopped(true)
  }, [])

  /** Run again after stop() (a finished practice session that is restarted) */
  const start = useCallback(() => {
    const t = Date.now()
    const running = resume(latest.current, t)
    latest.current = running
    setSw(running)
    setNow(t)
    setStopped(false)
  }, [])

  return { elapsedMs: elapsedMs(sw, now), read, stop, start }
}
