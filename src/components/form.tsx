import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'

const inputClass = `w-full rounded-xl border border-banana-200 bg-white px-3.5 py-2.5 text-ink
  placeholder:text-slate-400 focus:border-minion-500 focus:outline-none focus:ring-2 focus:ring-minion-500/30
  disabled:opacity-60 dark:border-night-line dark:bg-night dark:text-slate-100`

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }

export function TextField({ label, hint, id, ...props }: FieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-semibold">
        {label}
      </label>
      <input id={inputId} className={inputClass} {...props} />
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  )
}

/** Password input with a show/hide button. */
export function PasswordField({ label, hint, id, ...props }: FieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const [visible, setVisible] = useState(false)
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input id={inputId} type={visible ? 'text' : 'password'} className={`${inputClass} pr-16`} {...props} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-minion-500 hover:text-minion-700 dark:text-minion-100"
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        >
          {visible ? 'Ẩn' : 'Hiện'}
        </button>
      </div>
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  )
}

type Tone = 'error' | 'success' | 'info'
const tones: Record<Tone, string> = {
  error: 'border-bad/30 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200',
  success: 'border-ok/30 bg-green-50 text-green-800 dark:bg-green-950/40 dark:text-green-200',
  info: 'border-minion-500/30 bg-minion-50 text-minion-700 dark:bg-minion-700/20 dark:text-minion-100',
}

export function Alert({ tone = 'info', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-3.5 py-2.5 text-sm ${tones[tone]}`}>
      {children}
    </div>
  )
}
