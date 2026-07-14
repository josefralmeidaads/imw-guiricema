import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { PostRepository } from '../../../posts-events/domain/repositories/posts-events.repository'
import type { PostComment } from '../../domain/entities/engagement.entities'
import type { PostCommentRepository } from '../../domain/repositories/engagement.repository'

export interface CreateCommentInput {
  postId: string
  visitorId: string | null
  authorName: string
  content: string
}

/**
 * POST /posts/:id/comments — sempre cria `pending` (pré-moderação
 * obrigatória, ver specs/post-engagement.md). O schema Zod de borda
 * (createCommentSchema) já não expõe `status` no body; aqui reforçamos de
 * novo nunca repassar nada além dos 2 campos esperados pro repositório,
 * pra nenhum caminho futuro (ex. um novo controller) conseguir forçar
 * outro status na criação.
 */
export class CreateCommentUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly postCommentRepository: PostCommentRepository,
  ) {}

  async execute(input: CreateCommentInput): Promise<PostComment> {
    const post = await this.postRepository.findById(input.postId)
    if (!post) {
      throw new NotFoundError(`Post ${input.postId} não encontrado`)
    }

    return this.postCommentRepository.create({
      postId: input.postId,
      visitorId: input.visitorId,
      authorName: input.authorName,
      content: input.content,
    })
  }
}
