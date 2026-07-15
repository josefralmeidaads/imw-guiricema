import { createHash, randomBytes } from 'node:crypto'

import jwt from 'jsonwebtoken'

import { UnauthorizedError } from '../../../../shared-kernel/errors/domain-errors'
import type {
  AccessTokenPayload,
  GeneratedRefreshToken,
  TokenService,
} from '../../domain/services/token.service'

const ACCESS_TOKEN_TTL = '15m'
const REFRESH_TOKEN_BYTES = 40

export class JwtTokenService implements TokenService {
  constructor(private readonly secret: string) {}

  signAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(payload, this.secret, { expiresIn: ACCESS_TOKEN_TTL })
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret)
      if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
        throw new UnauthorizedError('Token inválido')
      }
      return {
        sub: decoded.sub,
        role: (decoded as { role: AccessTokenPayload['role'] }).role,
      }
    } catch {
      throw new UnauthorizedError('Token inválido ou expirado')
    }
  }

  generateRefreshToken(): GeneratedRefreshToken {
    const value = randomBytes(REFRESH_TOKEN_BYTES).toString('hex')
    return { value, hash: this.hashRefreshTokenValue(value) }
  }

  // Refresh tokens já nascem com alta entropia (320 bits) — diferente de
  // senha, não precisam de bcrypt/salt; SHA-256 permite lookup direto por
  // hash no repository sem comparar contra todos os tokens armazenados.
  hashRefreshTokenValue(value: string): string {
    return createHash('sha256').update(value).digest('hex')
  }

  // Mesma entropia/hash de generateRefreshToken/hashRefreshTokenValue acima
  // — token de reset de senha (ver specs/esqueci-minha-senha.md) não
  // precisa de um algoritmo próprio, só de um contexto de uso diferente.
  generatePasswordResetToken(): GeneratedRefreshToken {
    const value = randomBytes(REFRESH_TOKEN_BYTES).toString('hex')
    return { value, hash: this.hashRefreshTokenValue(value) }
  }
}
