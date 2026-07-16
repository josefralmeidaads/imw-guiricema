import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  ContactMessage,
  ContactMessageStatus,
} from '../../domain/entities/contact.entities'
import type { ContactMessageRepository } from '../../domain/repositories/contact.repository'

export interface MarkContactMessageReadInput {
  id: string
  status: ContactMessageStatus
  readBy: string
}

/**
 * PATCH /admin/contact-messages/:id (content_admin/super_admin) — grava
 * readAt/readBy a partir de request.user.id (ver ContactInboxController.
 * markRead). `id` inexistente é 404, nunca cria/atualiza registro órfão.
 * Mesmo padrão de ModerateCommentUseCase (módulo engagement).
 */
export class MarkContactMessageReadUseCase {
  constructor(
    private readonly contactMessageRepository: ContactMessageRepository,
  ) {}

  async execute(input: MarkContactMessageReadInput): Promise<ContactMessage> {
    const existing = await this.contactMessageRepository.findById(input.id)
    if (!existing) {
      throw new NotFoundError(`Mensagem de contato ${input.id} não encontrada`)
    }

    return this.contactMessageRepository.markRead(
      input.id,
      input.status,
      input.readBy,
    )
  }
}
