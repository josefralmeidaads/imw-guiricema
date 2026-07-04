import {
  type GoogleLoginDto,
  googleLoginSchema,
  type LoginDto,
  loginSchema,
  type RegisterUserDto,
  registerUserSchema,
} from '@imw/shared'
import type { FastifyInstance } from 'fastify'

import type { AuthController } from '../controllers/auth.controller'

export function registerAuthRoutes(
  app: FastifyInstance,
  controller: AuthController,
): void {
  app.post<{ Body: LoginDto }>(
    '/auth/login',
    { schema: { body: loginSchema } },
    (request, reply) => controller.login(request, reply),
  )
  app.post<{ Body: RegisterUserDto }>(
    '/auth/register',
    { schema: { body: registerUserSchema } },
    (request, reply) => controller.register(request, reply),
  )
  app.post<{ Body: GoogleLoginDto }>(
    '/auth/google',
    { schema: { body: googleLoginSchema } },
    (request, reply) => controller.google(request, reply),
  )
  app.post('/auth/refresh', (request, reply) =>
    controller.refresh(request, reply),
  )
  app.post('/auth/logout', (request, reply) =>
    controller.logout(request, reply),
  )
}
