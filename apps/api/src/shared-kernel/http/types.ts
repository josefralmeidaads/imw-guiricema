import type { UserRole } from '../../modules/auth/domain/entities/auth.entities'

export interface AuthenticatedUser {
  id: string
  role: UserRole | null
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser
    /**
     * Ver try-read-visitor-id.ts / specs/visitor-identity.md: `null` quando
     * o header `X-Visitor-Id` está ausente ou malformado — nunca rejeita a
     * requisição por causa disso, cada rota consumidora decide se exige.
     */
    visitorId?: string | null
  }
}
