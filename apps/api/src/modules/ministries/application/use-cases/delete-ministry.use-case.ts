import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { MinistryRepository } from '../../domain/repositories/ministry.repository'

interface Input {
  id: string
}

export class DeleteMinistryUseCase {
  constructor(private readonly repository: MinistryRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Ministério não encontrado')

    await this.repository.delete(id)
  }
}
