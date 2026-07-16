import { z } from 'zod'

/**
 * Cadastro do carrossel cinematográfico "Experiência IMW"
 * (ver specs/site-v2-content-expansion.md, Fase 4). Regra inegociável: este
 * schema só descreve DADO (texto/imagem/tags) — a estilização do carrossel
 * (parallax 3D, partículas, gradients, glow, anéis) é fixa no componente
 * `apps/site/src/features/home/cinematic-carousel.tsx` e nunca é
 * parametrizável por aqui. Não adicionar campo de cor/gradiente/estilo.
 */
export const createFeaturedSlideSchema = z.object({
  eyebrow: z.string().min(1, 'Eyebrow é obrigatório').max(80),
  title: z.string().min(1, 'Título é obrigatório').max(200),
  description: z.string().min(1, 'Descrição é obrigatória'),
  imageUrl: z.string().url('URL da imagem inválida').nullable().default(null),
  tags: z.array(z.string().min(1).max(40)).max(6).default([]),
  order: z.number().int().min(0),
  isActive: z.boolean().default(true),
})
export type CreateFeaturedSlideDto = z.infer<typeof createFeaturedSlideSchema>

export const updateFeaturedSlideSchema = createFeaturedSlideSchema.partial()
export type UpdateFeaturedSlideDto = z.infer<typeof updateFeaturedSlideSchema>
