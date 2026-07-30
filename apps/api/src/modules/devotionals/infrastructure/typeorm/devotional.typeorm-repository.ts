import { DataSource, Repository } from 'typeorm'

import { DevotionalEntity } from '../../../../database/entities/devotional.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { Devotional } from '../../domain/entities/devotional.entities'
import type {
  CreateDevotionalInput,
  DevotionalRepository,
  ListDevotionalsFilter,
  UpdateDevotionalInput,
} from '../../domain/repositories/devotional.repository'
import { toDomainDevotional } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * DevotionalRepository.
 */
export class DevotionalTypeOrmRepository implements DevotionalRepository {
  private readonly devotionals: Repository<DevotionalEntity>

  constructor(private readonly dataSource: DataSource) {
    this.devotionals = dataSource.getRepository(DevotionalEntity)
  }

  async create(input: CreateDevotionalInput): Promise<Devotional> {
    const entity = this.devotionals.create(input)
    const saved = await this.devotionals.save(entity)
    return toDomainDevotional(saved)
  }

  async update(id: string, input: UpdateDevotionalInput): Promise<Devotional> {
    const existing = await this.devotionals.findOne({ where: { id } })
    if (!existing) throw new NotFoundError(`Devocional ${id} não encontrado`)

    await this.devotionals.update(id, input)
    const updated = await this.devotionals.findOneOrFail({ where: { id } })
    return toDomainDevotional(updated)
  }

  async delete(id: string): Promise<void> {
    // Hard delete de verdade — sem @DeleteDateColumn nesta entidade (mesmo
    // racional de MinistryEntity/FeaturedSlideEntity).
    await this.devotionals.delete(id)
  }

  async findById(id: string): Promise<Devotional | null> {
    const entity = await this.devotionals.findOne({ where: { id } })
    return entity ? toDomainDevotional(entity) : null
  }

  async list(filter: ListDevotionalsFilter): Promise<Devotional[]> {
    const entities = await this.devotionals.find({
      where: filter.onlyActive ? { isActive: true } : {},
      order: { createdAt: 'DESC' },
    })
    return entities.map(toDomainDevotional)
  }

  async findRandomActive(): Promise<Devotional | null> {
    const entity = await this.devotionals
      .createQueryBuilder('devotional')
      .where('devotional.is_active = true')
      .orderBy('RANDOM()')
      .limit(1)
      .getOne()
    return entity ? toDomainDevotional(entity) : null
  }
}
