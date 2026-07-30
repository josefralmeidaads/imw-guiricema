import {
  type CreateLouvorScheduleAssignmentDto,
  createLouvorScheduleAssignmentSchema,
  type GenerateMonthlyLouvorScheduleDto,
  generateMonthlyLouvorScheduleSchema,
  type LouvorScheduleMonthYearQuery,
  louvorScheduleMonthYearQuerySchema,
  type NotifyLouvorScheduleWhatsAppDto,
  notifyLouvorScheduleWhatsAppSchema,
  type UpdateLouvorScheduleAssignmentDto,
  updateLouvorScheduleAssignmentSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { LouvorExportController } from '../controllers/louvor-export.controller'
import type { LouvorScheduleAssignmentController } from '../controllers/louvor-schedule-assignment.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * RBAC assimetrico de Louvor -- ver specs/escalacoes-louvor-rodizio.md e a
 * skill rbac-guard-checklist: leitura (incluindo /export) =
 * content_admin_louvor/super_admin/louvor_vocal/louvor_back_vocal/
 * louvor_instrumental; escrita (criar/editar/excluir/gerar/import/notify) =
 * so' content_admin_louvor/super_admin. `content_admin` (Midia) NUNCA tem
 * acesso a nenhuma rota deste arquivo.
 */
export function registerLouvorEscalacoesRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: LouvorScheduleAssignmentController,
  exportController: LouvorExportController,
): void {
  const readPreHandler = [
    createAuthenticate(tokenService),
    requireRole(
      'content_admin_louvor',
      'super_admin',
      'louvor_vocal',
      'louvor_back_vocal',
      'louvor_instrumental',
    ),
  ]
  const writePreHandler = [
    createAuthenticate(tokenService),
    requireRole('content_admin_louvor', 'super_admin'),
  ]

  app.get<{ Querystring: LouvorScheduleMonthYearQuery }>(
    '/escalacoes-louvor/schedule-assignments',
    {
      preHandler: readPreHandler,
      schema: { querystring: louvorScheduleMonthYearQuerySchema },
    },
    (request, reply) => controller.list(request, reply),
  )

  app.get(
    '/escalacoes-louvor/schedule-assignments/eligible-users',
    { preHandler: writePreHandler },
    (request, reply) => controller.listEligibleUsers(request, reply),
  )

  app.post<{ Body: CreateLouvorScheduleAssignmentDto }>(
    '/escalacoes-louvor/schedule-assignments',
    {
      preHandler: writePreHandler,
      schema: { body: createLouvorScheduleAssignmentSchema },
    },
    (request, reply) => controller.create(request, reply),
  )

  app.patch<{
    Params: { id: string }
    Body: UpdateLouvorScheduleAssignmentDto
  }>(
    '/escalacoes-louvor/schedule-assignments/:id',
    {
      preHandler: writePreHandler,
      schema: {
        params: idParamSchema,
        body: updateLouvorScheduleAssignmentSchema,
      },
    },
    (request, reply) => controller.update(request, reply),
  )

  app.delete<{ Params: { id: string } }>(
    '/escalacoes-louvor/schedule-assignments/:id',
    { preHandler: writePreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.delete(request, reply),
  )

  app.post<{ Body: GenerateMonthlyLouvorScheduleDto }>(
    '/escalacoes-louvor/schedule-assignments/generate',
    {
      preHandler: writePreHandler,
      schema: { body: generateMonthlyLouvorScheduleSchema },
    },
    (request, reply) => controller.generate(request, reply),
  )

  app.get<{ Querystring: LouvorScheduleMonthYearQuery }>(
    '/escalacoes-louvor/schedule-assignments/export',
    {
      preHandler: readPreHandler,
      schema: { querystring: louvorScheduleMonthYearQuerySchema },
    },
    (request, reply) => exportController.export(request, reply),
  )

  app.post(
    '/escalacoes-louvor/schedule-assignments/import',
    { preHandler: writePreHandler },
    (request, reply) => controller.import(request, reply),
  )

  app.post<{ Body: NotifyLouvorScheduleWhatsAppDto }>(
    '/escalacoes-louvor/schedule-assignments/notify-whatsapp',
    {
      preHandler: writePreHandler,
      schema: { body: notifyLouvorScheduleWhatsAppSchema },
    },
    (request, reply) => controller.notifyWhatsApp(request, reply),
  )

  app.post<{ Body: NotifyLouvorScheduleWhatsAppDto }>(
    '/escalacoes-louvor/schedule-assignments/notify-whatsapp-web',
    {
      preHandler: writePreHandler,
      schema: { body: notifyLouvorScheduleWhatsAppSchema },
    },
    (request, reply) => controller.notifyWhatsAppWeb(request, reply),
  )
}
