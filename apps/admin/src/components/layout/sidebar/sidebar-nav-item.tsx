import { Tooltip, TooltipContent, TooltipTrigger } from '@imw/ui-kit'
import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { useSidebarCollapsed } from './sidebar-context'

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
 * quebraria a transição de 300ms) e um `Tooltip` real (Fase 3 do
 * specs/admin-native-controls-to-shadcn.md) mostra o label ao passar o
 * mouse — só é montado quando `collapsed`, porque com o sidebar expandido
 * o label já está visível ao lado do ícone (tooltip seria redundante).
 *
 * Polimento visual 2026-07-13: `rounded-lg` (era `rounded-md`, alinhado ao
 * mesmo raio já usado nos botões da toolbar de Escalações —
 * `TOOLBAR_BUTTON_CLASS`), leve deslocamento no hover (`hover:translate-x-0.5`,
 * respeitando `prefers-reduced-motion` via `motion-reduce:*`) e uma barrinha
 * de acento (`bg-sidebar-active`, token dedicado) à esquerda do item ativo —
 * nunca cor literal fixa, ver apps/admin/CLAUDE.md ("Tema").
 *
 * Fase 3 do redesign (2026-07-13): migrado dos tokens genéricos
 * `surface`/`subtle`/`info` + literais `dark:zinc-*` para os tokens dedicados
 * `sidebar-*` (`sidebar-foreground` no texto ativo/hover, `sidebar-active` na
 * barrinha) — os valores foram calibrados na Fase 2 para bater com o resultado
 * anterior, então a migração é sem diff visual perceptível. O estado colapsado
 * agora vem de `useSidebarCollapsed()` (respeita o override do drawer mobile).
 */
export function SidebarNavItem({
  to,
  end,
  icon: Icon,
  label,
}: SidebarNavItemProps) {
  const collapsed = useSidebarCollapsed()

  const navLink = (
    <NavLink
      to={to}
      {...(end !== undefined ? { end } : {})}
      className={({ isActive }) => {
        const base =
          'relative flex items-center gap-2.5 overflow-hidden rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-x-0'
        return isActive
          ? `${base} bg-subtle text-sidebar-foreground shadow-sm`
          : `${base} text-muted hover:translate-x-0.5 hover:bg-subtle hover:text-sidebar-foreground`
      }}
    >
      {({ isActive }) => (
        <>
          <span
            aria-hidden="true"
            className={
              'absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-sidebar-active transition-opacity duration-200' +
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

  if (!collapsed) {
    return navLink
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{navLink}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}
