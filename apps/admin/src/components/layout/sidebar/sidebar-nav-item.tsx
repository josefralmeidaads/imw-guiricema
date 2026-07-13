import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { useSidebarStore } from '../../../store/sidebar.store'

interface SidebarNavItemProps {
  to: string
  end?: boolean
  icon: LucideIcon
  label: string
}

/**
 * Item de navegação do sidebar — mesma lógica de active state que o
 * `navLinkClassName` original de `dashboard-layout.tsx` já tinha (`bg-subtle
 * text-ink` ativo / `text-muted hover:bg-subtle hover:text-ink` inativo, com
 * `dark:` correspondentes), agora ciente do estado colapsado (ver
 * specs/admin-theme-toggle-sidebar.md, Parte 2): quando colapsado, o label
 * some via `w-0 opacity-0 overflow-hidden` (nunca `display:none`, que
 * quebraria a transição de 300ms) e o `title` vira o tooltip nativo do
 * browser.
 *
 * Polimento visual 2026-07-13: `rounded-lg` (era `rounded-md`, alinhado ao
 * mesmo raio já usado nos botões da toolbar de Escalações —
 * `TOOLBAR_BUTTON_CLASS`), leve deslocamento no hover (`hover:translate-x-0.5`,
 * respeitando `prefers-reduced-motion` via `motion-reduce:*`) e uma barrinha
 * de acento (`bg-info`, token semântico) à esquerda do item ativo — nunca cor
 * literal fixa, ver apps/admin/CLAUDE.md ("Tema").
 */
export function SidebarNavItem({
  to,
  end,
  icon: Icon,
  label,
}: SidebarNavItemProps) {
  const collapsed = useSidebarStore((state) => state.collapsed)

  return (
    <NavLink
      to={to}
      {...(end !== undefined ? { end } : {})}
      title={label}
      className={({ isActive }) => {
        const base =
          'relative flex items-center gap-2.5 overflow-hidden rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-in-out motion-reduce:transition-none motion-reduce:hover:translate-x-0'
        return isActive
          ? `${base} bg-subtle text-ink shadow-sm dark:bg-zinc-800 dark:text-zinc-50`
          : `${base} text-muted hover:translate-x-0.5 hover:bg-subtle hover:text-ink dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50`
      }}
    >
      {({ isActive }) => (
        <>
          <span
            aria-hidden="true"
            className={
              'absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-info transition-opacity duration-200' +
              (isActive ? ' opacity-100' : ' opacity-0')
            }
          />
          <Icon
            size={20}
            strokeWidth={1.75}
            className="shrink-0"
            aria-hidden="true"
          />
          <span
            className={
              'overflow-hidden whitespace-nowrap transition-[width,opacity] duration-300 ease-in-out' +
              (collapsed ? ' w-0 opacity-0' : ' w-auto opacity-100')
            }
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  )
}
