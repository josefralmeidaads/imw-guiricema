import type { UserRole } from '@imw/shared'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { useAuth } from './auth-context'

export interface RoleGuardProps {
  allow: UserRole[]
  children: ReactNode
}

/**
 * Envolve a ROTA no roteador — nunca um `if` dentro do componente da página
 * (ver .claude/skills/rbac-guard-checklist/SKILL.md). `super_admin` sempre
 * passa. Este guard é só UX: a barreira de segurança real é o
 * `preHandler: requireRole(...)` no backend (ver specs/auth-rbac.md).
 */
export function RoleGuard({ allow, children }: RoleGuardProps) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  // AppShell só renderiza o roteador depois que `status` sai de 'loading'
  // (ver App.tsx), mas o guard fica defensivo mesmo assim.
  if (status === 'loading' || !user) {
    return null
  }

  // Cadastro (local ou Google) nasce com role: null — nunca libera acesso
  // automático, só um super_admin promove depois (ver
  // specs/cadastro-usuario-google-oauth.md). Manda pra tela de "aguardando
  // aprovação" em vez de tentar `allow.includes(null)`.
  if (user.role === null) {
    return <Navigate to="/pendente" replace />
  }

  const isAllowed = user.role === 'super_admin' || allow.includes(user.role)
  if (!isAllowed) {
    // Rota sem permissão nunca revela que existe — redireciona pro dashboard.
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
