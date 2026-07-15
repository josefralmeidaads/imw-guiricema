import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@imw/ui-kit'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'

import { useSidebarStore } from '../../../store/sidebar.store'

/**
 * Botão de colapsar/expandir o sidebar do shell admin — ícone troca
 * conforme o estado (ver specs/admin-theme-toggle-sidebar.md, Parte 2).
 */
export function SidebarTrigger() {
  const collapsed = useSidebarStore((state) => state.collapsed)
  const toggleCollapsed = useSidebarStore((state) => state.toggleCollapsed)
  const label = collapsed ? 'Expandir menu' : 'Recolher menu'

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="subtle"
          size="icon"
          onClick={toggleCollapsed}
          aria-label={label}
          className="rounded-lg transition-all duration-200 ease-in-out hover:text-sidebar-foreground hover:shadow-sm motion-reduce:transition-none"
        >
          {collapsed ? (
            <PanelLeftOpen size={20} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <PanelLeftClose size={20} strokeWidth={1.75} aria-hidden="true" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
