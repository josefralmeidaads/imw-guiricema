import '../types'

import { visitorIdHeaderSchema } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

/**
 * Variante de leitura opcional pro header `X-Visitor-Id` (ver
 * specs/visitor-identity.md), mesmo espírito de `try-authenticate.ts`:
 * popula `request.visitorId` se o header vier presente e no formato
 * esperado, mas NUNCA rejeita a requisição — header ausente ou malformado
 * vira `null`, não 400/401. Cada rota consumidora decide se um `visitorId`
 * nulo é aceitável (ex. tracking passivo tolera, curtir não).
 */
export async function tryReadVisitorId(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  const header = request.headers['x-visitor-id']
  const value = Array.isArray(header) ? header[0] : header

  const parsed = visitorIdHeaderSchema.safeParse(value)
  request.visitorId = parsed.success ? parsed.data : null
}
