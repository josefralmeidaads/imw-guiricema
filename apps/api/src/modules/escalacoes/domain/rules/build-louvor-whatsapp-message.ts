import type { UserGender } from '../../../auth/domain/entities/auth.entities'
import { greetingForHour } from './build-whatsapp-message'

export interface BuildLouvorWhatsAppMessageInput {
  monthLabel: string
  gender: UserGender
  hour: number
}

/**
 * Mensagem individual da escala de Louvor -- sibling de
 * build-whatsapp-message.ts (Mídia), reaproveita SO' `greetingForHour`
 * (saudacao por hora, generica), nunca o texto propriamente dito (que fala
 * de "Midia"). Ver specs/escalacoes-louvor-rodizio.md.
 */
export function buildLouvorWhatsAppMessage({
  monthLabel,
  gender,
  hour,
}: BuildLouvorWhatsAppMessageInput): string {
  const greeting = greetingForHour(hour)
  const genderPhrase = gender === 'masculino' ? 'meu querido' : 'minha querida'

  return (
    `${greeting}, ${genderPhrase}! Venho, atraves desta mensagem, informar ` +
    'com grande prazer e honra que posso contar com voce na escala de ' +
    `Louvor deste mes, ${monthLabel}. Agradeco muito pela sua participacao! ` +
    'Segue em anexo a sua escala.'
  )
}
