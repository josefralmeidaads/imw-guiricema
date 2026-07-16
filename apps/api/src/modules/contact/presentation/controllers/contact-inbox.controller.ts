import type { MarkContactMessageReadDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { ListContactMessagesUseCase } from '../../application/use-cases/list-contact-messages.use-case'
import type { MarkContactMessageReadUseCase } from '../../application/use-cases/mark-contact-message-read.use-case'
import { contactMessageToHttp } from '../mappers/to-http'

export class ContactInboxController {
  constructor(
    private readonly listContactMessagesUseCase: ListContactMessagesUseCase,
    private readonly markContactMessageReadUseCase: MarkContactMessageReadUseCase,
  ) {}

  /** GET /admin/contact-messages — lista completa, mais recente primeiro. */
  list = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const messages = await this.listContactMessagesUseCase.execute()
    reply.send(messages.map(contactMessageToHttp))
  }

  /** PATCH /admin/contact-messages/:id — grava readAt/readBy a partir de request.user.id. */
  markRead = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: MarkContactMessageReadDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const message = await this.markContactMessageReadUseCase.execute({
      id: request.params.id,
      status: request.body.status,
      readBy: request.user!.id,
    })
    reply.send(contactMessageToHttp(message))
  }
}
