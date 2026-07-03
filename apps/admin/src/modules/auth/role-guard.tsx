import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import type { UserRole } from '@imw/shared'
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

  const isAllowed = user.role === 'super_admin' || allow.includes(user.role)
  if (!isAllowed) {
    // Rota sem permissão nunca revela que existe — redireciona pro dashboard.
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
