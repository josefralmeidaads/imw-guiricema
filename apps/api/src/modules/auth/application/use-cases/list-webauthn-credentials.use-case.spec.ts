import { describe, expect, it } from 'vitest'

import { FakeWebauthnCredentialRepository } from '../../../../test-utils/fakes/auth.fakes'
import { ListWebauthnCredentialsUseCase } from './list-webauthn-credentials.use-case'

describe('ListWebauthnCredentialsUseCase', () => {
  it('lista só as credenciais do usuário informado, nunca de outra pessoa', async () => {
    const credentials = new FakeWebauthnCredentialRepository()
    await credentials.create({
      userId: 'user-1',
      credentialId: 'credencial-1',
      publicKey: 'pk-1',
      signCount: 0,
      transports: null,
      label: 'Notebook do José',
    })
    await credentials.create({
      userId: 'user-2',
      credentialId: 'credencial-2',
      publicKey: 'pk-2',
      signCount: 0,
      transports: null,
      label: 'Celular da Maria',
    })
    const useCase = new ListWebauthnCredentialsUseCase(credentials)

    const result = await useCase.execute({ userId: 'user-1' })

    expect(result).toHaveLength(1)
    expect(result[0]?.label).toBe('Notebook do José')
  })

  it('retorna lista vazia quando o usuário não tem nenhuma credencial cadastrada', async () => {
    const credentials = new FakeWebauthnCredentialRepository()
    const useCase = new ListWebauthnCredentialsUseCase(credentials)

    const result = await useCase.execute({ userId: 'user-sem-credencial' })

    expect(result).toEqual([])
  })
})
