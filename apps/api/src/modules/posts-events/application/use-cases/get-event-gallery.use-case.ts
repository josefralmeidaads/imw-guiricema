import type {
  CarouselImage,
  Post,
} from '../../domain/entities/posts-events.entities'
import type {
  CarouselImageRepository,
  PostRepository,
} from '../../domain/repositories/posts-events.repository'

export interface EventGalleryResult {
  /** `null` = nenhum evento publicado tem foto vinculada ainda. */
  event: Post | null
  images: CarouselImage[]
}

/**
 * Card "Galeria do evento" do mini-widget (ver
 * specs/site-v2-content-expansion.md, Fase 5d) — reaproveita
 * `CarouselImage.linkedPostId` (campo que já existia, sem tela nenhuma
 * consumindo até agora). Escolhe o evento PUBLICADO, já REALIZADO
 * (`eventDate <= hoje`) com pelo menos uma foto ativa vinculada, mais
 * recente entre esses — "galeria do evento" só faz sentido pra um evento
 * que já aconteceu, nunca um futuro. Sem evento nessas condições, devolve
 * `event: null` (site mostra empty state).
 */
export class GetEventGalleryUseCase {
  constructor(
    private readonly postRepository: PostRepository,
    private readonly carouselImageRepository: CarouselImageRepository,
  ) {}

  async execute(): Promise<EventGalleryResult> {
    const images = await this.carouselImageRepository.list({
      onlyActive: true,
    })
    const linkedPostIds = new Set(
      images
        .map((image) => image.linkedPostId)
        .filter((id): id is string => id !== null),
    )
    if (linkedPostIds.size === 0) return { event: null, images: [] }

    const now = new Date()
    const events = await this.postRepository.list({
      type: 'event',
      status: 'published',
    })
    const candidateEvents = events
      .filter((post) => linkedPostIds.has(post.id))
      .filter((post) => post.eventDate !== null && post.eventDate <= now)
      .sort(
        (a, b) =>
          (b.eventDate as Date).getTime() - (a.eventDate as Date).getTime(),
      )

    const event = candidateEvents[0] ?? null
    if (!event) return { event: null, images: [] }

    const eventImages = images.filter(
      (image) => image.linkedPostId === event.id,
    )
    return { event, images: eventImages }
  }
}
