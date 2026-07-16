import { z } from 'zod'

// Formulário de contato público do site ("Planeje sua visita" — ver
// specs/site-contact-form.md). Sem WhatsApp/e-mail real cadastrado no
// projeto ainda, então a mensagem é gravada para a equipe revisar depois no
// admin, mesmo padrão de pré-triagem de schemas/engagement.ts (comentários).
export const contactMessageStatusSchema = z.enum(['new', 'read'])
export type ContactMessageStatus = z.infer<typeof contactMessageStatusSchema>

// NUNCA expõe `status` — toda mensagem nasce 'new', igual comentários nunca
// nascem 'approved' via client.
export const createContactMessageSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório').max(120),
  email: z.string().email('E-mail inválido').max(200),
  message: z
    .string()
    .min(1, 'Mensagem não pode ser vazia')
    .max(2000, 'Mensagem muito longa'),
})
export type CreateContactMessageDto = z.infer<
  typeof createContactMessageSchema
>

export const markContactMessageReadSchema = z.object({
  status: contactMessageStatusSchema,
})
export type MarkContactMessageReadDto = z.infer<
  typeof markContactMessageReadSchema
>

export const listContactMessagesQuerySchema = z.object({
  status: contactMessageStatusSchema.optional(),
})
export type ListContactMessagesQueryDto = z.infer<
  typeof listContactMessagesQuerySchema
>

export const contactMessageSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string(),
  message: z.string(),
  status: contactMessageStatusSchema,
  createdAt: z.string(),
  readAt: z.string().nullable(),
})
export type ContactMessage = z.infer<typeof contactMessageSchema>
