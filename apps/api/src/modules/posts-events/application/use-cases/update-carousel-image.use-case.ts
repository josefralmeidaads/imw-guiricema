import type {
  CarouselImageRepository,
  UpdateCarouselImageInput,
} from '../../domain/repositories/posts-events.repository'
import type { CarouselImage } from '../../domain/entities/posts-events.entities'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'

interface Input {
  id: string
  changes: UpdateCarouselImageInput
}

/**
 * Também é o caminho usado pro toggle de `isActive` — não existe endpoint
 * dedicado, o PATCH comum já aceita esse campo (ver
 * updateCarouselImageSchema em packages/shared/schemas/post.ts).
 */
export class UpdateCarouselImageUseCase {
  constructor(private readonly repository: CarouselImageRepository) {}

  async execute({ id, changes }: Input): Promise<CarouselImage> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Item do carousel não encontrado')

    return this.repository.update(id, changes)
  }
}
