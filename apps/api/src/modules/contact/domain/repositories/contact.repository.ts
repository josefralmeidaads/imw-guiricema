import type {
  ContactMessage,
  ContactMessageStatus,
} from '../entities/contact.entities'

export interface CreateContactMessageInput {
  name: string
  email: string
  message: string
}

export interface ContactMessageRepository {
  /** Sempre nasce `status: 'new'` — nunca aceita status do input (ver CreateContactMessageUseCase). */
  create(input: CreateContactMessageInput): Promise<ContactMessage>
  /** Fila da equipe, ordenada createdAt desc (mais recente primeiro). Sem
   *  paginação nesta primeira versão (ver specs/site-contact-form.md). */
  list(): Promise<ContactMessage[]>
  findById(id: string): Promise<ContactMessage | null>
  /** Grava `readAt`/`readBy` independente do `status` recebido — mesmo
   *  padrão de `PostCommentRepository.moderate` (engagement), que também
   *  grava `moderatedAt`/`moderatedBy` tanto em aprovação quanto rejeição. */
  markRead(
    id: string,
    status: ContactMessageStatus,
    readBy: string,
  ): Promise<ContactMessage>
}
