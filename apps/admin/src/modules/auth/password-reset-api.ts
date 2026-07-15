import { apiClient } from '../../lib/api-client'

/**
 * Wrappers finos sobre `apiClient` pro fluxo de esqueci-minha-senha (ver
 * specs/esqueci-minha-senha.md). Não entram em `AuthContext` porque não
 * produzem sessão (mesmo racional de `webauthn-api.ts` pras chamadas
 * públicas de WebAuthn) — são chamadas sem usuário autenticado.
 */

export async function requestPasswordReset(email: string): Promise<void> {
  await apiClient.post('/auth/forgot-password', { email })
}

export async function resetPassword(
  token: string,
  password: string,
): Promise<void> {
  await apiClient.post('/auth/reset-password', { token, password })
}
