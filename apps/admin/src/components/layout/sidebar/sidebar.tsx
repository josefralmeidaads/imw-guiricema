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
 *
 * Fase 3 do redesign (2026-07-13): (1) migrado de `bg-surface`/`border-border`
 * + literais `dark:zinc-*` para os tokens dedicados `bg-sidebar-background`/
 * `border-sidebar-border` (valores calibrados na Fase 2 para bater com o
 * anterior — sem diff visual no light; no dark, alinha o chrome às demais
 * superfícies slate, fechando o "seam" da Fase 2). (2) `hidden md:flex`: o
 * sidebar fixo só aparece a partir de `md` (768px); abaixo disso a navegação
 * vira o drawer de `mobile-nav.tsx`. As larguras `w-60`/`w-[68px]` (testadas em
 * e2e/financeiro/theme-and-sidebar.spec.ts) NÃO mudaram.
 */
export function Sidebar({ children }: SidebarProps) {
  const collapsed = useSidebarStore((state) => state.collapsed)

  return (
    <aside
      className={
        'hidden flex-shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar-background shadow-sm transition-[width] duration-300 ease-in-out motion-reduce:transition-none md:flex' +
        (collapsed ? ' w-[68px]' : ' w-60')
      }
    >
      {children}
    </aside>
  )
}
