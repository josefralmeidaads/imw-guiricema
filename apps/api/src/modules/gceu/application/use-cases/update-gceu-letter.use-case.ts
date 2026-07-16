import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { GceuLetter } from '../../domain/entities/gceu-letter.entities'
import type {
  GceuLetterRepository,
  UpdateGceuLetterInput,
} from '../../domain/repositories/gceu-letter.repository'

interface Input {
  id: string
  changes: UpdateGceuLetterInput
}

export class UpdateGceuLetterUseCase {
  constructor(private readonly repository: GceuLetterRepository) {}

  async execute({ id, changes }: Input): Promise<GceuLetter> {
    const existing = await this.repository.findById(id)
    if (!existing) throw new NotFoundError('Carta não encontrada')

    return this.repository.update(id, changes)
  }
}
