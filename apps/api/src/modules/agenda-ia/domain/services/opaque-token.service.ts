export interface GeneratedOpaqueToken {
  /** Valor bruto — só existe em memória, enviado no link de e-mail/WhatsApp. Nunca persistido em texto puro. */
  value: string
  /** Hash persistido em AgendaApprovalTokenRepository. */
  hash: string
}

/**
 * Gerador de token opaco de uso único, escopo deste módulo — não importa o
 * `TokenService` de `modules/auth` de propósito (aquele é específico de
 * sessão/JWT/reset de senha do módulo auth, ver auth/CLAUDE.md; um módulo
 * fora de auth não deve depender dos internos dele). Mesma técnica
 * (randomBytes + sha256), implementação própria em
 * `infrastructure/crypto/node-opaque-token.adapter.ts`.
 */
export interface OpaqueTokenService {
  generate(): GeneratedOpaqueToken
  hash(value: string): string
}
