import type { FastifyReply } from 'fastify'

import type { User } from '../../domain/entities/auth.entities'

export const REFRESH_COOKIE_NAME = 'refresh_token'
// Precisa bater com o path real das rotas de auth (ver auth.routes.ts e
// webauthn.routes.ts) — as rotas são montadas em /auth, sem prefixo /api.
export const REFRESH_COOKIE_PATH = '/auth'

export interface AuthSessionResult {
  user: User
  accessToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
}

export function setRefreshCookie(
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

/**
 * login/register/google/refresh/webauthn (authentication-verify) devolvem o
 * MESMO shape (accessToken + refresh cookie httpOnly + user) — fatorado aqui
 * pra não repetir a lógica de cookie/response em cada controller (ver
 * specs/webauthn-biometric-login.md, "nunca duplicar emissão de token").
 */
export function sendSessionResponse(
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
