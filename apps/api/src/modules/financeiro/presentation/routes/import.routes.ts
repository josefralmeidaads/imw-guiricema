import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { createAuthenticate } from '../../../../shared-kernel/http/middlewares/authenticate'
import { requireRole } from '../../../../shared-kernel/http/middlewares/require-role'
import type { WebSocketJobRegistry } from '../../../../shared-kernel/websocket/websocket-job-registry'
import type { TokenService } from '../../../auth/domain/services/token.service'
import type { ImportJobRepository } from '../../domain/repositories/import-job.repository'
import type { ImportProgressMessage } from '../../infrastructure/queue/import-queue-events'
import type { ImportJobController } from '../controllers/import-job.controller'
import { importJobStatusToHttp } from '../mappers/to-http'
import { parseAndAuthenticateSubscribe } from '../middlewares/authenticate-import-socket'

const jobIdParamSchema = z.object({ jobId: z.string().uuid() })

const ALLOWED_ROLES = ['financial_manager', 'super_admin'] as const

/**
 * Rotas de importação de planilha financeira (upload assíncrono + status +
 * WebSocket de progresso — ver specs/upload-import-financeiro.md e as
 * skills excel-import-validation/websocket-progress-pattern).
 *
 * A rota de WebSocket NÃO usa o preHandler de autenticação HTTP — o
 * handshake de upgrade em si fica aberto, e a autenticação acontece só na
 * PRIMEIRA MENSAGEM recebida (nunca via query string, ver
 * parseAndAuthenticateSubscribe), como a skill websocket-progress-pattern exige.
 */
export function registerImportRoutes(
  app: FastifyInstance,
  tokenService: TokenService,
  importJobController: ImportJobController,
  importJobRepository: ImportJobRepository,
  wsRegistry: WebSocketJobRegistry<ImportProgressMessage>,
): void {
  const preHandler = [
    createAuthenticate(tokenService),
    requireRole(...ALLOWED_ROLES),
  ]

  app.post('/financeiro/imports', { preHandler }, (request, reply) =>
    importJobController.upload(request, reply),
  )

  app.get<{ Params: { jobId: string } }>(
    '/financeiro/imports/:jobId/status',
    { preHandler, schema: { params: jobIdParamSchema } },
    (request, reply) => importJobController.status(request, reply),
  )

  app.get('/financeiro/imports/ws', { websocket: true }, (socket) => {
    let subscribedJobId: string | null = null

    socket.once('message', (raw: Buffer) => {
      void (async (): Promise<void> => {
        try {
          const message = parseAndAuthenticateSubscribe(
            raw.toString(),
            tokenService,
            [...ALLOWED_ROLES],
          )
          subscribedJobId = message.jobId
          wsRegistry.subscribe(message.jobId, socket)

          // Fallback de confiabilidade: se o job já tiver terminado antes do
          // socket se inscrever (corrida entre handshake e processamento
          // rápido de planilhas pequenas), manda o status atual imediatamente
          // em vez de deixar o front esperando um evento que já passou —
          // mesma garantia do endpoint REST de status (ver skill
          // websocket-progress-pattern, "sempre ter endpoint REST de status
          // como fallback").
          const currentJob = await importJobRepository.findById(message.jobId)
          if (currentJob) {
            socket.send(
              JSON.stringify({
                type: 'status',
                ...importJobStatusToHttp(currentJob),
              }),
            )
          }
        } catch (error) {
          const errorMessage =
            error instanceof Error
              ? error.message
              : 'Erro ao autenticar inscrição'
          socket.send(JSON.stringify({ type: 'error', message: errorMessage }))
          socket.close()
        }
      })()
    })

    socket.on('close', () => {
      if (subscribedJobId) {
        wsRegistry.unsubscribe(subscribedJobId, socket)
      }
    })
  })
}
