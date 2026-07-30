import type { GceuLetter } from '../../domain/entities/gceu-letter.entities'
import type {
  CreateGceuLetterInput,
  GceuLetterRepository,
} from '../../domain/repositories/gceu-letter.repository'

export class CreateGceuLetterUseCase {
  constructor(private readonly repository: GceuLetterRepository) {}

  async execute(input: CreateGceuLetterInput): Promise<GceuLetter> {
    return this.repository.create(input)
  }
}
