import type {
  CreateUserDto,
  UpdateUserPasswordDto,
  UpdateUserProfileDto,
  UpdateUserRoleDto,
} from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import type { CreateUserUseCase } from '../../application/use-cases/create-user.use-case'
import type { DeleteUserUseCase } from '../../application/use-cases/delete-user.use-case'
import type { HardDeleteUserUseCase } from '../../application/use-cases/hard-delete-user.use-case'
import type { ListUsersUseCase } from '../../application/use-cases/list-users.use-case'
import type { ReactivateUserUseCase } from '../../application/use-cases/reactivate-user.use-case'
import type { UpdateUserPasswordUseCase } from '../../application/use-cases/update-user-password.use-case'
import type { UpdateUserProfileUseCase } from '../../application/use-cases/update-user-profile.use-case'
import type { UpdateUserRoleUseCase } from '../../application/use-cases/update-user-role.use-case'
import { userToHttp } from '../mappers/to-http'

/**
 * Gestão de usuários (GET /admin/users, POST /admin/users, PATCH
 * /admin/users/:id/role, PATCH /admin/users/:id/password, DELETE
 * /admin/users/:id, PATCH /admin/users/:id/reactivate, POST
 * /admin/users/:id/hard-delete) — separado de AuthController porque é outro
 * aggregate (User como recurso administrável por um super_admin, não
 * sessão/login) — mesma granularidade de PostController/CarouselImageController
 * em posts-events.
 */
export class UserManagementController {
  constructor(
    private readonly listUsersUseCase: ListUsersUseCase,
    private readonly updateUserRoleUseCase: UpdateUserRoleUseCase,
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly updateUserProfileUseCase: UpdateUserProfileUseCase,
    private readonly updateUserPasswordUseCase: UpdateUserPasswordUseCase,
    private readonly deleteUserUseCase: DeleteUserUseCase,
    private readonly reactivateUserUseCase: ReactivateUserUseCase,
    private readonly hardDeleteUserUseCase: HardDeleteUserUseCase,
  ) {}

  list = async (
    _request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const users = await this.listUsersUseCase.execute()
    reply.send(users.map(userToHttp))
  }

  create = async (
    request: FastifyRequest<{ Body: CreateUserDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const created = await this.createUserUseCase.execute(request.body)
    reply.status(201).send(userToHttp(created))
  }

  updateRole = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateUserRoleDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // request.user é garantido pelo preHandler requireRole('super_admin')
    // (ver user-management.routes.ts) — sempre populado neste ponto.
    const actingUserId = request.user!.id
    const updated = await this.updateUserRoleUseCase.execute({
      targetUserId: request.params.id,
      newRole: request.body.role,
      actingUserId,
    })
    reply.send(userToHttp(updated))
  }

  updateProfile = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateUserProfileDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const updated = await this.updateUserProfileUseCase.execute({
      targetUserId: request.params.id,
      phone: request.body.phone,
      gender: request.body.gender,
    })
    reply.send(userToHttp(updated))
  }

  delete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // request.user é garantido pelo preHandler requireRole('super_admin')
    // (ver user-management.routes.ts) — sempre populado neste ponto.
    const actingUserId = request.user!.id
    const updated = await this.deleteUserUseCase.execute({
      targetUserId: request.params.id,
      actingUserId,
    })
    reply.send(userToHttp(updated))
  }

  reactivate = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const updated = await this.reactivateUserUseCase.execute({
      targetUserId: request.params.id,
    })
    reply.send(userToHttp(updated))
  }

  updatePassword = async (
    request: FastifyRequest<{
      Params: { id: string }
      Body: UpdateUserPasswordDto
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // request.user é garantido pelo preHandler requireRole('super_admin')
    // (ver user-management.routes.ts) — sempre populado neste ponto.
    const actingUserId = request.user!.id
    const updated = await this.updateUserPasswordUseCase.execute({
      targetUserId: request.params.id,
      actingUserId,
      newPassword: request.body.password,
    })
    reply.send(userToHttp(updated))
  }

  hardDelete = async (
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply,
  ): Promise<void> => {
    // request.user é garantido pelo preHandler requireRole('super_admin')
    // (ver user-management.routes.ts) — sempre populado neste ponto.
    const actingUserId = request.user!.id
    const updated = await this.hardDeleteUserUseCase.execute({
      targetUserId: request.params.id,
      actingUserId,
    })
    reply.send(userToHttp(updated))
  }
}
