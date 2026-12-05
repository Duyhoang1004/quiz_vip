import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert } from '../../components/form'
import { Button, Card } from '../../components/ui'
import { useAuth } from '../auth/useAuth'
import { resolveReport, saveQueue, useReports, type ReportStatus } from './questionsApi'

const TABS: { id: ReportStatus; label: string }[] = [
  { id: 'open', label: 'Chờ xử lý' },
  { id: 'fixed', label: 'Đã sửa' },
  { id: 'rejected', label: 'Bỏ qua' },
]

const dateFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })

export function ReportsPage() {
  const [tab, setTab] = useState<ReportStatus>('open')
  const { data, error, isPending } = useReports(tab)
  const { profile } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const resolve = useMutation({
    mutationFn: ({ id, status }: { id: number; status: ReportStatus }) => resolveReport(id, status, profile!.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })

  function openQuestion(questionId: string) {
    saveQueue([...new Set((data ?? []).map((r) => r.question_id))])
    navigate(`/admin/questions/${encodeURIComponent(questionId)}`)
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${
              tab === t.id ? 'bg-minion-500 text-white' : 'bg-white hover:bg-banana-100 dark:bg-night-card dark:hover:bg-night-line'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <Alert tone="error">{error.message}</Alert>}
      {resolve.error && <Alert tone="error">{resolve.error.message}</Alert>}
      {isPending && <p className="text-sm text-slate-500">Đang tải…</p>}
      {data?.length === 0 && (
        <Card className="text-center text-slate-600 dark:text-slate-400">
          {tab === 'open' ? 'Không có báo lỗi nào đang chờ. 🎉' : 'Chưa có báo lỗi nào ở mục này.'}
        </Card>
      )}

      {data && data.length > 0 && (
        <Card className="p-0">
          <ul className="divide-y divide-banana-100 dark:divide-night-line">
            {data.map((r) => (
              <li key={r.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm text-slate-500">
                  <span className="font-semibold text-ink dark:text-slate-100">
                    {r.question?.exam_id.split('-').slice(1).join('-')} #{r.question?.number}
                  </span>
                  <span>· {r.reporter?.display_name || r.reporter?.email}</span>
                  <span>· {dateFmt.format(new Date(r.created_at))}</span>
                </div>
                <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{r.question?.text}</p>
                <p className="rounded-xl bg-banana-50 px-3 py-2 font-medium dark:bg-night">“{r.message}”</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" className="px-3 py-1.5 text-sm" onClick={() => openQuestion(r.question_id)}>
                    Mở câu để sửa
                  </Button>
                  {tab === 'open' ? (
                    <>
                      <Button className="px-3 py-1.5 text-sm" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, status: 'fixed' })}>
                        Đã sửa
                      </Button>
                      <Button variant="ghost" className="px-3 py-1.5 text-sm" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, status: 'rejected' })}>
                        Bỏ qua
                      </Button>
                    </>
                  ) : (
                    <Button variant="ghost" className="px-3 py-1.5 text-sm" disabled={resolve.isPending} onClick={() => resolve.mutate({ id: r.id, status: 'open' })}>
                      Mở lại
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
