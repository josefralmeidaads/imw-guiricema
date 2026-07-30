import type { Devotional } from '../../domain/entities/devotional.entities'
import type {
  DevotionalRepository,
  ListDevotionalsFilter,
} from '../../domain/repositories/devotional.repository'

/** Único use case de listagem — hoje só a rota admin (GET /admin/
 *  devotionals) usa, sempre com `onlyActive: false`. */
export class ListDevotionalsUseCase {
  constructor(private readonly repository: DevotionalRepository) {}

  async execute(filter: ListDevotionalsFilter): Promise<Devotional[]> {
    return this.repository.list(filter)
  }
}
