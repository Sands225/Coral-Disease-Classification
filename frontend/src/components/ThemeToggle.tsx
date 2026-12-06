import { Moon, Sun } from 'lucide-react'
import clsx from 'clsx'
import { useTheme } from '../hooks/useTheme'

interface ThemeToggleProps {
  className?: string
  showLabel?: boolean
}

export default function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme()

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
      title={isDark ? 'Mode Terang' : 'Mode Gelap'}
      className={clsx(
        'inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-primary',
        showLabel ? 'px-3 py-1.5 text-xs font-semibold' : 'p-2',
        className
      )}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? 'Terang' : 'Gelap'}</span>}
    </button>
  )
}
