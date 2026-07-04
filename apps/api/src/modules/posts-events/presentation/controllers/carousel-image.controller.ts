import type {
  CreateCarouselImageDto,
  ReorderCarouselDto,
  UpdateCarouselImageDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateCarouselImageUseCase } from '../../application/use-cases/create-carousel-image.use-case'
import type { DeleteCarouselImageUseCase } from '../../application/use-cases/delete-carousel-image.use-case'
import type { ListCarouselImagesUseCase } from '../../application/use-cases/list-carousel-images.use-case'
import type { ReorderCarouselImagesUseCase } from '../../application/use-cases/reorder-carousel-images.use-case'
import type { UpdateCarouselImageUseCase } from '../../application/use-cases/update-carousel-image.use-case'
import type { UpdateCarouselImageInput } from '../../domain/repositories/posts-events.repository'
import { carouselImageToHttp } from '../mappers/to-http'

export class CarouselImageController {
  constructor(
    private readonly listCarouselImagesUseCase: ListCarouselImagesUseCase,
    private readonly createCarouselImageUseCase: CreateCarouselImageUseCase,
    private readonly updateCarouselImageUseCase: UpdateCarouselImageUseCase,
    private readonly reorderCarouselImagesUseCase: ReorderCarouselImagesUseCase,
    private readonly deleteCarouselImageUseCase: DeleteCarouselImageUseCase,
  ) {}

  /** GET /carousel-images — sempre filtra isActive = true (ver specs/posts-eventos-crud.md). */
  listPublic = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const images = await this.listCarouselImagesUseCase.execute({
      onlyActive: true,
    })
    reply.send(images.map(carouselImageToHttp))
  }

  /** GET /admin/carousel-images — lista tudo, incluindo inativos. */
  listAdmin = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const images = await this.listCarouselImagesUseCase.execute({
      onlyActive: false,
    })
    reply.send(images.map(carouselImageToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateCarouselImageDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const image = await this.createCarouselImageUseCase.execute(request.body)
    reply.status(201).send(carouselImageToHttp(image))
  }

  /** PATCH /carousel-images/:id — também é o caminho do toggle de isActive. */
  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateCarouselImageDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const image = await this.updateCarouselImageUseCase.execute({
      id: request.params.id,
      // zod .partial() tipa campos ausentes como `T | undefined` explícito;
      // UpdateCarouselImageInput os tipa como opcionais simples — mesmo
      // padrão de worship-service.controller.ts em financeiro.
      changes: request.body as UpdateCarouselImageInput,
    })
    reply.send(carouselImageToHttp(image))
  }

  /** PATCH /carousel-images/reorder — 1 única requisição para N itens. */
  reorder = async (
    request: FastifyRequest<{ Body: ReorderCarouselDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.reorderCarouselImagesUseCase.execute({
      items: request.body.items,
    })
    reply.status(204).send()
  }

  /** DELETE /carousel-images/:id — hard delete de verdade. */
  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteCarouselImageUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }
}
