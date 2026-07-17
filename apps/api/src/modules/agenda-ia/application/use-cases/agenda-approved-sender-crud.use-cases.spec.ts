import { describe, expect, it } from 'vitest'

import { FakeAgendaApprovedSenderRepository } from '../../../../test-utils/fakes/agenda-ia.fakes'
import { CreateAgendaApprovedSenderUseCase } from './create-agenda-approved-sender.use-case'
import { DeleteAgendaApprovedSenderUseCase } from './delete-agenda-approved-sender.use-case'
import { ListAgendaApprovedSendersUseCase } from './list-agenda-approved-senders.use-case'
import { UpdateAgendaApprovedSenderUseCase } from './update-agenda-approved-sender.use-case'

describe('CreateAgendaApprovedSenderUseCase', () => {
  it('cria normalmente quando não há conflito de telefone ativo', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    const useCase = new CreateAgendaApprovedSenderUseCase(repository)

    const created = await useCase.execute({
      label: 'Camila Toledo',
      phone: '+5532998030245',
      isActive: true,
    })

    expect(created.label).toBe('Camila Toledo')
    expect(await repository.list()).toHaveLength(1)
  })

  it('rejeita telefone já cadastrado como remetente ATIVO (mesmo telefone)', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    const useCase = new CreateAgendaApprovedSenderUseCase(repository)
    await repository.create({
      label: 'Camila Toledo',
      phone: '+5532998030245',
      isActive: true,
    })

    await expect(
      useCase.execute({
        label: 'Duplicado',
        phone: '+5532998030245',
        isActive: true,
      }),
    ).rejects.toThrow(/Já existe um remetente autorizado ativo/)
  })

  it('permite recadastrar um telefone que só existia INATIVO', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    const useCase = new CreateAgendaApprovedSenderUseCase(repository)
    await repository.create({
      label: 'Antigo',
      phone: '+5532998030245',
      isActive: false,
    })

    const created = await useCase.execute({
      label: 'Camila Toledo',
      phone: '+5532998030245',
      isActive: true,
    })

    expect(created.label).toBe('Camila Toledo')
    expect(await repository.list()).toHaveLength(2)
  })
})

describe('UpdateAgendaApprovedSenderUseCase', () => {
  it('atualiza um remetente existente', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    const created = await repository.create({
      label: 'Camila Toledo',
      phone: '+5532998030245',
      isActive: true,
    })
    const useCase = new UpdateAgendaApprovedSenderUseCase(repository)

    const updated = await useCase.execute({
      id: created.id,
      changes: { isActive: false },
    })

    expect(updated.isActive).toBe(false)
    expect(updated.label).toBe('Camila Toledo')
  })

  it('id inexistente: lança NotFoundError', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    const useCase = new UpdateAgendaApprovedSenderUseCase(repository)

    await expect(
      useCase.execute({ id: 'nao-existe', changes: { isActive: false } }),
    ).rejects.toThrow('Remetente autorizado não encontrado')
  })
})

describe('DeleteAgendaApprovedSenderUseCase', () => {
  it('remove um remetente existente', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    const created = await repository.create({
      label: 'Camila Toledo',
      phone: '+5532998030245',
      isActive: true,
    })
    const useCase = new DeleteAgendaApprovedSenderUseCase(repository)

    await useCase.execute({ id: created.id })

    expect(await repository.findById(created.id)).toBeNull()
  })

  it('id inexistente: lança NotFoundError, nunca chama delete', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    const useCase = new DeleteAgendaApprovedSenderUseCase(repository)

    await expect(useCase.execute({ id: 'nao-existe' })).rejects.toThrow(
      'Remetente autorizado não encontrado',
    )
  })
})

describe('ListAgendaApprovedSendersUseCase', () => {
  it('lista todos os remetentes cadastrados, ativos e inativos', async () => {
    const repository = new FakeAgendaApprovedSenderRepository()
    await repository.create({
      label: 'Camila Toledo',
      phone: '+5532998030245',
      isActive: true,
    })
    await repository.create({
      label: 'Pr Cláudio',
      phone: '+5532999312681',
      isActive: false,
    })
    const useCase = new ListAgendaApprovedSendersUseCase(repository)

    const result = await useCase.execute()

    expect(result).toHaveLength(2)
  })
})
