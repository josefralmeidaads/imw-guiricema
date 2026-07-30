import {
  CalendarDays,
  FileText,
  type LucideIcon,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { Breadcrumbs } from '../components/breadcrumbs'
import { useAuth } from '../modules/auth/auth-context'

interface ModuleShortcut {
  to: string
  icon: LucideIcon
  accentColor: string
  title: string
  description: string
}

/** Mesma paleta de acento por módulo já usada nas telas de destino — a Home
 *  só REAPROVEITA (nunca inventa uma paleta própria, ver
 *  specs/dashboard-components.md): azul de Conteúdo = mesma cor de
 *  `content_admin` em `users-page.tsx` (`ROLE_ACCENT_COLORS`) e de
 *  `NEUTRAL_ACCENT_COLOR` em financeiro; verde de Financeiro = mesma cor de
 *  `INCOME_ACCENT_COLOR`/`financial_manager`; ciano de Usuários/Segurança =
 *  mesmo `MODULE_ACCENT_COLOR` de `users-page.tsx`/`security-page.tsx`;
 *  indigo de Escalações = mesmo `MODULE_ACCENT_COLOR` de
 *  `modules/escalacoes/lib/colors.ts`. */
const CONTEUDO_ACCENT_COLOR = '#2563EB'
const FINANCEIRO_ACCENT_COLOR = '#16A34A'
const USUARIOS_ACCENT_COLOR = '#0891B2'
const ESCALACOES_ACCENT_COLOR = '#4F46E5'
// Mesma cor de LOUVOR_MODULE_ACCENT_COLOR (modules/escalacoes/lib/louvor-colors.ts).
const LOUVOR_ACCENT_COLOR = '#D97706'
const SEGURANCA_ACCENT_COLOR = '#0891B2'

/** Atalho de módulo — mesma forma de card usada nos KPIs de
 *  `dashboard-section.tsx` (ícone em caixa de acento + hover
 *  `-translate-y-0.5`/`shadow-md`), mas navegável (`Link`) em vez de
 *  informativo. Ícone reaproveita exatamente o mesmo componente Lucide do
 *  item correspondente em `sidebar-nav.tsx` — consistência visual entre
 *  sidebar e atalhos da Home. */
function ModuleShortcutCard({ shortcut }: { shortcut: ModuleShortcut }) {
  const Icon = shortcut.icon

  return (
    <Link
      to={shortcut.to}
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
        style={{
          backgroundColor: `${shortcut.accentColor}1F`,
          color: shortcut.accentColor,
        }}
        aria-hidden="true"
      >
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <div>
        <p className="font-medium text-ink">{shortcut.title}</p>
        <p className="mt-0.5 text-sm text-muted">{shortcut.description}</p>
      </div>
    </Link>
  )
}

/**
 * Dashboard "/" — acessível a qualquer role autenticado (inclusive `user_music`,
 * o perfil de menor privilégio). Indicadores agregados de verdade chegam em
 * uma rodada futura (Fase 6 não inclui novas métricas, só regressão
 * transversal); por ora a tela é puramente estática (saudação + atalhos para
 * os módulos liberados), sem chamada de API — não há skeleton/empty/erro
 * porque não há dado assíncrono para carregar (ver
 * specs/dashboard-components.md, "Estados de UI obrigatórios": só se aplica a
 * tela que busca dado).
 *
 * A visibilidade de cada atalho usa EXATAMENTE a mesma condição de role que
 * `sidebar-nav.tsx` aplica ao item equivalente (e que o `RoleGuard` reforça
 * na rota, ver router.tsx) — nunca uma regra própria da Home. Segurança
 * (`/seguranca`) fica de fora do RBAC condicional de propósito: é acessível a
 * qualquer role autenticado, mesmo espírito do item "Segurança" no sidebar.
 *
 * `Breadcrumbs` (Fase 5 do redesign shadcn.io) aqui é só o item raiz
 * "Painel" — a Home não tem página-mãe.
 */
export function DashboardHomePage() {
  const { user } = useAuth()

  const canSeeConteudo =
    user?.role === 'content_admin' || user?.role === 'super_admin'
  const canSeeFinanceiro =
    user?.role === 'financial_manager' || user?.role === 'super_admin'
  const canSeeUsuarios = user?.role === 'super_admin'
  // Mídia e Louvor são shortcuts separados (mesma condição de
  // canSeeMidia/canSeeLouvor de sidebar-nav.tsx — cada perfil gestor só vê o
  // atalho do seu próprio submenu; só super_admin vê os dois, ver
  // specs/escalacoes-louvor-rodizio.md).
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

  const shortcuts: ModuleShortcut[] = [
    canSeeConteudo && {
      to: '/conteudo',
      icon: FileText,
      accentColor: CONTEUDO_ACCENT_COLOR,
      title: 'Notícias & Agenda',
      description:
        'Publique notícias, eventos, ministérios e gerencie o carousel do site.',
    },
    canSeeFinanceiro && {
      to: '/financeiro',
      icon: Wallet,
      accentColor: FINANCEIRO_ACCENT_COLOR,
      title: 'Financeiro',
      description: 'Lançamentos, relatórios mensais e cota orçamentária.',
    },
    canSeeUsuarios && {
      to: '/usuarios',
      icon: Users,
      accentColor: USUARIOS_ACCENT_COLOR,
      title: 'Usuários',
      description: 'Aprove cadastros e gerencie perfis de acesso.',
    },
    canSeeMidia && {
      to: '/escalacoes/midia',
      icon: CalendarDays,
      accentColor: ESCALACOES_ACCENT_COLOR,
      title: 'Escalações — Mídia',
      description: 'Escala de Mídia (Projeção / Stories) do mês.',
    },
    canSeeLouvor && {
      to: '/escalacoes/louvor',
      icon: CalendarDays,
      accentColor: LOUVOR_ACCENT_COLOR,
      title: 'Escalações — Louvor',
      description: 'Escala de Louvor (Vocal / Instrumental) do mês.',
    },
    {
      to: '/seguranca',
      icon: ShieldCheck,
      accentColor: SEGURANCA_ACCENT_COLOR,
      title: 'Segurança',
      description: 'Gerencie os dispositivos com login biométrico.',
    },
  ].filter((shortcut): shortcut is ModuleShortcut => Boolean(shortcut))

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumbs items={[{ label: 'Painel' }]} />

      <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <p className="text-sm text-muted">Bem-vindo(a),</p>
        <p className="text-lg font-semibold text-ink">{user?.name}</p>
      </div>

      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
          Atalhos
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shortcuts.map((shortcut) => (
            <ModuleShortcutCard key={shortcut.to} shortcut={shortcut} />
          ))}
        </div>
      </div>
    </div>
  )
}
