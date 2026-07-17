import type { FastifyReply, FastifyRequest } from 'fastify'

import type { GetEventGalleryUseCase } from '../../application/use-cases/get-event-gallery.use-case'
import { eventGalleryToHttp } from '../mappers/to-http'

/** GET /event-gallery — card "Galeria do evento" do mini-widget (ver
 *  specs/site-v2-content-expansion.md, Fase 5d). Controller próprio (não
 *  mais um método em PostController/CarouselImageController) porque o
 *  caso de uso combina os dois repositórios — não é dono de nenhum dos
 *  dois recursos isoladamente. */
export class EventGalleryController {
  constructor(
    private readonly getEventGalleryUseCase: GetEventGalleryUseCase,
  ) {}

  get = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.getEventGalleryUseCase.execute()
    reply.send(eventGalleryToHttp(result))
  }
}
