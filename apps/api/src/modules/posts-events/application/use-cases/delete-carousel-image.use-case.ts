import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { CarouselImageRepository } from '../../domain/repositories/posts-events.repository'

interface Input {
  id: string
}

/**
 * Hard delete de verdade — CarouselImage não tem soft delete (ver
 * apps/api/src/database/entities/carousel-image.entity.ts). O toggle
 * `isActive` (via UpdateCarouselImageUseCase) é o mecanismo de "remover da
 * exibição sem apagar".
 */
export class DeleteCarouselImageUseCase {
  constructor(private readonly repository: CarouselImageRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Item do carousel não encontrado')

    await this.repository.delete(id)
  }
}
