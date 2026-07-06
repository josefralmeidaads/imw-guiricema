import type {
  CarouselImageRepository,
  ReorderCarouselItem,
} from '../../domain/repositories/posts-events.repository'

interface Input {
  items: ReorderCarouselItem[]
}

/**
 * Reordenar N itens é 1 única requisição/transação, nunca N requisições (ver
 * specs/posts-eventos-crud.md). A atomicidade de fato é responsabilidade do
 * repository (reorder() roda tudo dentro de uma única transação TypeORM).
 */
export class ReorderCarouselImagesUseCase {
  constructor(private readonly repository: CarouselImageRepository) {}

  async execute({ items }: Input): Promise<void> {
    await this.repository.reorder(items)
  }
}
