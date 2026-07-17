/**
 * Extrai o telefone E.164 do JID de remetente de mensagem de grupo do
 * WhatsApp-web.js (`author`, ex. `5532998509807@c.us` -> `+5532998509807`).
 * Ver specs/agenda-whatsapp-ia-eventos.md — precisa bater exatamente contra
 * `AgendaApprovedSenderRepository.findActiveByPhone`, que compara o mesmo
 * formato usado em `brazilianPhoneE164Schema` (packages/shared/schemas/user.ts).
 *
 * Retorna `null` se `author` for `null` (mensagem fora de grupo — nunca deve
 * acontecer aqui, o listener já filtra por `chatId` de grupo antes) ou se o
 * JID não for do formato clássico baseado em número (ex. conta já migrada
 * pro sistema de LID do WhatsApp, `<id>@lid` — mesma pegadinha documentada em
 * `whatsapp-web-client.service.ts` `send()`, "No LID for user"). Nesses
 * casos o remetente nunca bate contra a lista de autorizados — tratado com
 * segurança como remetente não autorizado, nunca lança erro.
 */
export function extractWhatsAppSenderPhone(
  authorJid: string | null,
): string | null {
  if (!authorJid) return null
  const match = /^(\d+)@c\.us$/.exec(authorJid)
  if (!match) return null
  return `+${match[1]}`
}
