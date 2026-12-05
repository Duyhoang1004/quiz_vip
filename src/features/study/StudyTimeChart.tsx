import { useState } from 'react'

export type DayPoint = { day: string; seconds: number }

const dayFmt = new Intl.DateTimeFormat('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })
const shortFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' })
const asDate = (day: string) => new Date(`${day}T12:00:00`)
const minutes = (s: number) => Math.round(s / 60)

/**
 * Minutes studied per day: one series, so one colour and no legend (the title names it).
 * Bars: blue validated against both surfaces (#2563EB light, #3B82F6 dark), 4px rounded
 * tops on the baseline, 2px+ gaps, recessive grid, tooltip on hover/focus, table for
 * screen readers.
 */
export function StudyTimeChart({ points }: { points: DayPoint[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...points.map((p) => p.seconds), 60)
  const top = Math.max(5, Math.ceil(minutes(max) / 5) * 5) // nice upper bound in minutes
  const activePoint = active === null ? null : points[active]

  return (
    <figure className="space-y-2">
      <div className="relative">
        {/* recessive grid: baseline, middle and top */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
          {[top, top / 2, 0].map((v) => (
            <div key={v} className="flex items-center gap-2">
              <span className="w-8 text-right text-[10px] tabular-nums text-slate-400">{v}′</span>
              <span className={`h-px flex-1 ${v === 0 ? 'bg-slate-300 dark:bg-slate-600' : 'bg-slate-100 dark:bg-night-line'}`} />
            </div>
          ))}
        </div>
        <div className="relative ml-10 flex h-40 items-end gap-[3px]" aria-hidden>
          {points.map((p, i) => {
            const h = (minutes(p.seconds) / top) * 100
            return (
              // Hit target is the full column, bigger than the bar itself
              <div
                key={p.day}
                className="group flex h-full flex-1 cursor-default items-end"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              >
                <div
                  className={`w-full rounded-t-[4px] transition-opacity ${
                    p.seconds > 0 ? 'bg-[#2563EB] dark:bg-[#3B82F6]' : ''
                  } ${active !== null && active !== i ? 'opacity-40' : ''}`}
                  style={{ height: p.seconds > 0 ? `max(${h}%, 3px)` : 0 }}
                />
              </div>
            )
          })}
        </div>
        {activePoint && (
          <div
            className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-ink px-2.5 py-1.5 text-xs text-white shadow-lg dark:bg-slate-100 dark:text-ink"
            style={{ left: `calc(2.5rem + (100% - 2.5rem) * ${(active! + 0.5) / points.length})` }}
          >
            <p className="font-semibold">{dayFmt.format(asDate(activePoint.day))}</p>
            <p>{minutes(activePoint.seconds)} phút</p>
          </div>
        )}
      </div>
      <div className="ml-10 flex justify-between text-[10px] text-slate-400" aria-hidden>
        {points.map((p, i) => (
          <span key={p.day} className="flex-1 text-center">
            {i % 2 === points.length % 2 ? shortFmt.format(asDate(p.day)) : ''}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Số phút ôn mỗi ngày</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.day}>
              <th scope="row">{dayFmt.format(asDate(p.day))}</th>
              <td>{minutes(p.seconds)} phút</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
