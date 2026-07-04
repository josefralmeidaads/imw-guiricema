import { DataSource, Repository } from 'typeorm'

import { CarouselImageEntity } from '../../../../database/entities/carousel-image.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { CarouselImage } from '../../domain/entities/posts-events.entities'
import type {
  CarouselImageRepository,
  CreateCarouselImageInput,
  ListCarouselImagesFilter,
  ReorderCarouselItem,
  UpdateCarouselImageInput,
} from '../../domain/repositories/posts-events.repository'
import { toDomainCarouselImage } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * CarouselImageRepository.
 */
export class CarouselImageTypeOrmRepository implements CarouselImageRepository {
  private readonly carouselImages: Repository<CarouselImageEntity>

  constructor(private readonly dataSource: DataSource) {
    this.carouselImages = dataSource.getRepository(CarouselImageEntity)
  }

  async create(input: CreateCarouselImageInput): Promise<CarouselImage> {
    const entity = this.carouselImages.create(input)
    const saved = await this.carouselImages.save(entity)
    return toDomainCarouselImage(saved)
  }

  async update(
    id: string,
    input: UpdateCarouselImageInput,
  ): Promise<CarouselImage> {
    const existing = await this.carouselImages.findOne({ where: { id } })
    if (!existing)
      throw new NotFoundError(`Item do carousel ${id} não encontrado`)

    await this.carouselImages.update(id, input)
    const updated = await this.carouselImages.findOneOrFail({ where: { id } })
    return toDomainCarouselImage(updated)
  }

  async delete(id: string): Promise<void> {
    // Hard delete de verdade — sem @DeleteDateColumn nesta entidade (ver
    // apps/api/src/database/entities/carousel-image.entity.ts).
    await this.carouselImages.delete(id)
  }

  async findById(id: string): Promise<CarouselImage | null> {
    const entity = await this.carouselImages.findOne({ where: { id } })
    return entity ? toDomainCarouselImage(entity) : null
  }

  async list(filter: ListCarouselImagesFilter): Promise<CarouselImage[]> {
    const entities = await this.carouselImages.find({
      where: filter.onlyActive ? { isActive: true } : {},
      order: { order: 'ASC' },
    })
    return entities.map(toDomainCarouselImage)
  }

  async reorder(items: ReorderCarouselItem[]): Promise<void> {
    // 1 única transação para todos os itens — nunca N requisições/updates
    // isolados (ver specs/posts-eventos-crud.md).
    await this.dataSource.transaction(async (manager) => {
      await Promise.all(
        items.map((item) =>
          manager.update(CarouselImageEntity, item.id, { order: item.order }),
        ),
      )
    })
  }
}
