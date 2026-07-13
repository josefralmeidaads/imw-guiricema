import { describe, expect, it } from 'vitest'

import {
  FakeFileStoragePort,
  FakeScheduleAssignmentRepository,
  FakeSchedulePdfRenderer,
  FakeUserDirectoryPort,
} from '../../../../test-utils/fakes/escalacoes.fakes'
import { FakeWhatsAppSenderPort } from '../../../../test-utils/fakes/shared-kernel.fakes'
import { FakeWhatsAppGroupSenderPort } from '../../../../test-utils/fakes/whatsapp-web.fakes'
import { NotifyFullScheduleWhatsAppUseCase } from './notify-full-schedule-whatsapp.use-case'

function buildDeps() {
  const scheduleRepository = new FakeScheduleAssignmentRepository()
  const userDirectory = new FakeUserDirectoryPort()
  const pdfRenderer = new FakeSchedulePdfRenderer()
  const fileStorage = new FakeFileStoragePort()
  const whatsAppSender = new FakeWhatsAppSenderPort()
  const groupSender = new FakeWhatsAppGroupSenderPort()
  const useCase = new NotifyFullScheduleWhatsAppUseCase(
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

describe('NotifyFullScheduleWhatsAppUseCase', () => {
  describe('sendToNumber', () => {
    it('renderiza o PDF consolidado uma vez e manda pro número avulso informado', async () => {
      const { scheduleRepository, pdfRenderer, whatsAppSender, useCase } =
        buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      scheduleRepository.seedUserName('user-b', 'Bruno')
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

      const results = await useCase.sendToNumber({
        month: 11,
        year: 2026,
        phone: '+5532999999999',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(pdfRenderer.renderedFull).toHaveLength(1)
      expect(pdfRenderer.renderedFull[0]!.rows).toHaveLength(2)
      expect(results).toHaveLength(1)
      expect(results[0]).toMatchObject({
        userId: '+5532999999999',
        status: 'sent',
      })
      expect(whatsAppSender.sent).toHaveLength(1)
      expect(whatsAppSender.sent[0]!.to).toBe('+5532999999999')
      expect(whatsAppSender.sent[0]!.mediaUrl).toMatch(
        /^https:\/\/api\.imwguiricema\.com\.br\/uploads\/escalas\//,
      )
    })

    it('attachmentFormat: "xlsx" reaproveita o mesmo writer do export ("Baixar planilha"), sem chamar o renderizador de PDF', async () => {
      const {
        scheduleRepository,
        pdfRenderer,
        fileStorage,
        whatsAppSender,
        useCase,
      } = buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      scheduleRepository.seedUserName('user-b', 'Bruno')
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

      const results = await useCase.sendToNumber({
        month: 11,
        year: 2026,
        phone: '+5532999999999',
        baseUrl: 'https://api.imwguiricema.com.br',
        attachmentFormat: 'xlsx',
      })

      // Nunca chama o renderizador de PDF quando o formato pedido é xlsx.
      expect(pdfRenderer.renderedFull).toHaveLength(0)
      expect(fileStorage.stored).toHaveLength(1)
      expect(fileStorage.stored[0]!.extension).toBe('.xlsx')
      expect(results).toHaveLength(1)
      expect(results[0]).toMatchObject({
        userId: '+5532999999999',
        status: 'sent',
      })
      expect(whatsAppSender.sent[0]!.mediaUrl).toMatch(/\.xlsx$/)
    })

    it('attachmentFormat ausente continua gerando PDF (default "pdf", compatível com quem já chama sem o campo)', async () => {
      const { scheduleRepository, pdfRenderer, fileStorage, useCase } =
        buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      await scheduleRepository.createMany([
        {
          serviceDate: new Date(Date.UTC(2026, 10, 6)),
          roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
          function: 'media_projection',
          userId: 'user-a',
          source: 'generated',
          createdById: 'admin',
        },
      ])

      await useCase.sendToNumber({
        month: 11,
        year: 2026,
        phone: '+5532999999999',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(pdfRenderer.renderedFull).toHaveLength(1)
      expect(fileStorage.stored[0]!.extension).toBe('.pdf')
    })

    it('reporta "error" isolado quando o envio pro número avulso falha', async () => {
      const { scheduleRepository, whatsAppSender, useCase } = buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      await scheduleRepository.createMany([
        {
          serviceDate: new Date(Date.UTC(2026, 10, 6)),
          roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
          function: 'media_projection',
          userId: 'user-a',
          source: 'generated',
          createdById: 'admin',
        },
      ])
      whatsAppSender.setNextError('Twilio: número inválido')

      const results = await useCase.sendToNumber({
        month: 11,
        year: 2026,
        phone: '+5532999999999',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(results).toHaveLength(1)
      expect(results[0]?.status).toBe('error')
      expect(results[0]?.reason).toContain('Twilio')
    })
  })

  describe('sendToAll', () => {
    it('renderiza o PDF consolidado uma única vez (fora do loop) e manda a mesma mídia pra cada pessoa', async () => {
      const {
        scheduleRepository,
        userDirectory,
        pdfRenderer,
        whatsAppSender,
        useCase,
      } = buildDeps()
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

      const results = await useCase.sendToAll({
        month: 11,
        year: 2026,
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      // PDF consolidado renderizado 1 vez só, não 1 por pessoa.
      expect(pdfRenderer.renderedFull).toHaveLength(1)
      expect(results).toHaveLength(2)
      expect(whatsAppSender.sent).toHaveLength(2)
      // As duas pessoas recebem a MESMA mediaUrl (mesmo arquivo).
      expect(whatsAppSender.sent[0]!.mediaUrl).toBe(
        whatsAppSender.sent[1]!.mediaUrl,
      )
    })

    it('pula (skipped) quem não tem telefone/gênero, sem bloquear as demais', async () => {
      const { scheduleRepository, userDirectory, whatsAppSender, useCase } =
        buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      scheduleRepository.seedUserName('user-b', 'Bruno')
      userDirectory.seedContacts([
        { id: 'user-a', name: 'Ana', phone: null, gender: null },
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

      const results = await useCase.sendToAll({
        month: 11,
        year: 2026,
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      const forA = results.find((r) => r.userId === 'user-a')
      const forB = results.find((r) => r.userId === 'user-b')
      expect(forA?.status).toBe('skipped')
      expect(forB?.status).toBe('sent')
      expect(whatsAppSender.sent).toHaveLength(1)
    })

    it('chama onPersonResult logo após cada pessoa ser resolvida', async () => {
      const { scheduleRepository, userDirectory, useCase } = buildDeps()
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
      ])

      const seenResults: { userId: string; status: string }[] = []
      const results = await useCase.sendToAll({
        month: 11,
        year: 2026,
        baseUrl: 'https://api.imwguiricema.com.br',
        onPersonResult: (result) =>
          seenResults.push({ userId: result.userId, status: result.status }),
      })

      expect(seenResults).toHaveLength(results.length)
      expect(seenResults).toEqual(
        results.map((r) => ({ userId: r.userId, status: r.status })),
      )
    })
  })

  describe('sendToGroup', () => {
    it('renderiza o PDF consolidado uma vez e manda pro grupo informado (EXCLUSIVO do canal alternativo)', async () => {
      const { scheduleRepository, pdfRenderer, groupSender, useCase } =
        buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      await scheduleRepository.createMany([
        {
          serviceDate: new Date(Date.UTC(2026, 10, 6)),
          roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
          function: 'media_projection',
          userId: 'user-a',
          source: 'generated',
          createdById: 'admin',
        },
      ])

      const results = await useCase.sendToGroup({
        month: 11,
        year: 2026,
        groupId: '123456789@g.us',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(pdfRenderer.renderedFull).toHaveLength(1)
      expect(results).toHaveLength(1)
      expect(results[0]).toMatchObject({
        userId: '123456789@g.us',
        status: 'sent',
      })
      expect(groupSender.sentMessages).toHaveLength(1)
      expect(groupSender.sentMessages[0]!.groupId).toBe('123456789@g.us')
      expect(groupSender.sentMessages[0]!.mediaUrl).toMatch(
        /^https:\/\/api\.imwguiricema\.com\.br\/uploads\/escalas\//,
      )
    })

    it('attachmentFormat: "xlsx" reaproveita o mesmo writer do export, sem chamar o renderizador de PDF', async () => {
      const {
        scheduleRepository,
        pdfRenderer,
        fileStorage,
        groupSender,
        useCase,
      } = buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      await scheduleRepository.createMany([
        {
          serviceDate: new Date(Date.UTC(2026, 10, 6)),
          roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
          function: 'media_projection',
          userId: 'user-a',
          source: 'generated',
          createdById: 'admin',
        },
      ])

      const results = await useCase.sendToGroup({
        month: 11,
        year: 2026,
        groupId: '123456789@g.us',
        baseUrl: 'https://api.imwguiricema.com.br',
        attachmentFormat: 'xlsx',
      })

      expect(pdfRenderer.renderedFull).toHaveLength(0)
      expect(fileStorage.stored[0]!.extension).toBe('.xlsx')
      expect(results[0]?.status).toBe('sent')
      expect(groupSender.sentMessages[0]!.mediaUrl).toMatch(/\.xlsx$/)
    })

    it('reporta "error" isolado quando o envio pro grupo falha', async () => {
      const { scheduleRepository, groupSender, useCase } = buildDeps()
      scheduleRepository.seedUserName('user-a', 'Ana')
      await scheduleRepository.createMany([
        {
          serviceDate: new Date(Date.UTC(2026, 10, 6)),
          roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
          function: 'media_projection',
          userId: 'user-a',
          source: 'generated',
          createdById: 'admin',
        },
      ])
      groupSender.setNextSendError('Sessão do WhatsApp Web não está conectada')

      const results = await useCase.sendToGroup({
        month: 11,
        year: 2026,
        groupId: '123456789@g.us',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(results).toHaveLength(1)
      expect(results[0]?.status).toBe('error')
      expect(results[0]?.reason).toContain('não está conectada')
    })

    it('lança resultado "error" isolado (nunca throw cru) se groupSender não foi injetado — instância Twilio', async () => {
      const scheduleRepository = new FakeScheduleAssignmentRepository()
      const userDirectory = new FakeUserDirectoryPort()
      const pdfRenderer = new FakeSchedulePdfRenderer()
      const fileStorage = new FakeFileStoragePort()
      const whatsAppSender = new FakeWhatsAppSenderPort()
      // Mesma composição da instância Twilio real (composition-root.ts) —
      // 6º parâmetro (groupSender) omitido de propósito.
      const twilioUseCase = new NotifyFullScheduleWhatsAppUseCase(
        scheduleRepository,
        userDirectory,
        pdfRenderer,
        fileStorage,
        whatsAppSender,
      )
      scheduleRepository.seedUserName('user-a', 'Ana')
      await scheduleRepository.createMany([
        {
          serviceDate: new Date(Date.UTC(2026, 10, 6)),
          roundFridayDate: new Date(Date.UTC(2026, 10, 6)),
          function: 'media_projection',
          userId: 'user-a',
          source: 'generated',
          createdById: 'admin',
        },
      ])

      const results = await twilioUseCase.sendToGroup({
        month: 11,
        year: 2026,
        groupId: '123456789@g.us',
        baseUrl: 'https://api.imwguiricema.com.br',
      })

      expect(results).toHaveLength(1)
      expect(results[0]?.status).toBe('error')
      expect(results[0]?.reason).toContain('exclusivo do canal alternativo')
    })
  })
})
