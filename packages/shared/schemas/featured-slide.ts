import { z } from 'zod'

// Ícone exibido no fallback de `SlideMedia` (apps/site/.../cinematic-carousel.tsx)
// quando o slide ainda não tem `imageUrl` — lista fechada, mesmo racional de
// `ministryIconSchema` (packages/shared/schemas/ministry.ts): o site resolve
// cada chave pra um componente Lucide real (ver apps/site/src/lib/
// featured-slide-icons.ts), um valor livre digitado pelo admin quebraria essa
// resolução. `clapperboard` é o default — mantém o comportamento visual atual
// (hardcoded antes deste campo existir) pra todo slide já cadastrado.
export const featuredSlideIconSchema = z.enum([
  'clapperboard',
  'music',
  'camera',
  'heart',
  'users',
  'book-open',
  'sparkles',
  'star',
  'mic',
  'church',
])
export type FeaturedSlideIcon = z.infer<typeof featuredSlideIconSchema>

/**
 * Cadastro do carrossel cinematográfico "Experiência IMW"
 * (ver specs/site-v2-content-expansion.md, Fase 4). Regra inegociável: este
 * schema só descreve DADO (texto/imagem/tags/ícone) — a estilização do
 * carrossel (parallax 3D, partículas, gradients, glow, anéis) é fixa no
 * componente `apps/site/src/features/home/cinematic-carousel.tsx` e nunca é
 * parametrizável por aqui. `icon` é identidade de conteúdo (qual símbolo
 * representa o slide sem foto), não um parâmetro de estilo — não adicionar
 * campo de cor/gradiente/tamanho/posição.
 */
export const createFeaturedSlideSchema = z.object({
  eyebrow: z.string().min(1, 'Eyebrow é obrigatório').max(80),
  title: z.string().min(1, 'Título é obrigatório').max(200),
  description: z.string().min(1, 'Descrição é obrigatória'),
  imageUrl: z.string().url('URL da imagem inválida').nullable().default(null),
  tags: z.array(z.string().min(1).max(40)).max(6).default([]),
  icon: featuredSlideIconSchema.default('clapperboard'),
  order: z.number().int().min(0),
  isActive: z.boolean().default(true),
})
export type CreateFeaturedSlideDto = z.infer<typeof createFeaturedSlideSchema>

export const updateFeaturedSlideSchema = createFeaturedSlideSchema.partial()
export type UpdateFeaturedSlideDto = z.infer<typeof updateFeaturedSlideSchema>
