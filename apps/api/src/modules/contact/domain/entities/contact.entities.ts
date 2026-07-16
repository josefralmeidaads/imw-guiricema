export type ContactMessageStatus = 'new' | 'read'

/**
 * Mensagem pública de contato do site ("Planeje sua visita" — ver
 * specs/site-contact-form.md). Sem regra de aprovação como
 * `PostComment` (engagement) — só um booleano de leitura: `status` nasce
 * `new` e vira `read` quando `content_admin`/`super_admin` visualiza via
 * PATCH /admin/contact-messages/:id.
 */
export interface ContactMessage {
  id: string
  name: string
  email: string
  message: string
  status: ContactMessageStatus
  createdAt: Date
  readAt: Date | null
  /** Quem marcou como lida — auditoria interna, nunca exposta via HTTP
   *  (ver `contactMessageSchema` em packages/shared/schemas/contact.ts,
   *  que não inclui este campo, e presentation/mappers/to-http.ts). */
  readBy: string | null
}
