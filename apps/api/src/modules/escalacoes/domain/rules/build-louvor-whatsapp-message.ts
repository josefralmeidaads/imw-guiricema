import type { UserGender } from '../../../auth/domain/entities/auth.entities'
import { greetingForHour } from './build-whatsapp-message'

export interface BuildLouvorWhatsAppMessageInput {
  monthLabel: string
  gender: UserGender
  hour: number
  /** 'individual' (default) = texto original, escala DELA anexada em PDF
   *  individual. 'full' = modo "escala completa para todos" (ver
   *  NotifyFullLouvorScheduleWhatsAppUseCase.sendToAll) -- mesma saudacao
   *  por hora/genero, so' o corpo muda (fala da escala completa anexada,
   *  com todo mundo). Espelha exatamente o `variant` de
   *  build-whatsapp-message.ts (Midia) -- nunca duplicar a saudacao em
   *  outro lugar por causa desta variante. */
  variant?: 'individual' | 'full'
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
  variant = 'individual',
}: BuildLouvorWhatsAppMessageInput): string {
  const greeting = greetingForHour(hour)
  const genderPhrase = gender === 'masculino' ? 'meu querido' : 'minha querida'

  if (variant === 'full') {
    return (
      `${greeting}, ${genderPhrase}! Segue em anexo a escala completa de ` +
      `Louvor deste mes, ${monthLabel}, com todas as pessoas escaladas e as ` +
      'respectivas datas. Agradeco muito pela sua participacao!'
    )
  }

  return (
    `${greeting}, ${genderPhrase}! Venho, atraves desta mensagem, informar ` +
    'com grande prazer e honra que posso contar com voce na escala de ' +
    `Louvor deste mes, ${monthLabel}. Agradeco muito pela sua participacao! ` +
    'Segue em anexo a sua escala.'
  )
}
