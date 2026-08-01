import { greetingForHour } from './build-whatsapp-message'

export interface BuildFullLouvorScheduleWhatsAppMessageInput {
  monthLabel: string
  /** Hora local (0-23) no momento do envio -- mesma injecao explicita de
   *  build-whatsapp-message.ts, nunca lida direto de `new Date()` aqui. */
  hour: number
}

/**
 * Mensagem dos modos "escala completa" de Louvor pra um destino que NAO e'
 * uma pessoa cadastrada -- numero avulso (`sendToNumber`) ou grupo do
 * WhatsApp (`sendToGroup`). Sibling de
 * build-full-schedule-whatsapp-message.ts (Midia): SEM saudacao de genero,
 * porque nao ha' como saber o genero de um numero avulso e um grupo nao e'
 * uma pessoa. Reaproveita `greetingForHour` -- nunca duplicar a logica de
 * saudacao por horario.
 */
export function buildFullLouvorScheduleWhatsAppMessage({
  monthLabel,
  hour,
}: BuildFullLouvorScheduleWhatsAppMessageInput): string {
  const greeting = greetingForHour(hour)
  return (
    `${greeting}! Segue em anexo a escala completa de Louvor deste mes, ` +
    `${monthLabel}.`
  )
}
