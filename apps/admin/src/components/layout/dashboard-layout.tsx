import type { UserRole } from '@imw/shared'
import {
  CalendarDays,
  FileText,
  LayoutDashboard,
  LogOut,
  Mic2,
  Projector,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../../modules/auth/auth-context'
import { useSidebarStore } from '../../store/sidebar.store'
import { Sidebar } from './sidebar/sidebar'
import { SidebarNavGroup } from './sidebar/sidebar-nav-group'
import { SidebarNavItem } from './sidebar/sidebar-nav-item'
import { SidebarTrigger } from './sidebar/sidebar-trigger'
import { ThemeToggle } from './theme-toggle'

const ROLE_LABELS: Record<UserRole, string> = {
  content_admin: 'Admin de conteúdo',
  financial_manager: 'Tesouraria',
  super_admin: 'Super admin',
  user_music: 'Mídia',
}

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  content_admin: 'Sem acesso ao módulo financeiro.',
  financial_manager: 'Acesso ao módulo financeiro.',
  super_admin: 'Acesso total ao sistema.',
  user_music: 'Acesso só à escala de Mídia (Projeção/Stories).',
}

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
 * Shell do dashboard: sidebar colapsável + topbar (ver
 * specs/admin-theme-toggle-sidebar.md). Item "Financeiro" só renderiza para
 * `financial_manager`/`super_admin` — a mesma regra que o `RoleGuard` aplica
 * na rota (ver .claude/skills/rbac-guard-checklist).
 */
export function DashboardLayout() {
  const { user, logout } = useAuth()
  const collapsed = useSidebarStore((state) => state.collapsed)
  const location = useLocation()
  const navigate = useNavigate()

  const canSeeConteudo =
    user?.role === 'content_admin' || user?.role === 'super_admin'
  const canSeeFinanceiro =
    user?.role === 'financial_manager' || user?.role === 'super_admin'
  const canSeeUsuarios = user?.role === 'super_admin'
  const canSeeEscalacoes =
    user?.role === 'content_admin' ||
    user?.role === 'super_admin' ||
    user?.role === 'user_music'
  const pageTitle = PAGE_TITLES[location.pathname] ?? 'Painel administrativo'

  const handleLogout = async (): Promise<void> => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-bg dark:bg-zinc-950">
      <Sidebar>
        <div className="flex flex-col p-4">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-4 dark:border-zinc-800">
            <div
              className={
                'overflow-hidden transition-[width,opacity] duration-300 ease-in-out' +
                (collapsed ? ' w-0 opacity-0' : ' w-auto opacity-100')
              }
            >
              <p className="whitespace-nowrap text-sm font-bold text-ink dark:text-zinc-50">
                IMW Guiricema
              </p>
              <p className="mt-0.5 whitespace-nowrap text-xs text-muted dark:text-zinc-400">
                Painel administrativo
              </p>
            </div>
            <SidebarTrigger />
          </div>

          <nav className="flex flex-1 flex-col gap-0.5">
            <SidebarNavItem
              to="/"
              end
              icon={LayoutDashboard}
              label="Visão geral"
            />

            {canSeeConteudo ? (
              <SidebarNavItem
                to="/conteudo"
                icon={FileText}
                label="Notícias & Eventos"
              />
            ) : null}

            {canSeeFinanceiro ? (
              <SidebarNavItem
                to="/financeiro"
                icon={Wallet}
                label="Financeiro"
              />
            ) : null}

            {canSeeUsuarios ? (
              <SidebarNavItem to="/usuarios" icon={Users} label="Usuários" />
            ) : null}

            {canSeeEscalacoes ? (
              <SidebarNavGroup
                icon={CalendarDays}
                label="Escalações"
                matchPaths={['/escalacoes']}
              >
                <SidebarNavItem
                  to="/escalacoes/midia"
                  icon={Projector}
                  label="Mídia (Projeção / Stories)"
                />
                <SidebarNavItem
                  to="/escalacoes/louvor"
                  icon={Mic2}
                  label="Louvor (Vocal)"
                />
              </SidebarNavGroup>
            ) : null}

            {/* Segurança (login biométrico/Passkeys) — visível a QUALQUER
                role autenticado, sem checagem extra (cada pessoa só mexe nas
                próprias credenciais, ver specs/webauthn-biometric-login.md). */}
            <SidebarNavItem
              to="/seguranca"
              icon={ShieldCheck}
              label="Segurança"
            />
          </nav>

          {/* `user.role` é tipado como `UserRole | null` (ver auth-context.tsx),
              mas quem chega até este layout já passou pelo RoleGuard, que
              redireciona role: null para /pendente antes daqui — na prática
              nunca é null neste ponto. Guard defensivo mesmo assim, só pra
              satisfazer o tipo sem precisar de `Record<UserRole | null, ...>`. */}
          {user?.role ? (
            <div
              className={
                'mt-4 overflow-hidden rounded-md bg-subtle transition-[width,opacity,padding] duration-300 ease-in-out dark:bg-zinc-800' +
                (collapsed ? ' w-0 p-0 opacity-0' : ' w-auto p-3 opacity-100')
              }
            >
              <p className="whitespace-nowrap text-sm font-semibold text-ink dark:text-zinc-50">
                {ROLE_LABELS[user.role]}
              </p>
              <p className="mt-1 whitespace-nowrap text-xs leading-relaxed text-muted dark:text-zinc-400">
                {ROLE_DESCRIPTIONS[user.role]}
              </p>
            </div>
          ) : null}
        </div>
      </Sidebar>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-surface px-6 py-3.5 dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-base font-semibold text-ink dark:text-zinc-50">
            {pageTitle}
          </h1>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="text-sm text-muted dark:text-zinc-400">
              {user?.name}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-subtle dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:bg-zinc-800"
            >
              <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
              Sair
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
