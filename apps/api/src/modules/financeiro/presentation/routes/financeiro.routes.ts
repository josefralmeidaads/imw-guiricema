import {
  type CreateMonthlyReportDto,
  createMonthlyReportSchema,
  type CreateWorshipServiceDto,
  createWorshipServiceSchema,
  type MonthYearQuery,
  monthYearQuerySchema,
  type UpdateMonthlyReportDto,
  updateMonthlyReportSchema,
  type UpdateWorshipServiceDto,
  updateWorshipServiceSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { MonthlyReportController } from '../controllers/monthly-report.controller'
import type { WorshipServiceController } from '../controllers/worship-service.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Toda rota aqui exige requireRole('financial_manager', 'super_admin') —
 * ver apps/api/CLAUDE.md e apps/api/src/modules/financeiro/CLAUDE.md.
 * Nunca confiar só no guard do front (apps/admin/CLAUDE.md).
 */
export function registerFinanceiroRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  worshipServiceController: WorshipServiceController,
  monthlyReportController: MonthlyReportController,
): void {
  const preHandler = [
    createAuthenticate(tokenService),
    requireRole('financial_manager', 'super_admin'),
  ]

  app.get<{ Querystring: MonthYearQuery }>(
    '/financeiro/worship-services',
    { preHandler, schema: { querystring: monthYearQuerySchema } },
    (request, reply) => worshipServiceController.list(request, reply),
  )
  app.post<{ Body: CreateWorshipServiceDto }>(
    '/financeiro/worship-services',
    { preHandler, schema: { body: createWorshipServiceSchema } },
    (request, reply) => worshipServiceController.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateWorshipServiceDto }>(
    '/financeiro/worship-services/:id',
    {
      preHandler,
      schema: { params: idParamSchema, body: updateWorshipServiceSchema },
    },
    (request, reply) => worshipServiceController.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/financeiro/worship-services/:id',
    { preHandler, schema: { params: idParamSchema } },
    (request, reply) => worshipServiceController.delete(request, reply),
  )

  app.get<{ Querystring: MonthYearQuery }>(
    '/financeiro/monthly-reports',
    { preHandler, schema: { querystring: monthYearQuerySchema } },
    (request, reply) => monthlyReportController.getByMonth(request, reply),
  )
  app.post<{ Body: CreateMonthlyReportDto }>(
    '/financeiro/monthly-reports',
    { preHandler, schema: { body: createMonthlyReportSchema } },
    (request, reply) => monthlyReportController.createManual(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateMonthlyReportDto }>(
    '/financeiro/monthly-reports/:id',
    {
      preHandler,
      schema: { params: idParamSchema, body: updateMonthlyReportSchema },
    },
    (request, reply) => monthlyReportController.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/financeiro/monthly-reports/:id',
    { preHandler, schema: { params: idParamSchema } },
    (request, reply) => monthlyReportController.delete(request, reply),
  )
}
