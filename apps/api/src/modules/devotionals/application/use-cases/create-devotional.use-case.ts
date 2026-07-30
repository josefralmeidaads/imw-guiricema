import type { Devotional } from '../../domain/entities/devotional.entities'
import type {
  CreateDevotionalInput,
  DevotionalRepository,
} from '../../domain/repositories/devotional.repository'

export class CreateDevotionalUseCase {
  constructor(private readonly repository: DevotionalRepository) {}

  async execute(input: CreateDevotionalInput): Promise<Devotional> {
    return this.repository.create(input)
  }
}
