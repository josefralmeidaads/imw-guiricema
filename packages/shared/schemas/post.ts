import { z } from 'zod'

export const postTypeSchema = z.enum(['news', 'event'])
export type PostType = z.infer<typeof postTypeSchema>

export const postStatusSchema = z.enum(['draft', 'published'])
export type PostStatus = z.infer<typeof postStatusSchema>

// Categoria da Agenda (ver specs/site-v2-content-expansion.md, Fase 3) — só
// se aplica a type === 'event'. Lista fechada porque alimenta filtro/exibição
// no site; "outro" cobre o que não se encaixa nas demais.
export const postEventCategorySchema = z.enum([
  'culto',
  'encontro',
  'conferencia',
  'bazar',
  'escola-biblica',
  'outro',
])
export type PostEventCategory = z.infer<typeof postEventCategorySchema>

const basePostSchema = z.object({
  type: postTypeSchema,
  title: z.string().min(1, 'Título é obrigatório'),
  subtitle: z.string().nullable().default(null),
  description: z.string().min(1, 'Descrição é obrigatória'),
  coverImageUrl: z
    .string()
    .url('URL da imagem de capa inválida')
    .nullable()
    .default(null),
  eventDate: z.coerce.date().nullable().default(null),
  eventLocation: z.string().nullable().default(null),
  eventCategory: postEventCategorySchema.nullable().default(null),
})

// eventDate/eventLocation/eventCategory só são obrigatórios quando
// type === 'event' (ver specs/posts-eventos-crud.md e
// specs/site-v2-content-expansion.md Fase 3) — notícia não tem esses campos.
export const createPostSchema = basePostSchema.superRefine((data, ctx) => {
  if (
    data.type === 'event' &&
    (!data.eventDate || !data.eventLocation || !data.eventCategory)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Eventos exigem eventDate, eventLocation e eventCategory',
      path: ['eventDate'],
    })
  }
})
export type CreatePostDto = z.infer<typeof createPostSchema>

// `featured` nunca entra no create — todo post nasce `featured: false` (mesmo
// racional de status/publishedAt), só é ligado depois via update. No máximo
// um post `featured: true` por vez, garantido pelo use-case, não pelo schema.
export const updatePostSchema = basePostSchema
  .partial()
  .extend({ featured: z.boolean().optional() })
export type UpdatePostDto = z.infer<typeof updatePostSchema>

export const publishPostSchema = z.object({
  status: postStatusSchema,
})
export type PublishPostDto = z.infer<typeof publishPostSchema>

export const createCarouselImageSchema = z.object({
  imageUrl: z.string().url('URL da imagem inválida'),
  caption: z.string().nullable().default(null),
  linkedPostId: z.string().uuid().nullable().default(null),
  order: z.number().int().min(0),
  isActive: z.boolean().default(true),
})
export type CreateCarouselImageDto = z.infer<typeof createCarouselImageSchema>

export const updateCarouselImageSchema = createCarouselImageSchema.partial()
export type UpdateCarouselImageDto = z.infer<typeof updateCarouselImageSchema>

// Reordenar N itens gera 1 requisição, não N (ver specs/posts-eventos-crud.md).
export const reorderCarouselSchema = z.object({
  items: z
    .array(z.object({ id: z.string().uuid(), order: z.number().int().min(0) }))
    .min(1),
})
export type ReorderCarouselDto = z.infer<typeof reorderCarouselSchema>
