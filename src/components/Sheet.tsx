import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Panel that slides up from the bottom on phones (a centred dialog on wider screens). Esc or a tap outside closes it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    // The page behind stays put while the sheet is open
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  return createPortal(
    <div data-no-swipe role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div
        className="relative max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]
          shadow-xl motion-safe:animate-sheet-up sm:max-w-lg sm:rounded-3xl sm:p-5 dark:bg-night-card"
      >
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-banana-200 sm:hidden dark:bg-night-line" aria-hidden />
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-banana-100 active:bg-banana-100 dark:hover:bg-night-line"
          >
            Đóng
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
