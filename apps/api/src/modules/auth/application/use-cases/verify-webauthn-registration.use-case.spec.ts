import type { RegistrationResponseJSON } from '@simplewebauthn/server'
import { describe, expect, it } from 'vitest'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import {
  FakeWebauthnChallengeStore,
  FakeWebauthnCredentialRepository,
} from '../../../../test-utils/fakes/auth.fakes'
import { VerifyWebauthnRegistrationUseCase } from './verify-webauthn-registration.use-case'

// Blob opaco, mas com o formato mínimo esperado (base64url em todo campo) —
// nunca um response real assinado por um autenticador de verdade (impossível
// de gerar em CI sem um dispositivo físico, ver a spec, "Validação"). Serve
// só pra exercitar o caminho de erro real de verifyRegistrationResponse
// (nunca mockado, ver a skill webauthn-passkeys) quando a assinatura não bate.
const garbageResponse: RegistrationResponseJSON = {
  id: 'AAAA',
  rawId: 'AAAA',
  type: 'public-key',
  clientExtensionResults: {},
  response: {
    clientDataJSON: 'AAAA',
    attestationObject: 'AAAA',
  },
}

describe('VerifyWebauthnRegistrationUseCase', () => {
  it('lança UnauthorizedError quando não há challenge salvo (expirado ou nunca solicitado)', async () => {
    const credentials = new FakeWebauthnCredentialRepository()
    const challengeStore = new FakeWebauthnChallengeStore()
    const useCase = new VerifyWebauthnRegistrationUseCase(
      credentials,
      challengeStore,
      'localhost',
      'http://localhost:5174',
    )

    await expect(
      useCase.execute({
        userId: 'user-1',
        response: garbageResponse,
        label: 'Notebook do José',
      }),
    ).rejects.toThrow(UnauthorizedError)
  })

  it('lança UnauthorizedError (nunca deixa o erro cru da lib vazar) quando a resposta não passa na verificação real de @simplewebauthn/server', async () => {
    const credentials = new FakeWebauthnCredentialRepository()
    const challengeStore = new FakeWebauthnChallengeStore()
    await challengeStore.save('reg:user-1', 'challenge-qualquer')
    const useCase = new VerifyWebauthnRegistrationUseCase(
      credentials,
      challengeStore,
      'localhost',
      'http://localhost:5174',
    )

    await expect(
      useCase.execute({
        userId: 'user-1',
        response: garbageResponse,
        label: 'Notebook do José',
      }),
    ).rejects.toThrow(UnauthorizedError)

    // Challenge é single-use — consumido mesmo quando a verificação falha,
    // nunca reaproveitável numa segunda tentativa.
    expect(await challengeStore.consume('reg:user-1')).toBeNull()
    expect(await credentials.findByUserId('user-1')).toHaveLength(0)
  })
})
