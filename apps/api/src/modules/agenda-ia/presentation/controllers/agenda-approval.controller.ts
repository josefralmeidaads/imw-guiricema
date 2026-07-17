import type { AgendaApprovalAction } from '@imw/shared'
import type { FastifyReply, FastifyRequest } from 'fastify'

import { DomainError } from '../../../../shared-kernel/errors/domain-errors'
import type { ResolveAgendaApprovalUseCase } from '../../application/use-cases/resolve-agenda-approval.use-case'

function renderPage(title: string, message: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="font-family: sans-serif; max-width: 480px; margin: 4rem auto; text-align: center; color: #1f2937;">
  <h1 style="font-size: 1.25rem;">${title}</h1>
  <p>${message}</p>
</body>
</html>`
}

/**
 * GET /agenda-ia/approval/:token — rota pública clicada direto do link do
 * e-mail/WhatsApp (ver specs/agenda-whatsapp-ia-eventos.md). Responde HTML
 * simples (não JSON) — quem abre este link é uma pessoa clicando, não um
 * cliente HTTP programático.
 */
export class AgendaApprovalController {
  constructor(
    private readonly resolveAgendaApprovalUseCase: ResolveAgendaApprovalUseCase,
  ) {}

  resolve = async (
    request: FastifyRequest<{
      Params: { token: string }
      Querystring: { action: AgendaApprovalAction }
    }>,
    reply: FastifyReply,
  ): Promise<void> => {
    try {
      const outcome = await this.resolveAgendaApprovalUseCase.execute({
        token: request.params.token,
        action: request.query.action,
      })

      reply.type('text/html')
      if (outcome === 'published') {
        reply.send(
          renderPage(
            'Evento publicado',
            'O evento foi aprovado e já está publicado no site.',
          ),
        )
        return
      }
      reply.send(
        renderPage('Evento rejeitado', 'O rascunho do evento foi descartado.'),
      )
    } catch (error) {
      const message =
        error instanceof DomainError
          ? error.message
          : 'Não foi possível processar este link.'
      reply
        .status(error instanceof DomainError ? error.statusCode : 500)
        .type('text/html')
        .send(renderPage('Link inválido', message))
    }
  }
}
