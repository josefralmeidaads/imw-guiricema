import type { WebauthnCredentialSummaryDto } from '@imw/shared'

import type { WebauthnCredential } from '../../domain/entities/auth.entities'

/**
 * Nunca expõe `credentialId`/`publicKey`/`signCount` crus pro front — a tela
 * "Segurança" só precisa de id (pra remover), apelido e datas (ver a skill
 * webauthn-passkeys, "Um usuário pode ter várias credenciais").
 */
export function toHttpWebauthnCredential(
  credential: WebauthnCredential,
): WebauthnCredentialSummaryDto {
  return {
    id: credential.id,
    label: credential.label,
    createdAt: credential.createdAt.toISOString(),
    lastUsedAt: credential.lastUsedAt
      ? credential.lastUsedAt.toISOString()
      : null,
  }
}
