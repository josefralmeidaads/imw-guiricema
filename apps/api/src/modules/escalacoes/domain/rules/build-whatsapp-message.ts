import type { UserGender } from '../../../auth/domain/entities/auth.entities'

export interface BuildWhatsAppMessageInput {
  monthLabel: string
  gender: UserGender
  /** Hora local (0-23) no momento do envio — injetada por quem chama,
   *  nunca lida direto de `new Date()` aqui, pra manter a regra pura e
   *  testável (ver specs/escalacoes-whatsapp-notificacao.md). */
  hour: number
}

/**
 * 06:00–11:59 → Bom dia | 12:00–17:59 → Boa tarde | 18:00–05:59 (inclui
 * madrugada) → Boa noite. Ver specs/escalacoes-whatsapp-notificacao.md,
 * "Template da mensagem".
 */
function greetingForHour(hour: number): string {
  if (hour >= 6 && hour < 12) return 'Bom dia'
  if (hour >= 12 && hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

function genderGreeting(gender: UserGender): string {
  return gender === 'masculino' ? 'meu querido' : 'minha querida'
}

export function buildWhatsAppMessage({
  monthLabel,
  gender,
  hour,
}: BuildWhatsAppMessageInput): string {
  const greeting = greetingForHour(hour)
  const genderPhrase = genderGreeting(gender)
  return (
    `${greeting}, ${genderPhrase}! Venho, através desta mensagem, informar ` +
    'com grande prazer e honra que posso contar com você na escala de ' +
    `Mídia deste mês, ${monthLabel}. Agradeço muito pela sua participação! ` +
    'Segue em anexo a sua escala. 🙏'
  )
}
