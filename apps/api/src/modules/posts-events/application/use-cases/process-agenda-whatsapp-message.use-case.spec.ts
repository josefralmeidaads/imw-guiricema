import { describe, expect, it } from 'vitest'

import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import { ProcessAgendaWhatsAppMessageUseCase } from './process-agenda-whatsapp-message.use-case'

const MONITORED_CHAT_ID = '555199999999-1234567890@g.us'
const AUTHOR_ID = 'author-1'

function buildUseCase() {
  const repository = new FakePostRepository()
  const useCase = new ProcessAgendaWhatsAppMessageUseCase(
    repository,
    MONITORED_CHAT_ID,
    AUTHOR_ID,
  )
  return { repository, useCase }
}

describe('ProcessAgendaWhatsAppMessageUseCase', () => {
  it('ignora mensagem vinda de outro chat, sem tentar parsear', async () => {
    const { useCase, repository } = buildUseCase()

    const result = await useCase.execute({
      chatId: 'outro-grupo@g.us',
      body: 'AGENDA:\nTitulo: Bazar\nData: 20/12/2026\nLocal: Salão',
    })

    expect(result).toEqual({ outcome: 'ignored' })
    expect(await repository.list({})).toHaveLength(0)
  })

  it('rejeita mensagem do grupo monitorado que não bate o formato', async () => {
    const { useCase, repository } = buildUseCase()

    const result = await useCase.execute({
      chatId: MONITORED_CHAT_ID,
      body: 'Bom dia pessoal!',
    })

    expect(result.outcome).toBe('rejected')
    expect(await repository.list({})).toHaveLength(0)
  })

  it('cria um Post type=event/status=draft quando a mensagem bate o formato', async () => {
    const { useCase, repository } = buildUseCase()

    const result = await useCase.execute({
      chatId: MONITORED_CHAT_ID,
      body: [
        'AGENDA:',
        'Titulo: Bazar de Natal',
        'Data: 20/12/2026',
        'Local: Salão social',
        'Categoria: bazar',
      ].join('\n'),
    })

    expect(result.outcome).toBe('created')
    if (result.outcome !== 'created') return

    const posts = await repository.list({})
    expect(posts).toHaveLength(1)
    expect(posts[0]).toMatchObject({
      id: result.postId,
      type: 'event',
      title: 'Bazar de Natal',
      eventLocation: 'Salão social',
      eventCategory: 'bazar',
      status: 'draft',
      authorId: AUTHOR_ID,
    })
  })
})
