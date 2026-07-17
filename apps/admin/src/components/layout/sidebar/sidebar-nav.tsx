import {
  BarChart3,
  Bot,
  CalendarDays,
  FileText,
  LayoutDashboard,
  Mic2,
  Projector,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { useAuth } from '../../../modules/auth/auth-context'
import { useSidebarCollapsed } from './sidebar-context'
import { SidebarNavGroup } from './sidebar-nav-group'
import { SidebarNavItem } from './sidebar-nav-item'

/**
 * Seção rotulada do sidebar (Fase 3 do redesign — brief shadcn.io). O `label`
 * (`text-xs uppercase text-muted`) é puramente visual e some quando o sidebar
 * está colapsado (só ícones). Quando `label` é omitido, a seção agrupa os
 * filhos sem cabeçalho de texto — usado pela seção Escalações, cujo próprio
 * `SidebarNavGroup` (cabeçalho "Escalações" + chevron) já serve de rótulo,
 * evitando o texto redundante "ESCALAÇÕES / Escalações" empilhado.
 */
function SidebarSection({
  label,
  children,
}: {
  label?: string
  children: ReactNode
}) {
  const collapsed = useSidebarCollapsed()

  return (
    <div className="flex flex-col gap-0.5">
      {!collapsed && label ? (
        <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-muted">
          {label}
        </p>
      ) : null}
      {children}
    </div>
  )
}

/**
 * Navegação do sidebar reaproveitada pelo sidebar fixo (`dashboard-layout.tsx`)
 * e pelo drawer mobile (`mobile-nav.tsx`) — RBAC em UM único lugar, então as
 * duas superfícies mostram exatamente os mesmos itens por perfil.
 *
 * Fase 3: itens agrupados em seções rotuladas (Principal / Conteúdo / Gestão /
 * Escalações / Administração). **A reorganização é puramente visual — a
 * condicional de role de CADA item é idêntica à anterior** (mesmo `canSee*`
 * que o `RoleGuard` aplica na rota). O rótulo de uma seção só aparece se ao
 * menos um item dela é visível ao perfil (ex.: "Conteúdo" some para quem não é
 * content_admin/super_admin), sem nunca mover um item para um perfil que não
 * o tinha. Item "Financeiro" segue exclusivo de financial_manager/super_admin,
 * "Usuários"/"Analytics" de super_admin, e Escalações de
 * content_admin/super_admin/user_music (ver apps/admin/CLAUDE.md, "RBAC").
 */
export function SidebarNav() {
  const { user } = useAuth()

  const canSeeConteudo =
    user?.role === 'content_admin' || user?.role === 'super_admin'
  // Seção própria, separada de Conteúdo e Escalações (decisão confirmada
  // 2026-07-17, ver specs/agenda-whatsapp-ia-eventos.md) — mesmo grupo de
  // role que já pode editar a lista de remetentes autorizados no backend
  // (requireRole('content_admin', 'super_admin') em agenda-ia.routes.ts).
  const canSeeAgendaIa =
    user?.role === 'content_admin' || user?.role === 'super_admin'
  const canSeeFinanceiro =
    user?.role === 'financial_manager' || user?.role === 'super_admin'
  const canSeeUsuarios = user?.role === 'super_admin'
  // Dado de tráfego é sensível o bastante pra ficar restrito a super_admin,
  // mesmo padrão de dado financeiro (ver specs/analytics-admin-dashboard.md
  // e o requireRole('super_admin') em GET /analytics/summary|top-clicks).
  const canSeeAnalytics = user?.role === 'super_admin'
  // Mídia e Louvor são gerenciados por roles gestores ISOLADOS um do outro
  // (content_admin nunca vê Louvor, content_admin_louvor nunca vê Mídia) —
  // só super_admin vê os dois submenus. Ver specs/escalacoes-louvor-rodizio.md.
  const canSeeMidia =
    user?.role === 'content_admin' ||
    user?.role === 'super_admin' ||
    user?.role === 'user_music'
  const canSeeLouvor =
    user?.role === 'content_admin_louvor' ||
    user?.role === 'super_admin' ||
    user?.role === 'louvor_vocal' ||
    user?.role === 'louvor_back_vocal' ||
    user?.role === 'louvor_instrumental'
  const canSeeEscalacoes = canSeeMidia || canSeeLouvor
  const canSeeGestao = canSeeFinanceiro || canSeeUsuarios || canSeeAnalytics

  return (
    <nav className="flex flex-1 flex-col gap-0.5">
      <SidebarSection label="Principal">
        <SidebarNavItem to="/" end icon={LayoutDashboard} label="Visão geral" />
      </SidebarSection>

      {canSeeConteudo ? (
        <SidebarSection label="Conteúdo">
          <SidebarNavItem
            to="/conteudo"
            icon={FileText}
            label="Notícias & Agenda"
          />
        </SidebarSection>
      ) : null}

      {canSeeAgendaIa ? (
        <SidebarSection label="Automações">
          <SidebarNavItem to="/agenda-ia" icon={Bot} label="Agenda IA" />
        </SidebarSection>
      ) : null}

      {canSeeGestao ? (
        <SidebarSection label="Gestão">
          {canSeeFinanceiro ? (
            <SidebarNavItem to="/financeiro" icon={Wallet} label="Financeiro" />
          ) : null}
          {canSeeUsuarios ? (
            <SidebarNavItem to="/usuarios" icon={Users} label="Usuários" />
          ) : null}
          {canSeeAnalytics ? (
            <SidebarNavItem
              to="/analytics"
              icon={BarChart3}
              label="Analytics"
            />
          ) : null}
        </SidebarSection>
      ) : null}

      {canSeeEscalacoes ? (
        <SidebarSection>
          <SidebarNavGroup
            icon={CalendarDays}
            label="Escalações"
            matchPaths={['/escalacoes']}
          >
            {canSeeMidia ? (
              <SidebarNavItem
                to="/escalacoes/midia"
                icon={Projector}
                label="Mídia (Projeção / Stories)"
              />
            ) : null}
            {canSeeLouvor ? (
              <SidebarNavItem
                to="/escalacoes/louvor"
                icon={Mic2}
                label="Louvor (Vocal)"
              />
            ) : null}
          </SidebarNavGroup>
        </SidebarSection>
      ) : null}

      {/* Segurança (login biométrico/Passkeys) — visível a QUALQUER role
          autenticado, sem checagem extra (cada pessoa só mexe nas próprias
          credenciais, ver specs/webauthn-biometric-login.md). */}
      <SidebarSection label="Administração">
        <SidebarNavItem to="/seguranca" icon={ShieldCheck} label="Segurança" />
      </SidebarSection>
    </nav>
  )
}
