import { Link, NavLink, Outlet } from 'react-router'
import { Logo } from '../components/Logo'
import { ThemeToggle } from '../components/ThemeToggle'
import { UserMenu } from '../components/UserMenu'
import { useAuth } from '../features/auth/useAuth'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-semibold transition-colors sm:px-3 ${
    isActive
      ? 'bg-white text-minion-600 shadow-sm dark:bg-night-card dark:text-minion-100'
      : 'hover:bg-banana-300/60 dark:hover:bg-night-line'
  }`

export function AppShell() {
  const { isAdmin } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="app-header sticky top-0 z-10 border-b border-banana-500/40 bg-banana-400 dark:border-night-line dark:bg-night-card">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-2.5 sm:px-4">
          <Link to="/" aria-label="QuizBanana - trang chủ">
            <Logo />
          </Link>
          <nav className="ml-auto flex items-center gap-1">
            {/* On phones the logo is the way home, to leave room for the avatar */}
            <NavLink to="/" end className={(s) => `hidden sm:inline-block ${navClass(s)}`}>
              Trang chủ
            </NavLink>
            <NavLink to="/history" className={navClass}>
              Lịch sử
            </NavLink>
            {/* Phones reach /admin through the avatar menu */}
            {isAdmin && (
              <NavLink to="/admin" className={(s) => `hidden sm:inline-block ${navClass(s)}`}>
                Admin
              </NavLink>
            )}
            <ThemeToggle />
            <UserMenu />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
