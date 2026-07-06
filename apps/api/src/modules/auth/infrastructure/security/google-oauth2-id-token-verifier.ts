import { OAuth2Client } from 'google-auth-library'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  GoogleIdTokenPayload,
  GoogleIdTokenVerifier,
} from '../../domain/services/google-id-token-verifier'

/**
 * Implementação real de GoogleIdTokenVerifier usando google-auth-library —
 * ver specs/cadastro-usuario-google-oauth.md. `verifyIdToken` já valida
 * assinatura, expiração e audience (GOOGLE_CLIENT_ID); qualquer falha vira
 * uma exceção da lib que aqui é sempre traduzida pra UnauthorizedError (401)
 * — GoogleLoginUseCase nunca lida com o formato de erro cru da lib.
 */
export class GoogleOAuth2IdTokenVerifier implements GoogleIdTokenVerifier {
  private readonly client: OAuth2Client

  constructor(private readonly clientId: string) {
    this.client = new OAuth2Client(clientId)
  }

  async verify(idToken: string): Promise<GoogleIdTokenPayload> {
    let payload
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.clientId,
      })
      payload = ticket.getPayload()
    } catch {
      throw new UnauthorizedError('Token do Google inválido ou expirado')
    }

    if (!payload?.sub || !payload.email) {
      throw new UnauthorizedError('Token do Google inválido ou expirado')
    }

    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email,
    }
  }
}
