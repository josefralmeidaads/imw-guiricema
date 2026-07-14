import type {
  PostComment,
  PostCommentStatus,
} from '../../domain/entities/engagement.entities'
import type { PostCommentRepository } from '../../domain/repositories/engagement.repository'

export interface ListCommentsForModerationInput {
  status: PostCommentStatus
}

/**
 * GET /admin/comments?status= — fila de moderação (content_admin/
 * super_admin), ordenada createdAt asc (mais antigo primeiro, ver
 * PostCommentRepository.listByStatus). Global entre posts, sem filtro por
 * postId (ver specs/post-engagement.md).
 */
export class ListCommentsForModerationUseCase {
  constructor(private readonly postCommentRepository: PostCommentRepository) {}

  async execute(input: ListCommentsForModerationInput): Promise<PostComment[]> {
    return this.postCommentRepository.listByStatus(input.status)
  }
}
