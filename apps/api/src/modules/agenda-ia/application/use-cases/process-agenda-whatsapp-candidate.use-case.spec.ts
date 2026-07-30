import { describe, expect, it } from 'vitest'

import {
  FakeAgendaApprovalTokenRepository,
  FakeAgendaApprovedSenderRepository,
  FakeEventMessageClassifier,
  FakeOpaqueTokenService,
} from '../../../../test-utils/fakes/agenda-ia.fakes'
import {
  FakeContentAdminDirectory,
  FakeEmailSender,
} from '../../../../test-utils/fakes/engagement.fakes'
import { FakePostRepository } from '../../../../test-utils/fakes/posts-events.fakes'
import { EventClassifierUnavailableError } from '../../domain/errors/event-classifier-unavailable.error'
import { ProcessAgendaWhatsAppCandidateUseCase } from './process-agenda-whatsapp-candidate.use-case'

const MONITORED_CHAT_ID = '120363000000000000@g.us'
const AUTHOR_ID = 'author-user-1'
const API_URL = 'http://localhost:3000'
const APPROVED_PHONE = '+5532998509807'

function buildUseCase() {
  const postRepository = new FakePostRepository()
  const approvedSenderRepository = new FakeAgendaApprovedSenderRepository()
  const classifier = new FakeEventMessageClassifier()
  const approvalTokenRepository = new FakeAgendaApprovalTokenRepository()
  const opaqueTokenService = new FakeOpaqueTokenService()
  const contentAdminDirectory = new FakeContentAdminDirectory([
    'conteudo@imwguiricema.org.br',
  ])
  const emailSender = new FakeEmailSender()

  const useCase = new ProcessAgendaWhatsAppCandidateUseCase(
    postRepository,
    approvedSenderRepository,
    classifier,
    approvalTokenRepository,
    opaqueTokenService,
    contentAdminDirectory,
    emailSender,
    API_URL,
    MONITORED_CHAT_ID,
    AUTHOR_ID,
  )

  return {
    useCase,
    postRepository,
    approvedSenderRepository,
    classifier,
    approvalTokenRepository,
    contentAdminDirectory,
    emailSender,
  }
}

function baseInput(
  overrides: Partial<
    Parameters<ProcessAgendaWhatsAppCandidateUseCase['execute']>[0]
  > = {},
) {
  return {
    chatId: MONITORED_CHAT_ID,
    senderPhone: APPROVED_PHONE,
    text: 'Culto especial nesta quinta às 19h30 no templo sede.',
    imageBuffer: null,
    imageMimeType: null,
    receivedAt: new Date('2026-07-17T12:00:00-03:00'),
    ...overrides,
  }
}

