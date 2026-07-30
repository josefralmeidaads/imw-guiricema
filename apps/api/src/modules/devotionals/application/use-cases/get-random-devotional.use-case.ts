import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { Devotional } from '../../domain/entities/devotional.entities'
import type { DevotionalRepository } from '../../domain/repositories/devotional.repository'

/** GET /devotionals/random — 404 se não houver nenhum devocional ativo
 *  cadastrado (site trata isso como empty state, não como erro). */
export class GetRandomDevotionalUseCase {
  constructor(private readonly repository: DevotionalRepository) {}

  async execute(): Promise<Devotional> {
    const devotional = await this.repository.findRandomActive()
    if (!devotional) throw new NotFoundError('Nenhum devocional disponível')
    return devotional
  }
}
