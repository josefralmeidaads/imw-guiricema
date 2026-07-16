import { describe, expect, it } from 'vitest'

import { FakeMinistryRepository } from '../../../../test-utils/fakes/ministries.fakes'
import type { CreateMinistryInput } from '../../domain/repositories/ministry.repository'
import { UpdateMinistryUseCase } from './update-ministry.use-case'

const jovensInput: CreateMinistryInput = {
  slug: 'jovens',
  name: 'Jovens',
  shortDescription: 'Comunhão, discipulado e propósito.',
  longDescription: 'Descrição completa do ministério de jovens.',
  coverImageUrl: null,
  icon: 'users',
  order: 0,
  isActive: true,
}

const criancasInput: CreateMinistryInput = {
  ...jovensInput,
  slug: 'criancas',
  name: 'Crianças',
  icon: 'baby',
}

describe('UpdateMinistryUseCase — slug único', () => {
  it('permite manter o próprio slug ao atualizar outros campos', async () => {
    const repository = new FakeMinistryRepository()
    const useCase = new UpdateMinistryUseCase(repository)
    const created = await repository.create(jovensInput)

    const updated = await useCase.execute({
      id: created.id,
      changes: { name: 'Jovens & Adolescentes', slug: 'jovens' },
    })

    expect(updated.name).toBe('Jovens & Adolescentes')
  })

  it('rejeita trocar o slug para um já usado por outro ministério', async () => {
    const repository = new FakeMinistryRepository()
    const useCase = new UpdateMinistryUseCase(repository)
    await repository.create(jovensInput)
    const criancas = await repository.create(criancasInput)

    await expect(
      useCase.execute({ id: criancas.id, changes: { slug: 'jovens' } }),
    ).rejects.toThrow(/já existe um ministério com o slug/i)
  })
})
