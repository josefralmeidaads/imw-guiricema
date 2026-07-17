/**
 * 06:00–11:59 → Bom dia | 12:00–17:59 → Boa tarde | 18:00–05:59 (inclui
 * madrugada) → Boa noite — mesmos cortes de horário de
 * escalacoes/domain/rules/build-whatsapp-message.ts (`greetingForHour`).
 * Duplicada aqui de propósito: é uma função pura de 3 linhas sem nenhuma
 * regra de negócio real compartilhada — importar do módulo escalacoes só
 * por causa de um corte de horário acoplaria dois bounded contexts sem
 * necessidade.
 */
function greetingForHour(hour: number): string {
  if (hour >= 6 && hour < 12) return 'Bom dia'
  if (hour >= 12 && hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

export interface BuildVisitRequestWhatsAppMessageInput {
  visitorName: string
  /** Hora local (0-23) no momento do envio — injetada por quem chama, nunca
   *  lida direto de `new Date()` aqui, pra manter a regra pura e testável
   *  (mesmo padrão de escalacoes). */
  hour: number
}

/**
 * Mensagem enviada ao Pr. Cláudio Flores quando um visitante envia o
 * formulário de contato/"Planeje sua visita" (ver
 * specs/site-v2-content-expansion.md, Fase 6). Texto fixo definido pelo
 * usuário — não parafrasear.
 */
export function buildVisitRequestWhatsAppMessage({
  visitorName,
  hour,
}: BuildVisitRequestWhatsAppMessageInput): string {
  const greeting = greetingForHour(hour)
  const namePart = visitorName.trim() ? `Nome: ${visitorName.trim()}. ` : ''

  return (
    `${greeting}! ${namePart}Pr. Cláudio, estou planejando fazer uma visita ` +
    'em sua igreja, por gentileza aguardo seu retorno sobre essa mensagem!'
  )
}
