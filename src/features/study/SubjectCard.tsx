import { Link } from 'react-router'
import type { SubjectProgress, SubjectSummary } from './api'

export function ProgressBar({ value, max, className = '' }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div
      className={`h-2 overflow-hidden rounded-full bg-banana-100 dark:bg-night-line ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div className="h-full rounded-full bg-banana-400 transition-all" style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Card for a subject on the home page: name, how much of the bank is done, accuracy. */
export function SubjectCard({ subject, progress }: { subject: SubjectSummary; progress?: SubjectProgress }) {
  const bank = subject.bank_count ?? 0
  const answered = progress?.answered ?? 0
  const accuracy = answered ? Math.round(((progress?.correctLast ?? 0) / answered) * 100) : null
  return (
    <Link
      to={`/s/${subject.code}`}
      className="group block rounded-2xl border border-banana-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-night-line dark:bg-night-card"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-extrabold">{subject.code}</p>
          <p className="truncate text-sm text-slate-600 dark:text-slate-400">
            {subject.name && subject.name !== subject.code ? subject.name : ' '}
          </p>
        </div>
        {!subject.is_published && (
          <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-night-line dark:text-slate-200">
            Đang ẩn
          </span>
        )}
      </div>
      <ProgressBar value={answered} max={bank} className="mt-3" />
      <p className="mt-2 flex justify-between text-xs text-slate-600 dark:text-slate-400">
        <span>
          {answered}/{bank} câu
        </span>
        <span>{accuracy === null ? 'Chưa làm' : `Đúng ${accuracy}%`}</span>
      </p>
    </Link>
  )
}
