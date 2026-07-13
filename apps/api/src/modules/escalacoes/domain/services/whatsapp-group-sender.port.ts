export interface WhatsAppGroupInfo {
  id: string
  name: string
}

/**
 * Porta EXCLUSIVA do canal alternativo (whatsapp-web.js) — a API oficial do
 * WhatsApp (Twilio) não suporta enviar mensagem pra um grupo de terceiros,
 * então esta porta nunca tem implementação Twilio (ver skill
 * whatsapp-schedule-notification, "Envio pra grupo do WhatsApp"). Diferente
 * de `WhatsAppSenderPort` (shared-kernel, genérico pros dois canais), esta
 * porta só é injetada na instância do canal alternativo de
 * `NotifyFullScheduleWhatsAppUseCase` — a instância Twilio recebe
 * `undefined` (ver composition-root.ts) e `sendToGroup()` do use case lança
 * um erro claro se for chamado sem ela (nunca deveria acontecer, já que o
 * front nunca expõe esse modo no diálogo Twilio oculto, mas o backend
 * garante de novo — RBAC/regra de negócio nunca confia só no front).
 *
 * Implementada por `WhatsAppWebGroupSenderAdapter`
 * (apps/api/src/modules/whatsapp-web/infrastructure/whatsapp-web-sender.adapter.ts),
 * que delega pro singleton `WhatsAppWebClientService` (ver
 * `WhatsAppWebGroupClient`, whatsapp-web-client.service.ts).
 */
export interface WhatsAppGroupSenderPort {
  listGroups(): Promise<WhatsAppGroupInfo[]>
  sendToGroup(groupId: string, body: string, mediaUrl?: string): Promise<void>
}
