import { DataSource, Repository } from 'typeorm'

import { MinistryEntity } from '../../../../database/entities/ministry.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { Ministry } from '../../domain/entities/ministry.entities'
import type {
  CreateMinistryInput,
  ListMinistriesFilter,
  MinistryRepository,
  UpdateMinistryInput,
} from '../../domain/repositories/ministry.repository'
import { toDomainMinistry } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * MinistryRepository.
 */
export class MinistryTypeOrmRepository implements MinistryRepository {
  private readonly ministries: Repository<MinistryEntity>

  constructor(private readonly dataSource: DataSource) {
    this.ministries = dataSource.getRepository(MinistryEntity)
  }

  async create(input: CreateMinistryInput): Promise<Ministry> {
    const entity = this.ministries.create(input)
    const saved = await this.ministries.save(entity)
    return toDomainMinistry(saved)
  }

  async update(id: string, input: UpdateMinistryInput): Promise<Ministry> {
    const existing = await this.ministries.findOne({ where: { id } })
    if (!existing) throw new NotFoundError(`Ministério ${id} não encontrado`)

    await this.ministries.update(id, input)
    const updated = await this.ministries.findOneOrFail({ where: { id } })
    return toDomainMinistry(updated)
  }

  async delete(id: string): Promise<void> {
    // Hard delete de verdade — sem @DeleteDateColumn nesta entidade (mesmo
    // racional de CarouselImageEntity). O toggle isActive é o mecanismo de
    // "remover da exibição sem apagar".
    await this.ministries.delete(id)
  }

  async findById(id: string): Promise<Ministry | null> {
    const entity = await this.ministries.findOne({ where: { id } })
    return entity ? toDomainMinistry(entity) : null
  }

  async findBySlug(slug: string): Promise<Ministry | null> {
    const entity = await this.ministries.findOne({ where: { slug } })
    return entity ? toDomainMinistry(entity) : null
  }

  async findActiveBySlug(slug: string): Promise<Ministry | null> {
    const entity = await this.ministries.findOne({
      where: { slug, isActive: true },
    })
    return entity ? toDomainMinistry(entity) : null
  }

  async list(filter: ListMinistriesFilter): Promise<Ministry[]> {
    const entities = await this.ministries.find({
      where: filter.onlyActive ? { isActive: true } : {},
      order: { order: 'ASC' },
    })
    return entities.map(toDomainMinistry)
  }
}
