import type { CarouselImage } from '../../domain/entities/posts-events.entities'
import type {
  CarouselImageRepository,
  CreateCarouselImageInput,
} from '../../domain/repositories/posts-events.repository'

export class CreateCarouselImageUseCase {
  constructor(private readonly repository: CarouselImageRepository) {}

  async execute(input: CreateCarouselImageInput): Promise<CarouselImage> {
    return this.repository.create(input)
  }
}
