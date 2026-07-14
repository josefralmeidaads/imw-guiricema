export interface EmailMessageInput {
  to: string
  subject: string
  html: string
}

/**
 * Capacidade técnica genérica de mandar e-mail — vive em shared-kernel pelo
 * mesmo racional de WhatsAppSenderPort (não é regra de negócio de nenhum
 * módulo específico; hoje só engagement usa, outro módulo pode reaproveitar
 * no futuro sem duplicar a integração SMTP). A composição do assunto/corpo é
 * sempre responsabilidade de quem chama, nunca desta porta.
 */
export interface EmailSenderPort {
  send(input: EmailMessageInput): Promise<void>
}
