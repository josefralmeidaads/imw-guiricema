export interface GoogleIdTokenPayload {
  /** Claim `sub` do Google — id estável do usuário, usado como UserEntity.googleId. Nunca usar o e-mail como identidade primária do vínculo Google (e-mail pode mudar). */
  sub: string
  email: string
  name: string
}

/**
 * Porta de domínio pra verificação de ID token do Google (ver
 * specs/cadastro-usuario-google-oauth.md) — a camada de application
 * (GoogleLoginUseCase) depende só desta interface, nunca de
 * `google-auth-library`/`OAuth2Client` diretamente (mesmo padrão de
 * PasswordHasher/TokenService neste módulo, ver apps/api/CLAUDE.md).
 * Implementada em infrastructure/security com google-auth-library.
 */
export interface GoogleIdTokenVerifier {
  /**
   * Deve lançar UnauthorizedError (nunca deixar a exceção crua da lib
   * vazar) se o token for inválido, expirado, tiver assinatura ruim, ou a
   * audience não bater com GOOGLE_CLIENT_ID.
   */
  verify(idToken: string): Promise<GoogleIdTokenPayload>
}
