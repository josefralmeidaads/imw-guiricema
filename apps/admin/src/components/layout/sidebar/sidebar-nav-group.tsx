import type { LucideIcon } from 'lucide-react'
import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'

import { useSidebarStore } from '../../../store/sidebar.store'

interface SidebarNavGroupProps {
  icon: LucideIcon
  label: string
  /** Prefixos de rota dos itens filhos — usado só para saber se o grupo deve
   *  abrir automaticamente quando a rota ativa é uma delas. */
  matchPaths: string[]
  children: ReactNode
}

/**
 * Primeiro item de menu com submenu do projeto (ver apps/admin/CLAUDE.md,
 * "RBAC no front"). Reaproveita as mesmas classes de estado ativo/hover de
 * `SidebarNavItem` no cabeçalho, e uma transição de altura via CSS Grid
 * (`grid-template-rows` 0fr↔1fr) em vez de montar/desmontar os filhos — evita
 * qualquer flicker no cálculo de rota ativa do `NavLink` de cada filho.
 *
 * Quando o sidebar global está colapsado (`useSidebarStore`), o grupo fica
 * sempre "aberto" — só os ícones dos filhos empilhados, sem cabeçalho
 * clicável nem chevron. Não há flyout/popover neste MVP (simplificação
 * deliberada, documentada no CLAUDE.md do admin).
 */
export function SidebarNavGroup({
  icon: Icon,
  label,
  matchPaths,
  children,
}: SidebarNavGroupProps) {
  const collapsed = useSidebarStore((state) => state.collapsed)
  const location = useLocation()
  const isActiveGroup = matchPaths.some((path) =>
    location.pathname.startsWith(path),
  )
  // Aberto por padrão (não só quando a rota ativa é filha do grupo) — hoje é
  // o único grupo do sidebar, não há ganho de "arrumação" em escondê-lo de
  // cara, e evita 1 clique extra pra alcançar o único menu de quem é
  // `user_music`. Reavaliar o default se o sidebar ganhar mais grupos.
  const [open, setOpen] = useState(true)

  const expanded = collapsed ? true : open

  return (
    <div className="flex flex-col gap-0.5">
      {collapsed ? null : (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className={
            'relative flex items-center gap-2.5 overflow-hidden rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-in-out motion-reduce:transition-none motion-reduce:hover:translate-x-0' +
            (isActiveGroup
              ? ' bg-subtle text-ink shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
              : ' text-muted hover:translate-x-0.5 hover:bg-subtle hover:text-ink dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50')
          }
        >
          <span
            aria-hidden="true"
            className={
              'absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-info transition-opacity duration-200' +
              (isActiveGroup ? ' opacity-100' : ' opacity-0')
            }
          />
          <Icon
            size={20}
            strokeWidth={1.75}
            className="shrink-0"
            aria-hidden="true"
          />
          <span className="flex-1 overflow-hidden whitespace-nowrap text-left">
            {label}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.75}
            className={
              'shrink-0 transition-transform duration-200 ease-in-out' +
              (open ? '' : ' -rotate-90')
            }
            aria-hidden="true"
          />
        </button>
      )}

      <div
        className={
          'grid overflow-hidden transition-[grid-template-rows] duration-300 ease-in-out' +
          (expanded ? ' grid-rows-[1fr]' : ' grid-rows-[0fr]')
        }
      >
        <div className="min-h-0 overflow-hidden">
          <div className={'flex flex-col gap-0.5' + (collapsed ? '' : ' pl-4')}>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
