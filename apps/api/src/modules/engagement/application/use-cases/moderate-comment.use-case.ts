import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  PostComment,
  PostCommentStatus,
} from '../../domain/entities/engagement.entities'
import type { PostCommentRepository } from '../../domain/repositories/engagement.repository'

export interface ModerateCommentInput {
  id: string
  status: PostCommentStatus
  moderatedBy: string
}

/**
 * PATCH /admin/comments/:id (content_admin/super_admin) — grava
 * moderatedAt/moderatedBy a partir de request.user.id (ver
 * CommentModerationController.moderate). `id` inexistente é 404, nunca
 * cria/atualiza registro órfão.
 */
export class ModerateCommentUseCase {
  constructor(private readonly postCommentRepository: PostCommentRepository) {}

  async execute(input: ModerateCommentInput): Promise<PostComment> {
    const existing = await this.postCommentRepository.findById(input.id)
    if (!existing) {
      throw new NotFoundError(`Comentário ${input.id} não encontrado`)
    }

    return this.postCommentRepository.moderate(
      input.id,
      input.status,
      input.moderatedBy,
    )
  }
}
