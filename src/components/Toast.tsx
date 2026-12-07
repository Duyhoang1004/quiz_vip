import { createPortal } from 'react-dom'

export function Toast({ text }: { text: string }) {
  if (!text) return null
  return createPortal(
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-32 z-50 flex justify-center px-4 sm:bottom-8">
      <p className="rounded-full bg-ink/90 px-4 py-2 text-center text-sm font-semibold text-white shadow-lg dark:bg-slate-100 dark:text-ink">
        {text}
      </p>
    </div>,
    document.body,
  )
}
