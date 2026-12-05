import { useTheme, type ThemeChoice } from '../lib/theme'

const next: Record<ThemeChoice, ThemeChoice> = { system: 'light', light: 'dark', dark: 'system' }
const icon: Record<ThemeChoice, string> = { system: '🖥️', light: '☀️', dark: '🌙' }
const label: Record<ThemeChoice, string> = { system: 'Theo máy', light: 'Sáng', dark: 'Tối' }

export function ThemeToggle() {
  const { choice, setChoice } = useTheme()
  return (
    <button
      type="button"
      onClick={() => setChoice(next[choice])}
      className="whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium hover:bg-banana-200 dark:hover:bg-night-line"
      title={`Giao diện: ${label[choice]} (bấm để đổi)`}
      aria-label={`Giao diện: ${label[choice]}`}
    >
      <span aria-hidden>{icon[choice]}</span>
      <span className="ml-1 hidden sm:inline">{label[choice]}</span>
    </button>
  )
}
