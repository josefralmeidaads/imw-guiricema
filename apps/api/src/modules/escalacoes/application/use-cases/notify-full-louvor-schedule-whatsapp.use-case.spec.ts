import { describe, expect, it } from 'vitest'

import {
  FakeFileStoragePort,
  FakeSchedulePdfRenderer,
} from '../../../../test-utils/fakes/escalacoes.fakes'
import {
  FakeLouvorScheduleAssignmentRepository,
  FakeLouvorUserDirectoryPort,
} from '../../../../test-utils/fakes/escalacoes-louvor.fakes'
import { FakeWhatsAppSenderPort } from '../../../../test-utils/fakes/shared-kernel.fakes'
import { FakeWhatsAppGroupSenderPort } from '../../../../test-utils/fakes/whatsapp-web.fakes'
import { NotifyFullLouvorScheduleWhatsAppUseCase } from './notify-full-louvor-schedule-whatsapp.use-case'

function buildDeps() {
  const scheduleRepository = new FakeLouvorScheduleAssignmentRepository()
  const userDirectory = new FakeLouvorUserDirectoryPort()
  const pdfRenderer = new FakeSchedulePdfRenderer()
  const fileStorage = new FakeFileStoragePort()
  const whatsAppSender = new FakeWhatsAppSenderPort()
  const groupSender = new FakeWhatsAppGroupSenderPort()
  const useCase = new NotifyFullLouvorScheduleWhatsAppUseCase(
    scheduleRepository,
    userDirectory,
    pdfRenderer,
    fileStorage,
    whatsAppSender,
    groupSender,
  )
  return {
    scheduleRepository,
    userDirectory,
    pdfRenderer,
    fileStorage,
    whatsAppSender,
    groupSender,
    useCase,
  }
}

/** Duas pessoas escaladas em Novembro/2026, com telefone e genero -- base
 *  reaproveitada por quase todos os casos abaixo. */
async function seedTwoPeopleSchedule(
  scheduleRepository: FakeLouvorScheduleAssignmentRepository,
  userDirectory: FakeLouvorUserDirectoryPort,
): Promise<void> {
  scheduleRepository.seedUserName('user-a', 'Ana')
  scheduleRepository.seedUserName('user-b', 'Bruno')
  await scheduleRepository.createMany([
    {
      serviceDate: new Date(Date.UTC(2026, 10, 6)),
      function: 'back_vocal',
      userId: 'user-a',
      source: 'generated',
      createdById: 'admin',
    },
    {
      serviceDate: new Date(Date.UTC(2026, 10, 8)),
      function: 'instrumental:bateria',
      userId: 'user-b',
      source: 'generated',
      createdById: 'admin',
    },
  ])
  userDirectory.seedContacts([
    {
      id: 'user-a',
      name: 'Ana',
      phone: '+5532988888888',
      gender: 'feminino',
    },
    {
      id: 'user-b',
      name: 'Bruno',
      phone: '+5532977777777',
      gender: 'masculino',
    },
  ])
}

