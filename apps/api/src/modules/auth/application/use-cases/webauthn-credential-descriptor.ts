import type {
  AuthenticatorTransportFuture,
  Base64URLString,
} from '@simplewebauthn/server'

/**
 * Monta o descriptor `{ id, transports? }` que
 * generateRegistrationOptions/generateAuthenticationOptions esperam em
 * excludeCredentials/allowCredentials. Função à parte só por causa de
 * `exactOptionalPropertyTypes: true` (ver tsconfig.base.json) — omitir a
 * chave por completo quando não há transports, em vez de
 * `transports: undefined`, que o TS rejeita sob essa flag.
 */
export function toCredentialDescriptor(
  credentialId: Base64URLString,
  transports: string[] | null,
): { id: Base64URLString; transports?: AuthenticatorTransportFuture[] } {
  if (!transports || transports.length === 0) {
    return { id: credentialId }
  }
  return {
    id: credentialId,
    transports: transports as AuthenticatorTransportFuture[],
  }
}
