import { DataSource, Repository } from 'typeorm'

import { PostEntity } from '../../../../database/entities/post.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  Post,
  PostStatus,
} from '../../domain/entities/posts-events.entities'
import type {
  CreatePostInput,
  ListPostsFilter,
  PostRepository,
  UpdatePostInput,
} from '../../domain/repositories/posts-events.repository'
import { toDomainPost } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * PostRepository.
 */
export class PostTypeOrmRepository implements PostRepository {
  private readonly posts: Repository<PostEntity>

  constructor(private readonly dataSource: DataSource) {
    this.posts = dataSource.getRepository(PostEntity)
  }

  async create(input: CreatePostInput): Promise<Post> {
    // Todo post nasce draft, sem publishedAt — nunca aceito do input (ver
    // CreatePostInput, que nem tem esses campos).
    const entity = this.posts.create({
      ...input,
      status: 'draft',
      publishedAt: null,
    })
    const saved = await this.posts.save(entity)
    return toDomainPost(saved)
  }

  async update(id: string, input: UpdatePostInput): Promise<Post> {
    const existing = await this.posts.findOne({ where: { id } })
    if (!existing) throw new NotFoundError(`Post ${id} não encontrado`)

    await this.posts.update(id, input)
    const updated = await this.posts.findOneOrFail({ where: { id } })
    return toDomainPost(updated)
  }

  async updateStatus(
    id: string,
    status: PostStatus,
    publishedAt: Date | null,
  ): Promise<Post> {
    const existing = await this.posts.findOne({ where: { id } })
    if (!existing) throw new NotFoundError(`Post ${id} não encontrado`)

    await this.posts.update(id, { status, publishedAt })
    const updated = await this.posts.findOneOrFail({ where: { id } })
    return toDomainPost(updated)
  }

  async softDelete(id: string): Promise<void> {
    await this.posts.softDelete(id)
  }

  async clearFeatured(exceptId: string): Promise<void> {
    await this.posts
      .createQueryBuilder()
      .update()
      .set({ featured: false })
      .where('featured = true')
      .andWhere('id != :exceptId', { exceptId })
      .execute()
  }

  async findById(id: string): Promise<Post | null> {
    const entity = await this.posts.findOne({ where: { id } })
    return entity ? toDomainPost(entity) : null
  }

  async findPublishedById(id: string): Promise<Post | null> {
    const entity = await this.posts.findOne({
      where: { id, status: 'published' },
    })
    return entity ? toDomainPost(entity) : null
  }

  async list(filter: ListPostsFilter): Promise<Post[]> {
    // Card "Agenda hoje" (ver specs/site-v2-content-expansion.md, Fase 5c) —
    // "hoje" é o dia de calendário LOCAL (fuso do servidor, o mesmo fuso da
    // igreja), representado como Date UTC-meia-noite — mesma convenção de
    // `DatePicker.toUtcMidnight()` em apps/admin/src/components/date-picker.tsx,
    // que é como todo `eventDate` é salvo (ver utcDateOnlyTransformer). Nunca
    // usar `Date.UTC` a partir dos getters UTC do momento atual aqui: perto
    // da virada do dia isso poderia divergir do dia local de verdade.
    const now = new Date()
    const today = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    )

    const entities = await this.posts.find({
      where: {
        ...(filter.type ? { type: filter.type } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.eventDate === 'today' ? { eventDate: today } : {}),
      },
      order: { createdAt: 'DESC' },
    })
    return entities.map(toDomainPost)
  }
}
