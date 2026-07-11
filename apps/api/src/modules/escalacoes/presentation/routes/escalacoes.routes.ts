import {
  type CreateScheduleAssignmentDto,
  createScheduleAssignmentSchema,
  type GenerateMonthlyScheduleDto,
  generateMonthlyScheduleSchema,
  type NotifyScheduleWhatsAppDto,
  notifyScheduleWhatsAppSchema,
  type ScheduleMonthYearQuery,
  scheduleMonthYearQuerySchema,
  type UpdateScheduleAssignmentDto,
  updateScheduleAssignmentSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { ExportController } from '../controllers/export.controller'
import type { ScheduleAssignmentController } from '../controllers/schedule-assignment.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * RBAC assimétrico deste módulo (ver
 * .claude/agents/escalacoes-specialist.md e a skill rbac-guard-checklist):
 * leitura (incluindo export) = content_admin/super_admin/user_music;
 * escrita (criar/editar/excluir/gerar) = só content_admin/super_admin.
 * `user_music` nunca tem uma rota de escrita acessível.
 */
export function registerEscalacoesRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  scheduleAssignmentController: ScheduleAssignmentController,
  exportController: ExportController,
): void {
  const readPreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin', 'user_music'),
  ]
  const writePreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin', 'super_admin'),
  ]

  app.get<{ Querystring: ScheduleMonthYearQuery }>(
    '/escalacoes/schedule-assignments',
    {
      preHandler: readPreHandler,
      schema: { querystring: scheduleMonthYearQuerySchema },
    },
    (request, reply) => scheduleAssignmentController.list(request, reply),
  )

  // Alimenta o Select de "Nome" do formulário manual/edição — só quem edita
  // precisa disso (ver ListEligibleUsersUseCase).
  app.get(
    '/escalacoes/schedule-assignments/eligible-users',
    { preHandler: writePreHandler },
    (request, reply) =>
      scheduleAssignmentController.listEligibleUsers(request, reply),
  )

  app.post<{ Body: CreateScheduleAssignmentDto }>(
    '/escalacoes/schedule-assignments',
    {
      preHandler: writePreHandler,
      schema: { body: createScheduleAssignmentSchema },
    },
    (request, reply) => scheduleAssignmentController.create(request, reply),
  )

  app.patch<{ Params: { id: string }; Body: UpdateScheduleAssignmentDto }>(
    '/escalacoes/schedule-assignments/:id',
    {
      preHandler: writePreHandler,
      schema: { params: idParamSchema, body: updateScheduleAssignmentSchema },
    },
    (request, reply) => scheduleAssignmentController.update(request, reply),
  )

  app.delete<{ Params: { id: string } }>(
    '/escalacoes/schedule-assignments/:id',
    { preHandler: writePreHandler, schema: { params: idParamSchema } },
    (request, reply) => scheduleAssignmentController.delete(request, reply),
  )

  app.post<{ Body: GenerateMonthlyScheduleDto }>(
    '/escalacoes/schedule-assignments/generate',
    {
      preHandler: writePreHandler,
      schema: { body: generateMonthlyScheduleSchema },
    },
    (request, reply) => scheduleAssignmentController.generate(request, reply),
  )

  app.get<{ Querystring: ScheduleMonthYearQuery }>(
    '/escalacoes/schedule-assignments/export',
    {
      preHandler: readPreHandler,
      schema: { querystring: scheduleMonthYearQuerySchema },
    },
    (request, reply) => exportController.export(request, reply),
  )

  // Upload multipart — síncrono, sem fila (arquivo pequeno, ver
  // specs/escalacoes-midia-rodizio.md, "Importar planilha").
  app.post(
    '/escalacoes/schedule-assignments/import',
    { preHandler: writePreHandler },
    (request, reply) => scheduleAssignmentController.import(request, reply),
  )

  // Escrita (dispara envio real de WhatsApp) — mesmo tier de
  // content_admin/super_admin do resto do módulo (ver
  // specs/escalacoes-whatsapp-notificacao.md).
  app.post<{ Body: NotifyScheduleWhatsAppDto }>(
    '/escalacoes/schedule-assignments/notify-whatsapp',
    {
      preHandler: writePreHandler,
      schema: { body: notifyScheduleWhatsAppSchema },
    },
    (request, reply) =>
      scheduleAssignmentController.notifyWhatsApp(request, reply),
  )

  // Canal alternativo whatsapp-web.js (ver
  // specs/whatsapp-web-notificacao.md) — mesmo schema de entrada
  // (mês/ano) e mesmo RBAC de escrita do canal Twilio acima; nenhuma linha
  // da rota notify-whatsapp original foi alterada.
  app.post<{ Body: NotifyScheduleWhatsAppDto }>(
    '/escalacoes/schedule-assignments/notify-whatsapp-web',
    {
      preHandler: writePreHandler,
      schema: { body: notifyScheduleWhatsAppSchema },
    },
    (request, reply) =>
      scheduleAssignmentController.notifyWhatsAppWeb(request, reply),
  )
}
