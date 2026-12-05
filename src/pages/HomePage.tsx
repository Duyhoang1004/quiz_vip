import { ButtonLink, Card } from '../components/ui'
import { useAuth } from '../features/auth/useAuth'

/** Interim home (M1): greeting and shortcuts. The real home with subjects comes in M3. */
export function HomePage() {
  const { profile, isAdmin } = useAuth()
  const name = profile?.display_name || profile?.email?.split('@')[0] || 'bạn'

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-banana-300 to-banana-400 p-6 text-ink shadow-sm dark:from-banana-500 dark:to-banana-600">
        <p className="text-sm font-semibold uppercase tracking-wide text-minion-700">QuizBanana</p>
        <h1 className="mt-1 text-3xl font-extrabold">Chào {name} 👋</h1>
        <p className="mt-2 max-w-prose">
          Bạn đã vào nhóm. Danh sách môn học và chế độ luyện tập sẽ xuất hiện ở đây khi dữ liệu được đưa lên.
        </p>
      </section>

      {isAdmin && (
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <h2 className="font-bold">Bạn là admin</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Duyệt thành viên mới và quản lý danh sách email được phép vào nhóm.
            </p>
          </div>
          <ButtonLink to="/admin/members" variant="secondary">
            Quản lý thành viên
          </ButtonLink>
        </Card>
      )}
    </div>
  )
}
