import type {
  CarouselImage,
  Post,
  PostEventCategory,
  PostStatus,
  PostType,
} from '../entities/posts-events.entities'

/**
 * Nunca inclui `status`/`publishedAt` — todo post nasce `draft` (o schema Zod
 * de packages/shared/schemas/post.ts já nem aceita esses campos no create) e
 * a transição de status é sempre feita via PublishPostUseCase, nunca aqui.
 */
export interface CreatePostInput {
  type: PostType
  title: string
  subtitle: string | null
  description: string
  coverImageUrl: string | null
  eventDate: Date | null
  eventLocation: string | null
  eventCategory: PostEventCategory | null
  authorId: string
}

export type UpdatePostInput = Partial<Omit<CreatePostInput, 'authorId'>> & {
  featured?: boolean
}

export interface ListPostsFilter {
  type?: PostType | undefined
  /** undefined = todos os status (uso admin). Rota pública sempre força 'published'. */
  status?: PostStatus | undefined
  /** `'today'` = só posts com `eventDate` igual à data de hoje (card
   *  "Agenda hoje" do mini-widget, ver specs/site-v2-content-expansion.md,
   *  Fase 5c). `undefined` = sem filtro de data. */
  eventDate?: 'today' | undefined
}

export interface PostRepository {
  create(input: CreatePostInput): Promise<Post>
  update(id: string, input: UpdatePostInput): Promise<Post>
  /** Único ponto que grava status/publishedAt — ver PublishPostUseCase. */
  updateStatus(
    id: string,
    status: PostStatus,
    publishedAt: Date | null,
  ): Promise<Post>
  softDelete(id: string): Promise<void>
  /** Zera featured de qualquer outro post ('news') — chamado pelo
   *  UpdatePostUseCase antes de marcar um novo destaque, garante no máximo
   *  um `featured: true` por vez sem depender de constraint de banco. */
  clearFeatured(exceptId: string): Promise<void>
  findById(id: string): Promise<Post | null>
  /** Filtra status = 'published' na própria query — usado pela rota pública de detalhe,
   *  nunca vaza a existência de um rascunho (ver specs/posts-eventos-crud.md). */
  findPublishedById(id: string): Promise<Post | null>
  list(filter: ListPostsFilter): Promise<Post[]>
}

export interface CreateCarouselImageInput {
  imageUrl: string
  caption: string | null
  linkedPostId: string | null
  order: number
  isActive: boolean
}

export type UpdateCarouselImageInput = Partial<CreateCarouselImageInput>

export interface ReorderCarouselItem {
  id: string
  order: number
}

export interface ListCarouselImagesFilter {
  /** true = força isActive = true (uso público). false = lista tudo (uso admin). */
  onlyActive: boolean
}

export interface CarouselImageRepository {
  create(input: CreateCarouselImageInput): Promise<CarouselImage>
  update(id: string, input: UpdateCarouselImageInput): Promise<CarouselImage>
  /** Hard delete de verdade — CarouselImageEntity não tem @DeleteDateColumn (ver
   *  apps/api/src/database/entities/carousel-image.entity.ts). O toggle `isActive`
   *  via update() é o mecanismo de "remover da exibição sem apagar". */
  delete(id: string): Promise<void>
  findById(id: string): Promise<CarouselImage | null>
  list(filter: ListCarouselImagesFilter): Promise<CarouselImage[]>
  /** 1 única transação para todos os itens — nunca N updates isolados vindos de N requisições. */
  reorder(items: ReorderCarouselItem[]): Promise<void>
}
