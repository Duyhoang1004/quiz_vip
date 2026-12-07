import { useCallback, useEffect, useState } from 'react'

type Message = { text: string; ms: number; id: number }

/** A short message near the bottom of the screen that goes away on its own. */
export function useToast() {
  const [message, setMessage] = useState<Message | null>(null)
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), message.ms)
    return () => clearTimeout(t)
  }, [message])
  const show = useCallback((text: string, ms = 1800) => setMessage({ text, ms, id: Date.now() }), [])
  return [message?.text ?? '', show] as const
}
