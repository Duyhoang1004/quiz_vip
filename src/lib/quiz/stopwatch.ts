/**
 * Study timer that only counts while it is running (paused when the tab is hidden).
 * Pure state + timestamps so it can be saved to localStorage and tested.
 */
export type Stopwatch = {
  /** Milliseconds counted before the current run */
  accumulatedMs: number
  /** When the current run started, or null while paused */
  runningSince: number | null
}

export const newStopwatch = (now: number): Stopwatch => ({ accumulatedMs: 0, runningSince: now })

export function pause(sw: Stopwatch, now: number): Stopwatch {
  if (sw.runningSince === null) return sw
  return { accumulatedMs: sw.accumulatedMs + Math.max(0, now - sw.runningSince), runningSince: null }
}

export function resume(sw: Stopwatch, now: number): Stopwatch {
  return sw.runningSince === null ? { ...sw, runningSince: now } : sw
}

export function elapsedMs(sw: Stopwatch, now: number): number {
  return sw.accumulatedMs + (sw.runningSince === null ? 0 : Math.max(0, now - sw.runningSince))
}

/** Countdown for the mock exam: milliseconds left, never below 0. */
export function remainingMs(startedAt: number, limitMs: number, now: number): number {
  return Math.max(0, startedAt + limitMs - now)
}

/** 754 s -> "00:12:34"; hours are always shown for the study timer. */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':')
}

/** 2100 s -> "35 phút", 7260 s -> "2 giờ 1 phút". */
export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  if (m < 60) return `${m} phút`
  const h = Math.floor(m / 60)
  return m % 60 ? `${h} giờ ${m % 60} phút` : `${h} giờ`
}
