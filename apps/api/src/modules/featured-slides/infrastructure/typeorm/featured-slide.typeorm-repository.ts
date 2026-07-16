import { DataSource, Repository } from 'typeorm'

import { FeaturedSlideEntity } from '../../../../database/entities/featured-slide.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { FeaturedSlide } from '../../domain/entities/featured-slide.entities'
import type {
  CreateFeaturedSlideInput,
  FeaturedSlideRepository,
  ListFeaturedSlidesFilter,
  UpdateFeaturedSlideInput,
} from '../../domain/repositories/featured-slide.repository'
import { toDomainFeaturedSlide } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * FeaturedSlideRepository.
 */
export class FeaturedSlideTypeOrmRepository implements FeaturedSlideRepository {
  private readonly slides: Repository<FeaturedSlideEntity>

  constructor(private readonly dataSource: DataSource) {
    this.slides = dataSource.getRepository(FeaturedSlideEntity)
  }

  async create(input: CreateFeaturedSlideInput): Promise<FeaturedSlide> {
    const entity = this.slides.create(input)
    const saved = await this.slides.save(entity)
    return toDomainFeaturedSlide(saved)
  }

  async update(
    id: string,
    input: UpdateFeaturedSlideInput,
  ): Promise<FeaturedSlide> {
    const existing = await this.slides.findOne({ where: { id } })
    if (!existing) throw new NotFoundError(`Slide ${id} não encontrado`)

    await this.slides.update(id, input)
    const updated = await this.slides.findOneOrFail({ where: { id } })
    return toDomainFeaturedSlide(updated)
  }

  async delete(id: string): Promise<void> {
    // Hard delete de verdade — sem @DeleteDateColumn nesta entidade (mesmo
    // racional de CarouselImageEntity/MinistryEntity).
    await this.slides.delete(id)
  }

  async findById(id: string): Promise<FeaturedSlide | null> {
    const entity = await this.slides.findOne({ where: { id } })
    return entity ? toDomainFeaturedSlide(entity) : null
  }

  async list(filter: ListFeaturedSlidesFilter): Promise<FeaturedSlide[]> {
    const entities = await this.slides.find({
      where: filter.onlyActive ? { isActive: true } : {},
      order: { order: 'ASC' },
    })
    return entities.map(toDomainFeaturedSlide)
  }
}
