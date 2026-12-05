import { NavLink, Outlet } from 'react-router'

const tabs = [
  { to: '/admin', label: 'Tổng quan', end: true },
  { to: '/admin/members', label: 'Thành viên' },
  { to: '/admin/subjects', label: 'Môn học' },
  { to: '/admin/review', label: 'Duyệt câu' },
  { to: '/admin/reports', label: 'Báo lỗi' },
]

/** Every /admin page: a title strip and the admin sections as tabs. */
export function AdminLayout() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-minion-500 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
          Admin
        </span>
        <p className="text-sm text-slate-600 dark:text-slate-400">Quản trị QuizBanana</p>
      </div>
      <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" aria-label="Mục quản trị">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-minion-500 text-white shadow-sm'
                  : 'bg-white text-ink hover:bg-banana-100 dark:bg-night-card dark:text-slate-100 dark:hover:bg-night-line'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
