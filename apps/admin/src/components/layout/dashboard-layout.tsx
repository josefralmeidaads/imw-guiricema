import type { UserRole } from '@imw/shared'
import { FileText, LayoutDashboard, LogOut, Users, Wallet } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../../modules/auth/auth-context'

const ROLE_LABELS: Record<UserRole, string> = {
  content_admin: 'Admin de conteúdo',
  financial_manager: 'Tesouraria',
  super_admin: 'Super admin',
}

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  content_admin: 'Sem acesso ao módulo financeiro.',
  financial_manager: 'Acesso ao módulo financeiro.',
  super_admin: 'Acesso total ao sistema.',
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Visão geral',
  '/conteudo': 'Notícias & Eventos',
  '/financeiro': 'Financeiro',
  '/usuarios': 'Usuários',
}

function navLinkClassName({ isActive }: { isActive: boolean }): string {
  const base =
    'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors'
  return isActive
    ? `${base} bg-subtle text-ink`
    : `${base} text-muted hover:bg-subtle hover:text-ink`
}

/**
 * Shell do dashboard: sidebar fixa + topbar (ver docs/admin-conteudo-imw.html).
 * Item "Financeiro" só renderiza para `financial_manager`/`super_admin` — a
 * mesma regra que o `RoleGuard` aplica na rota (ver .claude/skills/rbac-guard-checklist).
 */
export function DashboardLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const canSeeConteudo =
    user?.role === 'content_admin' || user?.role === 'super_admin'
  const canSeeFinanceiro =
    user?.role === 'financial_manager' || user?.role === 'super_admin'
  const canSeeUsuarios = user?.role === 'super_admin'
  const pageTitle = PAGE_TITLES[location.pathname] ?? 'Painel administrativo'

  const handleLogout = async (): Promise<void> => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="flex w-[230px] flex-shrink-0 flex-col border-r border-border bg-surface p-4">
        <div className="mb-4 border-b border-border pb-4">
          <p className="text-sm font-bold text-ink">IMW Guiricema</p>
          <p className="mt-0.5 text-xs text-muted">Painel administrativo</p>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5">
          <NavLink to="/" end className={navLinkClassName}>
            <LayoutDashboard size={20} strokeWidth={1.75} aria-hidden="true" />
            Visão geral
          </NavLink>

          {canSeeConteudo ? (
            <NavLink to="/conteudo" className={navLinkClassName}>
              <FileText size={20} strokeWidth={1.75} aria-hidden="true" />
              Notícias &amp; Eventos
            </NavLink>
          ) : null}

          {canSeeFinanceiro ? (
            <NavLink to="/financeiro" className={navLinkClassName}>
              <Wallet size={20} strokeWidth={1.75} aria-hidden="true" />
              Financeiro
            </NavLink>
          ) : null}

          {canSeeUsuarios ? (
            <NavLink to="/usuarios" className={navLinkClassName}>
              <Users size={20} strokeWidth={1.75} aria-hidden="true" />
              Usuários
            </NavLink>
          ) : null}
        </nav>

        {/* `user.role` é tipado como `UserRole | null` (ver auth-context.tsx),
            mas quem chega até este layout já passou pelo RoleGuard, que
            redireciona role: null para /pendente antes daqui — na prática
            nunca é null neste ponto. Guard defensivo mesmo assim, só pra
            satisfazer o tipo sem precisar de `Record<UserRole | null, ...>`. */}
        {user?.role ? (
          <div className="mt-4 rounded-md bg-subtle p-3">
            <p className="text-sm font-semibold text-ink">
              {ROLE_LABELS[user.role]}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {ROLE_DESCRIPTIONS[user.role]}
            </p>
          </div>
        ) : null}
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border bg-surface px-6 py-3.5">
          <h1 className="text-base font-semibold text-ink">{pageTitle}</h1>

          <div className="flex items-center gap-3">
            <span className="text-sm text-muted">{user?.name}</span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-subtle"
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
