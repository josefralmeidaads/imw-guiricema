import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { Ministry } from '../../domain/entities/ministry.entities'
import type { MinistryRepository } from '../../domain/repositories/ministry.repository'

interface Input {
  slug: string
}

/** GET /ministries/:slug — 404 (não 403) tanto se não existir quanto se
 *  estiver desativado, mesmo contrato de GetPublishedPostUseCase. */
export class GetActiveMinistryBySlugUseCase {
  constructor(private readonly repository: MinistryRepository) {}

  async execute({ slug }: Input): Promise<Ministry> {
    const ministry = await this.repository.findActiveBySlug(slug)
    if (!ministry) throw new NotFoundError('Ministério não encontrado')
    return ministry
  }
}
