import type {
  CreateAgendaApprovedSenderDto,
  UpdateAgendaApprovedSenderDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateAgendaApprovedSenderUseCase } from '../../application/use-cases/create-agenda-approved-sender.use-case'
import type { DeleteAgendaApprovedSenderUseCase } from '../../application/use-cases/delete-agenda-approved-sender.use-case'
import type { ListAgendaApprovedSendersUseCase } from '../../application/use-cases/list-agenda-approved-senders.use-case'
import type { UpdateAgendaApprovedSenderUseCase } from '../../application/use-cases/update-agenda-approved-sender.use-case'
import type { UpdateAgendaApprovedSenderInput } from '../../domain/repositories/agenda-ia.repository'
import { agendaApprovedSenderToHttp } from '../mappers/to-http'

export class AgendaApprovedSenderController {
  constructor(
    private readonly listUseCase: ListAgendaApprovedSendersUseCase,
    private readonly createUseCase: CreateAgendaApprovedSenderUseCase,
    private readonly updateUseCase: UpdateAgendaApprovedSenderUseCase,
    private readonly deleteUseCase: DeleteAgendaApprovedSenderUseCase,
  ) {}

  list = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const senders = await this.listUseCase.execute()
    reply.send(senders.map(agendaApprovedSenderToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateAgendaApprovedSenderDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const sender = await this.createUseCase.execute(request.body)
    reply.status(201).send(agendaApprovedSenderToHttp(sender))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateAgendaApprovedSenderDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const sender = await this.updateUseCase.execute({
      id: request.params.id,
      changes: request.body as UpdateAgendaApprovedSenderInput,
    })
    reply.send(agendaApprovedSenderToHttp(sender))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }
}
