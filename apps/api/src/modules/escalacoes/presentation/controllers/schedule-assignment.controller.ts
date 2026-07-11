import type {
  CreateScheduleAssignmentDto,
  GenerateMonthlyScheduleDto,
  NotifyScheduleWhatsAppDto,
  ScheduleMonthYearQuery,
  UpdateScheduleAssignmentDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { CreateScheduleAssignmentUseCase } from '../../application/use-cases/create-schedule-assignment.use-case'
import type { DeleteScheduleAssignmentUseCase } from '../../application/use-cases/delete-schedule-assignment.use-case'
import type { GenerateMonthlyScheduleUseCase } from '../../application/use-cases/generate-monthly-schedule.use-case'
import type { ImportScheduleAssignmentsUseCase } from '../../application/use-cases/import-schedule-assignments.use-case'
import type { ListEligibleUsersUseCase } from '../../application/use-cases/list-eligible-users.use-case'
import type { ListScheduleAssignmentsUseCase } from '../../application/use-cases/list-schedule-assignments.use-case'
import type { NotifyScheduleWhatsAppUseCase } from '../../application/use-cases/notify-schedule-whatsapp.use-case'
import type { UpdateScheduleAssignmentUseCase } from '../../application/use-cases/update-schedule-assignment.use-case'
import type { UpdateScheduleAssignmentInput } from '../../domain/repositories/schedule-assignment.repository'
import { scheduleAssignmentToHttp } from '../mappers/to-http'

export class ScheduleAssignmentController {
  constructor(
    private readonly createUseCase: CreateScheduleAssignmentUseCase,
    private readonly updateUseCase: UpdateScheduleAssignmentUseCase,
    private readonly deleteUseCase: DeleteScheduleAssignmentUseCase,
    private readonly listUseCase: ListScheduleAssignmentsUseCase,
    private readonly generateUseCase: GenerateMonthlyScheduleUseCase,
    private readonly listEligibleUsersUseCase: ListEligibleUsersUseCase,
    private readonly importUseCase: ImportScheduleAssignmentsUseCase,
    private readonly notifyWhatsAppUseCase: NotifyScheduleWhatsAppUseCase,
    // Canal alternativo whatsapp-web.js (ver
    // specs/whatsapp-web-notificacao.md) — MESMA classe de use case do
    // parâmetro acima, instanciada de novo no composition-root só trocando
    // o WhatsAppSenderPort. Nunca duplicar a lógica de agrupar por pessoa +
    // gerar PDF + montar mensagem aqui.
    private readonly notifyWhatsAppWebUseCase: NotifyScheduleWhatsAppUseCase,
  ) {}

  list = async (
    request: FastifyRequest<{ Querystring: ScheduleMonthYearQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const assignments = await this.listUseCase.execute(request.query)
    reply.send(assignments.map(scheduleAssignmentToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateScheduleAssignmentDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const assignment = await this.createUseCase.execute({
      ...request.body,
      createdById: request.user!.id,
    })
    reply.status(201).send(scheduleAssignmentToHttp(assignment))
  }

  update = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateScheduleAssignmentDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const assignment = await this.updateUseCase.execute({
      id: request.params.id,
      // zod .partial() tipa campos ausentes como `T | undefined` explícito;
      // UpdateScheduleAssignmentInput os tipa como opcionais simples —
      // estruturalmente equivalentes, exactOptionalPropertyTypes só não vê
      // assim (mesmo padrão de worship-service.controller.ts).
      changes: request.body as UpdateScheduleAssignmentInput,
    })
    reply.send(scheduleAssignmentToHttp(assignment))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    await this.deleteUseCase.execute({ id: request.params.id })
    reply.status(204).send()
  }

  generate = async (
    request: FastifyRequest<{ Body: GenerateMonthlyScheduleDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const assignments = await this.generateUseCase.execute({
      month: request.body.month,
      year: request.body.year,
      requestedById: request.user!.id,
      capabilities: request.body.capabilities,
      extraSaturdayDates: request.body.extraSaturdayDates,
      overwrite: request.body.overwrite,
      initialPairing: request.body.initialPairing,
      initialPairingRoundCount: request.body.initialPairingRoundCount,
    })
    reply.status(201).send(assignments.map(scheduleAssignmentToHttp))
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
      created: result.created.map(scheduleAssignmentToHttp),
      errors: result.errors,
    })
  }

  notifyWhatsApp = async (
    request: FastifyRequest<{ Body: NotifyScheduleWhatsAppDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // Só a camada de apresentação conhece protocolo/host da requisição —
    // mesmo padrão de UploadController (ver
    // specs/escalacoes-whatsapp-notificacao.md, "Fluxo de envio").
    const baseUrl = `${request.protocol}://${request.hostname}`
    const results = await this.notifyWhatsAppUseCase.execute({
      month: request.body.month,
      year: request.body.year,
      baseUrl,
    })
    reply.send(results)
  }

  /** Canal alternativo whatsapp-web.js (ver
   *  specs/whatsapp-web-notificacao.md) — mesmo fluxo de notifyWhatsApp
   *  acima, só troca qual NotifyScheduleWhatsAppUseCase (e portanto qual
   *  WhatsAppSenderPort) é chamado. */
  notifyWhatsAppWeb = async (
    request: FastifyRequest<{ Body: NotifyScheduleWhatsAppDto }>,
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
