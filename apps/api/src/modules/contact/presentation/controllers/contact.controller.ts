import type { CreateContactMessageDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateContactMessageUseCase } from '../../application/use-cases/create-contact-message.use-case'
import { contactMessageToHttp } from '../mappers/to-http'

export class ContactController {
  constructor(
    private readonly createContactMessageUseCase: CreateContactMessageUseCase,
  ) {}

  /** POST /contact — pública, sem auth (ver specs/site-contact-form.md). */
  create = async (
    request: FastifyRequest<{ Body: CreateContactMessageDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const message = await this.createContactMessageUseCase.execute({
      name: request.body.name,
      email: request.body.email,
      message: request.body.message,
      visitorId: request.visitorId ?? null,
    })
    reply.status(201).send(contactMessageToHttp(message))
  }
}
