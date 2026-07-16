import type { ContactMessage } from '../../domain/entities/contact.entities'
import type { ContactMessageRepository } from '../../domain/repositories/contact.repository'

/**
 * GET /admin/contact-messages (content_admin/super_admin) — lista completa,
 * mais recente primeiro (ver ContactMessageRepository.list). Sem
 * paginação/filtro nesta primeira versão — volume esperado é baixo (ver
 * specs/site-contact-form.md, "Frontend (apps/admin)").
 */
export class ListContactMessagesUseCase {
  constructor(
    private readonly contactMessageRepository: ContactMessageRepository,
  ) {}

  async execute(): Promise<ContactMessage[]> {
    return this.contactMessageRepository.list()
  }
}
