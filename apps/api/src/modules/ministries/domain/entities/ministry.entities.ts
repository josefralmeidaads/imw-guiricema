export type MinistryIcon =
  | 'baby'
  | 'users'
  | 'heart-handshake'
  | 'music'
  | 'globe'
  | 'hand-heart'
  | 'book-open'
  | 'church'
  | 'sparkles'
  | 'star'

/**
 * Sem regra de cálculo (mesmo racional de Post/CarouselImage em
 * posts-events/domain/entities) — só interface de dados.
 */
export interface Ministry {
  id: string
  slug: string
  name: string
  shortDescription: string
  longDescription: string
  coverImageUrl: string | null
  icon: MinistryIcon
  order: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}
