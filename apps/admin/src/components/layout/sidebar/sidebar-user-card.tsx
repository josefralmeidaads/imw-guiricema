import type { UserRole } from '@imw/shared'

import { useAuth } from '../../../modules/auth/auth-context'
import { useSidebarCollapsed } from './sidebar-context'

const ROLE_LABELS: Record<UserRole, string> = {
  content_admin: 'Admin de conteúdo',
  financial_manager: 'Tesouraria',
  super_admin: 'Super admin',
  user_music: 'Mídia',
  content_admin_louvor: 'Admin de Louvor',
  louvor_vocal: 'Louvor — Vocal',
  louvor_back_vocal: 'Louvor — Back vocal',
  louvor_instrumental: 'Louvor — Instrumental',
}

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  content_admin: 'Sem acesso ao módulo financeiro.',
  financial_manager: 'Acesso ao módulo financeiro.',
  super_admin: 'Acesso total ao sistema.',
  user_music: 'Acesso só à escala de Mídia (Projeção/Stories).',
  content_admin_louvor: 'Acesso só à gestão da escala de Louvor.',
  louvor_vocal: 'Acesso só à própria escala de Louvor.',
  louvor_back_vocal: 'Acesso só à própria escala de Louvor.',
  louvor_instrumental: 'Acesso só à própria escala de Louvor.',
}

/**
 * Rodapé do sidebar com o rótulo/descrição do perfil logado (Fase 3 do
 * redesign — extraído de `dashboard-layout.tsx` para ser reaproveitado tanto
 * no sidebar fixo quanto no drawer mobile). Colapsa junto com o sidebar via
 * `useSidebarCollapsed()` (no drawer o override força `false`, então sempre
 * aparece expandido).
 *
 * `user.role` é `UserRole | null`, mas quem chega ao shell já passou pelo
 * `RoleGuard` (redireciona role: null para /pendente antes daqui) — o guard
 * abaixo só satisfaz o tipo sem exigir `Record<UserRole | null, ...>`.
 */
export function SidebarUserCard() {
  const { user } = useAuth()
  const collapsed = useSidebarCollapsed()

  if (!user?.role) return null

  return (
    <div
      className={
        'mt-4 overflow-hidden rounded-lg bg-subtle transition-[width,opacity,padding] duration-300 ease-in-out motion-reduce:transition-none' +
        (collapsed ? ' w-0 p-0 opacity-0' : ' w-auto p-3 opacity-100')
      }
    >
      <p className="whitespace-nowrap text-sm font-semibold text-sidebar-foreground">
        {ROLE_LABELS[user.role]}
      </p>
      <p className="mt-1 whitespace-nowrap text-xs leading-relaxed text-muted">
        {ROLE_DESCRIPTIONS[user.role]}
      </p>
    </div>
  )
}
