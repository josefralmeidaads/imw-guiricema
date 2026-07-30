import type {
  CreateLouvorScheduleAssignmentDto,
  GenerateMonthlyLouvorScheduleDto,
  LouvorScheduleMonthYearQuery,
  NotifyLouvorScheduleWhatsAppDto,
  UpdateLouvorScheduleAssignmentDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { CreateLouvorScheduleAssignmentUseCase } from '../../application/use-cases/create-louvor-schedule-assignment.use-case'
import type { DeleteLouvorScheduleAssignmentUseCase } from '../../application/use-cases/delete-louvor-schedule-assignment.use-case'
import type { GenerateMonthlyLouvorScheduleUseCase } from '../../application/use-cases/generate-monthly-louvor-schedule.use-case'
import type { ImportLouvorScheduleAssignmentsUseCase } from '../../application/use-cases/import-louvor-schedule-assignments.use-case'
import type { ListEligibleLouvorUsersUseCase } from '../../application/use-cases/list-eligible-louvor-users.use-case'
import type { ListLouvorScheduleAssignmentsUseCase } from '../../application/use-cases/list-louvor-schedule-assignments.use-case'
import type { NotifyLouvorScheduleWhatsAppUseCase } from '../../application/use-cases/notify-louvor-schedule-whatsapp.use-case'
import type { UpdateLouvorScheduleAssignmentUseCase } from '../../application/use-cases/update-louvor-schedule-assignment.use-case'
import type { UpdateLouvorScheduleAssignmentInput } from '../../domain/repositories/louvor-schedule-assignment.repository'
import { louvorScheduleAssignmentToHttp } from '../mappers/louvor-to-http'

/**
 * Sibling de ScheduleAssignmentController (Midia) -- ESCOPO REDUZIDO
 * deliberadamente: notifyWhatsApp/notifyWhatsAppWeb aqui sao SINCRONOS
 * (modo individual apenas), sem os 3 modos "escala completa" nem
 * progresso via WS (ver NotifyLouvorScheduleWhatsAppUseCase e
 * specs/escalacoes-louvor-rodizio.md, secao "Validacao").
 */
export class LouvorScheduleAssignmentController {
  constructor(
    private readonly createUseCase: CreateLouvorScheduleAssignmentUseCase,
    private readonly updateUseCase: UpdateLouvorScheduleAssignmentUseCase,
    private readonly deleteUseCase: DeleteLouvorScheduleAssignmentUseCase,
    private readonly listUseCase: ListLouvorScheduleAssignmentsUseCase,
    private readonly generateUseCase: GenerateMonthlyLouvorScheduleUseCase,
    private readonly listEligibleUsersUseCase: ListEligibleLouvorUsersUseCase,
    private readonly importUseCase: ImportLouvorScheduleAssignmentsUseCase,
    private readonly notifyWhatsAppUseCase: NotifyLouvorScheduleWhatsAppUseCase,
    // Canal alternativo whatsapp-web.js -- sessao TOTALMENTE SEPARADA da de
    // Midia (ver modules/whatsapp-web-louvor). MESMA classe de use case do
    // parametro acima, so' o WhatsAppSenderPort muda no composition-root.
    private readonly notifyWhatsAppWebUseCase: NotifyLouvorScheduleWhatsAppUseCase,
  ) {}

  list = async (
    request: FastifyRequest<{ Querystring: LouvorScheduleMonthYearQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const rows = await this.listUseCase.execute(request.query)
    reply.send(
      rows.map((row) =>
        louvorScheduleAssignmentToHttp(row.assignment, row.userRemoved),
      ),
    )
  }

  create = async (
    request: FastifyRequest<{ Body: CreateLouvorScheduleAssignmentDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const assignment = await this.createUseCase.execute({
      ...request.body,
      createdById: request.user!.id,
    })
    reply.status(201).send(louvorScheduleAssignmentToHttp(assignment))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateLouvorScheduleAssignmentDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const assignment = await this.updateUseCase.execute({
      id: request.params.id,
      changes: request.body as UpdateLouvorScheduleAssignmentInput,
    })
    reply.send(louvorScheduleAssignmentToHttp(assignment))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }

  generate = async (
    request: FastifyRequest<{ Body: GenerateMonthlyLouvorScheduleDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const { assignments, warnings } = await this.generateUseCase.execute({
      month: request.body.month,
      year: request.body.year,
      requestedById: request.user!.id,
      capabilities: request.body.capabilities,
      extraSaturdayDates: request.body.extraSaturdayDates,
      overwrite: request.body.overwrite,
      dateExclusions: request.body.dateExclusions,
      ministrantePinFirstSunday: request.body.ministrantePinFirstSunday,
    })
    reply.status(201).send({
      assignments: assignments.map((assignment) =>
        louvorScheduleAssignmentToHttp(assignment),
      ),
      warnings,
    })
  }

  listEligibleUsers = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const users = await this.listEligibleUsersUseCase.execute()
    reply.send(users)
  }

  import = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const file = await request.file()
    if (!file) {
      throw new BadRequestError('Nenhum arquivo enviado')
    }
    const buffer = await file.toBuffer()

    const result = await this.importUseCase.execute({
      buffer,
      createdById: request.user!.id,
    })
    reply.status(201).send({
      created: result.created.map((assignment) =>
        louvorScheduleAssignmentToHttp(assignment),
      ),
      errors: result.errors,
    })
  }

  notifyWhatsApp = async (
    request: FastifyRequest<{ Body: NotifyLouvorScheduleWhatsAppDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const baseUrl = `${request.protocol}://${request.hostname}`
    const results = await this.notifyWhatsAppUseCase.execute({
      month: request.body.month,
      year: request.body.year,
      baseUrl,
    })
    reply.send(results)
  }

  notifyWhatsAppWeb = async (
    request: FastifyRequest<{ Body: NotifyLouvorScheduleWhatsAppDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const baseUrl = `${request.protocol}://${request.hostname}`
    const results = await this.notifyWhatsAppWebUseCase.execute({
      month: request.body.month,
      year: request.body.year,
      baseUrl,
    })
    reply.send(results)
  }
}
