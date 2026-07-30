// Ícone do fallback sem foto (ver SlideMedia, apps/site/.../cinematic-carousel.tsx)
// — identidade de conteúdo, não estilo (ver specs/featured-slide-icon-picker.md).
export type FeaturedSlideIcon =
  | 'clapperboard'
  | 'music'
  | 'camera'
  | 'heart'
  | 'users'
  | 'book-open'
  | 'sparkles'
  | 'star'
  | 'mic'
  | 'church'

/**
 * Sem regra de cálculo (mesmo racional de Post/CarouselImage em
 * posts-events/domain/entities) — só interface de dados. Nunca inclui campo
 * de cor/gradiente/estilo: a estilização do carrossel é fixa no componente
 * (ver specs/site-v2-content-expansion.md, Fase 4, regra inegociável).
 */
export interface FeaturedSlide {
  id: string
  eyebrow: string
  title: string
  description: string
  imageUrl: string | null
  tags: string[]
  icon: FeaturedSlideIcon
  order: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}
