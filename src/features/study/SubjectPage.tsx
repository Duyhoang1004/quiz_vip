import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { Alert } from '../../components/form'
import { ButtonLink, Card } from '../../components/ui'
import { formatDuration } from '../../lib/quiz/stopwatch'
import { setPinned, useSubjectData } from './api'
import { ProgressBar } from './SubjectCard'

export function SubjectPage() {
  const { subject = '' } = useParams()
  const { data, error, isPending } = useSubjectData(subject)
  const queryClient = useQueryClient()
  const pin = useMutation({
    mutationFn: (on: boolean) => setPinned(subject, on),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['study'] }),
  })

  if (isPending) return <p className="text-sm text-slate-500">Đang tải…</p>
  if (error) return <Alert tone="error">Không tải được môn học: {error.message}</Alert>
  if (!data)
    return (
      <Card className="text-center">
        <p className="font-bold">Không tìm thấy môn {subject}</p>
        <Link to="/" className="mt-2 inline-block font-semibold text-minion-500 hover:underline">
          ← Về trang chủ
        </Link>
      </Card>
    )

  const { summary } = data
  const accuracy = data.answered ? Math.round((data.correctLast / data.answered) * 100) : null
  const practice = (source: string) => `/s/${subject}/practice?source=${source}`

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link to="/" className="text-sm font-semibold text-minion-500 hover:underline dark:text-minion-100">
            ← Trang chủ
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
            {summary.code}
            {summary.name && summary.name !== summary.code && (
              <span className="ml-2 text-lg font-semibold text-slate-600 sm:text-xl dark:text-slate-400">{summary.name}</span>
            )}
          </h1>
          {summary.description && <p className="mt-1 text-slate-600 dark:text-slate-400">{summary.description}</p>}
          {!summary.is_published && (
            <p className="mt-1 text-sm font-semibold text-bad">Môn đang ẩn: chỉ admin thấy.</p>
          )}
        </div>
        <button
          type="button"
          disabled={pin.isPending}
          onClick={() => pin.mutate(!data.pinned)}
          aria-pressed={data.pinned}
          className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            data.pinned ? 'bg-banana-400 text-ink' : 'bg-white hover:bg-banana-100 dark:bg-night-card dark:hover:bg-night-line'
          }`}
        >
          {data.pinned ? '📌 Đã ghim' : '📌 Ghim vào Môn của tôi'}
        </button>
      </div>

      <Card className="space-y-2">
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <span>
            Đã làm <b>{data.answered}</b>/{data.bank} câu
            {accuracy !== null && (
              <>
                {' '}
                · đúng <b>{accuracy}%</b>
              </>
            )}
          </span>
          <span className="text-slate-600 dark:text-slate-400">
            {data.seconds >= 60 ? `Đã ôn ${formatDuration(data.seconds)}` : 'Chưa ôn môn này'}
          </span>
        </div>
        <ProgressBar value={data.answered} max={data.bank} />
        {(summary.missing_answer_count ?? 0) > 0 && (
          <p className="text-xs text-slate-500">
            {summary.missing_answer_count} câu đang chờ admin nhập đáp án nên chưa có trong phần luyện tập.
          </p>
        )}
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <SourceButton to={practice('bank')} emoji="📚" title="Ngân hàng câu" count={data.bank} detail="Mọi câu, không trùng" />
        <SourceButton
          to={practice('wrong')}
          emoji="🔁"
          title="Ôn câu sai"
          count={data.wrong}
          detail="Câu làm sai gần nhất"
          disabled={data.wrong === 0}
        />
        <SourceButton
          to={practice('new')}
          emoji="✨"
          title="Câu chưa làm"
          count={data.fresh}
          detail="Chưa trả lời lần nào"
          disabled={data.fresh === 0}
        />
      </div>

      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="font-bold">🎯 Thi thử</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">50 câu ngẫu nhiên của môn, 60 phút, chấm điểm thang 10.</p>
        </div>
        <ButtonLink to={`/s/${subject}/mock`} variant="secondary">
          Vào thi thử
        </ButtonLink>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">Theo đề</h2>
        <Card className="p-0">
          <ul className="divide-y divide-banana-100 dark:divide-night-line">
            {data.exams.map((e) => (
              <li key={e.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {e.name}
                    {e.sourceUrl && (
                      <a
                        href={e.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 text-xs font-semibold text-minion-500 hover:underline dark:text-minion-100"
                      >
                        nguồn ↗
                      </a>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {e.answered}/{e.practicable} câu đã làm
                    {e.practicable < e.total && (
                      <span className="text-bad"> · {e.total - e.practicable} câu chờ đáp án</span>
                    )}
                  </p>
                  <ProgressBar value={e.answered} max={e.practicable} className="mt-1.5 sm:max-w-xs" />
                </div>
                {e.practicable > 0 ? (
                  <ButtonLink to={`/s/${subject}/practice?source=exam&exam=${encodeURIComponent(e.id)}`} className="px-3 py-1.5 text-sm">
                    Luyện tập
                  </ButtonLink>
                ) : (
                  <span className="text-sm text-slate-500">Chưa có đáp án</span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  )
}

function SourceButton(p: { to: string; emoji: string; title: string; count: number; detail: string; disabled?: boolean }) {
  const body = (
    <>
      <span className="text-2xl" aria-hidden>
        {p.emoji}
      </span>
      <span className="mt-1 block font-bold">
        {p.title} <span className="text-minion-500 dark:text-minion-100">({p.count})</span>
      </span>
      <span className="block text-xs text-slate-600 dark:text-slate-400">{p.detail}</span>
    </>
  )
  const cls = 'block rounded-2xl border border-banana-200 bg-white p-4 shadow-sm dark:border-night-line dark:bg-night-card'
  return p.disabled ? (
    <div className={`${cls} opacity-50`} aria-disabled>
      {body}
    </div>
  ) : (
    <Link to={p.to} className={`${cls} transition-all hover:-translate-y-0.5 hover:shadow-md`}>
      {body}
    </Link>
  )
}
