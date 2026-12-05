import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Alert } from '../../components/form'
import { Button, Card } from '../../components/ui'
import { saveQueue, useAdminSubjects, useReviewQueue, verifyCleanDrafts, type QueueItem } from './questionsApi'

type Filter = 'missing' | 'review' | 'reported' | 'draft' | 'verified' | 'all'

const FILTERS: { id: Filter; label: string; test: (q: QueueItem) => boolean }[] = [
  { id: 'missing', label: 'Thiếu đáp án', test: (q) => q.correctCount === 0 },
  { id: 'review', label: 'Cần kiểm tra', test: (q) => q.status === 'draft' && q.needs_review },
  { id: 'reported', label: 'Có báo lỗi', test: (q) => q.openReports > 0 },
  { id: 'draft', label: 'Nháp', test: (q) => q.status === 'draft' },
  { id: 'verified', label: 'Đã duyệt', test: (q) => q.status === 'verified' },
  { id: 'all', label: 'Tất cả', test: () => true },
]

/** A draft that can be verified without opening it: no doubts, right number of answers. */
const isClean = (q: QueueItem) => q.status === 'draft' && !q.needs_review && q.correctCount === q.choose

export function ReviewPage() {
  const subjects = useAdminSubjects()
  const [chosenSubject, setSubject] = useState<string | null>(null)
  const subject = chosenSubject ?? subjects.data?.[0]?.code ?? null
  const queue = useReviewQueue(subject)
  const [filter, setFilter] = useState<Filter | null>(null)
  const [exam, setExam] = useState('')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')

  const verify = useMutation({
    mutationFn: verifyCleanDrafts,
    onSuccess: (n, examId) => {
      setMessage(`Đã duyệt ${n} câu của ${examId.split('-').slice(1).join('-')}.`)
      return queryClient.invalidateQueries({ queryKey: ['admin'] })
    },
  })

  const items = (queue.data?.items ?? []).filter((q) => !exam || q.exam_id === exam)
  // Start on the most useful filter that has something in it
  const active = filter ?? FILTERS.find((f) => f.id !== 'all' && items.some(f.test))?.id ?? 'all'
  const shown = items.filter(FILTERS.find((f) => f.id === active)!.test)
  const examName = (id: string) => queue.data?.exams.find((e) => e.id === id)?.name ?? id

  function open(id: string) {
    saveQueue(shown.map((q) => q.id))
    navigate(`/admin/questions/${encodeURIComponent(id)}`)
  }

  if (subjects.data?.length === 0)
    return <Card className="text-center text-slate-600 dark:text-slate-400">Chưa có môn nào. Hãy import dữ liệu trước.</Card>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Môn"
          value={subject ?? ''}
          onChange={(e) => {
            setSubject(e.target.value)
            setExam('')
            setFilter(null)
          }}
          className="rounded-xl border border-banana-200 bg-white px-3 py-2 text-sm font-semibold dark:border-night-line dark:bg-night-card"
        >
          {subjects.data?.map((s) => (
            <option key={s.code} value={s.code}>
              {s.code}
            </option>
          ))}
        </select>
        <select
          aria-label="Đề"
          value={exam}
          onChange={(e) => setExam(e.target.value)}
          className="rounded-xl border border-banana-200 bg-white px-3 py-2 text-sm dark:border-night-line dark:bg-night-card"
        >
          <option value="">Mọi đề</option>
          {queue.data?.exams.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </div>

      {queue.error && <Alert tone="error">{queue.error.message}</Alert>}
      {queue.isPending && subject && <p className="text-sm text-slate-500">Đang tải…</p>}

      {queue.data && (
        <Card className="space-y-2">
          <h2 className="font-bold">Duyệt nhanh các câu sạch</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Câu sạch: OCR không nghi ngờ gì và đã có đủ đáp án đúng. Duyệt xong, import lại cũng không ghi đè lên.
          </p>
          {verify.error && <Alert tone="error">{verify.error.message}</Alert>}
          {message && <Alert tone="success">{message}</Alert>}
          <ul className="divide-y divide-banana-100 dark:divide-night-line">
            {queue.data.exams
              .filter((e) => !exam || e.id === exam)
              .map((e) => {
                const clean = queue.data.items.filter((q) => q.exam_id === e.id && isClean(q)).length
                const verified = queue.data.items.filter((q) => q.exam_id === e.id && q.status === 'verified').length
                const total = queue.data.items.filter((q) => q.exam_id === e.id).length
                return (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
                    <span className="font-semibold">{e.name}</span>
                    <span className="text-sm text-slate-500">
                      {verified}/{total} đã duyệt
                    </span>
                    <Button
                      className="ml-auto px-3 py-1.5 text-sm"
                      disabled={clean === 0 || verify.isPending}
                      onClick={() => {
                        setMessage('')
                        if (window.confirm(`Duyệt ${clean} câu sạch của ${e.name}?`)) verify.mutate(e.id)
                      }}
                    >
                      {clean ? `Duyệt ${clean} câu sạch` : 'Không còn câu sạch'}
                    </Button>
                  </li>
                )
              })}
          </ul>
        </Card>
      )}

      {queue.data && (
        <>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lọc câu">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={active === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${
                  active === f.id ? 'bg-minion-500 text-white' : 'bg-white hover:bg-banana-100 dark:bg-night-card dark:hover:bg-night-line'
                }`}
              >
                {f.label} ({items.filter(f.test).length})
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <Card className="text-center text-slate-600 dark:text-slate-400">Không có câu nào trong mục này. 🎉</Card>
          ) : (
            <Card className="p-0">
              <ul className="divide-y divide-banana-100 dark:divide-night-line">
                {shown.map((q) => (
                  <li key={q.id}>
                    <button
                      type="button"
                      onClick={() => open(q.id)}
                      className="flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-banana-50 dark:hover:bg-night"
                    >
                      <span className="w-24 shrink-0 text-sm font-semibold text-slate-500">
                        {examName(q.exam_id)} #{q.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm">{q.text}</span>
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          {q.correctCount === 0 && <Badge tone="bad">Thiếu đáp án</Badge>}
                          {q.status === 'draft' && q.needs_review && q.correctCount > 0 && <Badge tone="warn">Cần kiểm tra</Badge>}
                          {q.openReports > 0 && <Badge tone="bad">{q.openReports} báo lỗi</Badge>}
                          {q.status === 'verified' ? <Badge tone="ok">Đã duyệt</Badge> : <Badge>Nháp</Badge>}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-minion-500 dark:text-minion-100">Sửa →</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function Badge({ tone, children }: { tone?: 'ok' | 'bad' | 'warn'; children: ReactNode }) {
  const cls =
    tone === 'ok'
      ? 'bg-ok text-white'
      : tone === 'bad'
        ? 'bg-bad text-white'
        : tone === 'warn'
          ? 'bg-banana-400 text-ink'
          : 'bg-slate-200 text-slate-700 dark:bg-night-line dark:text-slate-200'
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>
}
