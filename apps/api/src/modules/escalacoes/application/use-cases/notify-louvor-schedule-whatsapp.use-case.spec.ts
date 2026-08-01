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
import { NotifyLouvorScheduleWhatsAppUseCase } from './notify-louvor-schedule-whatsapp.use-case'

function buildDeps() {
  const scheduleRepository = new FakeLouvorScheduleAssignmentRepository()
  const userDirectory = new FakeLouvorUserDirectoryPort()
  const pdfRenderer = new FakeSchedulePdfRenderer()
  const fileStorage = new FakeFileStoragePort()
  const whatsAppSender = new FakeWhatsAppSenderPort()
  const useCase = new NotifyLouvorScheduleWhatsAppUseCase(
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

/**
 * Culto de 01/11/2026 com 3 pessoas: uma MINISTRANTE (que tambem canta) e
 * duas comuns. Base pra provar a regra de visibilidade por funcao.
 */
async function seedCultoComMinistrante(
  scheduleRepository: FakeLouvorScheduleAssignmentRepository,
  userDirectory: FakeLouvorUserDirectoryPort,
): Promise<void> {
  const serviceDate = new Date(Date.UTC(2026, 10, 1))
  scheduleRepository.seedUserName('user-min', 'Daniela Ministrante')
  scheduleRepository.seedUserName('user-bv', 'Ana Back Vocal')
  scheduleRepository.seedUserName('user-bat', 'Marcos Bateria')
  await scheduleRepository.createMany([
    {
      serviceDate,
      function: 'ministrante',
      userId: 'user-min',
      source: 'generated',
      createdById: 'admin',
    },
    {
      serviceDate,
      function: 'back_vocal',
      userId: 'user-bv',
      source: 'generated',
      createdById: 'admin',
    },
    {
      serviceDate,
      function: 'instrumental:bateria',
      userId: 'user-bat',
      source: 'generated',
      createdById: 'admin',
    },
  ])
  userDirectory.seedContacts([
    {
      id: 'user-min',
      name: 'Daniela Ministrante',
      phone: '+5532988888888',
      gender: 'feminino',
    },
    {
      id: 'user-bv',
      name: 'Ana Back Vocal',
      phone: '+5532977777777',
      gender: 'feminino',
    },
    {
      id: 'user-bat',
      name: 'Marcos Bateria',
      phone: '+5532966666666',
      gender: 'masculino',
    },
  ])
}

/**
 * Regra de visibilidade por funcao (2026-08-01, pedido do usuario): o
 * MINISTRANTE precisa enxergar todo mundo escalado no dia pra conduzir o
 * culto; os demais so' veem as proprias posicoes.
 */
describe('NotifyLouvorScheduleWhatsAppUseCase — visibilidade do Ministrante', () => {
  it('ministrante recebe o PDF COMPLETO, com todo mundo escalado no dia', async () => {
    const { scheduleRepository, userDirectory, pdfRenderer, useCase } =
      buildDeps()
    await seedCultoComMinistrante(scheduleRepository, userDirectory)

    await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
    })

    // Um unico PDF consolidado, e ele e' do ministrante.
    expect(pdfRenderer.renderedFull).toHaveLength(1)
    const nomes = pdfRenderer.renderedFull[0]!.rows.map((r) => r.personName)
    expect(nomes).toEqual([
      'Daniela Ministrante',
      'Ana Back Vocal',
      'Marcos Bateria',
    ])
  })

  it('quem NAO e ministrante recebe so as proprias posicoes', async () => {
    const { scheduleRepository, userDirectory, pdfRenderer, useCase } =
      buildDeps()
    await seedCultoComMinistrante(scheduleRepository, userDirectory)

    await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
    })

    // Dois PDFs individuais (back vocal e bateria) — nunca 3.
    expect(pdfRenderer.rendered).toHaveLength(2)
    for (const individual of pdfRenderer.rendered) {
      // Uma linha so': a propria posicao daquela pessoa naquele culto.
      expect(individual.rows).toHaveLength(1)
    }
    expect(pdfRenderer.rendered.map((r) => r.personName).sort()).toEqual([
      'Ana Back Vocal',
      'Marcos Bateria',
    ])
  })

  it('todo mundo continua recebendo mensagem — a regra muda o ANEXO, nunca quem recebe', async () => {
    const { scheduleRepository, userDirectory, whatsAppSender, useCase } =
      buildDeps()
    await seedCultoComMinistrante(scheduleRepository, userDirectory)

    const results = await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
    })

    expect(results).toHaveLength(3)
    expect(results.every((r) => r.status === 'sent')).toBe(true)
    expect(whatsAppSender.sent).toHaveLength(3)
  })

  it('ser ministrante e por PERIODO, nao por pessoa — sem linha de ministrante, ninguem recebe o consolidado', async () => {
    const { scheduleRepository, userDirectory, pdfRenderer, useCase } =
      buildDeps()
    await seedCultoComMinistrante(scheduleRepository, userDirectory)

    // Recorta pro dia seguinte, onde nao ha' escala nenhuma.
    await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
      serviceDate: new Date(Date.UTC(2026, 10, 2)),
    })

    expect(pdfRenderer.renderedFull).toHaveLength(0)
    expect(pdfRenderer.rendered).toHaveLength(0)
  })
})

describe('NotifyLouvorScheduleWhatsAppUseCase — escopo por culto', () => {
  it('serviceDate recorta o envio pras pessoas daquele dia', async () => {
    const { scheduleRepository, userDirectory, useCase } = buildDeps()
    await seedCultoComMinistrante(scheduleRepository, userDirectory)
    scheduleRepository.seedUserName('user-outro', 'Bruno Outro Dia')
    await scheduleRepository.createMany([
      {
        serviceDate: new Date(Date.UTC(2026, 10, 8)),
        function: 'back_vocal',
        userId: 'user-outro',
        source: 'generated',
        createdById: 'admin',
      },
    ])
    userDirectory.seedContacts([
      {
        id: 'user-outro',
        name: 'Bruno Outro Dia',
        phone: '+5532955555555',
        gender: 'masculino',
      },
    ])

    const results = await useCase.execute({
      month: 11,
      year: 2026,
      baseUrl: 'https://api.imwguiricema.com.br',
      serviceDate: new Date(Date.UTC(2026, 10, 8)),
    })

    expect(results).toHaveLength(1)
    expect(results[0]!.userId).toBe('user-outro')
  })
})
