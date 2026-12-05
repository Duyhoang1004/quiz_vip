import { Link } from 'react-router'
import { Alert } from '../../components/form'
import { ButtonLink, Card } from '../../components/ui'
import { scoreOutOf10 } from '../../lib/quiz/grading'
import { formatDuration } from '../../lib/quiz/stopwatch'
import { todayVN, useHistory, type Session } from './api'
import { SOURCE_LABEL } from './labels'
import { StudyTimeChart, type DayPoint } from './StudyTimeChart'

const DAYS = 14
const timeFmt = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' })
const dateFmt = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })

/** The last `n` days ending today (Vietnam time), oldest first. */
function lastDays(n: number): string[] {
  const end = new Date(`${todayVN()}T12:00:00Z`)
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(end)
    d.setUTCDate(end.getUTCDate() - (n - 1 - i))
    return d.toISOString().slice(0, 10)
  })
}

const vnDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

export function HistoryPage() {
  const { data, error, isPending } = useHistory()

  if (isPending) return <p className="text-sm text-slate-500">Đang tải…</p>
  if (error) return <Alert tone="error">Không tải được lịch sử: {error.message}</Alert>

  const points: DayPoint[] = lastDays(DAYS).map((day) => ({ day, seconds: data.perDay.get(day) ?? 0 }))
  const total = [...data.perDay.values()].reduce((a, b) => a + b, 0)
  const studiedDays = [...data.perDay.values()].filter((s) => s > 0).length
  const today = data.perDay.get(todayVN()) ?? 0
  const sessions = data.sessions.filter((s) => s.total > 0)

  // Group sessions by day for the list
  const byDay = new Map<string, Session[]>()
  for (const s of sessions) byDay.set(vnDay(s.started_at), [...(byDay.get(vnDay(s.started_at)) ?? []), s])

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Lịch sử ôn tập</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Hôm nay', today >= 60 ? formatDuration(today) : '0 phút'],
          ['Tổng thời gian', total >= 60 ? formatDuration(total) : '0 phút'],
          ['Số ngày đã ôn', String(studiedDays)],
          ['Số phiên', String(sessions.length)],
        ].map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-extrabold">{value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="font-bold">Số phút ôn mỗi ngày · {DAYS} ngày gần nhất</h2>
        <div className="mt-6">
          <StudyTimeChart points={points} />
        </div>
      </Card>

      {sessions.length === 0 ? (
        <Card className="text-center">
          <p className="font-bold">Chưa có phiên ôn nào</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">Chọn một môn ở trang chủ để bắt đầu.</p>
          <ButtonLink to="/" className="mt-3">
            Về trang chủ
          </ButtonLink>
        </Card>
      ) : (
        [...byDay].map(([day, list]) => (
          <section key={day} className="space-y-2">
            <h2 className="text-sm font-bold capitalize text-slate-500">{dateFmt.format(new Date(`${day}T12:00:00`))}</h2>
            <Card className="p-0">
              <ul className="divide-y divide-banana-100 dark:divide-night-line">
                {list.map((s) => (
                  <SessionRow key={s.id} session={s} />
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}
    </div>
  )
}

function SessionRow({ session: s }: { session: Session }) {
  const mock = s.mode === 'mock'
  const correct = s.correct_count ?? 0
  return (
    <li>
      <Link to={`/result/${s.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-banana-50 dark:hover:bg-night">
        <span className="text-xl" aria-hidden>
          {mock ? '🎯' : '✍️'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {s.subject_code} · {SOURCE_LABEL[s.source] ?? s.source}
            {!s.finished_at && (
              <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-night-line dark:text-slate-200">
                {mock ? 'chưa nộp' : 'dừng giữa chừng'}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-500">
            {timeFmt.format(new Date(s.started_at))} · {s.active_seconds >= 60 ? formatDuration(s.active_seconds) : `${s.active_seconds} giây`} ·{' '}
            {s.total} câu
          </p>
        </div>
        <span className="text-right">
          {mock && s.finished_at ? (
            <b className="text-lg">{scoreOutOf10(correct, s.total).toLocaleString('vi-VN')}</b>
          ) : (
            <b>
              {correct}/{s.total}
            </b>
          )}
          <span className="block text-xs text-slate-500">{mock && s.finished_at ? 'điểm' : 'đúng'}</span>
        </span>
      </Link>
    </li>
  )
}
