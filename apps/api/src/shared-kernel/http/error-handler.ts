import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { ZodError } from 'zod'

import { DomainError } from '../errors/domain-errors'

/**
 * Error handler global (ver apps/api/CLAUDE.md — "mapeando exceções de
 * domínio para status HTTP corretos, nunca vazando stack trace em
 * produção"). Único lugar do backend que converte um erro em resposta HTTP.
 */
export function globalErrorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): void {
  if (error instanceof DomainError) {
    reply.status(error.statusCode).send({ message: error.message })
    return
  }

  if (error instanceof ZodError) {
    reply.status(400).send({
      message: 'Dados inválidos',
      issues: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    })
    return
  }

  const fastifyError = error as FastifyError
  if (
    typeof fastifyError.statusCode === 'number' &&
    fastifyError.statusCode < 500
  ) {
    reply
      .status(fastifyError.statusCode)
      .send({ message: fastifyError.message })
    return
  }

  request.log.error(error)
  const isProduction = process.env.NODE_ENV === 'production'
  reply
    .status(500)
    .send({ message: isProduction ? 'Erro interno' : error.message })
}
