import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { GceuLetterRepository } from '../../domain/repositories/gceu-letter.repository'

interface Input {
  id: string
}

export class DeleteGceuLetterUseCase {
  constructor(private readonly repository: GceuLetterRepository) {}

  async execute({ id }: Input): Promise<void> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Carta não encontrada')

    await this.repository.delete(id)
  }
}
