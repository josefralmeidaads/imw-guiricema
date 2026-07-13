import {
  type CreateUserDto,
  createUserSchema,
  type UpdateUserPasswordDto,
  updateUserPasswordSchema,
  type UpdateUserProfileDto,
  updateUserProfileSchema,
  type UpdateUserRoleDto,
  updateUserRoleSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { TokenService } from '../../domain/services/token.service'
import type { UserManagementController } from '../controllers/user-management.controller'

const idParamSchema = z.object({ id: z.string().uuid() })

/**
 * Gestão de usuários — GET/POST /admin/users, PATCH /admin/users/:id/role,
 * PATCH /admin/users/:id/password, DELETE /admin/users/:id, PATCH
 * /admin/users/:id/reactivate e POST /admin/users/:id/hard-delete, todas
 * requireRole('super_admin') exclusivamente (ver
 * specs/criacao-usuarios-admin.md, specs/exclusao-usuario-admin.md e
 * specs/exclusao-completa-usuario.md; nenhum outro role passa aqui,
 * diferente das rotas de content/financeiro que aceitam mais de um role).
 * POST cria um usuário já com o role do payload — só super_admin chega aqui,
 * então a restrição de "quem pode cadastrar admin/tesoureiro" é o próprio
 * guard da rota, não uma checagem extra no domain. DELETE é sempre soft
 * (isActive: false), nunca remove a linha — ver
 * specs/exclusao-usuario-admin.md. hard-delete é irreversível (apaga PII,
 * marca deletedAt) — ver specs/exclusao-completa-usuario.md.
 */
export function registerUserManagementRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  controller: UserManagementController,
): void {
  const superAdminPreHandler = [
    createAuthenticate(tokenService),
    requireRole('super_admin'),
  ]

  app.get(
    '/admin/users',
    { preHandler: superAdminPreHandler },
    (request, reply) => controller.list(request, reply),
  )

  app.post<{ Body: CreateUserDto }>(
    '/admin/users',
    { preHandler: superAdminPreHandler, schema: { body: createUserSchema } },
    (request, reply) => controller.create(request, reply),
  )

  app.patch<{ Params: { id: string }; Body: UpdateUserRoleDto }>(
    '/admin/users/:id/role',
    {
      preHandler: superAdminPreHandler,
      schema: { params: idParamSchema, body: updateUserRoleSchema },
    },
    (request, reply) => controller.updateRole(request, reply),
  )

  app.patch<{ Params: { id: string }; Body: UpdateUserProfileDto }>(
    '/admin/users/:id/profile',
    {
      preHandler: superAdminPreHandler,
      schema: { params: idParamSchema, body: updateUserProfileSchema },
    },
    (request, reply) => controller.updateProfile(request, reply),
  )

  app.delete<{ Params: { id: string } }>(
    '/admin/users/:id',
    { preHandler: superAdminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.delete(request, reply),
  )

  app.patch<{ Params: { id: string } }>(
    '/admin/users/:id/reactivate',
    { preHandler: superAdminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.reactivate(request, reply),
  )

  app.patch<{ Params: { id: string }; Body: UpdateUserPasswordDto }>(
    '/admin/users/:id/password',
    {
      preHandler: superAdminPreHandler,
      schema: { params: idParamSchema, body: updateUserPasswordSchema },
    },
    (request, reply) => controller.updatePassword(request, reply),
  )

  app.post<{ Params: { id: string } }>(
    '/admin/users/:id/hard-delete',
    { preHandler: superAdminPreHandler, schema: { params: idParamSchema } },
    (request, reply) => controller.hardDelete(request, reply),
  )
}
