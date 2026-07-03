import type { PostStatus, PostType } from '@imw/shared'

/**
 * Formatos de resposta da API (JSON — datas chegam como string ISO, nunca
 * `Date`). Espelham `postToHttp`/`carouselImageToHttp` em
 * apps/api/src/modules/posts-events/presentation/mappers/to-http.ts.
 *
 * Não duplicam schema Zod (a regra do CLAUDE.md raiz é sobre schemas de
 * validação de entrada/formulário, que vivem em @imw/shared) — isto aqui é só
 * o tipo do payload de LEITURA, que a API hoje não expõe como schema
 * compartilhado.
 */
export interface PostDto {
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

export interface CarouselImageDto {
  id: string
  imageUrl: string
  caption: string | null
  linkedPostId: string | null
  order: number
  isActive: boolean
  createdAt: string
}
