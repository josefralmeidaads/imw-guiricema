export interface WhatsAppMessageInput {
  /** E.164 (ex.: +5532998509807) — sem o prefixo "whatsapp:", quem
   *  implementa a porta decide o formato exigido pelo provedor. */
  to: string
  body: string
  /** URL pública (HTTPS) de um anexo — o provedor busca o arquivo dessa URL,
   *  nunca recebe o buffer direto (ver specs/escalacoes-whatsapp-notificacao.md,
   *  "Fluxo de envio"). Omitir pra mensagem só de texto. */
  mediaUrl?: string
}

/**
 * Capacidade técnica genérica de mandar WhatsApp — vive em shared-kernel
 * porque não é regra de negócio de nenhum módulo específico (hoje só
 * escalacoes usa, mas financeiro ou outro módulo podem reaproveitar no
 * futuro sem duplicar a integração). A composição da mensagem/anexo é
 * sempre responsabilidade de quem chama, nunca desta porta.
 */
export interface WhatsAppSenderPort {
  sendMessage(input: WhatsAppMessageInput): Promise<void>
}
