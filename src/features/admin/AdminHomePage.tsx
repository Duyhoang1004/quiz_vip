import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Alert } from '../../components/form'
import { supabase } from '../../lib/supabase'

type Count = { count: number | null; error: { message: string } | null }

async function counts() {
  const head = { count: 'exact' as const, head: true }
  const results = await Promise.all([
    supabase.from('profiles').select('id', head).eq('status', 'pending'),
    supabase.from('profiles').select('id', head).eq('status', 'approved'),
    supabase.from('allowed_emails').select('email', head),
    supabase.from('subjects').select('code', head),
    supabase.from('subjects').select('code', head).eq('is_published', false),
    supabase.from('questions').select('id', head).eq('status', 'draft'),
    supabase.from('reports').select('id', head).eq('status', 'open'),
  ] as PromiseLike<Count>[])
  const failed = results.find((r) => r.error)
  if (failed?.error) throw new Error(failed.error.message)
  const [pending, members, allowlist, subjects, hidden, drafts, reports] = results.map((r) => r.count ?? 0)
  return { pending, members, allowlist, subjects, hidden, drafts, reports }
}

/** /admin: what needs attention, with a shortcut to each section. */
export function AdminHomePage() {
  const { data, error, isPending } = useQuery({ queryKey: ['admin', 'overview'], queryFn: counts })

  if (error) return <Alert tone="error">Không tải được số liệu: {error.message}</Alert>

  const n = (v: number | undefined) => (isPending ? '…' : String(v ?? 0))
  const cards = [
    {
      to: '/admin/members',
      title: 'Thành viên',
      value: n(data?.members),
      detail: `${n(data?.allowlist)} email được phép`,
      alert: data && data.pending > 0 ? `${data.pending} người chờ duyệt` : null,
    },
    {
      to: '/admin/subjects',
      title: 'Môn học',
      value: n(data?.subjects),
      detail: `${n(data?.hidden)} môn đang ẩn`,
      alert: null,
    },
    {
      to: '/admin/review',
      title: 'Câu chờ duyệt',
      value: n(data?.drafts),
      detail: 'câu mới import, chưa được duyệt',
      alert: null,
    },
    {
      to: '/admin/reports',
      title: 'Báo lỗi',
      value: n(data?.reports),
      detail: 'báo lỗi chưa xử lý',
      alert: data && data.reports > 0 ? 'Cần xem' : null,
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cards.map((c) => (
        <Link
          key={c.to}
          to={c.to}
          className="group rounded-2xl border border-banana-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-night-line dark:bg-night-card"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-slate-600 dark:text-slate-300">{c.title}</p>
            {c.alert && (
              <span className="rounded-full bg-bad px-2.5 py-0.5 text-xs font-semibold text-white">{c.alert}</span>
            )}
          </div>
          <p className="mt-1 text-4xl font-extrabold">{c.value}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{c.detail}</p>
          <p className="mt-3 text-sm font-semibold text-minion-500 group-hover:underline dark:text-minion-100">Mở →</p>
        </Link>
      ))}
    </div>
  )
}
