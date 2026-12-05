import { Link } from 'react-router'
import { Card } from '../components/ui'

/** Stand-in for screens that later milestones build. */
export function Placeholder({ title, milestone }: { title: string; milestone: string }) {
  return (
    <Card className="mx-auto max-w-xl text-center">
      <p className="text-4xl" aria-hidden>
        🍌
      </p>
      <h1 className="mt-2 text-xl font-bold">{title}</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">Màn hình này sẽ có ở mốc {milestone}.</p>
      <Link to="/" className="mt-4 inline-block font-semibold text-minion-500 hover:underline">
        ← Về trang chủ
      </Link>
    </Card>
  )
}

export function NotFoundPage() {
  return <Placeholder title="Không tìm thấy trang" milestone="nào cả" />
}
