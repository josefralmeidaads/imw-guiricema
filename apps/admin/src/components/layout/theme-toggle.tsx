import { Moon, Sun } from 'lucide-react'

import { useThemeStore } from '../../store/theme.store'

/**
 * Alternância de tema dark/light do shell do admin — mesmo estilo
 * ghost/outline do botão de logout em `dashboard-layout.tsx`, para
 * consistência visual do header (ver specs/admin-theme-toggle-sidebar.md).
 * Mostra `Moon` quando o tema é `light` (ação: "ficar escuro") e `Sun`
 * quando é `dark` (ação: "ficar claro").
 */
export function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggleTheme)
  const isDark = theme === 'dark'
  const label = isDark ? 'Ativar tema claro' : 'Ativar tema escuro'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className="flex items-center justify-center rounded-md border border-border bg-surface p-1.5 text-ink transition-colors hover:bg-subtle dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:bg-zinc-800"
    >
      {isDark ? (
        <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  )
}
