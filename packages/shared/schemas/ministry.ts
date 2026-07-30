import { z } from 'zod'

// Ícones Lucide já usados hoje em apps/site/src/features/home/ministerios.tsx
// (conteúdo estático a ser migrado pra este cadastro, ver
// specs/site-v2-content-expansion.md, Fase 2) + alguns extras genéricos para
// ministérios futuros que não caibam nos 6 originais. Lista fechada de
// propósito — o site resolve cada chave pra um componente Lucide real (ver
// apps/site/src/lib/ministry-icons.ts), então um ícone livre digitado pelo
// admin quebraria essa resolução.
export const ministryIconSchema = z.enum([
  'baby',
  'users',
  'heart-handshake',
  'music',
  'globe',
  'hand-heart',
  'book-open',
  'church',
  'sparkles',
  'star',
])
export type MinistryIcon = z.infer<typeof ministryIconSchema>

const slugSchema = z
  .string()
  .min(1, 'Slug é obrigatório')
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'Slug deve conter só letras minúsculas, números e hífen (ex.: escola-biblica)',
  )

export const createMinistrySchema = z.object({
  slug: slugSchema,
  name: z.string().min(1, 'Nome é obrigatório').max(80),
  shortDescription: z.string().min(1, 'Descrição curta é obrigatória').max(200),
  longDescription: z.string().min(1, 'Descrição completa é obrigatória'),
  coverImageUrl: z
    .string()
    .url('URL da imagem de capa inválida')
    .nullable()
    .default(null),
  icon: ministryIconSchema,
  order: z.number().int().min(0),
  isActive: z.boolean().default(true),
})
export type CreateMinistryDto = z.infer<typeof createMinistrySchema>

export const updateMinistrySchema = createMinistrySchema.partial()
export type UpdateMinistryDto = z.infer<typeof updateMinistrySchema>
