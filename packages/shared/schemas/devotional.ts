import { z } from 'zod'

/**
 * Devocional aleatório (ver specs/site-v2-content-expansion.md, Fase 5a) —
 * card "Mensagens" do mini-widget da seção "Nossa essência" do site. Um
 * versículo + um texto curto de reflexão, escolhido aleatoriamente entre os
 * ativos a cada visita (GET /devotionals/random).
 */
export const createDevotionalSchema = z.object({
  verseReference: z
    .string()
    .min(1, 'Referência do versículo é obrigatória')
    .max(120),
  verseText: z.string().min(1, 'Texto do versículo é obrigatório'),
  message: z.string().min(1, 'Mensagem é obrigatória'),
  isActive: z.boolean().default(true),
})
export type CreateDevotionalDto = z.infer<typeof createDevotionalSchema>

export const updateDevotionalSchema = createDevotionalSchema.partial()
export type UpdateDevotionalDto = z.infer<typeof updateDevotionalSchema>
