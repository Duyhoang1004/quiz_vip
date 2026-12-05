import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from './useAuth'

export function FullPageSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3">
        <span className="animate-bounce text-4xl" aria-hidden>
          🍌
        </span>
        <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Đang tải…</span>
      </div>
    </div>
  )
}

/** Approved members only. Visitors go to /login, pending/rejected accounts to /pending. */
export function RequireMember({ children }: { children?: ReactNode }) {
  const { session, profile, loading, isMember, recovering } = useAuth()
  const location = useLocation()

  if (!isSupabaseConfigured) return <Navigate to="/setup" replace />
  if (loading) return <FullPageSpinner />
  if (recovering) return <Navigate to="/reset-password" replace />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (!profile || !isMember) return <Navigate to="/pending" replace />
  return children ?? <Outlet />
}

export function RequireAdmin({ children }: { children?: ReactNode }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) return <Navigate to="/" replace />
  return children ?? <Outlet />
}

/** Login/sign-up pages: an already signed-in user is sent on. */
export function GuestOnly({ children }: { children?: ReactNode }) {
  const { session, loading, isMember, recovering } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageSpinner />
  if (recovering) return <Navigate to="/reset-password" replace />
  if (session) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={isMember ? from || '/' : '/pending'} replace />
  }
  return children ?? <Outlet />
}
