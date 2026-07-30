import { randomUUID } from 'node:crypto'

import type {
  CarouselImage,
  Post,
  PostStatus,
} from '../../modules/posts-events/domain/entities/posts-events.entities'
import type {
  CarouselImageRepository,
  CreateCarouselImageInput,
  CreatePostInput,
  ListCarouselImagesFilter,
  ListPostsFilter,
  PostRepository,
  ReorderCarouselItem,
  UpdateCarouselImageInput,
  UpdatePostInput,
} from '../../modules/posts-events/domain/repositories/posts-events.repository'

/**
 * Implementações em memória de PostRepository/CarouselImageRepository —
 * usadas só em testes de use case (ver
 * apps/api/src/test-utils/fakes/financeiro.fakes.ts para o mesmo padrão:
 * nunca Postgres/TypeORM real).
 *
 * `findById` nunca filtra por `deletedAt` — é o "raw get" que prova que o
 * soft delete não apaga fisicamente o registro (mesmo contrato de
 * FakeWorshipServiceRepository.findById, ver
 * delete-worship-service.use-case.spec.ts). Só `list()`/`findPublishedById`
 * filtram deletedAt e status, porque são os métodos usados pelas listagens
 * (pública e admin) — ver specs/posts-eventos-crud.md, critérios 1 e 2.
 */
export class FakePostRepository implements PostRepository {
  private readonly posts = new Map<string, Post>()

  async create(input: CreatePostInput): Promise<Post> {
    const now = new Date()
    const post: Post = {
      id: randomUUID(),
      type: input.type,
      title: input.title,
      subtitle: input.subtitle,
      description: input.description,
      coverImageUrl: input.coverImageUrl,
      eventDate: input.eventDate,
      eventLocation: input.eventLocation,
      eventCategory: input.eventCategory,
      status: 'draft',
      featured: false,
      publishedAt: null,
      authorId: input.authorId,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    this.posts.set(post.id, post)
    return post
  }

  async update(id: string, input: UpdatePostInput): Promise<Post> {
    const existing = this.posts.get(id)
    if (!existing)
      throw new Error(`Post ${id} não encontrado no fake repository`)

    const updated: Post = { ...existing, ...input, updatedAt: new Date() }
    this.posts.set(id, updated)
    return updated
  }

  async updateStatus(
    id: string,
    status: PostStatus,
    publishedAt: Date | null,
  ): Promise<Post> {
    const existing = this.posts.get(id)
    if (!existing)
      throw new Error(`Post ${id} não encontrado no fake repository`)

    const updated: Post = {
      ...existing,
      status,
      publishedAt,
      updatedAt: new Date(),
    }
    this.posts.set(id, updated)
    return updated
  }

  async softDelete(id: string): Promise<void> {
    const existing = this.posts.get(id)
    if (existing) {
      this.posts.set(id, { ...existing, deletedAt: new Date() })
    }
  }

  async clearFeatured(exceptId: string): Promise<void> {
    for (const post of this.posts.values()) {
      if (post.featured && post.id !== exceptId) {
        this.posts.set(post.id, { ...post, featured: false })
      }
    }
  }

  async findById(id: string): Promise<Post | null> {
    return this.posts.get(id) ?? null
  }

  async findPublishedById(id: string): Promise<Post | null> {
    const post = this.posts.get(id)
    if (!post || post.status !== 'published' || post.deletedAt) return null
    return post
  }

  async list(filter: ListPostsFilter): Promise<Post[]> {
    // `eventDate` é sempre um Date UTC-meia-noite (mesma convenção de
    // `DatePicker.toUtcMidnight()`/`utcDateOnlyTransformer`) — "hoje" compara
    // os componentes UTC dele contra o dia de calendário LOCAL atual, mesmo
    // racional do PostTypeOrmRepository.list().
    const now = new Date()
    return [...this.posts.values()]
      .filter((post) => !post.deletedAt)
      .filter((post) => (filter.type ? post.type === filter.type : true))
      .filter((post) => (filter.status ? post.status === filter.status : true))
      .filter((post) => {
        if (filter.eventDate !== 'today') return true
        if (!post.eventDate) return false
        return (
          post.eventDate.getUTCFullYear() === now.getFullYear() &&
          post.eventDate.getUTCMonth() === now.getMonth() &&
          post.eventDate.getUTCDate() === now.getDate()
        )
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  }

  seed(post: Post): void {
    this.posts.set(post.id, post)
  }
}

export class FakeCarouselImageRepository implements CarouselImageRepository {
  private readonly images = new Map<string, CarouselImage>()

  /** Quantas vezes `reorder()` foi chamado — prova de que N itens reordenados
   *  disparam 1 única chamada/transação, nunca N (ver
   *  specs/posts-eventos-crud.md, critério 3). */
  reorderCallCount = 0
  lastReorderBatch: ReorderCarouselItem[] | null = null

  async create(input: CreateCarouselImageInput): Promise<CarouselImage> {
    const now = new Date()
    const image: CarouselImage = {
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      ...input,
    }
    this.images.set(image.id, image)
    return image
  }

  async update(
    id: string,
    input: UpdateCarouselImageInput,
  ): Promise<CarouselImage> {
    const existing = this.images.get(id)
    if (!existing)
      throw new Error(`CarouselImage ${id} não encontrado no fake repository`)

    const updated: CarouselImage = {
      ...existing,
      ...input,
      updatedAt: new Date(),
    }
    this.images.set(id, updated)
    return updated
  }

  async delete(id: string): Promise<void> {
    this.images.delete(id)
  }

  async findById(id: string): Promise<CarouselImage | null> {
    return this.images.get(id) ?? null
  }

  async list(filter: ListCarouselImagesFilter): Promise<CarouselImage[]> {
    return [...this.images.values()]
      .filter((image) => (filter.onlyActive ? image.isActive : true))
      .sort((a, b) => a.order - b.order)
  }

  async reorder(items: ReorderCarouselItem[]): Promise<void> {
    this.reorderCallCount += 1
    this.lastReorderBatch = items

    for (const item of items) {
      const existing = this.images.get(item.id)
      if (existing) this.images.set(item.id, { ...existing, order: item.order })
    }
  }

  seed(image: CarouselImage): void {
    this.images.set(image.id, image)
  }
}
