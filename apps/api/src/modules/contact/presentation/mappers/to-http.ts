import type { ContactMessage } from '../../domain/entities/contact.entities'

/**
 * Espelha `contactMessageSchema` de packages/shared/schemas/contact.ts —
 * nunca expõe `readBy` (não faz parte do contrato de leitura já escrito
 * pelo usuário; auditoria interna, sem necessidade funcional de aparecer na
 * tela de mensagens).
 */
export function contactMessageToHttp(message: ContactMessage) {
  return {
    id: message.id,
    name: message.name,
    email: message.email,
    message: message.message,
    status: message.status,
    createdAt: message.createdAt.toISOString(),
    readAt: message.readAt ? message.readAt.toISOString() : null,
  }
}
