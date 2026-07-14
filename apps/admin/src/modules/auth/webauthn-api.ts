import type { UserRole, WebauthnCredentialSummaryDto } from '@imw/shared'
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser'

import { apiClient } from '../../lib/api-client'

/**
 * Wrappers finos sobre `apiClient` pro login biométrico (WebAuthn/Passkeys) —
 * ver specs/webauthn-biometric-login.md e a skill webauthn-passkeys.
 * `registrationOptions`/`registrationVerify`/`listCredentials`/
 * `deleteCredential` exigem sessão (o interceptor de `api-client.ts` já
 * injeta o Bearer token) — `authenticationOptions`/`authenticationVerify`
 * são públicas, chamadas ANTES de existir sessão.
 */

export async function fetchWebauthnRegistrationOptions(): Promise<PublicKeyCredentialCreationOptionsJSON> {
  const { data } = await apiClient.post<PublicKeyCredentialCreationOptionsJSON>(
    '/auth/webauthn/registration-options',
  )
  return data
}

export async function verifyWebauthnRegistration(
  response: RegistrationResponseJSON,
  label: string,
): Promise<WebauthnCredentialSummaryDto> {
  const { data } = await apiClient.post<WebauthnCredentialSummaryDto>(
    '/auth/webauthn/registration-verify',
    { response, label },
  )
  return data
}

export async function fetchWebauthnAuthenticationOptions(
  email: string,
): Promise<PublicKeyCredentialRequestOptionsJSON> {
  const { data } = await apiClient.post<PublicKeyCredentialRequestOptionsJSON>(
    '/auth/webauthn/authentication-options',
    { email },
  )
  return data
}

export interface WebauthnAuthenticationVerifyResponse {
  accessToken: string
  user: { id: string; name: string; email: string; role: UserRole | null }
}

export async function verifyWebauthnAuthentication(
  email: string,
  response: AuthenticationResponseJSON,
): Promise<WebauthnAuthenticationVerifyResponse> {
  const { data } = await apiClient.post<WebauthnAuthenticationVerifyResponse>(
    '/auth/webauthn/authentication-verify',
    { email, response },
  )
  return data
}

export async function fetchWebauthnCredentials(): Promise<
  WebauthnCredentialSummaryDto[]
> {
  const { data } = await apiClient.get<WebauthnCredentialSummaryDto[]>(
    '/auth/webauthn/credentials',
  )
  return data
}

export async function deleteWebauthnCredential(id: string): Promise<void> {
  await apiClient.delete(`/auth/webauthn/credentials/${id}`)
}
