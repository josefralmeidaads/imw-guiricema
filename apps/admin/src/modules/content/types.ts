import type {
  FeaturedSlideIcon,
  GceuLetterFileFormat,
  MinistryIcon,
  PostCommentStatus,
  PostEventCategory,
  PostStatus,
  PostType,
} from '@imw/shared'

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
  eventCategory: PostEventCategory | null
  status: PostStatus
  featured: boolean
  publishedAt: string | null
  authorId: string
  createdAt: string
  updatedAt: string
}

/** Espelha `ministryToHttp` em
 * apps/api/src/modules/ministries/presentation/mappers/to-http.ts. */
export interface MinistryDto {
  id: string
  slug: string
  name: string
  shortDescription: string
  longDescription: string
  coverImageUrl: string | null
  icon: MinistryIcon
  order: number
  isActive: boolean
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

/** Espelha `featuredSlideToHttp` em
 * apps/api/src/modules/featured-slides/presentation/mappers/to-http.ts. */
export interface FeaturedSlideDto {
  id: string
  eyebrow: string
  title: string
  description: string
  imageUrl: string | null
  tags: string[]
  icon: FeaturedSlideIcon
  order: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

/** Espelha `devotionalToHttp` em
 * apps/api/src/modules/devotionals/presentation/mappers/to-http.ts. */
export interface DevotionalDto {
  id: string
  verseReference: string
  verseText: string
  message: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

/** Espelha `gceuLetterToHttp` em
 * apps/api/src/modules/gceu/presentation/mappers/to-http.ts. */
export interface GceuLetterDto {
  id: string
  title: string
  fileUrl: string
  fileFormat: GceuLetterFileFormat
  isActive: boolean
  createdAt: string
  updatedAt: string
}

/**
 * Espelha `commentToHttp` em
 * apps/api/src/modules/engagement/presentation/mappers/to-http.ts — nunca
 * expõe `visitorId` (privacidade do visitante, ver specs/post-engagement.md).
 * `moderatedAt`/`moderatedBy` só vêm preenchidos depois da primeira
 * moderação; um comentário `pending` sempre tem os dois `null`.
 */
export interface AdminCommentDto {
  id: string
  postId: string
  authorName: string
  content: string
  status: PostCommentStatus
  createdAt: string
  moderatedAt: string | null
  moderatedBy: string | null
}
