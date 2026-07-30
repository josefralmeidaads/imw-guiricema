import type {
  CreateFeaturedSlideDto,
  UpdateFeaturedSlideDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateFeaturedSlideUseCase } from '../../application/use-cases/create-featured-slide.use-case'
import type { DeleteFeaturedSlideUseCase } from '../../application/use-cases/delete-featured-slide.use-case'
import type { ListFeaturedSlidesUseCase } from '../../application/use-cases/list-featured-slides.use-case'
import type { UpdateFeaturedSlideUseCase } from '../../application/use-cases/update-featured-slide.use-case'
import type { UpdateFeaturedSlideInput } from '../../domain/repositories/featured-slide.repository'
import { featuredSlideToHttp } from '../mappers/to-http'

export class FeaturedSlideController {
  constructor(
    private readonly listFeaturedSlidesUseCase: ListFeaturedSlidesUseCase,
    private readonly createFeaturedSlideUseCase: CreateFeaturedSlideUseCase,
    private readonly updateFeaturedSlideUseCase: UpdateFeaturedSlideUseCase,
    private readonly deleteFeaturedSlideUseCase: DeleteFeaturedSlideUseCase,
  ) {}

  /** GET /featured-slides — só ativos, ordenados por `order`. */
  listPublic = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const slides = await this.listFeaturedSlidesUseCase.execute({
      onlyActive: true,
    })
    reply.send(slides.map(featuredSlideToHttp))
  }

  /** GET /admin/featured-slides — vê todos, ativos e desativados. */
  listAdmin = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const slides = await this.listFeaturedSlidesUseCase.execute({
      onlyActive: false,
    })
    reply.send(slides.map(featuredSlideToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateFeaturedSlideDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const slide = await this.createFeaturedSlideUseCase.execute(request.body)
    reply.status(201).send(featuredSlideToHttp(slide))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateFeaturedSlideDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const slide = await this.updateFeaturedSlideUseCase.execute({
      id: request.params.id,
      changes: request.body as UpdateFeaturedSlideInput,
    })
    reply.send(featuredSlideToHttp(slide))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteFeaturedSlideUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }
}
