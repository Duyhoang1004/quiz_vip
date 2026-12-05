import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Alert } from '../../components/form'
import { ButtonLink, Card } from '../../components/ui'
import { scoreOutOf10 } from '../../lib/quiz/grading'
import { formatDuration } from '../../lib/quiz/stopwatch'
import { useSessionResult, type ReviewItem } from './api'
import { SOURCE_LABEL } from './labels'
import { QuestionView } from './QuestionView'

type Filter = 'all' | 'wrong' | 'right' | 'skipped' | 'flagged'

const FILTERS: { id: Filter; label: string; test: (i: ReviewItem) => boolean }[] = [
  { id: 'all', label: 'Tất cả', test: () => true },
  { id: 'wrong', label: 'Sai', test: (i) => i.answered && !i.correct },
  { id: 'right', label: 'Đúng', test: (i) => i.correct },
  { id: 'skipped', label: 'Bỏ trống', test: (i) => !i.answered },
  { id: 'flagged', label: 'Đã đánh dấu', test: (i) => i.flagged },
]

const dateFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeStyle: 'short' })

export function ResultPage() {
  const { sessionId = '' } = useParams()
  const { data, error, isPending } = useSessionResult(sessionId)
  const [filter, setFilter] = useState<Filter>('all')

  if (isPending) return <p className="text-sm text-slate-500">Đang tải kết quả…</p>
  if (error) return <Alert tone="error">Không tải được kết quả: {error.message}</Alert>
  if (!data)
    return (
      <Card className="text-center">
        <p className="font-bold">Không tìm thấy phiên học này.</p>
        <Link to="/history" className="mt-2 inline-block font-semibold text-minion-500 hover:underline">
          ← Lịch sử
        </Link>
      </Card>
    )

  const { session, items } = data
  const isMock = session.mode === 'mock'
  const correct = items.filter((i) => i.correct).length
  const answered = items.filter((i) => i.answered).length
  const score = scoreOutOf10(correct, items.length)
  const shown = items.filter(FILTERS.find((f) => f.id === filter)!.test)
  const subject = session.subject_code

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/history" className="text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100">
        ← Lịch sử
      </Link>

      <Card className="text-center">
        <p className="text-sm font-semibold text-slate-500">
          {subject} · {SOURCE_LABEL[session.source] ?? session.source}
        </p>
        {isMock ? (
          <p className={`mt-1 text-5xl font-extrabold ${score >= 8 ? 'text-ok' : score >= 5 ? 'text-minion-500' : 'text-bad'}`}>
            {score.toLocaleString('vi-VN')}
            <span className="text-2xl text-slate-400">/10</span>
          </p>
        ) : (
          <p className="mt-1 text-4xl font-extrabold">
            {correct}
            <span className="text-2xl text-slate-400">/{answered} đúng</span>
          </p>
        )}
        <p className="mt-1">
          Đúng <b className="text-ok">{correct}</b> · Sai <b className="text-bad">{answered - correct}</b>
          {items.length - answered > 0 && (
            <>
              {' '}
              · Bỏ trống <b>{items.length - answered}</b>
            </>
          )}
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {session.active_seconds >= 60 ? formatDuration(session.active_seconds) : `${session.active_seconds} giây`}
          {isMock && session.time_limit_seconds ? ` / ${session.time_limit_seconds / 60} phút` : ''} ·{' '}
          {dateFmt.format(new Date(session.started_at))}
          {!session.finished_at && ' · chưa kết thúc'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {isMock ? (
            <ButtonLink to={`/s/${subject}/mock`}>Thi lại</ButtonLink>
          ) : (
            <ButtonLink to={`/s/${subject}/practice?source=wrong`}>🔁 Ôn câu sai</ButtonLink>
          )}
          <ButtonLink to={`/s/${subject}`} variant="ghost">
            Về trang môn
          </ButtonLink>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lọc câu hỏi">
        {FILTERS.map((f) => {
          const count = items.filter(f.test).length
          if (f.id !== 'all' && count === 0) return null
          return (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${
                filter === f.id ? 'bg-minion-500 text-white' : 'bg-white hover:bg-banana-100 dark:bg-night-card dark:hover:bg-night-line'
              }`}
            >
              {f.label} ({count})
            </button>
          )
        })}
      </div>

      {shown.map((item) => {
        const n = items.indexOf(item) + 1
        return (
          <Card key={item.question.id} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-bold">Câu {n}</span>
              <span className="text-slate-500">
                {item.question.examName} #{item.question.number}
              </span>
              {item.flagged && <span className="rounded-full bg-banana-300 px-2 py-0.5 text-xs font-bold text-ink">⚑</span>}
              <span
                className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${
                  !item.answered ? 'bg-slate-400' : item.correct ? 'bg-ok' : 'bg-bad'
                }`}
              >
                {!item.answered ? 'Bỏ trống' : item.correct ? '✓ Đúng' : '✗ Sai'}
              </span>
            </div>
            <QuestionView
              question={item.question}
              picks={[]}
              result={{ chosen: item.chosen, correct: item.correct }}
              onPick={() => {}}
            />
          </Card>
        )
      })}
    </div>
  )
}
