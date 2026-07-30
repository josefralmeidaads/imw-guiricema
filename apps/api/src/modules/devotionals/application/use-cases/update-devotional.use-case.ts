import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { Devotional } from '../../domain/entities/devotional.entities'
import type {
  DevotionalRepository,
  UpdateDevotionalInput,
} from '../../domain/repositories/devotional.repository'

interface Input {
  id: string
  changes: UpdateDevotionalInput
}

export class UpdateDevotionalUseCase {
  constructor(private readonly repository: DevotionalRepository) {}

  async execute({ id, changes }: Input): Promise<Devotional> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Devocional não encontrado')

    return this.repository.update(id, changes)
  }
}
