import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { PostRepository } from '../../../posts-events/domain/repositories/posts-events.repository'
import type { PostComment } from '../../domain/entities/engagement.entities'
import type { PostCommentRepository } from '../../domain/repositories/engagement.repository'

export interface ListApprovedCommentsInput {
  postId: string
}

/** GET /posts/:id/comments — pública, só status: 'approved' (ver specs/post-engagement.md). */
export class ListApprovedCommentsUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly postCommentRepository: PostCommentRepository,
  ) {}

  async execute(input: ListApprovedCommentsInput): Promise<PostComment[]> {
    const post = await this.postRepository.findById(input.postId)
    if (!post) {
      throw new NotFoundError(`Post ${input.postId} não encontrado`)
    }

    return this.postCommentRepository.listApprovedByPost(input.postId)
  }
}
