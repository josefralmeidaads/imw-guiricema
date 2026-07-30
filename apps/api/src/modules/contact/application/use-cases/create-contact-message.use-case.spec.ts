import { describe, expect, it } from 'vitest'

import {
  FakeContactMessageRepository,
  FakeVisitRequestLogPort,
} from '../../../../test-utils/fakes/contact.fakes'
import {
  FakeContentAdminDirectory,
  FakeEmailSender,
} from '../../../../test-utils/fakes/engagement.fakes'
import { FakeWhatsAppSenderPort } from '../../../../test-utils/fakes/shared-kernel.fakes'
import { CreateContactMessageUseCase } from './create-contact-message.use-case'

const ADMIN_URL = 'http://localhost:5174'
const PASTOR_NUMBER = '+5532999312681'

function buildUseCase(overrides?: {
  visitRequestLog?: FakeVisitRequestLogPort
  whatsAppSender?: FakeWhatsAppSenderPort
}) {
  const contactMessageRepository = new FakeContactMessageRepository()
  const contentAdminDirectory = new FakeContentAdminDirectory()
  const emailSender = new FakeEmailSender()
  const visitRequestLog =
    overrides?.visitRequestLog ?? new FakeVisitRequestLogPort()
  const whatsAppSender =
    overrides?.whatsAppSender ?? new FakeWhatsAppSenderPort()

  const useCase = new CreateContactMessageUseCase(
    contactMessageRepository,
    contentAdminDirectory,
    emailSender,
    ADMIN_URL,
    visitRequestLog,
    whatsAppSender,
    PASTOR_NUMBER,
  )

  return { useCase, contactMessageRepository, visitRequestLog, whatsAppSender }
}

describe('CreateContactMessageUseCase', () => {
  it('grava a mensagem sempre com status new', async () => {
    const { useCase } = buildUseCase()

    const message = await useCase.execute({
      name: 'Maria Silva',
      email: 'maria@example.com',
      message: 'Quero visitar a igreja.',
      visitorId: null,
    })

    expect(message.status).toBe('new')
    expect(message.name).toBe('Maria Silva')
  })

  it('registra a submissão no log de pedidos de visita (Redis)', async () => {
    const { useCase, visitRequestLog } = buildUseCase()

    await useCase.execute({
      name: 'Maria Silva',
      email: 'maria@example.com',
      message: 'Quero visitar a igreja.',
      visitorId: 'visitor-123',
    })

    expect(visitRequestLog.recorded).toHaveLength(1)
    expect(visitRequestLog.recorded[0]).toMatchObject({
      visitorId: 'visitor-123',
      name: 'Maria Silva',
      email: 'maria@example.com',
    })
  })

  it('avisa o pastor por WhatsApp com o número configurado', async () => {
    const { useCase, whatsAppSender } = buildUseCase()

    await useCase.execute({
      name: 'Maria Silva',
      email: 'maria@example.com',
      message: 'Quero visitar a igreja.',
      visitorId: null,
    })

    expect(whatsAppSender.sent).toHaveLength(1)
    expect(whatsAppSender.sent[0]?.to).toBe(PASTOR_NUMBER)
    expect(whatsAppSender.sent[0]?.body).toContain('Nome: Maria Silva.')
    expect(whatsAppSender.sent[0]?.body).toContain(
      'Pr. Cláudio, estou planejando fazer uma visita',
    )
  })

  it('falha no log Redis nunca bloqueia a criação nem o aviso por WhatsApp', async () => {
    const visitRequestLog = new FakeVisitRequestLogPort()
    visitRequestLog.setNextError('Redis indisponível')
    const { useCase, whatsAppSender } = buildUseCase({ visitRequestLog })

    const message = await useCase.execute({
      name: 'Maria Silva',
      email: 'maria@example.com',
      message: 'Quero visitar a igreja.',
      visitorId: null,
    })

    expect(message.status).toBe('new')
    expect(whatsAppSender.sent).toHaveLength(1)
  })

  it('falha no envio de WhatsApp nunca bloqueia a criação da mensagem', async () => {
    const whatsAppSender = new FakeWhatsAppSenderPort()
    whatsAppSender.setNextError('Twilio indisponível')
    const { useCase } = buildUseCase({ whatsAppSender })

    const message = await useCase.execute({
      name: 'Maria Silva',
      email: 'maria@example.com',
      message: 'Quero visitar a igreja.',
      visitorId: null,
    })

    expect(message.status).toBe('new')
  })
})
