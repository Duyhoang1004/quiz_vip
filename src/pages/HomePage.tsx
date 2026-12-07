import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Alert } from '../components/form'
import { ButtonLink, Card } from '../components/ui'
import { useAuth } from '../features/auth/useAuth'
import { setPinned, useHomeData, type SubjectSummary } from '../features/study/api'
import { SubjectCard } from '../features/study/SubjectCard'
import { formatDuration } from '../lib/quiz/stopwatch'

const NO_GROUP = 'Khác'

export function HomePage() {
  const { profile, isAdmin } = useAuth()
  const { data, error, isPending } = useHomeData()
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const pin = useMutation({
    mutationFn: ({ code, on }: { code: string; on: boolean }) => setPinned(code, on),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['study'] }),
  })

  const name = profile?.display_name || profile?.email?.split('@')[0] || 'bạn'
  const subjects = data?.subjects ?? []
  const mine = subjects.filter((s) => data?.pinned.has(s.code!))
  const groups = [...new Set(subjects.map((s) => s.category || NO_GROUP))].sort()

  const q = search.trim().toLowerCase()
  const filtered = subjects.filter(
    (s) =>
      (!q || s.code!.toLowerCase().includes(q) || (s.name ?? '').toLowerCase().includes(q)) &&
      (!group || (s.category || NO_GROUP) === group),
  )
  const grouped = groups
    .map((g) => [g, filtered.filter((s) => (s.category || NO_GROUP) === g)] as const)
    .filter(([, list]) => list.length)

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-banana-300 to-banana-400 p-6 text-ink shadow-sm dark:from-banana-500 dark:to-banana-600">
        <h1 className="text-2xl font-extrabold sm:text-3xl">Chào {name} 👋</h1>
        <p className="mt-1 font-medium">
          {!data
            ? ' '
            : data.todaySeconds >= 60
              ? `Hôm nay bạn đã ôn ${formatDuration(data.todaySeconds)} ⏱️`
              : 'Hôm nay chưa ôn phút nào. Bắt đầu thôi! 🍌'}
        </p>
        {data && data.totalSeconds >= 60 && (
          <p className="mt-0.5 text-sm text-ink/70">Tổng thời gian ôn: {formatDuration(data.totalSeconds)}</p>
        )}
      </section>

      {error && <Alert tone="error">Không tải được danh sách môn: {error.message}</Alert>}
      {isPending && <p className="text-sm text-slate-500">Đang tải…</p>}

      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold">Môn của tôi</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((s) => (
              <SubjectCard key={s.code} subject={s} progress={data?.progress.get(s.code!)} />
            ))}
          </div>
        </section>
      )}

      {data && subjects.length === 0 && (
        <Card className="text-center">
          <p className="text-4xl" aria-hidden>
            📭
          </p>
          <p className="mt-2 font-bold">Chưa có môn nào được mở</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {isAdmin ? 'Import dữ liệu rồi công khai môn trong trang quản trị.' : 'Admin sẽ sớm thêm môn học.'}
          </p>
          {isAdmin && (
            <ButtonLink to="/admin/subjects" variant="secondary" className="mt-3">
              Quản lý môn
            </ButtonLink>
          )}
        </Card>
      )}

      {subjects.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <h2 className="text-lg font-extrabold sm:mr-auto">Tất cả môn</h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔍 Tìm mã hoặc tên môn"
              aria-label="Tìm môn"
              className="w-full rounded-xl border border-banana-200 bg-white px-3.5 py-2 text-base focus:border-minion-500 focus:outline-none focus:ring-2 focus:ring-minion-500/30 sm:w-64 sm:text-sm dark:border-night-line dark:bg-night-card"
            />
          </div>
          {groups.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {[null, ...groups].map((g) => (
                <button
                  key={g ?? 'all'}
                  type="button"
                  onClick={() => setGroup(g)}
                  className={`rounded-full px-3 py-1 text-sm font-semibold transition-colors ${
                    group === g
                      ? 'bg-minion-500 text-white'
                      : 'bg-white hover:bg-banana-100 dark:bg-night-card dark:hover:bg-night-line'
                  }`}
                >
                  {g ?? 'Tất cả'}
                </button>
              ))}
            </div>
          )}
          {grouped.length === 0 && <p className="text-sm text-slate-500">Không có môn nào khớp "{search}".</p>}
          {grouped.map(([g, list]) => (
            <Card key={g} className="p-0">
              {groups.length > 1 && <h3 className="px-5 pt-4 text-sm font-bold text-slate-500">{g}</h3>}
              <ul className="divide-y divide-banana-100 dark:divide-night-line">
                {list.map((s) => (
                  <SubjectRow
                    key={s.code}
                    subject={s}
                    pinned={!!data?.pinned.has(s.code!)}
                    busy={pin.isPending}
                    onPin={(on) => pin.mutate({ code: s.code!, on })}
                  />
                ))}
              </ul>
            </Card>
          ))}
        </section>
      )}
    </div>
  )
}

function SubjectRow({
  subject,
  pinned,
  busy,
  onPin,
}: {
  subject: SubjectSummary
  pinned: boolean
  busy: boolean
  onPin: (on: boolean) => void
}) {
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <Link to={`/s/${subject.code}`} className="min-w-0 flex-1 hover:underline">
        <span className="font-bold">{subject.code}</span>
        {subject.name && subject.name !== subject.code && (
          <span className="ml-2 text-slate-600 dark:text-slate-400">{subject.name}</span>
        )}
        {!subject.is_published && <span className="ml-2 text-xs text-slate-500">(đang ẩn)</span>}
        <span className="block text-xs text-slate-500">
          {subject.exam_count} đề · {subject.bank_count} câu
        </span>
      </Link>
      <button
        type="button"
        disabled={busy}
        onClick={() => onPin(!pinned)}
        aria-pressed={pinned}
        title={pinned ? 'Bỏ khỏi Môn của tôi' : 'Thêm vào Môn của tôi'}
        className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
          pinned ? 'bg-banana-400 text-ink' : 'bg-banana-50 hover:bg-banana-200 dark:bg-night dark:hover:bg-night-line'
        }`}
      >
        {pinned ? '📌 Đã ghim' : '📌 Ghim'}
      </button>
    </li>
  )
}
