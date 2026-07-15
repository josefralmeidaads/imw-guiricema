import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@imw/ui-kit'
import { Moon, Sun } from 'lucide-react'

import { useThemeStore } from '../../store/theme.store'

/**
 * Alternância de tema dark/light do shell do admin — mesmo estilo
 * outline do botão de logout em `dashboard-layout.tsx`, para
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
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={label}
          className="rounded-md"
        >
          {isDark ? (
            <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
