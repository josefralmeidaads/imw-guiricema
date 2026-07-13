/**
 * Guarda o challenge gerado por generateRegistrationOptions/
 * generateAuthenticationOptions (@simplewebauthn/server) entre o momento em
 * que a API devolve as options pro navegador e o momento em que o navegador
 * manda a resposta assinada de volta pra verificação — a API é stateless
 * (JWT), então esse challenge precisa de um armazenamento temporário próprio
 * (nunca reaproveitar o access token/refresh token pra isso).
 *
 * `key` é escolhido por quem chama: `userId` no cadastro (usuário já
 * autenticado), `email` na autenticação (usuário ainda sem sessão, só tem o
 * e-mail digitado) — ver StartWebauthnRegistrationUseCase/
 * StartWebauthnAuthenticationUseCase.
 */
export interface WebauthnChallengeStore {
  save(key: string, challenge: string): Promise<void>
  /** Lê e invalida atomicamente (single-use) — um challenge nunca pode ser reaproveitado em duas tentativas de verificação. */
  consume(key: string): Promise<string | null>
}
