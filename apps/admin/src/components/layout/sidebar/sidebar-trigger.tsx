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
    <button
      type="button"
      onClick={toggleCollapsed}
      aria-label={label}
      title={label}
      className="flex shrink-0 items-center justify-center rounded-lg p-2 text-muted transition-all duration-200 ease-in-out hover:bg-subtle hover:text-sidebar-foreground hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
    >
      {collapsed ? (
        <PanelLeftOpen size={20} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <PanelLeftClose size={20} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  )
}
