/**
 * Nunca derruba o listener de mensagem do WhatsApp —
 * ProcessAgendaWhatsAppCandidateUseCase captura este erro e trata como
 * "não é evento" (descarta, loga só pra auditoria). Existe só pra o adapter
 * sinalizar falha de rede/API externa/chave ausente de forma tipada (ver
 * specs/agenda-whatsapp-ia-eventos.md).
 */
export class EventClassifierUnavailableError extends Error {
  constructor(cause?: unknown) {
    super('Não foi possível classificar a mensagem via IA')
    this.name = 'EventClassifierUnavailableError'
    this.cause = cause
  }
}
