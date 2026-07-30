import { z } from 'zod'

import { brazilianPhoneE164Schema } from './user'

// Remetente autorizado da automação de Agenda por IA (ver
// specs/agenda-whatsapp-ia-eventos.md) — só mensagens desses números, dentro
// do grupo monitorado, viram candidatas a evento. Editável só por
// content_admin/super_admin (mesmo padrão de site_settings/BibleVersionSection,
// nunca via .env).
export const createAgendaApprovedSenderSchema = z.object({
  label: z.string().min(1, 'Nome é obrigatório').max(80),
  phone: brazilianPhoneE164Schema,
  isActive: z.boolean().default(true),
})
export type CreateAgendaApprovedSenderDto = z.infer<
  typeof createAgendaApprovedSenderSchema
>

export const updateAgendaApprovedSenderSchema =
  createAgendaApprovedSenderSchema.partial()
export type UpdateAgendaApprovedSenderDto = z.infer<
  typeof updateAgendaApprovedSenderSchema
>

export const agendaApprovalActionSchema = z.enum(['approve', 'reject'])
export type AgendaApprovalAction = z.infer<typeof agendaApprovalActionSchema>

// GET /agenda-ia/approval/:token?action=approve|reject — rota pública (o
// token é a prova de posse, ver specs/agenda-whatsapp-ia-eventos.md).
export const resolveAgendaApprovalQuerySchema = z.object({
  action: agendaApprovalActionSchema,
})
export type ResolveAgendaApprovalQuery = z.infer<
  typeof resolveAgendaApprovalQuerySchema
>
