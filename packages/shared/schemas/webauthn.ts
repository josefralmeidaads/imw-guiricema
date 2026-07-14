import { z } from 'zod'

// Login biométrico (WebAuthn/Passkeys) — ver specs/webauthn-biometric-login.md
// e a skill webauthn-passkeys. Sempre um método A MAIS, nunca substitui
// e-mail+senha nem Google OAuth.

// `RegistrationResponseJSON`/`AuthenticationResponseJSON` (tipos reais de
// @simplewebauthn/server) são blobs opacos gerados pelo navegador — o
// verdadeiro parsing/verificação criptográfica é feito por
// verifyRegistrationResponse/verifyAuthenticationResponse da lib (ver
// use cases), nunca reimplementado aqui. Este schema só garante o formato
// mínimo de transporte (strings base64url + objeto aninhado), com
// `.passthrough()` para nunca rejeitar campos novos que a lib venha a
// adicionar no futuro (ex. extensions).
const webauthnAttestationResponseSchema = z
  .object({
    clientDataJSON: z.string().min(1),
    attestationObject: z.string().min(1),
    authenticatorData: z.string().optional(),
    transports: z.array(z.string()).optional(),
    publicKeyAlgorithm: z.number().optional(),
    publicKey: z.string().optional(),
  })
  .passthrough()

const webauthnAssertionResponseSchema = z
  .object({
    clientDataJSON: z.string().min(1),
    authenticatorData: z.string().min(1),
    signature: z.string().min(1),
    userHandle: z.string().optional(),
  })
  .passthrough()

export const webauthnRegistrationResponseSchema = z
  .object({
    id: z.string().min(1),
    rawId: z.string().min(1),
    type: z.literal('public-key'),
    clientExtensionResults: z.record(z.unknown()),
    authenticatorAttachment: z.string().optional(),
    response: webauthnAttestationResponseSchema,
  })
  .passthrough()
export type WebauthnRegistrationResponseDto = z.infer<
  typeof webauthnRegistrationResponseSchema
>

export const webauthnAuthenticationResponseSchema = z
  .object({
    id: z.string().min(1),
    rawId: z.string().min(1),
    type: z.literal('public-key'),
    clientExtensionResults: z.record(z.unknown()),
    authenticatorAttachment: z.string().optional(),
    response: webauthnAssertionResponseSchema,
  })
  .passthrough()
export type WebauthnAuthenticationResponseDto = z.infer<
  typeof webauthnAuthenticationResponseSchema
>

// POST /auth/webauthn/registration-verify (autenticado) — `label` é o apelido
// escolhido pelo usuário ("iPhone do José") pra reconhecer o dispositivo
// depois na lista de credenciais (ver a skill webauthn-passkeys, "Um usuário
// pode ter várias credenciais").
export const webauthnRegistrationVerifySchema = z.object({
  response: webauthnRegistrationResponseSchema,
  label: z.string().min(1, 'Dê um apelido para este dispositivo'),
})
export type WebauthnRegistrationVerifyDto = z.infer<
  typeof webauthnRegistrationVerifySchema
>

// POST /auth/webauthn/authentication-options (pública) — precisa do e-mail
// pra saber quais credenciais oferecer (ver spec, "Fluxo de login").
export const webauthnAuthenticationOptionsSchema = z.object({
  email: z.string().email('E-mail inválido'),
})
export type WebauthnAuthenticationOptionsDto = z.infer<
  typeof webauthnAuthenticationOptionsSchema
>

// POST /auth/webauthn/authentication-verify (pública) — devolve o MESMO shape
// de POST /auth/login (ver AuthController.respondWithSession).
export const webauthnAuthenticationVerifySchema = z.object({
  email: z.string().email('E-mail inválido'),
  response: webauthnAuthenticationResponseSchema,
})
export type WebauthnAuthenticationVerifyDto = z.infer<
  typeof webauthnAuthenticationVerifySchema
>

// GET /auth/webauthn/credentials (autenticado) — shape devolvido ao front
// pra listar/remover credenciais da PRÓPRIA conta (nunca expõe credentialId
// nem publicKey crus, ver a skill webauthn-passkeys).
export const webauthnCredentialSummarySchema = z.object({
  id: z.string().uuid(),
  label: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string().nullable(),
})
export type WebauthnCredentialSummaryDto = z.infer<
  typeof webauthnCredentialSummarySchema
>
