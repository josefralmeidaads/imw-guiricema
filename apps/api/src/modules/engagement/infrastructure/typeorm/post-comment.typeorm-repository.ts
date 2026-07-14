import type { DataSource, Repository } from 'typeorm'

import { PostCommentEntity } from '../../../../database/entities/post-comment.entity'
import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  PostComment,
  PostCommentStatus,
} from '../../domain/entities/engagement.entities'
import type {
  CreateCommentInput,
  PostCommentRepository,
} from '../../domain/repositories/engagement.repository'
import { toDomainComment } from './mappers'

/**
 * Única implementação deste módulo autorizada a importar TypeORM/DataSource
 * (ver apps/api/CLAUDE.md). Controllers e use cases dependem só de
 * PostCommentRepository.
 */
export class PostCommentTypeOrmRepository implements PostCommentRepository {
  private readonly comments: Repository<PostCommentEntity>

  constructor(private readonly dataSource: DataSource) {
    this.comments = dataSource.getRepository(PostCommentEntity)
  }

  async create(input: CreateCommentInput): Promise<PostComment> {
    // Sempre nasce pending — nunca aceita status do input (CreateCommentInput
    // nem tem esse campo, ver domain/repositories/engagement.repository.ts).
    const entity = this.comments.create({
      postId: input.postId,
      visitorId: input.visitorId,
      authorName: input.authorName,
      content: input.content,
      status: 'pending',
      moderatedAt: null,
      moderatedBy: null,
    })
    const saved = await this.comments.save(entity)
    return toDomainComment(saved)
  }

  async countApprovedByPost(postId: string): Promise<number> {
    return this.comments.count({ where: { postId, status: 'approved' } })
  }

  async listApprovedByPost(postId: string): Promise<PostComment[]> {
    const entities = await this.comments.find({
      where: { postId, status: 'approved' },
      order: { createdAt: 'DESC' },
    })
    return entities.map(toDomainComment)
  }

  async listByStatus(status: PostCommentStatus): Promise<PostComment[]> {
    const entities = await this.comments.find({
      where: { status },
      order: { createdAt: 'ASC' },
    })
    return entities.map(toDomainComment)
  }

  async findById(id: string): Promise<PostComment | null> {
    const entity = await this.comments.findOne({ where: { id } })
    return entity ? toDomainComment(entity) : null
  }

  async moderate(
    id: string,
    status: PostCommentStatus,
    moderatedBy: string,
  ): Promise<PostComment> {
    const existing = await this.comments.findOne({ where: { id } })
    if (!existing) throw new NotFoundError(`Comentário ${id} não encontrado`)

    await this.comments.update(id, {
      status,
      moderatedAt: new Date(),
      moderatedBy,
    })
    const updated = await this.comments.findOneOrFail({ where: { id } })
    return toDomainComment(updated)
  }
}
