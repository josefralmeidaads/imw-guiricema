import { DataSource, Repository } from 'typeorm'

import { GceuLetterEntity } from '../../../../database/entities/gceu-letter.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { GceuLetter } from '../../domain/entities/gceu-letter.entities'
import type {
  CreateGceuLetterInput,
  GceuLetterRepository,
  ListGceuLettersFilter,
  UpdateGceuLetterInput,
} from '../../domain/repositories/gceu-letter.repository'
import { toDomainGceuLetter } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * GceuLetterRepository.
 */
export class GceuLetterTypeOrmRepository implements GceuLetterRepository {
  private readonly letters: Repository<GceuLetterEntity>

  constructor(private readonly dataSource: DataSource) {
    this.letters = dataSource.getRepository(GceuLetterEntity)
  }

  async create(input: CreateGceuLetterInput): Promise<GceuLetter> {
    const entity = this.letters.create(input)
    const saved = await this.letters.save(entity)
    return toDomainGceuLetter(saved)
  }

  async update(id: string, input: UpdateGceuLetterInput): Promise<GceuLetter> {
    const existing = await this.letters.findOne({ where: { id } })
    if (!existing) throw new NotFoundError(`Carta ${id} não encontrada`)

    await this.letters.update(id, input)
    const updated = await this.letters.findOneOrFail({ where: { id } })
    return toDomainGceuLetter(updated)
  }

  async delete(id: string): Promise<void> {
    // Hard delete de verdade — sem @DeleteDateColumn nesta entidade (mesmo
    // racional de MinistryEntity/FeaturedSlideEntity/DevotionalEntity).
    await this.letters.delete(id)
  }

  async findById(id: string): Promise<GceuLetter | null> {
    const entity = await this.letters.findOne({ where: { id } })
    return entity ? toDomainGceuLetter(entity) : null
  }

  async list(filter: ListGceuLettersFilter): Promise<GceuLetter[]> {
    const entities = await this.letters.find({
      where: filter.onlyActive ? { isActive: true } : {},
      order: { createdAt: 'DESC' },
    })
    return entities.map(toDomainGceuLetter)
  }
}
