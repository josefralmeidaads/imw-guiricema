/**
 * Erros de domínio mapeados pelo error handler global (ver
 * shared-kernel/http/error-handler.ts) para status HTTP corretos —
 * nenhum module deve responder HTTP diretamente, só lançar estes erros.
 */
export abstract class DomainError extends Error {
  abstract readonly statusCode: number

  constructor(message: string) {
    super(message)
    this.name = this.constructor.name
  }
}

export class NotFoundError extends DomainError {
  readonly statusCode = 404
}

/** Erro de requisição malformada que não é coberto por um schema Zod (ex:
 *  multipart sem arquivo anexado) — ver ImportJobController.upload. */
export class BadRequestError extends DomainError {
  readonly statusCode = 400
}

export class ConflictError extends DomainError {
  readonly statusCode = 409
}

export class UnauthorizedError extends DomainError {
  readonly statusCode = 401
}

export class ForbiddenError extends DomainError {
  readonly statusCode = 403
}
