import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { PostRepository } from '../../../posts-events/domain/repositories/posts-events.repository'
import type {
  PostCommentRepository,
  PostLikeRepository,
} from '../../domain/repositories/engagement.repository'

export interface GetPostEngagementInput {
  postId: string
  visitorId: string | null
}

export interface PostEngagementSummary {
  likeCount: number
  likedByVisitor: boolean
  commentCount: number
}

/**
 * GET /posts/:id/engagement — endpoint novo e separado, não estende
 * GET /posts/:id (de posts-events). Ver specs/post-engagement.md: custo de
 * uma chamada HTTP extra no modal é aceitável; compor via porta invertida
 * em posts-events fica registrado como opção futura, não v1.
 */
export class GetPostEngagementUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly postLikeRepository: PostLikeRepository,
    private readonly postCommentRepository: PostCommentRepository,
  ) {}

  async execute(input: GetPostEngagementInput): Promise<PostEngagementSummary> {
    const post = await this.postRepository.findById(input.postId)
    if (!post) {
      throw new NotFoundError(`Post ${input.postId} não encontrado`)
    }

    const [likeCount, likedByVisitor, commentCount] = await Promise.all([
      this.postLikeRepository.countByPost(input.postId),
      input.visitorId
        ? this.postLikeRepository.existsForVisitor(
            input.postId,
            input.visitorId,
          )
        : Promise.resolve(false),
      this.postCommentRepository.countApprovedByPost(input.postId),
    ])

    return { likeCount, likedByVisitor, commentCount }
  }
}
