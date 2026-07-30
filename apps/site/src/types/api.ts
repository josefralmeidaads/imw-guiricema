import type {
  ContentFreshnessResponseDto,
  FeaturedSlideIcon,
  MinistryIcon,
  PostCommentStatus,
  PostEventCategory,
  PostStatus,
  PostType,
} from '@imw/shared'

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
  eventCategory: PostEventCategory | null
  status: PostStatus
  featured: boolean
  publishedAt: string | null
  authorId: string
  createdAt: string
  updatedAt: string
}

/**
 * Shape da resposta HTTP pública de `/ministries` e `/ministries/:slug`,
 * espelhando `apps/api/src/modules/ministries/presentation/mappers/to-http.ts`.
 */
export interface MinistryResponse {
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

/**
 * Shape da resposta HTTP pública de `/featured-slides`, espelhando
 * `apps/api/src/modules/featured-slides/presentation/mappers/to-http.ts`.
 * Alimenta o carrossel cinematográfico "Experiência IMW" — ver
 * specs/site-v2-content-expansion.md, Fase 4.
 */
export interface FeaturedSlideResponse {
  id: string
  eyebrow: string
  title: string
  description: string
  imageUrl: string | null
  icon: FeaturedSlideIcon
  tags: string[]
  order: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

/**
 * Shape da resposta HTTP pública de `GET /posts/:id/engagement`, espelhando
 * `PostEngagementSummary`
 * (`apps/api/src/modules/engagement/application/use-cases/get-post-engagement.use-case.ts`).
 * Ver specs/post-engagement.md.
 */
export interface PostEngagementResponse {
  likeCount: number
  likedByVisitor: boolean
  commentCount: number
}

/** Shape da resposta HTTP de `POST /posts/:id/like` — toggle. */
export interface ToggleLikeResponse {
  liked: boolean
}

/**
 * Shape da resposta HTTP de `GET /posts/:id/comments` e
 * `POST /posts/:id/comments`, espelhando
 * `apps/api/src/modules/engagement/presentation/mappers/to-http.ts`
 * (`commentToHttp` — nunca expõe `visitorId`).
 */
export interface PostCommentResponse {
  id: string
  postId: string
  authorName: string
  content: string
  status: PostCommentStatus
  createdAt: string
  moderatedAt: string | null
  moderatedBy: string | null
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
 * Shape da resposta HTTP pública de `GET /event-gallery`, espelhando
 * `eventGalleryToHttp` (`apps/api/src/modules/posts-events/presentation/
 * mappers/to-http.ts`). Alimenta o card "Galeria do evento" do mini-widget
 * — ver specs/site-v2-content-expansion.md, Fase 5d. `event: null` quando
 * nenhum evento realizado tem foto vinculada ainda.
 */
export interface EventGalleryResponse {
  event: PostResponse | null
  images: CarouselImageResponse[]
}

/** Shape da resposta HTTP pública de `/content/freshness` — validada por `contentFreshnessResponseSchema` em `@imw/shared`. */
export type ContentFreshnessResponse = ContentFreshnessResponseDto

/**
 * Shape da resposta HTTP pública de `GET /devotionals/random`, espelhando
 * `apps/api/src/modules/devotionals/presentation/mappers/to-http.ts`.
 * Alimenta o card "Mensagens" do mini-widget — ver
 * specs/site-v2-content-expansion.md, Fase 5c.
 */
export interface DevotionalResponse {
  id: string
  verseReference: string
  verseText: string
  message: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

/**
 * Shape da resposta HTTP pública de `GET /gceu/letters`, espelhando
 * `apps/api/src/modules/gceu/presentation/mappers/to-http.ts`. Alimenta o
 * card "Cartas Gceu" do mini-widget — ver
 * specs/site-v2-content-expansion.md, Fase 5c.
 */
export interface GceuLetterResponse {
  id: string
  title: string
  fileUrl: string
  fileFormat: 'word' | 'pdf'
  isActive: boolean
  createdAt: string
  updatedAt: string
}
