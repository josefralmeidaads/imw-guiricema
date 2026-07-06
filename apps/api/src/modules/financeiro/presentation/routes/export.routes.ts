import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { ExportController } from '../controllers/export.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Rotas de exportação de planilha financeira (ver
 * specs/export-planilha-financeiro.md e a skill excel-export-fidelity).
 * MESMO preHandler de presentation/routes/financeiro.routes.ts —
 * requireRole('financial_manager', 'super_admin'), NUNCA 'content_admin'
 * (ver apps/api/src/modules/financeiro/CLAUDE.md).
 */
export function registerExportRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  exportController: ExportController,
): void {
  const preHandler = [
    createAuthenticate(tokenService),
    requireRole('financial_manager', 'super_admin'),
  ]

  app.get<{ Params: { id: string } }>(
    '/financeiro/worship-services/:id/export',
    { preHandler, schema: { params: idParamSchema } },
    (request, reply) => exportController.exportWorshipService(request, reply),
  )

  app.get<{ Params: { id: string } }>(
    '/financeiro/monthly-reports/:id/export',
    { preHandler, schema: { params: idParamSchema } },
    (request, reply) => exportController.exportMonthlyReport(request, reply),
  )
}
