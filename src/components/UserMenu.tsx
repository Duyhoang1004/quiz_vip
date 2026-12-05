import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/useAuth'
import { supabase } from '../lib/supabase'

/** Avatar button in the header: profile, admin pages, sign out. */
export function UserMenu() {
  const { profile, isAdmin, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Admins see how many people are waiting for approval
  const pending = useQuery({
    queryKey: ['admin', 'pending-count'],
    enabled: isAdmin,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
      if (error) throw error
      return count ?? 0
    },
  })

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!profile) return null
  const name = profile.display_name || profile.email
  const waiting = pending.data ?? 0
  const item = 'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-banana-100 dark:hover:bg-night-line'

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Tài khoản: ${name}`}
        className="relative flex items-center rounded-full ring-2 ring-white/70 dark:ring-night-line"
      >
        {profile.avatar_url ? (
          <img src={profile.avatar_url} alt="" className="size-9 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid size-9 place-items-center rounded-full bg-minion-500 font-bold text-white">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        {waiting > 0 && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-banana-400 bg-bad" />}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-banana-200 bg-white p-2 shadow-xl dark:border-night-line dark:bg-night-card"
        >
          <div className="px-3 py-2">
            <p className="truncate font-bold">{profile.display_name || 'Bạn'}</p>
            <p className="truncate text-xs text-slate-500">{profile.email}</p>
          </div>
          <hr className="my-1 border-banana-100 dark:border-night-line" />
          <Link role="menuitem" to="/profile" className={item} onClick={() => setOpen(false)}>
            Hồ sơ
          </Link>
          {isAdmin && (
            <>
              <Link role="menuitem" to="/admin/members" className={item} onClick={() => setOpen(false)}>
                Thành viên
                {waiting > 0 && (
                  <span className="rounded-full bg-bad px-2 py-0.5 text-xs font-semibold text-white">{waiting} chờ duyệt</span>
                )}
              </Link>
              <Link role="menuitem" to="/admin/subjects" className={item} onClick={() => setOpen(false)}>
                Quản lý môn
              </Link>
            </>
          )}
          <hr className="my-1 border-banana-100 dark:border-night-line" />
          <button role="menuitem" type="button" onClick={() => void signOut()} className={`${item} w-full text-left text-bad dark:text-red-300`}>
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  )
}
