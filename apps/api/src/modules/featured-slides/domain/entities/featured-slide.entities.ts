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
  order: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}
