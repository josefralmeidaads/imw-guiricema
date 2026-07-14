import { LogOut } from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../../modules/auth/auth-context'
import { useSidebarStore } from '../../store/sidebar.store'
import { MobileNav } from './sidebar/mobile-nav'
import { Sidebar } from './sidebar/sidebar'
import { SidebarNav } from './sidebar/sidebar-nav'
import { SidebarTrigger } from './sidebar/sidebar-trigger'
import { SidebarUserCard } from './sidebar/sidebar-user-card'
import { ThemeToggle } from './theme-toggle'

const PAGE_TITLES: Record<string, string> = {
  '/': 'Visão geral',
  '/conteudo': 'Notícias & Eventos',
  '/financeiro': 'Financeiro',
  '/usuarios': 'Usuários',
  '/escalacoes/midia': 'Escalações — Mídia',
  '/escalacoes/louvor': 'Escalações — Louvor',
  '/seguranca': 'Segurança',
}

/**
 * Shell do dashboard: sidebar colapsável (`≥ md`) + drawer mobile (`< md`,
 * `MobileNav`) + topbar. A condicional de role de cada item de menu vive em
 * `SidebarNav` (reaproveitado pelo sidebar fixo e pelo drawer) — a mesma regra
 * que o `RoleGuard` aplica na rota (ver .claude/skills/rbac-guard-checklist).
 *
 * Fase 3 do redesign (2026-07-13): (1) sidebar migrado para os tokens
 * `sidebar-*` e o shell para tokens puros (`bg-bg`/`bg-surface`/
 * `border-*`), removendo os literais `dark:bg-zinc-950/900/800` que venciam o
 * token no dark (o "seam" da Fase 2); (2) nav agrupada em seções rotuladas
 * (`SidebarNav`); (3) navegação mobile em drawer.
 */
export function DashboardLayout() {
  const { user, logout } = useAuth()
  const collapsed = useSidebarStore((state) => state.collapsed)
  const location = useLocation()
  const navigate = useNavigate()

  const pageTitle = PAGE_TITLES[location.pathname] ?? 'Painel administrativo'

  const handleLogout = async (): Promise<void> => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink focus:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Pular para o conteúdo
      </a>
      <Sidebar>
        <div className="flex flex-col p-4">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-sidebar-border pb-4">
            <div
              className={
                'overflow-hidden transition-[width,opacity] duration-300 ease-in-out motion-reduce:transition-none' +
                (collapsed ? ' w-0 opacity-0' : ' w-auto opacity-100')
              }
            >
              <p className="whitespace-nowrap text-sm font-bold text-sidebar-foreground">
                IMW Guiricema
              </p>
              <p className="mt-0.5 whitespace-nowrap text-xs text-muted">
                Painel administrativo
              </p>
            </div>
            <SidebarTrigger />
          </div>

          <SidebarNav />
          <SidebarUserCard />
        </div>
      </Sidebar>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-surface px-4 py-3.5 md:px-6">
          <div className="flex items-center gap-3">
            <MobileNav />
            <h1 className="text-base font-semibold text-ink">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="hidden text-sm text-muted sm:inline">
              {user?.name}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </header>

        <main id="main-content" role="main" className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
