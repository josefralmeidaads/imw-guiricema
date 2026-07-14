import { randomUUID } from 'node:crypto'

import type { FastifyReply, FastifyRequest } from 'fastify'
import { describe, expect, it } from 'vitest'

import { tryReadVisitorId } from './try-read-visitor-id'

function buildRequest(headerValue?: string | string[]): FastifyRequest {
  return {
    headers: headerValue === undefined ? {} : { 'x-visitor-id': headerValue },
  } as unknown as FastifyRequest
}

const noopReply = {} as FastifyReply

/**
 * Testes unitários (ver specs/visitor-identity.md, critérios de aceite) —
 * função pura, sem dependência externa, não precisa de buildTestApp.
 */
describe('tryReadVisitorId', () => {
  it('popula request.visitorId com o UUID quando o header é válido', async () => {
    const visitorId = randomUUID()
    const request = buildRequest(visitorId)

    await tryReadVisitorId(request, noopReply)

    expect(request.visitorId).toBe(visitorId)
  })

  it('popula request.visitorId com null quando o header está ausente', async () => {
    const request = buildRequest()

    await tryReadVisitorId(request, noopReply)

    expect(request.visitorId).toBeNull()
  })

  it('popula request.visitorId com null quando o header não é um UUID', async () => {
    const request = buildRequest('nao-e-um-uuid')

    await tryReadVisitorId(request, noopReply)

    expect(request.visitorId).toBeNull()
  })

  it('usa o primeiro valor quando o header vem duplicado (array)', async () => {
    const visitorId = randomUUID()
    const request = buildRequest([visitorId, randomUUID()])

    await tryReadVisitorId(request, noopReply)

    expect(request.visitorId).toBe(visitorId)
  })
})
