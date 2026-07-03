import type { UserRole } from '../../modules/auth/domain/entities/auth.entities'

export interface AuthenticatedUser {
  id: string
  role: UserRole | null
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser
  }
}
