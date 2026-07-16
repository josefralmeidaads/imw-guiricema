/**
 * Porta EXCLUSIVA do canal alternativo (whatsapp-web.js) — mesmo racional de
 * WhatsAppGroupSenderPort (escalacoes/domain/services), mas port PRÓPRIO
 * deste módulo (nunca importar o de escalacoes — limite de módulo). A
 * listagem de grupos em si é feita via `GET /whatsapp-web/groups` (módulo
 * whatsapp-web, já existente) — este port só cobre o envio, reaproveitado
 * estruturalmente pela MESMA instância de `WhatsAppWebGroupSenderAdapter`
 * (ver composition-root.ts).
 */
export interface GceuGroupSenderPort {
  sendToGroup(groupId: string, body: string, mediaUrl?: string): Promise<void>
}
