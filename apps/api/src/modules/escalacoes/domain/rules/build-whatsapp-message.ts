import type { UserGender } from '../../../auth/domain/entities/auth.entities'

export interface BuildWhatsAppMessageInput {
  monthLabel: string
  gender: UserGender
  /** Hora local (0-23) no momento do envio — injetada por quem chama,
   *  nunca lida direto de `new Date()` aqui, pra manter a regra pura e
   *  testável (ver specs/escalacoes-whatsapp-notificacao.md). */
  hour: number
  /** 'individual' (default) = texto original, escala DELA anexada em PDF
   *  individual. 'full' = modo "escala completa para todos" (ver
   *  specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio") — mesma
   *  saudação por hora/gênero, só o corpo do texto muda (fala da escala
   *  completa anexada, com todo mundo, não da escala individual da
   *  pessoa). Nunca duplicar a lógica de saudação em outro lugar por causa
   *  desta variante. */
  variant?: 'individual' | 'full'
}

/**
 * 06:00–11:59 → Bom dia | 12:00–17:59 → Boa tarde | 18:00–05:59 (inclui
 * madrugada) → Boa noite. Ver specs/escalacoes-whatsapp-notificacao.md,
 * "Template da mensagem". Exportada porque
 * build-full-schedule-whatsapp-message.ts (modo "escala completa para um
 * número", sem gênero) reaproveita a mesma lógica — nunca duplicar.
 */
export function greetingForHour(hour: number): string {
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
  variant = 'individual',
}: BuildWhatsAppMessageInput): string {
  const greeting = greetingForHour(hour)
  const genderPhrase = genderGreeting(gender)

  if (variant === 'full') {
    return (
      `${greeting}, ${genderPhrase}! Segue em anexo a escala completa de ` +
      `Mídia deste mês, ${monthLabel}, com todas as pessoas escaladas e as ` +
      'respectivas datas. Agradeço muito pela sua participação! 🙏'
    )
  }

  return (
    `${greeting}, ${genderPhrase}! Venho, através desta mensagem, informar ` +
    'com grande prazer e honra que posso contar com você na escala de ' +
    `Mídia deste mês, ${monthLabel}. Agradeço muito pela sua participação! ` +
    'Segue em anexo a sua escala. 🙏'
  )
}
