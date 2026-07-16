import { describe, expect, it } from 'vitest'

import { FakeMinistryRepository } from '../../../../test-utils/fakes/ministries.fakes'
import type { CreateMinistryInput } from '../../domain/repositories/ministry.repository'
import { CreateMinistryUseCase } from './create-ministry.use-case'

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

describe('CreateMinistryUseCase — slug único', () => {
  it('cria normalmente quando o slug ainda não existe', async () => {
    const repository = new FakeMinistryRepository()
    const useCase = new CreateMinistryUseCase(repository)

    const created = await useCase.execute(jovensInput)
    expect(created.slug).toBe('jovens')
  })

  it('rejeita criar um segundo ministério com o mesmo slug', async () => {
    const repository = new FakeMinistryRepository()
    const useCase = new CreateMinistryUseCase(repository)

    await useCase.execute(jovensInput)

    await expect(useCase.execute(jovensInput)).rejects.toThrow(
      /já existe um ministério com o slug/i,
    )
  })
})
