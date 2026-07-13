import { describe, expect, it } from 'vitest'

import {
  FakeFileStoragePort,
  FakeScheduleAssignmentRepository,
  FakeSchedulePdfRenderer,
  FakeUserDirectoryPort,
} from '../../../../test-utils/fakes/escalacoes.fakes'
import { FakeWhatsAppSenderPort } from '../../../../test-utils/fakes/shared-kernel.fakes'
import { NotifyScheduleWhatsAppUseCase } from './notify-schedule-whatsapp.use-case'

function buildDeps() {
  const scheduleRepository = new FakeScheduleAssignmentRepository()
  const userDirectory = new FakeUserDirectoryPort()
  const pdfRenderer = new FakeSchedulePdfRenderer()
  const fileStorage = new FakeFileStoragePort()
  const whatsAppSender = new FakeWhatsAppSenderPort()
  const useCase = new NotifyScheduleWhatsAppUseCase(
    scheduleRepository,
    userDirectory,
    pdfRenderer,
    fileStorage,
    whatsAppSender,
  )
  return {
    scheduleRepository,
    userDirectory,
    pdfRenderer,
    fileStorage,
    whatsAppSender,
    useCase,
  }
}

describe('NotifyScheduleWhatsAppUseCase', () => {
  it('manda uma mensagem por pessoa (não por linha) pra quem tem telefone e gênero', async () => {
    const { scheduleRepository, userDirectory, whatsAppSender, useCase } =
      buildDeps()
    scheduleRepository.seedUserName('user-a', 'Ana')
    userDirectory.seedContacts([
      {
        id: 'user-a',
        name: 'Ana',
        phone: '+5532998509807',
        gender: 'feminino',
      },
    ])
    await scheduleRepository.createMany([
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
      {
        serviceDate: new Date(Date.UTC(2026, 10, 8)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
    ])

    const results = await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
    })

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({
      userId: 'user-a',
      userName: 'Ana',
      status: 'sent',
    })
    expect(whatsAppSender.sent).toHaveLength(1)
    expect(whatsAppSender.sent[0]!.to).toBe('+5532998509807')
    expect(whatsAppSender.sent[0]!.mediaUrl).toMatch(
      /^https:\/\/api\.imwguiricema\.com\.br\/uploads\/escalas\//,
    )
  })

  it('pula (skipped) uma pessoa sem telefone ou gênero, sem bloquear as demais', async () => {
    const { scheduleRepository, userDirectory, whatsAppSender, useCase } =
      buildDeps()
    scheduleRepository.seedUserName('user-a', 'Ana')
    scheduleRepository.seedUserName('user-b', 'Bruno')
    userDirectory.seedContacts([
      {
        id: 'user-a',
        name: 'Ana',
        phone: null,
        gender: null,
      },
      {
        id: 'user-b',
        name: 'Bruno',
        phone: '+5532998509807',
        gender: 'masculino',
      },
    ])
    await scheduleRepository.createMany([
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_stories',
        userId: 'user-b',
        source: 'generated',
        createdById: 'admin',
      },
    ])

    const results = await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
    })

    const forA = results.find((r) => r.userId === 'user-a')
    const forB = results.find((r) => r.userId === 'user-b')
    expect(forA?.status).toBe('skipped')
    expect(forA?.reason).toBeTruthy()
    expect(forB?.status).toBe('sent')
    expect(whatsAppSender.sent).toHaveLength(1)
  })

  it('reporta "error" isolado quando o envio falha pra uma pessoa, sem bloquear as demais', async () => {
    const { scheduleRepository, userDirectory, whatsAppSender, useCase } =
      buildDeps()
    scheduleRepository.seedUserName('user-a', 'Ana')
    scheduleRepository.seedUserName('user-b', 'Bruno')
    userDirectory.seedContacts([
      {
        id: 'user-a',
        name: 'Ana',
        phone: '+5532998509807',
        gender: 'feminino',
      },
      {
        id: 'user-b',
        name: 'Bruno',
        phone: '+5532998509808',
        gender: 'masculino',
      },
    ])
    await scheduleRepository.createMany([
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_stories',
        userId: 'user-b',
        source: 'generated',
        createdById: 'admin',
      },
    ])
    whatsAppSender.setNextError('Twilio: número inválido')

    const results = await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
    })

    const errored = results.find((r) => r.status === 'error')
    const sent = results.find((r) => r.status === 'sent')
    expect(errored?.reason).toContain('Twilio')
    expect(sent).toBeDefined()
  })

  it('chama onPersonResult logo após cada pessoa ser resolvida — 0 mudança de comportamento pra quem não passa o callback', async () => {
    const { scheduleRepository, userDirectory, useCase } = buildDeps()
    scheduleRepository.seedUserName('user-a', 'Ana')
    scheduleRepository.seedUserName('user-b', 'Bruno')
    userDirectory.seedContacts([
      {
        id: 'user-a',
        name: 'Ana',
        phone: '+5532998509807',
        gender: 'feminino',
      },
      { id: 'user-b', name: 'Bruno', phone: null, gender: null },
    ])
    await scheduleRepository.createMany([
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_projection',
        userId: 'user-a',
        source: 'generated',
        createdById: 'admin',
      },
      {
        serviceDate: new Date(Date.UTC(2026, 10, 6)),
        roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
        function: 'media_stories',
        userId: 'user-b',
        source: 'generated',
        createdById: 'admin',
      },
    ])

    const seenResults: { userId: string; status: string }[] = []
    const results = await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
      onPersonResult: (result) =>
        seenResults.push({ userId: result.userId, status: result.status }),
    })

    // Mesma quantidade e mesmo conteúdo do array final devolvido —
    // onPersonResult é chamado exatamente uma vez por pessoa, na mesma
    // ordem em que os resultados finais aparecem.
    expect(seenResults).toHaveLength(results.length)
    expect(seenResults).toEqual(
      results.map((r) => ({ userId: r.userId, status: r.status })),
    )
  })
})
