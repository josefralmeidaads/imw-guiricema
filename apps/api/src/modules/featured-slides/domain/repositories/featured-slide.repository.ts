import type {
  FeaturedSlide,
  FeaturedSlideIcon,
} from '../entities/featured-slide.entities'

export interface CreateFeaturedSlideInput {
  eyebrow: string
  title: string
  description: string
  imageUrl: string | null
  tags: string[]
  icon: FeaturedSlideIcon
  order: number
  isActive: boolean
}

export type UpdateFeaturedSlideInput = Partial<CreateFeaturedSlideInput>

export interface ListFeaturedSlidesFilter {
  /** true = força isActive = true, ordenado por `order` (uso público).
   *  false = lista tudo, mesma ordenação (uso admin). */
  onlyActive: boolean
}

export interface FeaturedSlideRepository {
  create(input: CreateFeaturedSlideInput): Promise<FeaturedSlide>
  update(id: string, input: UpdateFeaturedSlideInput): Promise<FeaturedSlide>
  /** Hard delete — mesmo racional de CarouselImageRepository/
   *  MinistryRepository (sem @DeleteDateColumn na entidade): o toggle
   *  `isActive` é o mecanismo de "remover da exibição sem apagar". */
  delete(id: string): Promise<void>
  findById(id: string): Promise<FeaturedSlide | null>
  list(filter: ListFeaturedSlidesFilter): Promise<FeaturedSlide[]>
}
