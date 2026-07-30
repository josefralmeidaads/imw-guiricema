import type { FeaturedSlide } from '../../domain/entities/featured-slide.entities'
import type {
  CreateFeaturedSlideInput,
  FeaturedSlideRepository,
} from '../../domain/repositories/featured-slide.repository'

export class CreateFeaturedSlideUseCase {
  constructor(private readonly repository: FeaturedSlideRepository) {}

  async execute(input: CreateFeaturedSlideInput): Promise<FeaturedSlide> {
    return this.repository.create(input)
  }
}
