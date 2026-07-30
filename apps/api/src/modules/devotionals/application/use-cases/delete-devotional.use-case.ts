import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { DevotionalRepository } from '../../domain/repositories/devotional.repository'

interface Input {
  id: string
}

export class DeleteDevotionalUseCase {
  constructor(private readonly repository: DevotionalRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Devocional não encontrado')

    await this.repository.delete(id)
  }
}
