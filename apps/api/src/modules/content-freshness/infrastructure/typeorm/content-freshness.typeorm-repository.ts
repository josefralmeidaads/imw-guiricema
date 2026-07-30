import type { DataSource, ObjectType } from 'typeorm'

import { CarouselImageEntity } from '../../../../database/entities/carousel-image.entity'
import { DevotionalEntity } from '../../../../database/entities/devotional.entity'
import { FeaturedSlideEntity } from '../../../../database/entities/featured-slide.entity'
import { GceuLetterEntity } from '../../../../database/entities/gceu-letter.entity'
import { MinistryEntity } from '../../../../database/entities/ministry.entity'
import { PostEntity } from '../../../../database/entities/post.entity'
import type { ContentFreshnessRepository } from '../../domain/repositories/content-freshness.repository'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controller e use case dependem só de
 * ContentFreshnessRepository.
 */
export class ContentFreshnessTypeOrmRepository implements ContentFreshnessRepository {
  constructor(private readonly dataSource: DataSource) {}

  async getLatestPublishedPostUpdatedAt(): Promise<Date | null> {
    // PostEntity tem @DeleteDateColumn — o próprio QueryBuilder do TypeORM já
    // filtra deleted_at IS NULL automaticamente (mesmo comportamento de
    // repository.find(), ver PostTypeOrmRepository.findPublishedById), então
    // não precisamos adicionar essa condição explicitamente aqui.
    const raw = await this.dataSource
      .getRepository(PostEntity)
      .createQueryBuilder('post')
      .select('MAX(post.updatedAt)', 'max')
      .where('post.status = :status', { status: 'published' })
      .getRawOne<{ max: string | null }>()

    return raw?.max ? new Date(raw.max) : null
  }

  async getLatestCarouselImageUpdatedAt(): Promise<Date | null> {
    return this.getLatestUpdatedAt(CarouselImageEntity)
  }

  async getLatestFeaturedSlideUpdatedAt(): Promise<Date | null> {
    return this.getLatestUpdatedAt(FeaturedSlideEntity)
  }

  async getLatestMinistryUpdatedAt(): Promise<Date | null> {
    return this.getLatestUpdatedAt(MinistryEntity)
  }

  async getLatestDevotionalUpdatedAt(): Promise<Date | null> {
    return this.getLatestUpdatedAt(DevotionalEntity)
  }

  async getLatestGceuLetterUpdatedAt(): Promise<Date | null> {
    return this.getLatestUpdatedAt(GceuLetterEntity)
  }

  /** Nenhuma dessas 4 entidades tem soft-delete — todas as linhas contam. */
  private async getLatestUpdatedAt<T extends { updatedAt: Date }>(
    entity: ObjectType<T>,
  ): Promise<Date | null> {
    const raw = await this.dataSource
      .getRepository(entity)
      .createQueryBuilder('row')
      .select('MAX(row.updatedAt)', 'max')
      .getRawOne<{ max: string | null }>()

    return raw?.max ? new Date(raw.max) : null
  }
}