describe('NotifyFullLouvorScheduleWhatsAppUseCase', () => {
  describe('sendToNumber', () => {
    it('renderiza o PDF consolidado uma vez e manda pro numero avulso informado', async () => {
      const {
        scheduleRepository,
        userDirectory,
        pdfRenderer,
        whatsAppSender,
        useCase,
      } = buildDeps()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

      const results = await useCase.sendToNumber({
        month: 11,
        year: 2026,
        phone: '+5532999999999',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(pdfRenderer.renderedFull).toHaveLength(1)
      expect(pdfRenderer.renderedFull[0]!.rows).toHaveLength(2)
      expect(results).toEqual([
        {
          userId: '+5532999999999',
          userName: '+5532999999999',
          status: 'sent',
        },
      ])
      expect(whatsAppSender.sent).toHaveLength(1)
      expect(whatsAppSender.sent[0]!.to).toBe('+5532999999999')
      expect(whatsAppSender.sent[0]!.mediaUrl).toContain(
        'https://api.imwguiricema.com.br/uploads/',
      )
    })

    it('com attachmentFormat xlsx guarda a planilha, nunca o PDF', async () => {
      const {
        scheduleRepository,
        userDirectory,
        pdfRenderer,
        fileStorage,
        useCase,
      } = buildDeps()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

      await useCase.sendToNumber({
        month: 11,
        year: 2026,
        phone: '+5532999999999',
        baseUrl: 'https://api.imwguiricema.com.br',
        attachmentFormat: 'xlsx',
      })

      expect(pdfRenderer.renderedFull).toHaveLength(0)
      expect(fileStorage.stored).toHaveLength(1)
      expect(fileStorage.stored[0]!.extension).toBe('.xlsx')
    })

    it('customMessage substitui o template, mas nunca o anexo', async () => {
      const { scheduleRepository, userDirectory, whatsAppSender, useCase } =
        buildDeps()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

      await useCase.sendToNumber({
        month: 11,
        year: 2026,
        phone: '+5532999999999',
        baseUrl: 'https://api.imwguiricema.com.br',
        customMessage: 'Texto escrito na hora do envio',
      })

      expect(whatsAppSender.sent[0]!.body).toBe(
        'Texto escrito na hora do envio',
      )
      expect(whatsAppSender.sent[0]!.mediaUrl).toBeTruthy()
    })
  })

  describe('sendToAll', () => {
    it('renderiza o consolidado UMA vez e reenvia a MESMA midia pra cada pessoa', async () => {
      const {
        scheduleRepository,
        userDirectory,
        pdfRenderer,
        whatsAppSender,
        useCase,
      } = buildDeps()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

      const results = await useCase.sendToAll({
        month: 11,
        year: 2026,
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(pdfRenderer.renderedFull).toHaveLength(1)
      expect(results).toHaveLength(2)
      expect(results.every((r) => r.status === 'sent')).toBe(true)
      expect(whatsAppSender.sent).toHaveLength(2)
      expect(whatsAppSender.sent[0]!.mediaUrl).toBe(
        whatsAppSender.sent[1]!.mediaUrl,
      )
    })

    it('pula quem nao tem telefone/genero, sem abortar o lote', async () => {
      const { scheduleRepository, userDirectory, useCase } = buildDeps()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)
      userDirectory.seedContacts([
        { id: 'user-b', name: 'Bruno', phone: null, gender: null },
      ])

      const results = await useCase.sendToAll({
        month: 11,
        year: 2026,
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(results).toHaveLength(2)
      expect(results.find((r) => r.userId === 'user-a')?.status).toBe('sent')
      expect(results.find((r) => r.userId === 'user-b')?.status).toBe('skipped')
    })

    it('chama onPersonResult logo apos CADA pessoa — base do progresso em tempo real', async () => {
      const { scheduleRepository, userDirectory, useCase } = buildDeps()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)
      const reported: string[] = []

      await useCase.sendToAll({
        month: 11,
        year: 2026,
        baseUrl: 'https://api.imwguiricema.com.br',
        onPersonResult: (result) => reported.push(result.userId),
      })

      expect(reported).toEqual(['user-a', 'user-b'])
    })
  })

  describe('sendToGroup', () => {
    it('manda pro JID do grupo pela porta de grupo, nunca pelo WhatsAppSenderPort', async () => {
      const {
        scheduleRepository,
        userDirectory,
        whatsAppSender,
        groupSender,
        useCase,
      } = buildDeps()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

      const results = await useCase.sendToGroup({
        month: 11,
        year: 2026,
        groupId: '123456@g.us',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(results).toEqual([
        { userId: '123456@g.us', userName: '123456@g.us', status: 'sent' },
      ])
      expect(groupSender.sentMessages).toHaveLength(1)
      expect(groupSender.sentMessages[0]!.groupId).toBe('123456@g.us')
      expect(whatsAppSender.sent).toHaveLength(0)
    })

    it('sem groupSender injetado (instancia Twilio) devolve erro isolado, nunca lanca', async () => {
      const scheduleRepository = new FakeLouvorScheduleAssignmentRepository()
      const userDirectory = new FakeLouvorUserDirectoryPort()
      await seedTwoPeopleSchedule(scheduleRepository, userDirectory)
      const twilioOnlyUseCase = new NotifyFullLouvorScheduleWhatsAppUseCase(
        scheduleRepository,
        userDirectory,
        new FakeSchedulePdfRenderer(),
        new FakeFileStoragePort(),
        new FakeWhatsAppSenderPort(),
      )

      const results = await twilioOnlyUseCase.sendToGroup({
        month: 11,
        year: 2026,
        groupId: '123456@g.us',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(results[0]!.status).toBe('error')
      expect(results[0]!.reason).toContain('canal alternativo')
    })
  })
})

/**
 * Escopo por culto (2026-08-01) — `serviceDate` recorta o envio pra um unico
 * dia. Ver `filterLouvorAssignmentsByServiceDate`.
 */
describe('NotifyFullLouvorScheduleWhatsAppUseCase — escopo por culto', () => {
  it('sendToNumber com serviceDate anexa SO o culto daquele dia', async () => {
    const { scheduleRepository, userDirectory, pdfRenderer, useCase } =
      buildDeps()
    await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

    await useCase.sendToNumber({
      month: 11,
      year: 2026,
      phone: '+5532999999999',
      baseUrl: 'https://api.imwguiricema.com.br',
      serviceDate: new Date(Date.UTC(2026, 10, 6)),
    })

    // Sem o recorte seriam 2 linhas (dia 6 e dia 8).
    expect(pdfRenderer.renderedFull[0]!.rows).toHaveLength(1)
    expect(pdfRenderer.renderedFull[0]!.rows[0]!.personName).toBe('Ana')
    // Rotulo do periodo vira a data do culto, nunca "Novembro/2026".
    expect(pdfRenderer.renderedFull[0]!.monthLabel).toBe('06/11/2026')
  })

  it('sendToAll com serviceDate manda so pra quem esta escalado NAQUELE dia', async () => {
    const { scheduleRepository, userDirectory, useCase } = buildDeps()
    await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

    const results = await useCase.sendToAll({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
      serviceDate: new Date(Date.UTC(2026, 10, 8)),
    })

    expect(results).toHaveLength(1)
    expect(results[0]!.userId).toBe('user-b')
  })

  it('sem serviceDate o comportamento de mes inteiro nao muda', async () => {
    const { scheduleRepository, userDirectory, pdfRenderer, useCase } =
      buildDeps()
    await seedTwoPeopleSchedule(scheduleRepository, userDirectory)

    await useCase.sendToNumber({
      month: 11,
      year: 2026,
      phone: '+5532999999999',
      baseUrl: 'https://api.imwguiricema.com.br',
    })

    expect(pdfRenderer.renderedFull[0]!.rows).toHaveLength(2)
    expect(pdfRenderer.renderedFull[0]!.monthLabel).toBe('Novembro/2026')
  })
})
