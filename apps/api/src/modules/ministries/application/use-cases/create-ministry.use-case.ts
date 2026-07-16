import { ConflictError } from '../../../../shared-kernel/errors/domain-errors'
import type { Ministry } from '../../domain/entities/ministry.entities'
import type {
  CreateMinistryInput,
  MinistryRepository,
} from '../../domain/repositories/ministry.repository'

export class CreateMinistryUseCase {
  constructor(private readonly repository: MinistryRepository) {}

  async execute(input: CreateMinistryInput): Promise<Ministry> {
    const existing = await this.repository.findBySlug(input.slug)
    if (existing) {
      throw new ConflictError(
        `Já existe um ministério com o slug "${input.slug}"`,
      )
    }

    return this.repository.create(input)
  }
}
