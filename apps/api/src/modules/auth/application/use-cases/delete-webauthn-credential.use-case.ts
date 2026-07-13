import { NotFoundError } from '../../../../shared-kernel/errors/domain-errors'
import type { WebauthnCredentialRepository } from '../../domain/repositories/auth.repository'

interface Input {
  id: string
  userId: string
}

/**
 * Remove um dispositivo perdido/trocado — a query do repositório já filtra
 * por id E userId (ver WebauthnCredentialRepository.delete), então esta
 * classe nunca precisa (nem consegue) remover a credencial de outra pessoa,
 * mesmo para super_admin (ver a skill webauthn-passkeys).
 */
export class DeleteWebauthnCredentialUseCase {
  constructor(private readonly credentials: WebauthnCredentialRepository) {}

  async execute({ id, userId }: Input): Promise<void> {
    const deleted = await this.credentials.delete(id, userId)
    if (!deleted) {
      throw new NotFoundError('Credencial biométrica não encontrada')
    }
  }
}
