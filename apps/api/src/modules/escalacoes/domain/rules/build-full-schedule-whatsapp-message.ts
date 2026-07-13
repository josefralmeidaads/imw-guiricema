import { greetingForHour } from './build-whatsapp-message'

export interface BuildFullScheduleWhatsAppMessageInput {
  monthLabel: string
  /** Hora local (0-23) no momento do envio — mesma injeção explícita de
   *  build-whatsapp-message.ts, nunca lida direto de `new Date()` aqui. */
  hour: number
}

/**
 * Mensagem do modo "escala completa para um número" (ver
 * specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio") — SEM
 * saudação de gênero: o número avulso deste modo pode nem ser um contato
 * cadastrado no sistema, então não há como saber o gênero. Reaproveita
 * `greetingForHour` de build-whatsapp-message.ts — nunca duplicar a lógica
 * de saudação por horário. Mudar este texto em produção é editar só esta
 * função.
 */
export function buildFullScheduleWhatsAppMessage({
  monthLabel,
  hour,
}: BuildFullScheduleWhatsAppMessageInput): string {
  const greeting = greetingForHour(hour)
  return (
    `${greeting}! Segue em anexo a escala completa de Mídia deste mês, ` +
    `${monthLabel}. 🙏`
  )
}
