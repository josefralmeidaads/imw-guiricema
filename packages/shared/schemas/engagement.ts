import { z } from 'zod'

// Curtidas/comentários públicos de post (ver specs/post-engagement.md).
export const postCommentStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
])
export type PostCommentStatus = z.infer<typeof postCommentStatusSchema>

// NUNCA expõe `status` — todo comentário nasce 'pending' (pré-moderação
// obrigatória), impossível o client forçar 'approved' na criação. Ver
// specs/post-engagement.md, "Entities".
export const createCommentSchema = z.object({
  authorName: z.string().min(1, 'Nome é obrigatório').max(120),
  content: z
    .string()
    .min(1, 'Comentário não pode ser vazio')
    .max(2000, 'Comentário muito longo'),
})
export type CreateCommentDto = z.infer<typeof createCommentSchema>

export const moderateCommentSchema = z.object({
  status: postCommentStatusSchema,
})
export type ModerateCommentDto = z.infer<typeof moderateCommentSchema>

// Default 'pending' aplicado no controller/use case (não aqui) — mantém o
// schema simétrico ao padrão de listAdminPostsQuerySchema em
// packages/shared/schemas/post.ts (querystring sempre optional, quem
// decide o default é o backend).
export const listCommentsForModerationQuerySchema = z.object({
  status: postCommentStatusSchema.optional(),
})
export type ListCommentsForModerationQueryDto = z.infer<
  typeof listCommentsForModerationQuerySchema
>
