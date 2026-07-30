import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { FeaturedSlideRepository } from '../../domain/repositories/featured-slide.repository'

interface Input {
  id: string
}

export class DeleteFeaturedSlideUseCase {
  constructor(private readonly repository: FeaturedSlideRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Slide não encontrado')

    await this.repository.delete(id)
  }
}
