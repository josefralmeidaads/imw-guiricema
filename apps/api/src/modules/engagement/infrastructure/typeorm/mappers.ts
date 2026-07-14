import type { PostCommentEntity } from '../../../../database/entities/post-comment.entity'
import type { PostComment } from '../../domain/entities/engagement.entities'

export function toDomainComment(entity: PostCommentEntity): PostComment {
  return {
    id: entity.id,
    postId: entity.postId,
    visitorId: entity.visitorId,
    authorName: entity.authorName,
    content: entity.content,
    status: entity.status,
    createdAt: entity.createdAt,
    moderatedAt: entity.moderatedAt,
    moderatedBy: entity.moderatedBy,
  }
}
