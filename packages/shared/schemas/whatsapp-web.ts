import { z } from 'zod'

/** Ver specs/whatsapp-web-notificacao.md — segundo canal de notificação de
 *  escala por WhatsApp, via whatsapp-web.js (bounded context próprio,
 *  `apps/api/src/modules/whatsapp-web`). NÃO reaproveita nenhum schema do
 *  Twilio; o único ponto em comum é `notifyScheduleWhatsAppSchema`
 *  (`schemas/escalacoes.ts`), reaproveitado tal como está para o payload de
 *  `POST .../notify-whatsapp-web` (mesmo conceito de mês/ano). */

export const whatsAppWebConnectionStatusSchema = z.enum([
  'connected',
  'disconnected',
  'qr_pending',
  'auth_failure',
])
export type WhatsAppWebConnectionStatus = z.infer<
  typeof whatsAppWebConnectionStatusSchema
>

/** Corpo de `GET /whatsapp-web/status` (estado inicial síncrono, pro front
 *  ter skeleton antes do WS conectar) e também o shape de cada mensagem
 *  `{ type: 'status', ... }` broadcastada por `WhatsAppWebStatusBroadcaster`
 *  via `/whatsapp-web/status/ws`. */
export const whatsAppWebStatusResponseSchema = z.object({
  status: whatsAppWebConnectionStatusSchema,
  // Payload cru do QR (string) só quando status === 'qr_pending' — o front
  // decide como renderizar (ver whatsapp-qr-code.tsx, usa `qrcode.react`).
  qr: z.string().nullable(),
  // Preenchido só quando status === 'auth_failure' — mensagem original da
  // lib, nunca vaza detalhe de stack trace.
  lastError: z.string().nullable(),
})
export type WhatsAppWebStatusResponse = z.infer<
  typeof whatsAppWebStatusResponseSchema
>
