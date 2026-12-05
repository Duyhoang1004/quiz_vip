import { useEffect } from 'react'
import { Navigate } from 'react-router'
import { Button } from '../../components/ui'
import { AuthLayout } from './AuthLayout'
import { FullPageSpinner } from './guards'
import { useAuth } from './useAuth'

/** Signed in, but not (or no longer) approved. */
export function PendingPage() {
  const { session, profile, loading, isMember, refreshProfile, signOut } = useAuth()

  // Check again now and then, so the page moves on by itself once the admin approves
  useEffect(() => {
    const t = setInterval(() => void refreshProfile(), 30_000)
    return () => clearInterval(t)
  }, [refreshProfile])

  if (loading) return <FullPageSpinner />
  if (!session) return <Navigate to="/login" replace />
  if (isMember) return <Navigate to="/" replace />

  const blocked = profile?.status === 'rejected' || profile?.status === 'revoked'

  return (
    <AuthLayout title={blocked ? 'Không có quyền truy cập' : 'Đang chờ admin duyệt ⏳'}>
      <div className="space-y-4 text-sm">
        <p>
          Bạn đang đăng nhập bằng <b>{session.user.email}</b>.
        </p>
        {blocked ? (
          <p>Tài khoản này chưa được phép vào QuizBanana. Nếu nghĩ là nhầm lẫn, hãy nhắn admin của nhóm.</p>
        ) : (
          <p>
            Admin sẽ duyệt tài khoản của bạn sớm. Nhắn admin để được duyệt nhanh hơn. Trang này tự kiểm tra lại mỗi 30
            giây.
          </p>
        )}
        <div className="flex gap-2">
          {!blocked && (
            <Button className="flex-1" onClick={() => void refreshProfile()}>
              Kiểm tra lại
            </Button>
          )}
          <Button variant="ghost" className="flex-1" onClick={() => void signOut()}>
            Đăng xuất
          </Button>
        </div>
      </div>
    </AuthLayout>
  )
}
