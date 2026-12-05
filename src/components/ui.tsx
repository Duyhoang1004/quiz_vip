import type { ButtonHTMLAttributes, HTMLAttributes } from 'react'
import { Link, type LinkProps } from 'react-router'

type Variant = 'primary' | 'secondary' | 'ghost'

const variants: Record<Variant, string> = {
  // Dark text on banana yellow: white on yellow is unreadable
  primary:
    'bg-banana-400 text-ink hover:bg-banana-500 active:bg-banana-600 shadow-sm shadow-banana-600/30',
  secondary: 'bg-minion-500 text-white hover:bg-minion-600 active:bg-minion-700 shadow-sm',
  ghost:
    'bg-transparent text-ink hover:bg-banana-100 dark:text-slate-100 dark:hover:bg-night-line',
}

const buttonClass = (variant: Variant, className: string) =>
  `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold
   transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />
}

/** A link that looks like a button (never nest <button> inside <a>). */
export function ButtonLink({
  variant = 'primary',
  className = '',
  ...props
}: LinkProps & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />
}

export function Card({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-2xl border border-banana-200 bg-white p-5 shadow-sm
        dark:border-night-line dark:bg-night-card ${className}`}
      {...props}
    />
  )
}
