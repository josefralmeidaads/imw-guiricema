import { z } from 'zod'

import { brazilianPhoneE164Schema } from './user'

/**
 * Cartas Gceu (ver specs/site-v2-content-expansion.md, Fase 5b) — cartas
 * cadastradas pelo admin (Word ou PDF, upload único, sem conversão de
 * formato em runtime), disponíveis pra download no card "Cartas Gceu" do
 * site e para envio via WhatsApp (canal alternativo, whatsapp-web.js —
 * nunca pelo Twilio, que não foi pedido pra este fluxo).
 */
export const gceuLetterFileFormatSchema = z.enum(['word', 'pdf'])
export type GceuLetterFileFormat = z.infer<typeof gceuLetterFileFormatSchema>

export const createGceuLetterSchema = z.object({
  title: z.string().min(1, 'Título é obrigatório').max(200),
  fileUrl: z.string().url('URL do arquivo inválida'),
  fileFormat: gceuLetterFileFormatSchema,
  isActive: z.boolean().default(true),
})
export type CreateGceuLetterDto = z.infer<typeof createGceuLetterSchema>

export const updateGceuLetterSchema = createGceuLetterSchema.partial()
export type UpdateGceuLetterDto = z.infer<typeof updateGceuLetterSchema>

/**
 * 3 modos de envio (ver specs/site-v2-content-expansion.md, Fase 5b) —
 * mais simples que o de Escalações de propósito: cartas Gceu não têm uma
 * "população escalada no mês" pra um modo "todos" fazer sentido, então só
 * os 3 modos explicitamente pedidos existem aqui.
 * - individual: um destinatário cadastrado, escolhido por nome (telefone
 *   resolvido no backend, nunca digitado pelo remetente).
 * - number: um número avulso digitado, pode não pertencer a ninguém
 *   cadastrado.
 * - group: um grupo do WhatsApp (mesmo JID usado em Escalações, obtido via
 *   GET /whatsapp-web/groups).
 */
export const sendGceuLetterWhatsAppModeSchema = z.enum([
  'individual',
  'number',
  'group',
])
export type SendGceuLetterWhatsAppMode = z.infer<
  typeof sendGceuLetterWhatsAppModeSchema
>

export const sendGceuLetterWhatsAppSchema = z
  .object({
    mode: sendGceuLetterWhatsAppModeSchema,
    userId: z.string().uuid().optional(),
    phone: brazilianPhoneE164Schema.optional(),
    groupId: z.string().min(1).optional(),
    // Template customizado, opcional — se ausente, o backend usa o template
    // padrão ("Graça e paz..."). Sem sanitização que quebre emoji/unicode,
    // é texto livre repassado direto pro corpo da mensagem.
    template: z.string().min(1).max(2000).optional(),
  })
  .refine((data) => data.mode !== 'individual' || Boolean(data.userId), {
    message: 'Selecione o destinatário',
    path: ['userId'],
  })
  .refine((data) => data.mode !== 'number' || Boolean(data.phone), {
    message: 'Informe o número de telefone',
    path: ['phone'],
  })
  .refine((data) => data.mode !== 'group' || Boolean(data.groupId), {
    message: 'Selecione o grupo',
    path: ['groupId'],
  })
export type SendGceuLetterWhatsAppDto = z.infer<
  typeof sendGceuLetterWhatsAppSchema
>

export const sendGceuLetterWhatsAppResultSchema = z.object({
  recipient: z.string(),
  status: z.enum(['sent', 'error']),
  reason: z.string().optional(),
})
export type SendGceuLetterWhatsAppResult = z.infer<
  typeof sendGceuLetterWhatsAppResultSchema
>

/** Resposta de GET /admin/gceu/recipients — pra popular o seletor do modo
 *  'individual'. Só usuários com telefone cadastrado aparecem (sem
 *  telefone, não há como enviar). */
export const gceuRecipientSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  phone: brazilianPhoneE164Schema,
})
export type GceuRecipientDto = z.infer<typeof gceuRecipientSchema>

// Contrato de resposta de POST /gceu/upload — mesmo formato de
// imageUploadResponseSchema (uploads module), duplicado deliberadamente
// (domínios diferentes não compartilham schema entre si, só o formato
// coincide — ver packages/shared/CLAUDE.md).
export const gceuDocumentUploadResponseSchema = z.object({
  url: z.string().url(),
})
export type GceuDocumentUploadResponseDto = z.infer<
  typeof gceuDocumentUploadResponseSchema
>
