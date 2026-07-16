/**
 * Capacidade técnica reaproveitável entre módulos que precisam notificar a
 * equipe de conteúdo (content_admin/super_admin) sobre algo pendente de
 * revisão — hoje `engagement` (comentário pendente) e `contact` (mensagem de
 * contato nova). Vive em `shared-kernel/services` porque a consulta em si
 * ("quem são os content_admin ativos") não pertence a nenhum módulo de
 * domínio específico — mesmo raciocínio do `EmailSenderPort` (ver
 * apps/api/CLAUDE.md, "Capacidades técnicas genéricas em shared-kernel/").
 * `shared-kernel` nunca decide O QUE notificar (isso é regra de cada
 * módulo), só resolve a lista de destinatários.
 */
export interface ContentAdminDirectoryPort {
  /** `role IN ('content_admin', 'super_admin')` e `isActive: true`. */
  listActiveContentAdminEmails(): Promise<string[]>
}