describe('ProcessAgendaWhatsAppCandidateUseCase', () => {
  it('chat diferente do grupo monitorado: ignora sem chamar o classificador nem criar post', async () => {
    const { useCase, classifier, postRepository } = buildUseCase()

    const result = await useCase.execute(
      baseInput({ chatId: 'outro-grupo@g.us' }),
    )

    expect(result).toEqual({ outcome: 'ignored' })
    expect(classifier.lastInput).toBeNull()
    expect(await postRepository.list({})).toHaveLength(0)
  })

  it('remetente não cadastrado na lista de autorizados: rejeita sem chamar o classificador (custo zero)', async () => {
    const { useCase, classifier } = buildUseCase()

    const result = await useCase.execute(baseInput())

    expect(result).toEqual({ outcome: 'unauthorized-sender' })
    expect(classifier.lastInput).toBeNull()
  })

  it('remetente cadastrado mas inativo: tratado como não autorizado, nunca chama o classificador', async () => {
    const { useCase, approvedSenderRepository, classifier } = buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: false,
    })

    const result = await useCase.execute(baseInput())

    expect(result).toEqual({ outcome: 'unauthorized-sender' })
    expect(classifier.lastInput).toBeNull()
  })

  it('remetente autorizado, classificador diz "não é evento": descarta sem criar post', async () => {
    const { useCase, approvedSenderRepository, classifier, postRepository } =
      buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: true,
    })
    classifier.setNextResult({ isEvent: false })

    const result = await useCase.execute(baseInput())

    expect(result).toEqual({ outcome: 'not-event' })
    expect(await postRepository.list({})).toHaveLength(0)
  })

  it('classificador indisponível (ex. sem ANTHROPIC_API_KEY): retorna classifier-unavailable, nunca lança', async () => {
    const { useCase, approvedSenderRepository, classifier } = buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: true,
    })
    classifier.setNextError(
      new EventClassifierUnavailableError(
        new Error('ANTHROPIC_API_KEY não configurada'),
      ),
    )

    const result = await useCase.execute(baseInput())

    expect(result).toEqual({ outcome: 'classifier-unavailable' })
  })

  it('erro genérico do classificador (não EventClassifierUnavailableError) propaga', async () => {
    const { useCase, approvedSenderRepository, classifier } = buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: true,
    })
    classifier.setNextError(new Error('erro inesperado qualquer'))

    await expect(useCase.execute(baseInput())).rejects.toThrow(
      'erro inesperado qualquer',
    )
  })

  it('remetente autorizado, classificador diz "é evento": cria post draft, token de aprovação e notifica por e-mail', async () => {
    const {
      useCase,
      approvedSenderRepository,
      classifier,
      postRepository,
      approvalTokenRepository,
      emailSender,
    } = buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: true,
    })
    classifier.setNextResult({
      isEvent: true,
      title: 'Culto Especial de Quinta',
      description: 'Culto especial nesta quinta às 19h30 no templo sede.',
      eventDate: new Date('2026-07-23T19:30:00-03:00'),
      eventLocation: 'Templo sede',
      eventCategory: 'culto',
    })

    const result = await useCase.execute(baseInput())

    expect(result.outcome).toBe('created')
    const posts = await postRepository.list({})
    expect(posts).toHaveLength(1)
    expect(posts[0]).toMatchObject({
      type: 'event',
      status: 'draft',
      title: 'Culto Especial de Quinta',
      eventLocation: 'Templo sede',
      eventCategory: 'culto',
      authorId: AUTHOR_ID,
    })

    if (result.outcome !== 'created')
      throw new Error('esperava outcome created')
    expect(posts[0]?.id).toBe(result.postId)

    const stored =
      await approvalTokenRepository.findByTokenHash('hash:raw-token-1')
    expect(stored).not.toBeNull()
    expect(stored?.postId).toBe(result.postId)
    expect(stored?.usedAt).toBeNull()

    expect(emailSender.sent).toHaveLength(1)
    expect(emailSender.sent[0]?.to).toBe('conteudo@imwguiricema.org.br')
    expect(emailSender.sent[0]?.html).toContain(
      `/agenda-ia/approval/raw-token-1?action=approve`,
    )
    expect(emailSender.sent[0]?.html).toContain(
      `/agenda-ia/approval/raw-token-1?action=reject`,
    )
  })

  it('nenhum content_admin ativo: cria o post normalmente, mas não tenta enviar e-mail', async () => {
    const {
      useCase,
      approvedSenderRepository,
      classifier,
      contentAdminDirectory,
      emailSender,
      postRepository,
    } = buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: true,
    })
    contentAdminDirectory.setEmails([])
    classifier.setNextResult({
      isEvent: true,
      title: 'Bazar beneficente',
      description: 'Bazar no sábado às 9h.',
      eventDate: new Date('2026-07-25T09:00:00-03:00'),
      eventLocation: null,
      eventCategory: 'bazar',
    })

    const result = await useCase.execute(baseInput())

    expect(result.outcome).toBe('created')
    expect(await postRepository.list({})).toHaveLength(1)
    expect(emailSender.sent).toHaveLength(0)
  })

  it('falha ao enviar e-mail de notificação nunca desfaz o post/token já criados (best-effort)', async () => {
    const {
      useCase,
      approvedSenderRepository,
      classifier,
      emailSender,
      postRepository,
      approvalTokenRepository,
    } = buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: true,
    })
    emailSender.setFailFor(['conteudo@imwguiricema.org.br'])
    classifier.setNextResult({
      isEvent: true,
      title: 'Escola bíblica',
      description: 'Aula especial neste domingo.',
      eventDate: new Date('2026-07-26T09:00:00-03:00'),
      eventLocation: 'Templo sede',
      eventCategory: 'escola-biblica',
    })

    const result = await useCase.execute(baseInput())

    expect(result.outcome).toBe('created')
    expect(await postRepository.list({})).toHaveLength(1)
    expect(
      await approvalTokenRepository.findByTokenHash('hash:raw-token-1'),
    ).not.toBeNull()
    expect(emailSender.sent).toHaveLength(0)
  })

  it('passa imageBuffer/imageMimeType/receivedAt adiante pro classificador sem alteração', async () => {
    const { useCase, approvedSenderRepository, classifier } = buildUseCase()
    await approvedSenderRepository.create({
      label: 'Camila Toledo',
      phone: APPROVED_PHONE,
      isActive: true,
    })
    const imageBuffer = Buffer.from('fake-png-bytes')
    const receivedAt = new Date('2026-07-20T08:00:00-03:00')

    await useCase.execute(
      baseInput({
        text: null,
        imageBuffer,
        imageMimeType: 'image/png',
        receivedAt,
      }),
    )

    expect(classifier.lastInput).toEqual({
      text: null,
      imageBuffer,
      imageMimeType: 'image/png',
      receivedAt,
    })
  })
})
