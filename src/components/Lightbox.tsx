import { useEffect } from 'react'
import { createPortal } from 'react-dom'

/** Full-screen image viewer; click anywhere or press Esc to close. */
export function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Rendered on <body>: the question it belongs to may be sliding (a transform), which would trap a fixed layer
  return createPortal(
    <div
      data-no-swipe
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={onClose}
      className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/80 p-3"
    >
      <img src={src} alt={alt} className="max-h-full max-w-full rounded-lg bg-white object-contain" />
      <button
        type="button"
        onClick={onClose}
        className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1.5 text-sm font-bold text-ink"
      >
        Đóng ✕
      </button>
    </div>,
    document.body,
  )
}
