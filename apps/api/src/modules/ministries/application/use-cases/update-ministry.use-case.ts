import {
  ConflictError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { Ministry } from '../../domain/entities/ministry.entities'
import type {
  MinistryRepository,
  UpdateMinistryInput,
} from '../../domain/repositories/ministry.repository'

interface Input {
  id: string
  changes: UpdateMinistryInput
}

export class UpdateMinistryUseCase {
  constructor(private readonly repository: MinistryRepository) {}

  async execute({ id, changes }: Input): Promise<Ministry> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Ministério não encontrado')

    if (changes.slug && changes.slug !== existing.slug) {
      const conflicting = await this.repository.findBySlug(changes.slug)
      if (conflicting) {
        throw new ConflictError(
          `Já existe um ministério com o slug "${changes.slug}"`,
        )
      }
    }

    return this.repository.update(id, changes)
  }
}
