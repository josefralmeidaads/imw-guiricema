import type { FastifyInstance } from 'fastify'
import { loginSchema, type LoginDto } from '@imw/shared'
import type { AuthController } from '../controllers/auth.controller'

export function registerAuthRoutes(app: FastifyInstance, controller: AuthController): void {
  app.post<{ Body: LoginDto }>('/auth/login', { schema: { body: loginSchema } }, (request, reply) =>
    controller.login(request, reply),
  )
  app.post('/auth/refresh', (request, reply) => controller.refresh(request, reply))
  app.post('/auth/logout', (request, reply) => controller.logout(request, reply))
}
