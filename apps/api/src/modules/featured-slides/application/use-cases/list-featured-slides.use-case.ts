import type { FeaturedSlide } from '../../domain/entities/featured-slide.entities'
import type {
  FeaturedSlideRepository,
  ListFeaturedSlidesFilter,
} from '../../domain/repositories/featured-slide.repository'

/** Único use case de listagem — a rota pública (GET /featured-slides)
 *  sempre chama com `onlyActive: true`, a rota admin (GET /admin/
 *  featured-slides) com `onlyActive: false` (mesmo contrato de
 *  ListMinistriesUseCase). */
export class ListFeaturedSlidesUseCase {
  constructor(private readonly repository: FeaturedSlideRepository) {}

  async execute(filter: ListFeaturedSlidesFilter): Promise<FeaturedSlide[]> {
    return this.repository.list(filter)
  }
}
