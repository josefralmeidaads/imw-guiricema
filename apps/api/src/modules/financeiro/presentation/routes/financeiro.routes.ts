import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import {
  createWorshipServiceSchema,
  updateWorshipServiceSchema,
  createMonthlyReportSchema,
  type CreateWorshipServiceDto,
  type UpdateWorshipServiceDto,
  type CreateMonthlyReportDto,
} from '@imw/shared'
import type { WorshipServiceController } from '../controllers/worship-service.controller'
import type { MonthlyReportController } from '../controllers/monthly-report.controller'
import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'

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
  const preHandler = [createAuthenticate(tokenService), requireRole('financial_manager', 'super_admin')]

  app.post<{ Body: CreateWorshipServiceDto }>(
    '/financeiro/worship-services',
    { preHandler, schema: { body: createWorshipServiceSchema } },
    (request, reply) => worshipServiceController.create(request, reply),
  )
  app.patch<{ Params: { id: string }; Body: UpdateWorshipServiceDto }>(
    '/financeiro/worship-services/:id',
    { preHandler, schema: { params: idParamSchema, body: updateWorshipServiceSchema } },
    (request, reply) => worshipServiceController.update(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/financeiro/worship-services/:id',
    { preHandler, schema: { params: idParamSchema } },
    (request, reply) => worshipServiceController.delete(request, reply),
  )

  app.post<{ Body: CreateMonthlyReportDto }>(
    '/financeiro/monthly-reports',
    { preHandler, schema: { body: createMonthlyReportSchema } },
    (request, reply) => monthlyReportController.createManual(request, reply),
  )
  app.delete<{ Params: { id: string } }>(
    '/financeiro/monthly-reports/:id',
    { preHandler, schema: { params: idParamSchema } },
    (request, reply) => monthlyReportController.delete(request, reply),
  )
}
