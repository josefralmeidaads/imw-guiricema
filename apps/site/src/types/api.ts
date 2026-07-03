import type { PostStatus, PostType } from '@imw/shared'

/**
 * Shape da resposta HTTP pública de `/posts` e `/posts/:id`, espelhando
 * `apps/api/src/modules/posts-events/presentation/mappers/to-http.ts`.
 * Não existe schema Zod formal para essa resposta (é gerada pelo mapper,
 * não validada) — por isso a interface é local ao site em vez de virar
 * schema novo em `@imw/shared`. `PostType`/`PostStatus` continuam vindo de lá.
 */
export interface PostResponse {
  id: string
  type: PostType
  title: string
  subtitle: string | null
  description: string
  coverImageUrl: string | null
  eventDate: string | null
  eventLocation: string | null
  status: PostStatus
  publishedAt: string | null
  authorId: string
  createdAt: string
  updatedAt: string
}

/** Shape da resposta HTTP pública de `/carousel-images`. */
export interface CarouselImageResponse {
  id: string
  imageUrl: string
  caption: string | null
  linkedPostId: string | null
  order: number
  isActive: boolean
  createdAt: string
}

/**
 * Shape da resposta HTTP pública de `/content/freshness`.
 * TODO: importar de `@imw/shared` quando `packages/shared/schemas/content-freshness.ts`
 * existir (endpoint ainda está sendo implementado em paralelo em `apps/api`).
 */
export interface ContentFreshnessResponse {
  latestUpdatedAt: string | null
}
