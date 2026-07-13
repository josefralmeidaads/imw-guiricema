import { z } from 'zod'

import { notifyScheduleWhatsAppResultSchema } from './escalacoes'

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

/** Ver specs/whatsapp-web-notificacao.md, "Progresso em tempo real do
 *  envio" — só o canal alternativo (Twilio continua 100% síncrono, sem
 *  nenhum desses tipos). `POST .../notify-whatsapp-web` responde `202` com
 *  este shape IMEDIATAMENTE (o envio de fato roda em background); o front
 *  acompanha o progresso pessoa-a-pessoa pelas mensagens
 *  `send_progress`/`send_completed` do MESMO WS de status (nunca um
 *  socket/rota novos), com `GET /whatsapp-web/send-progress` como fallback
 *  REST (skill `websocket-progress-pattern`). */
export const notifyScheduleWhatsAppWebStartResponseSchema = z.object({
  sendId: z.string().uuid(),
})
export type NotifyScheduleWhatsAppWebStartResponse = z.infer<
  typeof notifyScheduleWhatsAppWebStartResponseSchema
>

export const whatsAppWebSendProgressMessageSchema = z.object({
  type: z.literal('send_progress'),
  sendId: z.string(),
  result: notifyScheduleWhatsAppResultSchema,
})
export type WhatsAppWebSendProgressMessage = z.infer<
  typeof whatsAppWebSendProgressMessageSchema
>

export const whatsAppWebSendCompletedMessageSchema = z.object({
  type: z.literal('send_completed'),
  sendId: z.string(),
  results: z.array(notifyScheduleWhatsAppResultSchema),
})
export type WhatsAppWebSendCompletedMessage = z.infer<
  typeof whatsAppWebSendCompletedMessageSchema
>

/** Estado do ÚLTIMO envio pelo canal alternativo — `sendId: null` +
 *  `status: 'idle'` quando nenhum envio nunca rodou nesta instância da API.
 *  Corpo de `GET /whatsapp-web/send-progress` e também o shape interno
 *  guardado por `WhatsAppWebStatusBroadcaster`. */
export const whatsAppWebSendProgressSnapshotSchema = z.object({
  sendId: z.string().nullable(),
  status: z.enum(['idle', 'sending', 'done']),
  results: z.array(notifyScheduleWhatsAppResultSchema),
})
export type WhatsAppWebSendProgressSnapshot = z.infer<
  typeof whatsAppWebSendProgressSnapshotSchema
>

/** Corpo de `GET /whatsapp-web/groups` — grupos que o número de contingência
 *  conectado participa (ver specs/whatsapp-web-notificacao.md, "Envio pra
 *  grupo do WhatsApp"). EXCLUSIVO do canal alternativo — a API oficial
 *  (Twilio) não tem conceito de "grupo de terceiros" pra listar. `id` é o
 *  JID do grupo (`xxxxx@g.us`), usado como `groupId` em
 *  `notifyScheduleWhatsAppSchema` no modo `full-to-group`. */
export const whatsAppGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
})
export type WhatsAppGroup = z.infer<typeof whatsAppGroupSchema>
