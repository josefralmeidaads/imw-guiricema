import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { PostRepository } from '../../../posts-events/domain/repositories/posts-events.repository'
import type { AgendaApprovalTokenRepository } from '../../domain/repositories/agenda-ia.repository'
import type { OpaqueTokenService } from '../../domain/services/opaque-token.service'

interface Input {
  token: string
  action: 'approve' | 'reject'
}

export type ResolveAgendaApprovalOutcome = 'published' | 'rejected'

const GENERIC_TOKEN_ERROR_MESSAGE =
  'Link de aprovação inválido, já usado ou expirado.'

/**
 * GET /agenda-ia/approval/:token?action=approve|reject (ver
 * specs/agenda-whatsapp-ia-eventos.md) — token inexistente, já usado ou
 * expirado recebem o MESMO erro genérico (mesmo racional de
 * ResetPasswordUseCase). `consumeIfActive` é chamado ANTES de qualquer
 * efeito no Post — idempotente, uma 2ª tentativa com o mesmo token nunca
 * republica/re-rejeita nada.
 */
export class ResolveAgendaApprovalUseCase {
  constructor(
    private readonly approvalTokenRepository: AgendaApprovalTokenRepository,
    private readonly postRepository: PostRepository,
    private readonly opaqueTokenService: OpaqueTokenService,
  ) {}

  async execute({
    token,
    action,
  }: Input): Promise<ResolveAgendaApprovalOutcome> {
    const tokenHash = this.opaqueTokenService.hash(token)
    const stored = await this.approvalTokenRepository.findByTokenHash(tokenHash)
    if (!stored) {
      throw new BadRequestError(GENERIC_TOKEN_ERROR_MESSAGE)
    }

    const consumedNow = await this.approvalTokenRepository.consumeIfActive(
      stored.id,
    )
    if (!consumedNow) {
      throw new BadRequestError(GENERIC_TOKEN_ERROR_MESSAGE)
    }

    if (action === 'approve') {
      await this.postRepository.updateStatus(
        stored.postId,
        'published',
        new Date(),
      )
      return 'published'
    }

    await this.postRepository.softDelete(stored.postId)
    return 'rejected'
  }
}
