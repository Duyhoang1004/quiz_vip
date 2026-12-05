import type { ReactNode } from 'react'
import { Logo } from '../../components/Logo'
import { ThemeToggle } from '../../components/ThemeToggle'

/** Centered card on a banana background, for the sign-in screens. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center bg-gradient-to-br from-banana-200 via-banana-50 to-minion-50 px-4 py-10 dark:from-night dark:via-night dark:to-night-card">
      <div className="absolute right-3 top-3">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={48} />
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Ôn trắc nghiệm cùng nhóm</p>
        </div>
        <div className="rounded-3xl border border-banana-200 bg-white p-6 shadow-lg shadow-banana-500/10 dark:border-night-line dark:bg-night-card">
          <h1 className="text-xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </div>
  )
}
