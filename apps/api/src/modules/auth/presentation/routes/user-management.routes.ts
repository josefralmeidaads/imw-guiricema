import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { updateUserRoleSchema, type UpdateUserRoleDto } from '@imw/shared'
import type { UserManagementController } from '../controllers/user-management.controller'
import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../domain/services/token.service'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Gestão de usuários — GET /admin/users e PATCH /admin/users/:id/role, ambas
 * requireRole('super_admin') exclusivamente (ver
 * specs/cadastro-usuario-google-oauth.md; nenhum outro role passa aqui,
 * diferente das rotas de content/financeiro que aceitam mais de um role).
 */
export function registerUserManagementRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: UserManagementController,
): void {
  const superAdminPreHandler = [createAuthenticate(tokenService), requireRole('super_admin')]

  app.get('/admin/users', { preHandler: superAdminPreHandler }, (request, reply) => controller.list(request, reply))

  app.patch<{ Params: { id: string }; Body: UpdateUserRoleDto }>(
    '/admin/users/:id/role',
    { preHandler: superAdminPreHandler, schema: { params: idParamSchema, body: updateUserRoleSchema } },
    (request, reply) => controller.updateRole(request, reply),
  )
}
