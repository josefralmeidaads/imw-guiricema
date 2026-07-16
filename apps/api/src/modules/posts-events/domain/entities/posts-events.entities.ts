export type PostType = 'news' | 'event'
export type PostStatus = 'draft' | 'published'

/**
 * Post/CarouselImage não têm regra de cálculo (ao contrário de WorshipService/
 * MonthlyReport em financeiro/domain/entities/financeiro.entities.ts), então
 * aqui são apenas interfaces de dados, sem métodos de negócio.
 */
export interface Post {
  id: string
  type: PostType
  title: string
  subtitle: string | null
  description: string
  coverImageUrl: string | null
  eventDate: Date | null
  eventLocation: string | null
  status: PostStatus
  featured: boolean
  publishedAt: Date | null
  authorId: string
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface CarouselImage {
  id: string
  imageUrl: string
  caption: string | null
  linkedPostId: string | null
  order: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}
