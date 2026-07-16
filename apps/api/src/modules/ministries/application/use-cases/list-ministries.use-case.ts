import type { Ministry } from '../../domain/entities/ministry.entities'
import type {
  ListMinistriesFilter,
  MinistryRepository,
} from '../../domain/repositories/ministry.repository'

/**
 * Único use case de listagem — a rota pública (GET /ministries) sempre
 * chama com `onlyActive: true`, a rota admin (GET /admin/ministries) com
 * `onlyActive: false` (mesmo contrato de ListPostsUseCase/
 * ListCarouselImagesUseCase).
 */
export class ListMinistriesUseCase {
  constructor(private readonly repository: MinistryRepository) {}

  async execute(filter: ListMinistriesFilter): Promise<Ministry[]> {
    return this.repository.list(filter)
  }
}
