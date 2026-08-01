import { randomUUID } from 'node:crypto'

import type {
  CreateScheduleAssignmentDto,
  GenerateMonthlyScheduleDto,
  NotifyScheduleWhatsAppDto,
  NotifyScheduleWhatsAppWebStartResponse,
  ScheduleMonthYearQuery,
  UpdateScheduleAssignmentDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { BadRequestError } from '../../../../shared-kernel/errors/domain-errors'
import type { WhatsAppWebStatusBroadcaster } from '../../../whatsapp-web/presentation/websocket/whatsapp-web-status-broadcaster'
import type { CreateScheduleAssignmentUseCase } from '../../application/use-cases/create-schedule-assignment.use-case'
import type { DeleteScheduleAssignmentUseCase } from '../../application/use-cases/delete-schedule-assignment.use-case'
import type { GenerateMonthlyScheduleUseCase } from '../../application/use-cases/generate-monthly-schedule.use-case'
import type { ImportScheduleAssignmentsUseCase } from '../../application/use-cases/import-schedule-assignments.use-case'
import type { ListEligibleUsersUseCase } from '../../application/use-cases/list-eligible-users.use-case'
import type { ListScheduleAssignmentsUseCase } from '../../application/use-cases/list-schedule-assignments.use-case'
import type { NotifyFullScheduleWhatsAppUseCase } from '../../application/use-cases/notify-full-schedule-whatsapp.use-case'
import type {
  NotifyScheduleWhatsAppResult,
  NotifyScheduleWhatsAppUseCase,
} from '../../application/use-cases/notify-schedule-whatsapp.use-case'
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
    // Modos "escala completa" (ver
    // specs/escalacoes-whatsapp-notificacao.md, "3 modos de envio") — mesma
    // composição em dobro do use case individual acima (Twilio + canal
    // alternativo), trocando só o WhatsAppSenderPort no composition-root.
    private readonly notifyFullWhatsAppUseCase: NotifyFullScheduleWhatsAppUseCase,
    private readonly notifyFullWhatsAppWebUseCase: NotifyFullScheduleWhatsAppUseCase,
    // Progresso em tempo real do envio pelo canal alternativo (ver
    // specs/whatsapp-web-notificacao.md, "Progresso em tempo real do
    // envio") — reaproveita a MESMA conexão WS de status já aberta pela
    // tela (nunca um socket/rota novos). Só o canal alternativo passa por
    // aqui; o Twilio (notifyWhatsApp acima) continua 100% síncrono.
    private readonly whatsAppWebBroadcaster: WhatsAppWebStatusBroadcaster,
  ) {}

  list = async (
    request: FastifyRequest<{ Querystring: ScheduleMonthYearQuery }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const rows = await this.listUseCase.execute(request.query)
    reply.send(
      rows.map((row) =>
        scheduleAssignmentToHttp(row.assignment, row.userRemoved),
      ),
    )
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
      pairings: request.body.pairings,
      pairingExclusions: request.body.pairingExclusions,
      fromToday: request.body.fromToday,
    })
    reply
      .status(201)
      .send(
        assignments.map((assignment) => scheduleAssignmentToHttp(assignment)),
      )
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
        scheduleAssignmentToHttp(assignment),
      ),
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
    const { month, year, mode, phone, attachmentFormat, customMessage } =
      request.body

    // Grupo é EXCLUSIVO do canal alternativo (ver skill
    // whatsapp-schedule-notification, "Envio pra grupo do WhatsApp") — a API
    // oficial (Twilio) não suporta enviar pra grupo de terceiros. O front
    // nunca expõe esse modo no diálogo Twilio (oculto da toolbar), mas o
    // backend garante de novo — nunca confia só no front.
    if (mode === 'full-to-group') {
      throw new BadRequestError(
        'Envio pra grupo é exclusivo do canal alternativo (whatsapp-web.js) — não suportado pelo Twilio.',
      )
    }

    // 3 modos de envio (ver specs/escalacoes-whatsapp-notificacao.md, "3
    // modos de envio") — Twilio continua 100% síncrono em todos eles
    // (decisão já tomada, sem WS; só o canal alternativo, abaixo, tem
    // progresso em tempo real).
    if (mode === 'full-to-number') {
      const results = await this.notifyFullWhatsAppUseCase.sendToNumber({
        month,
        year,
        // Validado como obrigatório pelo Zod (.refine) quando mode ===
        // 'full-to-number' — seguro assumir presente aqui.
        phone: phone!,
        baseUrl,
        // EXCLUSIVO deste modo — default 'pdf' já vem do Zod
        // (notifyScheduleWhatsAppSchema).
        attachmentFormat,
        customMessage,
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
      })
      reply.send(results)
      return
    }

    const results = await this.notifyWhatsAppUseCase.execute({
      month,
      year,
      baseUrl,
      customMessage,
    })
    reply.send(results)
  }

  /** Canal alternativo whatsapp-web.js (ver
   *  specs/whatsapp-web-notificacao.md, "Progresso em tempo real do envio")
   *  — diferente de `notifyWhatsApp` (Twilio) acima, que continua 100%
   *  síncrono: aqui a resposta sai IMEDIATAMENTE (`202 { sendId }`) e o
   *  envio de fato roda em background, reportando cada pessoa resolvida
   *  (sent/skipped/error) pro `WhatsAppWebStatusBroadcaster` — o front
   *  acompanha pelo MESMO WS de status já aberto pela tela
   *  (`send_progress`/`send_completed`), com `GET
   *  /whatsapp-web/send-progress` como fallback REST caso o WS caia.
   *
   *  Nunca aguardado (`await`) pelo handler — se aguardasse, a resposta só
   *  sairia depois do envio inteiro terminar, exatamente o comportamento
   *  síncrono que este endpoint deixou de ter. Erro inesperado do use case
   *  inteiro (não um erro isolado por pessoa, que já vira `status: 'error'`
   *  dentro de `execute()`) ainda assim conclui o tracker — nunca fica
   *  preso em "sending" pra sempre. */
  notifyWhatsAppWeb = async (
    request: FastifyRequest<{ Body: NotifyScheduleWhatsAppDto }>,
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
    } = request.body
    const sendId = randomUUID()

    this.whatsAppWebBroadcaster.startSend(sendId)
    reply
      .status(202)
      .send({ sendId } satisfies NotifyScheduleWhatsAppWebStartResponse)

    // Os 4 modos reaproveitam o MESMO fluxo assíncrono (202 + progresso via
    // WS) — só troca qual método do use case é chamado em background (ver
    // specs/whatsapp-web-notificacao.md, "Progresso em tempo real do
    // envio", e specs/escalacoes-whatsapp-notificacao.md, "3 modos de
    // envio" + "Envio pra grupo do WhatsApp"). `full-to-group` é EXCLUSIVO
    // deste endpoint — nunca aceito por `notifyWhatsApp` (Twilio) acima.
    const sendPromise: Promise<NotifyScheduleWhatsAppResult[]> =
      mode === 'full-to-number'
        ? this.notifyFullWhatsAppWebUseCase.sendToNumber({
            month,
            year,
            phone: phone!,
            baseUrl,
            attachmentFormat,
            customMessage,
          })
        : mode === 'full-to-all'
          ? this.notifyFullWhatsAppWebUseCase.sendToAll({
              month,
              year,
              baseUrl,
              customMessage,
              onPersonResult: (result) => {
                this.whatsAppWebBroadcaster.reportSendResult(sendId, result)
              },
            })
          : mode === 'full-to-group'
            ? this.notifyFullWhatsAppWebUseCase.sendToGroup({
                month,
                year,
                // Validado como obrigatório pelo Zod (.refine) quando mode
                // === 'full-to-group' — seguro assumir presente aqui.
                groupId: groupId!,
                baseUrl,
                attachmentFormat,
                customMessage,
              })
            : this.notifyWhatsAppWebUseCase.execute({
                month,
                year,
                baseUrl,
                customMessage,
                onPersonResult: (result) => {
                  this.whatsAppWebBroadcaster.reportSendResult(sendId, result)
                },
              })

    void sendPromise
      .then((results) => {
        this.whatsAppWebBroadcaster.completeSend(sendId, results)
      })
      .catch(() => {
        // Erro inesperado do use case inteiro (fora do isolamento por
        // pessoa que já existe dentro de execute()/sendToNumber()/
        // sendToAll()) — conclui o tracker com o array vazio em vez de
        // deixar `status: 'sending'` pra sempre; quem está acompanhando vê
        // "concluído" sem nenhum resultado, o que já é sinal suficiente de
        // que algo deu errado.
        this.whatsAppWebBroadcaster.completeSend(sendId, [])
      })
  }
}
