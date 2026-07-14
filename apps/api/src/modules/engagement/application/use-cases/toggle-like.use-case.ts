import {
  BadRequestError,
  NotFoundError,
} from '../../../../shared-kernel/errors/domain-errors'
import type { PostRepository } from '../../../posts-events/domain/repositories/posts-events.repository'
import type {
  PostLikeRepository,
  ToggleLikeResult,
} from '../../domain/repositories/engagement.repository'

export interface ToggleLikeInput {
  postId: string
  visitorId: string | null
}

/**
 * POST /posts/:id/like — diferente do tracking passivo do Bloco A
 * (visitor-identity), curtir SEM identidade não faz sentido: aqui — e só
 * aqui — a ausência de `visitorId` vira 400 explícito, mesmo o middleware
 * de leitura (tryReadVisitorId) nunca rejeitando a requisição em si (ver
 * specs/post-engagement.md). Depende só de `PostRepository.findById` (de
 * posts-events) pra checar existência do post — nunca duplica a entity
 * Post (ver composition-root.ts, comentário sobre o boundary deste
 * módulo).
 */
export class ToggleLikeUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly postLikeRepository: PostLikeRepository,
  ) {}

  async execute(input: ToggleLikeInput): Promise<ToggleLikeResult> {
    if (!input.visitorId) {
      throw new BadRequestError('X-Visitor-Id é obrigatório para curtir')
    }

    const post = await this.postRepository.findById(input.postId)
    if (!post) {
      throw new NotFoundError(`Post ${input.postId} não encontrado`)
    }

    return this.postLikeRepository.toggle(input.postId, input.visitorId)
  }
}
