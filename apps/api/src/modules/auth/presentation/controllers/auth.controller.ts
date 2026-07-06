import type { GoogleLoginDto, LoginDto, RegisterUserDto } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type { GoogleLoginUseCase } from '../../application/use-cases/google-login.use-case'
import type { LoginUseCase } from '../../application/use-cases/login.use-case'
import type { LogoutUseCase } from '../../application/use-cases/logout.use-case'
import type { RefreshSessionUseCase } from '../../application/use-cases/refresh-session.use-case'
import type { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case'
import type { User } from '../../domain/entities/auth.entities'

const REFRESH_COOKIE_NAME = 'refresh_token'
// Precisa bater com o path real das rotas de auth (ver auth.routes.ts) —
// as rotas são montadas em /auth, sem prefixo /api.
const REFRESH_COOKIE_PATH = '/auth'

interface AuthSessionResult {
  user: User
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
}

function setRefreshCookie(
  reply: FastifyReply,
  value: string,
  expiresAt: Date,
): void {
  reply.setCookie(REFRESH_COOKIE_NAME, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
    expires: expiresAt,
  })
}

export class AuthController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshSessionUseCase: RefreshSessionUseCase,
    private readonly logoutUseCase: LogoutUseCase,
    private readonly registerUserUseCase: RegisterUserUseCase,
    private readonly googleLoginUseCase: GoogleLoginUseCase,
  ) {}

  // login/register/google/refresh devolvem o mesmo shape (accessToken +
  // refresh cookie httpOnly + user) — fatorado aqui pra não repetir a lógica
  // de cookie/response quatro vezes.
  private respondWithSession(
    reply: FastifyReply,
    result: AuthSessionResult,
  ): void {
    setRefreshCookie(reply, result.refreshToken, result.refreshTokenExpiresAt)
    reply.send({
      accessToken: result.accessToken,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role,
      },
    })
  }

  login = async (
    request: FastifyRequest<{ Body: LoginDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.loginUseCase.execute(request.body)
    this.respondWithSession(reply, result)
  }

  register = async (
    request: FastifyRequest<{ Body: RegisterUserDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.registerUserUseCase.execute(request.body)
    reply.status(201)
    this.respondWithSession(reply, result)
  }

  google = async (
    request: FastifyRequest<{ Body: GoogleLoginDto }>,
    reply: FastifyReply,
  ): Promise<void> => {
    const result = await this.googleLoginUseCase.execute(request.body)
    this.respondWithSession(reply, result)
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
    this.respondWithSession(reply, result)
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
