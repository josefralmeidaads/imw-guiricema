import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { FeaturedSlide } from '../../domain/entities/featured-slide.entities'
import type {
  FeaturedSlideRepository,
  UpdateFeaturedSlideInput,
} from '../../domain/repositories/featured-slide.repository'

interface Input {
  id: string
  changes: UpdateFeaturedSlideInput
}

export class UpdateFeaturedSlideUseCase {
  constructor(private readonly repository: FeaturedSlideRepository) {}

  async execute({ id, changes }: Input): Promise<FeaturedSlide> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Slide não encontrado')

    return this.repository.update(id, changes)
  }
}
