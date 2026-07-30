import type { GceuLetter } from '../../domain/entities/gceu-letter.entities'
import type {
  GceuLetterRepository,
  ListGceuLettersFilter,
} from '../../domain/repositories/gceu-letter.repository'

/** Único use case de listagem — a rota pública (GET /gceu/letters) sempre
 *  chama com `onlyActive: true`, a rota admin (GET /admin/gceu/letters) com
 *  `onlyActive: false` (mesmo contrato de ListMinistriesUseCase). */
export class ListGceuLettersUseCase {
  constructor(private readonly repository: GceuLetterRepository) {}

  async execute(filter: ListGceuLettersFilter): Promise<GceuLetter[]> {
    return this.repository.list(filter)
  }
}
