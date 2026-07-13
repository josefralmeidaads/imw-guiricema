import type { GoogleLoginDto, LoginDto, RegisterUserDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type { GoogleLoginUseCase } from '../../application/use-cases/google-login.use-case'
import type { LoginUseCase } from '../../application/use-cases/login.use-case'
import type { LogoutUseCase } from '../../application/use-cases/logout.use-case'
import type { RefreshSessionUseCase } from '../../application/use-cases/refresh-session.use-case'
import type { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case'
import {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
  sendSessionResponse,
} from '../http/session-response'

export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshSessionUseCase: RefreshSessionUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly googleLoginUseCase: GoogleLoginUseCase,
  ) {}

  login = async (
    request: FastifyRequest<{ Body: LoginDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.loginUseCase.execute(request.body)
    sendSessionResponse(reply, result)
  }

  register = async (
    request: FastifyRequest<{ Body: RegisterUserDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.registerUserUseCase.execute(request.body)
    reply.status(201)
    sendSessionResponse(reply, result)
  }

  google = async (
    request: FastifyRequest<{ Body: GoogleLoginDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.googleLoginUseCase.execute(request.body)
    sendSessionResponse(reply, result)
  }

  refresh = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const refreshTokenValue = request.cookies[REFRESH_COOKIE_NAME]
    if (!refreshTokenValue) {
      throw new UnauthorizedError('Sessão expirada, faça login novamente')
    }

    const result = await this.refreshSessionUseCase.execute({
      refreshTokenValue,
    })
    sendSessionResponse(reply, result)
  }

  logout = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> => {
    const refreshTokenValue = request.cookies[REFRESH_COOKIE_NAME]
    if (refreshTokenValue) {
      await this.logoutUseCase.execute({ refreshTokenValue })
    }
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH })
    reply.status(204).send()
  }
}
