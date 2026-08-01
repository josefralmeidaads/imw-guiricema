import { randomUUID } from 'node:crypto'

import type {
  CreateLouvorScheduleAssignmentDto,
  GenerateMonthlyLouvorScheduleDto,
  LouvorScheduleMonthYearQuery,
  NotifyLouvorScheduleWhatsAppDto,
  NotifyScheduleWhatsAppWebStartResponse,
  UpdateLouvorScheduleAssignmentDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { WhatsAppWebStatusBroadcaster } from '../../../whatsapp-web/presentation/websocket/whatsapp-web-status-broadcaster'
import type { CreateLouvorScheduleAssignmentUseCase } from '../../application/use-cases/create-louvor-schedule-assignment.use-case'
import type { DeleteLouvorScheduleAssignmentUseCase } from '../../application/use-cases/delete-louvor-schedule-assignment.use-case'
import type { GenerateMonthlyLouvorScheduleUseCase } from '../../application/use-cases/generate-monthly-louvor-schedule.use-case'
import type { ImportLouvorScheduleAssignmentsUseCase } from '../../application/use-cases/import-louvor-schedule-assignments.use-case'
import type { ListEligibleLouvorUsersUseCase } from '../../application/use-cases/list-eligible-louvor-users.use-case'
import type { ListLouvorScheduleAssignmentsUseCase } from '../../application/use-cases/list-louvor-schedule-assignments.use-case'
import type { NotifyFullLouvorScheduleWhatsAppUseCase } from '../../application/use-cases/notify-full-louvor-schedule-whatsapp.use-case'
import type {
  NotifyLouvorScheduleWhatsAppResult,
  NotifyLouvorScheduleWhatsAppUseCase,
} from '../../application/use-cases/notify-louvor-schedule-whatsapp.use-case'
import type { UpdateLouvorScheduleAssignmentUseCase } from '../../application/use-cases/update-louvor-schedule-assignment.use-case'
import type { UpdateLouvorScheduleAssignmentInput } from '../../domain/repositories/louvor-schedule-assignment.repository'
import { louvorScheduleAssignmentToHttp } from '../mappers/louvor-to-http'

/**
 * Sibling de ScheduleAssignmentController (Midia) -- desde 2026-08-01 com
 * PARIDADE de envio de WhatsApp: os mesmos 4 modos (individual /
 * full-to-number / full-to-all / full-to-group), o mesmo formato de anexo
 * (PDF ou planilha), a mesma opcao de mensagem customizada e o mesmo fluxo
 * assincrono do canal alternativo (`202 { sendId }` + progresso por pessoa
 * via WS). O canal Twilio (`notifyWhatsApp`) continua 100% sincrono, igual
 * a Midia. Ver specs/escalacoes-louvor-rodizio.md.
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
    // Modos "escala completa" -- mesma composicao em dobro do use case
    // individual acima (Twilio + canal alternativo). A instancia Twilio
    // NUNCA recebe groupSender (ver composition-root.ts).
    private readonly notifyFullWhatsAppUseCase: NotifyFullLouvorScheduleWhatsAppUseCase,
    private readonly notifyFullWhatsAppWebUseCase: NotifyFullLouvorScheduleWhatsAppUseCase,
    // Progresso em tempo real do envio pelo canal alternativo -- MESMA
    // instancia do broadcaster usada pelo WS de status de Louvor
    // (`/whatsapp-web-louvor/status/ws`), nunca um socket/rota novos e
    // nunca o broadcaster de Midia.
    private readonly whatsAppWebBroadcaster: WhatsAppWebStatusBroadcaster,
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

  /** Canal oficial (Twilio) -- 100% sincrono nos 3 modos que suporta,
   *  mesma decisao ja' tomada em Midia. `full-to-group` e' rejeitado aqui:
   *  a API oficial nao manda mensagem pra grupo de terceiros, e o schema e'
   *  compartilhado com o endpoint do canal alternativo, entao o Zod sozinho
   *  nao bloqueia isso. */
  notifyWhatsApp = async (
    request: FastifyRequest<{ Body: NotifyLouvorScheduleWhatsAppDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const baseUrl = `${request.protocol}://${request.hostname}`
    const {
      month,
      year,
      mode,
      phone,
      attachmentFormat,
      customMessage,
      serviceDate,
    } = request.body

    if (mode === 'full-to-group') {
      throw new BadRequestError(
        'Envio pra grupo e exclusivo do canal alternativo (whatsapp-web.js) -- nao suportado pelo Twilio.',
      )
    }

    if (mode === 'full-to-number') {
      const results = await this.notifyFullWhatsAppUseCase.sendToNumber({
        month,
        year,
        // Validado como obrigatorio pelo Zod (.refine) neste modo.
        phone: phone!,
        baseUrl,
        attachmentFormat,
        customMessage,
        serviceDate,
      })
      reply.send(results)
      return
    }

    if (mode === 'full-to-all') {
      const results = await this.notifyFullWhatsAppUseCase.sendToAll({
        month,
        year,
        baseUrl,
        customMessage,
        serviceDate,
      })
      reply.send(results)
      return
    }

    const results = await this.notifyWhatsAppUseCase.execute({
      month,
      year,
      baseUrl,
      customMessage,
      serviceDate,
    })
    reply.send(results)
  }

  /** Canal alternativo -- responde `202 { sendId }` IMEDIATAMENTE e roda o
   *  envio em background, reportando cada pessoa resolvida pro broadcaster
   *  de Louvor; o front acompanha pelo MESMO WS de status ja' aberto pela
   *  tela (`send_progress`/`send_completed`), com `GET
   *  /whatsapp-web-louvor/send-progress` como fallback REST. Espelha
   *  exatamente `ScheduleAssignmentController.notifyWhatsAppWeb` -- ver os
   *  comentarios de la' pro porque de nunca aguardar (`await`) o envio. */
  notifyWhatsAppWeb = async (
    request: FastifyRequest<{ Body: NotifyLouvorScheduleWhatsAppDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const baseUrl = `${request.protocol}://${request.hostname}`
    const {
      month,
      year,
      mode,
      phone,
      groupId,
      attachmentFormat,
      customMessage,
      serviceDate,
    } = request.body
    const sendId = randomUUID()

    this.whatsAppWebBroadcaster.startSend(sendId)
    reply
      .status(202)
      .send({ sendId } satisfies NotifyScheduleWhatsAppWebStartResponse)

    const sendPromise: Promise<NotifyLouvorScheduleWhatsAppResult[]> =
      mode === 'full-to-number'
        ? this.notifyFullWhatsAppWebUseCase.sendToNumber({
            month,
            year,
            phone: phone!,
            baseUrl,
            attachmentFormat,
            customMessage,
            serviceDate,
          })
        : mode === 'full-to-all'
          ? this.notifyFullWhatsAppWebUseCase.sendToAll({
              month,
              year,
              baseUrl,
              customMessage,
              serviceDate,
              onPersonResult: (result) => {
                this.whatsAppWebBroadcaster.reportSendResult(sendId, result)
              },
            })
          : mode === 'full-to-group'
            ? this.notifyFullWhatsAppWebUseCase.sendToGroup({
                month,
                year,
                // Validado como obrigatorio pelo Zod (.refine) neste modo.
                groupId: groupId!,
                baseUrl,
                attachmentFormat,
                customMessage,
                serviceDate,
              })
            : this.notifyWhatsAppWebUseCase.execute({
                month,
                year,
                baseUrl,
                customMessage,
                serviceDate,
                onPersonResult: (result) => {
                  this.whatsAppWebBroadcaster.reportSendResult(sendId, result)
                },
              })

    void sendPromise
      .then((results) => {
        this.whatsAppWebBroadcaster.completeSend(sendId, results)
      })
      .catch(() => {
        // Erro inesperado do use case inteiro -- conclui o tracker em vez de
        // deixar `status: 'sending'` pra sempre (mesmo racional de Midia).
        this.whatsAppWebBroadcaster.completeSend(sendId, [])
      })
  }
}
