import type { ContactMessageEntity } from '../../../../database/entities/contact-message.entity'
import type { ContactMessage } from '../../domain/entities/contact.entities'

export function toDomainContactMessage(
  entity: ContactMessageEntity,
): ContactMessage {
  return {
    id: entity.id,
    name: entity.name,
    email: entity.email,
    message: entity.message,
    status: entity.status,
    createdAt: entity.createdAt,
    readAt: entity.readAt,
    readBy: entity.readBy,
  }
}
