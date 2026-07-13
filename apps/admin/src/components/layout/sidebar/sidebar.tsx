import type { ReactNode } from 'react'

import { useSidebarStore } from '../../../store/sidebar.store'

interface SidebarProps {
  children: ReactNode
}

/**
 * Casca do sidebar do shell admin — Sidebar simplificado no espírito do
 * shadcn/ui (colapsa para modo "só ícone" com animação de largura, sem
 * variante mobile/Sheet, sem atalho de teclado — ver
 * specs/admin-theme-toggle-sidebar.md, Parte 2). `transition-[width]` é a
 * MESMA classe de transição em toda a largura, o que garante a animação
 * suave; `overflow-hidden` evita que texto vaze durante a transição.
 * Header/nav/footer entram como `children` simples, compostos direto em
 * `dashboard-layout.tsx` (sem sub-componentes `SidebarHeader`/`SidebarFooter`
 * — escopo enxuto).
 */
export function Sidebar({ children }: SidebarProps) {
  const collapsed = useSidebarStore((state) => state.collapsed)

  return (
    <aside
      className={
        'flex flex-shrink-0 flex-col overflow-hidden border-r border-border bg-surface shadow-sm transition-[width] duration-300 ease-in-out motion-reduce:transition-none dark:border-zinc-800 dark:bg-zinc-900' +
        (collapsed ? ' w-[68px]' : ' w-60')
      }
    >
      {children}
    </aside>
  )
}
