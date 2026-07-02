import type {
  CarouselImageRepository,
  ListCarouselImagesFilter,
} from '../../domain/repositories/posts-events.repository'
import type { CarouselImage } from '../../domain/entities/posts-events.entities'

/**
 * Único use case de listagem para as rotas pública e admin (mesmo raciocínio
 * de ListPostsUseCase) — a rota pública SEMPRE chama com `onlyActive: true`,
 * a rota admin chama com `onlyActive: false` pra ver tudo, inclusive inativos.
 */
export class ListCarouselImagesUseCase {
  constructor(private readonly repository: CarouselImageRepository) {}

  async execute(filter: ListCarouselImagesFilter): Promise<CarouselImage[]> {
    return this.repository.list(filter)
  }
}
