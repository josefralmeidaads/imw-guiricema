/**
 * Template padrão pedido explicitamente pelo usuário — usado quando o
 * remetente não digita um template customizado no momento do envio (ver
 * specs/site-v2-content-expansion.md, Fase 5b). Compatível com emoji: string
 * literal, sem nenhuma sanitização/normalização que possa quebrar unicode.
 */
export const DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE =
  'Graça e paz, meu(minha) querido(a)! Que essa carta possa falar ao seu coração. 🙏'

export interface BuildGceuLetterWhatsAppMessageInput {
  customTemplate?: string | undefined
}

/**
 * Regra de domínio pura — decide o corpo da mensagem: template customizado
 * (se informado e não-vazio após trim) ou o padrão. Nunca sanitiza o texto
 * do template customizado além do trim — é o mesmo texto livre que o
 * remetente digitou, emoji incluído.
 */
export function buildGceuLetterWhatsAppMessage(
  input: BuildGceuLetterWhatsAppMessageInput,
): string {
  const trimmed = input.customTemplate?.trim()
  return trimmed && trimmed.length > 0
    ? trimmed
    : DEFAULT_GCEU_LETTER_WHATSAPP_TEMPLATE
}
