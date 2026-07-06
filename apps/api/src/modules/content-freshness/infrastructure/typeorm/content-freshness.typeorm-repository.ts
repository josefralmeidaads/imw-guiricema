import type { DataSource } from 'typeorm'

import { CarouselImageEntity } from '../../../../database/entities/carousel-image.entity'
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
    // CarouselImageEntity não tem soft-delete — todas as linhas contam.
    const raw = await this.dataSource
      .getRepository(CarouselImageEntity)
      .createQueryBuilder('carouselImage')
      .select('MAX(carouselImage.updatedAt)', 'max')
      .getRawOne<{ max: string | null }>()

    return raw?.max ? new Date(raw.max) : null
  }
}
