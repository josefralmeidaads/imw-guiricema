/**
 * Entidades apenas de dados (mesmo racional de Post/CarouselImage em
 * posts-events/domain/entities/posts-events.entities.ts) — sem regra de
 * cálculo própria.
 */
export interface AgendaApprovedSender {
  id: string
  label: string
  phone: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface AgendaApprovalToken {
  id: string
  postId: string
  tokenHash: string
  expiresAt: Date
  usedAt: Date | null
  createdAt: Date
}
