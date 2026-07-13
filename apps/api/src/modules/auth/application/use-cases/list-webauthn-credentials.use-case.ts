import type { WebauthnCredential } from '../../domain/entities/auth.entities'
import type { WebauthnCredentialRepository } from '../../domain/repositories/auth.repository'

interface Input {
  userId: string
}

/** Tela "Segurança" — lista só as credenciais da PRÓPRIA conta (ver a skill webauthn-passkeys). */
export class ListWebauthnCredentialsUseCase {
  constructor(private readonly credentials: WebauthnCredentialRepository) {}

  async execute({ userId }: Input): Promise<WebauthnCredential[]> {
    return this.credentials.findByUserId(userId)
  }
}
