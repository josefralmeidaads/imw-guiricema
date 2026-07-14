import { describe, expect, it } from 'vitest'

import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import { FakeWebauthnCredentialRepository } from '../../../../test-utils/fakes/auth.fakes'
import { DeleteWebauthnCredentialUseCase } from './delete-webauthn-credential.use-case'

describe('DeleteWebauthnCredentialUseCase', () => {
  it('remove a credencial quando pertence ao usuário informado', async () => {
    const credentials = new FakeWebauthnCredentialRepository()
    const credential = await credentials.create({
      userId: 'user-1',
      credentialId: 'credencial-1',
      publicKey: 'pk-1',
      signCount: 0,
      transports: null,
      label: 'Notebook do José',
    })
    const useCase = new DeleteWebauthnCredentialUseCase(credentials)

    await useCase.execute({ id: credential.id, userId: 'user-1' })

    expect(await credentials.findByUserId('user-1')).toHaveLength(0)
  })

  it('lança NotFoundError e NÃO remove quando a credencial pertence a outro usuário (nunca remove a de outra pessoa)', async () => {
    const credentials = new FakeWebauthnCredentialRepository()
    const credential = await credentials.create({
      userId: 'user-1',
      credentialId: 'credencial-1',
      publicKey: 'pk-1',
      signCount: 0,
      transports: null,
      label: 'Notebook do José',
    })
    const useCase = new DeleteWebauthnCredentialUseCase(credentials)

    await expect(
      useCase.execute({ id: credential.id, userId: 'user-2' }),
    ).rejects.toThrow(NotFoundError)

    expect(await credentials.findByUserId('user-1')).toHaveLength(1)
  })

  it('lança NotFoundError quando a credencial não existe', async () => {
    const credentials = new FakeWebauthnCredentialRepository()
    const useCase = new DeleteWebauthnCredentialUseCase(credentials)

    await expect(
      useCase.execute({ id: 'credencial-inexistente', userId: 'user-1' }),
    ).rejects.toThrow(NotFoundError)
  })
})
