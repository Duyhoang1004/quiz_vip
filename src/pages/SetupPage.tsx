import { useQuery } from '@tanstack/react-query'
import { Card } from '../components/ui'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type Check = { ok: boolean; label: string; detail: string }

async function runChecks(): Promise<Check[]> {
  const checks: Check[] = [
    {
      ok: isSupabaseConfigured,
      label: 'Cấu hình Supabase URL + key',
      detail: isSupabaseConfigured
        ? 'Đã có URL và publishable key của Supabase'
        : 'Trên máy: chép .env.example thành .env.local, điền key rồi chạy lại npm run dev. Trên Vercel: thêm VITE_SUPABASE_URL và VITE_SUPABASE_PUBLISHABLE_KEY (hoặc kết nối Supabase integration) rồi Redeploy',
    },
  ]
  if (!isSupabaseConfigured) return checks

  // is_member() exists only after the migrations ran. Visitors may not call it (42501),
  // which still proves it exists; a missing function is PGRST202.
  const rpc = await supabase.rpc('is_member')
  const migrated = !rpc.error || rpc.error.code === '42501'
  checks.push({
    ok: migrated,
    label: 'Kết nối Supabase + migration',
    detail: migrated
      ? 'Kết nối được, hàm is_member() đã có'
      : rpc.error?.code === 'PGRST202'
        ? 'Kết nối được nhưng chưa chạy migration (supabase/migrations)'
        : `Lỗi: ${rpc.error?.message}`,
  })

  // Signed out, a visitor must be refused (42501): that proves the table exists and is locked
  const tables = await supabase.from('subjects').select('code').limit(1)
  const { data: session } = await supabase.auth.getSession()
  const locked = tables.error?.code === '42501'
  checks.push({
    ok: locked || (!tables.error && !!session.session),
    label: 'Bảng dữ liệu và quyền truy cập',
    detail: locked
      ? 'Bảng đã có và đang khoá với khách chưa đăng nhập'
      : !tables.error && session.session
        ? 'Đọc được bảng subjects khi đã đăng nhập'
        : !tables.error
          ? 'CẢNH BÁO: khách chưa đăng nhập vẫn đọc được bảng, kiểm tra lại RLS'
          : `Lỗi: ${tables.error.message}`,
  })
  return checks
}

/** Developer page: is this copy of the app wired to Supabase correctly? */
export function SetupPage() {
  const { data, isPending, refetch, isFetching } = useQuery({
    queryKey: ['setup-checks'],
    queryFn: runChecks,
  })

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold">Kiểm tra cài đặt</h1>
      <Card className="space-y-3">
        {isPending && <p>Đang kiểm tra…</p>}
        {data?.map((c) => (
          <div key={c.label} className="flex gap-3">
            <span className={c.ok ? 'text-ok' : 'text-bad'} aria-hidden>
              {c.ok ? '✓' : '✗'}
            </span>
            <div>
              <p className="font-semibold">{c.label}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400">{c.detail}</p>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => refetch()}
          className="text-sm font-semibold text-minion-500 hover:underline"
          disabled={isFetching}
        >
          {isFetching ? 'Đang kiểm tra…' : 'Kiểm tra lại'}
        </button>
      </Card>
    </div>
  )
}
